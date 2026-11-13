import test from "node:test";
import assert from "node:assert/strict";
import { chmod, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createFileNotificationRepository } from "../src/infrastructure/persistence/file-notification-repository.js";
import { createNotificationService } from "../src/application/notification-service.js";
import { handleNotificationRoutes } from "../src/http/routes/notification-routes.js";

const TIMESTAMP = "2026-01-01T00:00:00.000Z";

async function fixture() {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-notifications-"));
  const filePath = join(directory, "notifications.json");
  const repository = createFileNotificationRepository({ filePath, now: () => TIMESTAMP });
  await repository.load();
  return { directory, filePath, repository, cleanup: () => rm(directory, { recursive: true, force: true }) };
}

function notification(overrides = {}) {
  return {
    id: overrides.id ?? "note-1",
    userId: overrides.userId ?? "user-1",
    type: overrides.type ?? "message.received",
    title: overrides.title ?? "پیام جدید",
    body: overrides.body ?? "یک پیام تازه رسید.",
    link: overrides.link ?? "/admin.html",
    read: overrides.read ?? false,
    createdAt: overrides.createdAt ?? TIMESTAMP
  };
}

test("stores, lists, and counts per-user notifications", async (t) => {
  const f = await fixture();
  t.after(f.cleanup);
  await f.repository.create(notification({ id: "note-1" }));
  await f.repository.create(notification({ id: "note-2", userId: "user-2" }));
  await f.repository.create(notification({ id: "note-3", read: true, createdAt: "2026-01-02T00:00:00.000Z" }));

  const list = f.repository.listForUser("user-1");
  assert.deepEqual(list.map((item) => item.id), ["note-3", "note-1"]);
  assert.equal(f.repository.unreadCount("user-1"), 1);
  assert.equal(f.repository.unreadCount("user-2"), 1);
  assert.deepEqual(f.repository.listForUser("missing"), []);
});

test("marks one or all notifications as read and removes them", async (t) => {
  const f = await fixture();
  t.after(f.cleanup);
  await f.repository.create(notification({ id: "note-1" }));
  await f.repository.create(notification({ id: "note-2" }));
  const read = await f.repository.markRead("user-1", "note-1");
  assert.equal(read.read, true);
  assert.equal(f.repository.unreadCount("user-1"), 1);
  assert.equal(await f.repository.markAllRead("user-1"), 1);
  assert.equal(f.repository.unreadCount("user-1"), 0);
  assert.equal(await f.repository.remove("user-2", "note-1"), false);
  assert.equal(await f.repository.remove("user-1", "note-1"), true);
  assert.deepEqual(f.repository.listForUser("user-1").map((item) => item.id), ["note-2"]);
});

test("persists notifications atomically and reloads them", async (t) => {
  const f = await fixture();
  t.after(f.cleanup);
  await f.repository.create(notification({ id: "note-1" }));
  const saved = JSON.parse(await readFile(f.filePath, "utf8"));
  assert.equal(saved.schemaVersion, 1);
  assert.equal(saved.notifications[0].id, "note-1");

  const reloaded = createFileNotificationRepository({ filePath: f.filePath });
  await reloaded.load();
  assert.equal(reloaded.listForUser("user-1").length, 1);
});

test("fails closed for corrupt or invalid notification stores", async (t) => {
  const f = await fixture();
  t.after(f.cleanup);
  await writeFile(f.filePath, "{ not json", "utf8");
  await assert.rejects(() => f.repository.load(), SyntaxError);

  await writeFile(f.filePath, JSON.stringify({ schemaVersion: 1, notifications: [{ id: "x" }] }), "utf8");
  await assert.rejects(() => f.repository.load(), /invalid/);

  await assert.rejects(() => f.repository.create(notification({ title: "" })), /Invalid notification/);
  await assert.rejects(() => f.repository.create(notification({ link: "javascript:alert(1)" })), /Invalid notification/);
});

function serviceRepository(created) {
  return {
    create: async (item) => { created.push(item); return item; },
    listForUser: () => [],
    unreadCount: () => 0,
    markRead: async () => null,
    markAllRead: async () => 0,
    remove: async () => false
  };
}

test("notifies only the configured site owner", async () => {
  const created = [];
  const service = createNotificationService({
    repository: {
      create: async (item) => { created.push(item); return item; },
      listForUser: () => [],
      unreadCount: () => 0,
      markRead: async () => null,
      markAllRead: async () => 0,
      remove: async () => false
    },
    getOwnerId: () => "owner-1",
    now: () => TIMESTAMP,
    createId: () => "owner-notification"
  });
  const result = await service.notifyOwner({ type: "message.received", title: "پیام جدید" });
  assert.equal(result.userId, "owner-1");
  assert.deepEqual(created.map((item) => item.userId), ["owner-1"]);

  const unconfigured = createNotificationService({
    repository: serviceRepository(created),
    getOwnerId: () => null
  });
  assert.equal(await unconfigured.notifyOwner({ type: "message.received", title: "پیام جدید" }), null);
});


