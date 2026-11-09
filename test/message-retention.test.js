import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createFileMessageRepository } from "../src/infrastructure/persistence/file-message-repository.js";
import { createServerConfig } from "../src/config/server-config.js";
import { handleAdminMessageRoutes } from "../src/http/routes/admin-message-routes.js";

async function fixture() {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-retention-"));
  const repository = createFileMessageRepository({ filePath: join(directory, "messages.ndjson") });
  return { directory, repository, cleanup: () => rm(directory, { recursive: true, force: true }) };
}

function message(id, createdAt) {
  return { id, name: "Sample", email: "sample@example.com", message: "hello", createdAt, status: "unread" };
}

test("deletes one message by ID and reports whether it existed", async (t) => {
  const f = await fixture();
  t.after(f.cleanup);
  await f.repository.append(message("one", "2025-01-01T00:00:00.000Z"));
  await f.repository.append(message("two", "2025-02-01T00:00:00.000Z"));
  assert.equal(await f.repository.remove("one"), true);
  assert.equal(await f.repository.remove("one"), false);
  assert.deepEqual((await f.repository.readAll()).map((item) => item.id), ["two"]);
});

test("prunes messages older than a cutoff and keeps recent ones", async (t) => {
  const f = await fixture();
  t.after(f.cleanup);
  await f.repository.append(message("old-1", "2024-01-01T00:00:00.000Z"));
  await f.repository.append(message("old-2", "2024-06-01T00:00:00.000Z"));
  await f.repository.append(message("new", "2025-01-01T00:00:00.000Z"));
  assert.equal(await f.repository.removeOlderThan("2024-12-01T00:00:00.000Z"), 2);
  assert.deepEqual((await f.repository.readAll()).map((item) => item.id), ["new"]);
  assert.equal(await f.repository.removeOlderThan("2024-12-01T00:00:00.000Z"), 0);
  await assert.rejects(() => f.repository.removeOlderThan("not-a-date"), /valid cutoff/);
});

test("deletes messages through the admin route and refuses unauthorized callers", async () => {
  const calls = [];
  const auditEvents = [];
  const base = {
    sendJson(_res, status, body) { calls.push({ status, body }); },
    readBody: async () => ({}),
    jsonRequestAllowed: () => true,
    originAllowed: () => true,
    authorize: () => true,
    messageService: {
      remove: async (id) => id === "message-1",
      list: async () => ({ items: [], total: 0 }),
      updateStatus: async () => null
    },
    audit: (_req, action) => auditEvents.push(action),
    log: () => {},
    readAuditEvents: async () => [],
    getProfile: () => ({}),
    getSite: () => ({})
  };
  const url = new URL("http://localhost/api/admin/messages/message-1");
  assert.equal(await handleAdminMessageRoutes({ method: "DELETE", headers: {} }, {}, url, base), true);
  assert.equal(calls[0].status, 200);
  assert.deepEqual(auditEvents, ["message.deleted"]);

  const missing = { ...base, messageService: { ...base.messageService, remove: async () => false } };
  await handleAdminMessageRoutes({ method: "DELETE", headers: {} }, {}, url, missing);
  assert.equal(calls[1].status, 404);

  const forbidden = { ...base, authorize: () => false };
  await handleAdminMessageRoutes({ method: "DELETE", headers: {} }, {}, url, forbidden);
  assert.equal(calls[2].status, 403);

  const crossOrigin = { ...base, originAllowed: () => false };
  await handleAdminMessageRoutes({ method: "DELETE", headers: {} }, {}, url, crossOrigin);
  assert.equal(calls[3].status, 403);
});

test("parses the optional message retention window safely", () => {
  assert.equal(createServerConfig({}, "C:\\root").messageRetentionDays, 0);
  assert.equal(createServerConfig({ MESSAGE_RETENTION_DAYS: "30" }, "C:\\root").messageRetentionDays, 30);
  for (const value of ["-1", "4000", "1.5", "forever"]) {
    assert.throws(() => createServerConfig({ MESSAGE_RETENTION_DAYS: value }, "C:\\root"), /MESSAGE_RETENTION_DAYS/);
  }
});
