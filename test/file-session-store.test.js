import test from "node:test";
import assert from "node:assert/strict";
import { createFileSessionStore } from "../src/infrastructure/security/file-session-store.js";
import { hashSessionToken } from "../src/infrastructure/security/session-tokens.js";

function harness(saved = null) {
  const files = new Map();
  if (saved !== null) files.set("/data/sessions.json", saved);
  const calls = [];
  const sessions = new Map();
  const store = createFileSessionStore({
    filePath: "/data/sessions.json",
    sessions,
    exists: (path) => files.has(path),
    readFile: async (path) => files.get(path),
    mkdir: async () => calls.push("mkdir"),
    atomicWrite: async (path, content) => { calls.push("write"); files.set(path, content); },
    chmod: async (path, mode) => calls.push(["chmod", path, mode]),
    log: (...args) => calls.push(["log", ...args])
  });
  return { store, sessions, files, calls };
}

test("loads hashed sessions and migrates legacy plaintext tokens to hashes", async () => {
  const legacy = "123e4567-e89b-12d3-a456-426614174000";
  const hash = hashSessionToken(legacy);
  const { store, sessions, calls } = harness(JSON.stringify([[legacy, 100], ["a".repeat(64), 200], ["bad", 300]]));
  const result = await store.load();
  assert.deepEqual(result, { migrated: true });
  assert.equal(sessions.get(hash), 100);
  assert.equal(sessions.get("a".repeat(64)), 200);
  assert.equal(sessions.has(legacy), false);
  assert.deepEqual(calls, [["chmod", "/data/sessions.json", 0o600]]);
});

test("does not migrate a file containing only hashed session keys", async () => {
  const hash = "b".repeat(64);
  const { store, sessions } = harness(JSON.stringify([[hash, 123]]));
  assert.deepEqual(await store.load(), { migrated: false });
  assert.equal(sessions.get(hash), 123);
});

test("fails closed on malformed session files without partially loading records", async () => {
  const malformed = harness("{");
  await assert.rejects(malformed.store.load(), SyntaxError);
  assert.equal(malformed.sessions.size, 0);
  assert.equal(malformed.calls[0][0], "log");

  const mixed = harness(JSON.stringify([["c".repeat(64), 0], ["d".repeat(64), "bad"]]));
  await assert.rejects(mixed.store.load(), /invalid values/);
  assert.equal(mixed.sessions.size, 0);
});

test("rejects duplicate token hashes and oversized session files", async () => {
  const duplicate = harness(JSON.stringify([["f".repeat(64), 1], ["f".repeat(64), 2]]));
  await assert.rejects(duplicate.store.load(), /duplicate token hashes/);
  assert.equal(duplicate.sessions.size, 0);

  const oversized = harness(JSON.stringify(Array.from({ length: 10_001 }, (_, index) => ["a".repeat(64 - String(index).length) + index, index])));
  await assert.rejects(oversized.store.load(), /session limit/);
});

test("persists only current session hashes with restrictive file permissions", async () => {
  const { store, sessions, files, calls } = harness();
  sessions.set("e".repeat(64), 123);
  await store.persist();
  assert.deepEqual(JSON.parse(files.get("/data/sessions.json")), [["e".repeat(64), 123]]);
  assert.deepEqual(calls, ["mkdir", "write", ["chmod", "/data/sessions.json", 0o600]]);
});


test("validates session store configuration and persistence records", async () => {
  assert.throws(() => createFileSessionStore({
    filePath: "/data/sessions.json", exists: () => false, readFile: async () => "",
    mkdir: async () => {}, atomicWrite: async () => {}, chmod: async () => {}, ttlMs: 0
  }), /positive lifetime/);

  const invalidKey = harness();
  invalidKey.sessions.set("plaintext-session-token", 100);
  await assert.rejects(invalidKey.store.persist(), /invalid record/);
  assert.equal(invalidKey.calls.length, 0);

  const invalidTimestamp = harness();
  invalidTimestamp.sessions.set("a".repeat(64), Number.NaN);
  await assert.rejects(invalidTimestamp.store.persist(), /invalid record/);
  assert.equal(invalidTimestamp.calls.length, 0);

  const oversized = harness();
  for (let index = 0; index < 10_001; index += 1) {
    oversized.sessions.set(index.toString(16).padStart(64, "0"), index);
  }
  await assert.rejects(oversized.store.persist(), /session limit/);
  assert.equal(oversized.calls.length, 0);
});