test("serves notification routes scoped to the authenticated account", async () => {
  const calls = [];
  const items = [notification({ id: "note-1", userId: "owner-1" })];
  const service = {
    list(userId, limit) { return { items: userId === "owner-1" ? items : [], unread: 1 }; },
    markRead(userId, id) { return userId === "owner-1" && id === "note-1" ? { ...items[0], read: true } : null; },
    markAllRead(userId) { return userId === "owner-1" ? 1 : 0; },
    remove(userId, id) { return userId === "owner-1" && id === "note-1"; }
  };
  const base = {
    sendJson(_res, status, body) { calls.push({ status, body }); },
    readBody: async () => ({ read: true }),
    jsonRequestAllowed: () => true,
    originAllowed: () => true,
    sessionOf: () => ({ userId: "owner-1", role: "admin" }),
    notificationService: service
  };

  assert.equal(await handleNotificationRoutes({ method: "GET" }, {}, new URL("http://localhost/api/notifications"), base), true);
  assert.equal(calls[0].status, 200);
  assert.equal(calls[0].body.unread, 1);

  await handleNotificationRoutes({ method: "PATCH" }, {}, new URL("http://localhost/api/notifications/note-1"), base);
  assert.equal(calls[1].status, 200);

  await handleNotificationRoutes({ method: "POST" }, {}, new URL("http://localhost/api/notifications/read-all"), base);
  assert.equal(calls[2].status, 200);
  assert.equal(calls[2].body.updated, 1);

  const legacyEditor = { ...base, sessionOf: () => ({ userId: "editor-1", role: "editor" }) };
  await handleNotificationRoutes({ method: "GET" }, {}, new URL("http://localhost/api/notifications"), legacyEditor);
  assert.equal(calls[3].status, 401);

  const anonymous = { ...base, sessionOf: () => null };
  await handleNotificationRoutes({ method: "GET" }, {}, new URL("http://localhost/api/notifications"), anonymous);
  assert.equal(calls[4].status, 401);

  assert.equal(await handleNotificationRoutes({ method: "GET" }, {}, new URL("http://localhost/api/site"), base), false);
});

test("rejects invalid notification updates and foreign notifications", async () => {
  const calls = [];
  const base = {
    sendJson(_res, status, body) { calls.push({ status, body }); },
    readBody: async () => ({ read: false }),
    jsonRequestAllowed: () => true,
    originAllowed: () => true,
    sessionOf: () => ({ userId: "owner-1", role: "admin" }),
    notificationService: {
      list: () => ({ items: [], unread: 0 }),
      markRead: async () => null,
      markAllRead: async () => 0,
      remove: async () => false
    }
  };
  await handleNotificationRoutes({ method: "PATCH" }, {}, new URL("http://localhost/api/notifications/note-1"), base);
  assert.equal(calls[0].status, 400);

  await handleNotificationRoutes({ method: "GET" }, {}, new URL("http://localhost/api/notifications?limit=500"), base);
  assert.equal(calls[1].status, 400);

  await handleNotificationRoutes({ method: "DELETE" }, {}, new URL("http://localhost/api/notifications/unknown"), base);
  assert.equal(calls[2].status, 404);
});


test("tightens permissions on an existing private notification inbox during load", async (t) => {
  const f = await fixture();
  t.after(f.cleanup);
  const saved = {
    schemaVersion: 1,
    notifications: [notification({ id: "private-note", userId: "owner-1" })]
  };
  await writeFile(f.filePath, JSON.stringify(saved), "utf8");
  if (process.platform !== "win32") {
    await chmod(f.filePath, 0o644);
    assert.equal((await stat(f.filePath)).mode & 0o777, 0o644);
  }

  const reloaded = createFileNotificationRepository({ filePath: f.filePath });
  await reloaded.load();
  assert.equal(reloaded.listForUser("owner-1").length, 1);
  if (process.platform !== "win32") {
    assert.equal((await stat(f.filePath)).mode & 0o777, 0o600);
  }
});


test("restricts legacy notification-store permissions before parsing a corrupt snapshot", async (t) => {
  const f = await fixture();
  t.after(f.cleanup);
  await writeFile(f.filePath, "{ invalid", "utf8");
  if (process.platform !== "win32") await chmod(f.filePath, 0o644);

  const repository = createFileNotificationRepository({ filePath: f.filePath });
  await assert.rejects(repository.load(), SyntaxError);
  if (process.platform !== "win32") {
    assert.equal((await stat(f.filePath)).mode & 0o777, 0o600);
  }
});
