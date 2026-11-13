import test from "node:test";
import assert from "node:assert/strict";
import { chmod, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createFileUserRepository } from "../src/infrastructure/persistence/file-user-repository.js";
import { normalizeEmail } from "../src/domain/identity.js";
import { hashPassword } from "../src/infrastructure/security/passwords.js";

const FAST = { N: 1024, r: 8, p: 1 };
const TIMESTAMP = "2026-01-01T00:00:00.000Z";

async function user(overrides = {}) {
  return {
    id: overrides.id ?? "user-1",
    name: "Sample User",
    email: "sample@example.com",
    role: "member",
    status: "active",
    passwordHash: await hashPassword("sample-password-value", FAST),
    createdAt: TIMESTAMP,
    updatedAt: TIMESTAMP,
    lastLoginAt: null,
    ...overrides
  };
}

async function fixture() {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-users-"));
  const filePath = join(directory, "users.json");
  const repository = createFileUserRepository({ filePath, now: () => TIMESTAMP });
  return { directory, filePath, repository, cleanup: () => rm(directory, { recursive: true, force: true }) };
}

test("loads an empty store and persists created users atomically", async (t) => {
  const f = await fixture();
  t.after(f.cleanup);
  assert.deepEqual((await f.repository.load()).users, []);
  const record = await user();
  await f.repository.create(record);

  const saved = JSON.parse(await readFile(f.filePath, "utf8"));
  assert.equal(saved.schemaVersion, 1);
  assert.equal(saved.revision, 2);
  assert.equal(saved.users[0].email, "sample@example.com");
  if (process.platform !== "win32") assert.equal((await stat(f.filePath)).mode & 0o777, 0o600);

  const reloaded = createFileUserRepository({ filePath: f.filePath });
  const state = await reloaded.load();
  assert.equal(state.users.length, 1);
  assert.equal(reloaded.findByEmail("SAMPLE@example.com").id, "user-1");
});

test("rejects duplicate e-mail addresses regardless of case", async (t) => {
  const f = await fixture();
  t.after(f.cleanup);
  await f.repository.load();
  await f.repository.create(await user());
  const duplicate = await user({ id: "user-2", email: "SAMPLE@EXAMPLE.COM" });
  await assert.rejects(() => f.repository.create(duplicate), /already registered/);
});

test("lists, filters, and paginates users", async (t) => {
  const f = await fixture();
  t.after(f.cleanup);
  await f.repository.load();
  await f.repository.create(await user({ id: "user-1", email: "a@example.com", name: "Alpha", createdAt: "2026-01-01T00:00:00.000Z" }));
  await f.repository.create(await user({ id: "user-2", email: "b@example.com", name: "Beta", role: "editor", createdAt: "2026-01-02T00:00:00.000Z" }));
  await f.repository.create(await user({ id: "user-3", email: "c@example.com", name: "Gamma", status: "disabled", createdAt: "2026-01-03T00:00:00.000Z" }));

  const page = f.repository.list({ limit: 2, offset: 0 });
  assert.equal(page.total, 3);
  assert.deepEqual(page.items.map((entry) => entry.id), ["user-3", "user-2"]);
  assert.deepEqual(f.repository.list({ role: "editor" }).items.map((entry) => entry.id), ["user-2"]);
  assert.deepEqual(f.repository.list({ status: "disabled" }).items.map((entry) => entry.id), ["user-3"]);
  assert.deepEqual(f.repository.list({ q: "beta" }).items.map((entry) => entry.id), ["user-2"]);
  assert.throws(() => f.repository.list({ limit: 0 }), RangeError);
  assert.throws(() => f.repository.list({ role: "owner" }), TypeError);
});

test("updates only mutable fields and rejects unknown ones", async (t) => {
  const f = await fixture();
  t.after(f.cleanup);
  await f.repository.load();
  await f.repository.create(await user());
  const updated = await f.repository.update("user-1", { name: "Renamed", role: "editor" });
  assert.equal(updated.name, "Renamed");
  assert.equal(updated.role, "editor");
  assert.equal(updated.updatedAt, TIMESTAMP);
  await assert.rejects(() => f.repository.update("user-1", { passwordHash: "x", unexpected: true }), /not updatable/);
  assert.equal(await f.repository.update("missing", { name: "x" }), null);
});

test("rejects a second user with the same e-mail after an update", async (t) => {
  const f = await fixture();
  t.after(f.cleanup);
  await f.repository.load();
  await f.repository.create(await user({ id: "user-1", email: "a@example.com" }));
  await f.repository.create(await user({ id: "user-2", email: "b@example.com" }));
  await assert.rejects(() => f.repository.update("user-2", { email: "A@example.com" }), /already registered/);
});

test("removes users and reports whether a record existed", async (t) => {
  const f = await fixture();
  t.after(f.cleanup);
  await f.repository.load();
  await f.repository.create(await user());
  assert.equal(await f.repository.remove("user-1"), true);
  assert.equal(await f.repository.remove("user-1"), false);
  assert.equal(f.repository.count(), 0);
});

test("fails closed instead of overwriting a corrupt user store", async (t) => {
  const f = await fixture();
  t.after(f.cleanup);
  await writeFile(f.filePath, JSON.stringify({ schemaVersion: 99, revision: 1, users: [] }), "utf8");
  await assert.rejects(() => f.repository.load(), /invalid/);

  await writeFile(f.filePath, "{ not json", "utf8");
  if (process.platform !== "win32") await chmod(f.filePath, 0o644);
  await assert.rejects(() => f.repository.load(), SyntaxError);
  if (process.platform !== "win32") assert.equal((await stat(f.filePath)).mode & 0o777, 0o600);

  const duplicate = await user();
  await writeFile(f.filePath, JSON.stringify({
    schemaVersion: 1, revision: 1, users: [duplicate, { ...duplicate }]
  }), "utf8");
  await assert.rejects(() => f.repository.load(), /duplicated/);
});

test("normalizes e-mail addresses consistently", () => {
  assert.equal(normalizeEmail("  User@Example.COM "), "user@example.com");
  assert.equal(normalizeEmail(null), "");
});


test("tightens permissions on an existing owner identity store during load", async (t) => {
  const f = await fixture();
  t.after(f.cleanup);
  const record = await user({ role: "admin" });
  await writeFile(f.filePath, JSON.stringify({ schemaVersion: 1, revision: 1, users: [record] }), "utf8");
  if (process.platform !== "win32") {
    await chmod(f.filePath, 0o644);
    assert.equal((await stat(f.filePath)).mode & 0o777, 0o644);
  }

  const loaded = await f.repository.load();
  assert.equal(loaded.users.length, 1);
  if (process.platform !== "win32") {
    assert.equal((await stat(f.filePath)).mode & 0o777, 0o600);
  }
});