test("rejects invalid cleanup timestamps and invalid hash output", () => {
  const invalidClock = harness();
  assert.throws(() => invalidClock.store.pruneExpired(Number.NaN), /valid timestamp/);

  const invalidHash = createFileSessionStore({
    filePath: "/data/sessions.json", exists: () => false, readFile: async () => "",
    mkdir: async () => {}, atomicWrite: async () => {}, chmod: async () => {},
    hashToken: () => "not-a-hash"
  });
  assert.equal(invalidHash.hasValidToken("opaque-token"), false);
});

test("prunes expired sessions and validates tokens against the configured lifetime", () => {
  const { store, sessions } = harness();
  const active = "active-session-token";
  const expired = "expired-session-token";
  sessions.set(hashSessionToken(active), 200_000);
  sessions.set(hashSessionToken(expired), 1_000);
  const cleanupTime = 1_000 + 8 * 60 * 60 * 1000;
  assert.equal(store.pruneExpired(cleanupTime), true);
  assert.equal(sessions.has(hashSessionToken(expired)), false);
  assert.equal(sessions.has(hashSessionToken(active)), true);
  assert.equal(store.hasValidToken(active, 260_000), true);
  assert.equal(store.hasValidToken(active, 199_999), false);
  assert.equal(store.pruneExpired(cleanupTime), false);
});

test("persists and reloads user-scoped session records", async () => {
  const hash = "c".repeat(64);
  const { store, sessions, files } = harness();
  sessions.set(hash, { userId: "user-1", role: "editor", createdAt: 123 });
  await store.persist();
  assert.deepEqual(JSON.parse(files.get("/data/sessions.json")), [
    { key: hash, userId: "user-1", role: "editor", createdAt: 123 }
  ]);

  const reloaded = harness(files.get("/data/sessions.json"));
  assert.deepEqual(await reloaded.store.load(), { migrated: false });
  assert.deepEqual(reloaded.sessions.get(hash), { userId: "user-1", role: "editor", createdAt: 123 });
  assert.equal(reloaded.store.hasValidToken("some-opaque-token", 200), false);
});

test("rejects session records with an invalid owner or role", async () => {
  const hash = "d".repeat(64);
  const { store, sessions } = harness();
  sessions.set(hash, { userId: "", role: "editor", createdAt: 1 });
  await assert.rejects(() => store.persist(), /invalid record/);
  sessions.set(hash, { userId: "user-1", role: "owner", createdAt: 1 });
  await assert.rejects(() => store.persist(), /invalid record/);

  const fromFile = harness(JSON.stringify([{ key: hash, userId: "user-1", role: "owner", createdAt: 1 }]));
  await assert.rejects(() => fromFile.store.load(), /invalid values/);
});

test("keeps legacy numeric and user-scoped records side by side", async () => {
  const legacyHash = "e".repeat(64);
  const scopedHash = "f".repeat(64);
  const { store, sessions, files } = harness();
  sessions.set(legacyHash, 10);
  sessions.set(scopedHash, { userId: "user-2", role: "admin", createdAt: 20 });
  await store.persist();
  assert.deepEqual(JSON.parse(files.get("/data/sessions.json")), [
    [legacyHash, 10],
    { key: scopedHash, userId: "user-2", role: "admin", createdAt: 20 }
  ]);
});


test("restricts session snapshot permissions before parsing persisted tokens", async () => {
  const calls = [];
  const store = createFileSessionStore({
    filePath: "/data/sessions.json",
    sessions: new Map(),
    exists: () => true,
    readFile: async () => { calls.push("read"); return "{"; },
    mkdir: async () => {},
    atomicWrite: async () => {},
    chmod: async (path, mode) => calls.push(["chmod", path, mode]),
    log: () => {}
  });

  await assert.rejects(store.load(), SyntaxError);
  assert.deepEqual(calls, [["chmod", "/data/sessions.json", 0o600], "read"]);
});
