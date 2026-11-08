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
  assert.equal(calls.length, 0);
});

test("does not migrate a file containing only hashed session keys", async () => {
  const hash = "b".repeat(64);
  const { store, sessions } = harness(JSON.stringify([[hash, 123]]));
  assert.deepEqual(await store.load(), { migrated: false });
  assert.equal(sessions.get(hash), 123);
});

test("ignores malformed records and reports malformed JSON without crashing", async () => {
  const malformed = harness("{");
  assert.deepEqual(await malformed.store.load(), { migrated: false });
  assert.equal(malformed.calls[0][0], "log");

  const mixed = harness(JSON.stringify([["x", 1], ["c".repeat(64), "bad"], ["d".repeat(64), 0]]));
  await mixed.store.load();
  assert.deepEqual([...mixed.sessions.entries()], [["d".repeat(64), 0]]);
});

test("persists only current session hashes with restrictive file permissions", async () => {
  const { store, sessions, files, calls } = harness();
  sessions.set("e".repeat(64), 123);
  await store.persist();
  assert.deepEqual(JSON.parse(files.get("/data/sessions.json")), [["e".repeat(64), 123]]);
  assert.deepEqual(calls, ["mkdir", "write", ["chmod", "/data/sessions.json", 0o600]]);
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
