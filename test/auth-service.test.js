import test from "node:test";
import assert from "node:assert/strict";
import { createAuthService } from "../src/application/auth-service.js";
import { hashSessionToken } from "../src/infrastructure/security/session-tokens.js";

function fixture(overrides = {}) {
  const sessions = new Map();
  let persisted = 0;
  const sessionStore = {
    sessions,
    hasValidToken(token, at = 100) {
      const createdAt = sessions.get(hashSessionToken(token));
      return Number.isFinite(createdAt) && at >= createdAt && at - createdAt < 1000;
    }
  };
  const service = createAuthService({
    sessionStore,
    persistSessions: async () => { persisted += 1; },
    createToken: () => "opaque-session-token",
    now: () => 100,
    ...overrides
  });
  return { service, sessions, get persisted() { return persisted; } };
}

test("creates and persists only a hash of a new session token", async () => {
  const h = fixture();
  const token = await h.service.createSession();
  assert.equal(token, "opaque-session-token");
  assert.equal(h.sessions.has(hashSessionToken(token)), true);
  assert.equal(h.sessions.has(token), false);
  assert.equal(h.persisted, 1);
});

test("rolls back a newly created session when persistence fails", async () => {
  const h = fixture({ persistSessions: async () => { throw new Error("disk unavailable"); } });
  await assert.rejects(h.service.createSession(), /disk unavailable/);
  assert.equal(h.sessions.size, 0);
});

test("revokes a session and persists the change", async () => {
  const h = fixture();
  const token = await h.service.createSession();
  assert.equal(h.service.isAuthenticated(token), true);
  assert.equal(await h.service.revokeSession(token), true);
  assert.equal(h.service.isAuthenticated(token), false);
  assert.equal(h.persisted, 2);
});

test("does not persist when revoking an unknown token", async () => {
  const h = fixture();
  assert.equal(await h.service.revokeSession("unknown-token"), false);
  assert.equal(h.persisted, 0);
});

test("validates required dependencies", () => {
  assert.throws(() => createAuthService({}), /requires a session store/);
});

test("restores a revoked session when persistence fails", async () => {
  let shouldFail = false;
  const h = fixture({
    persistSessions: async () => {
      if (shouldFail) throw new Error("disk unavailable");
    }
  });
  const token = await h.service.createSession();
  shouldFail = true;
  await assert.rejects(h.service.revokeSession(token), /disk unavailable/);
  assert.equal(h.service.isAuthenticated(token), true);
  assert.equal(h.sessions.get(hashSessionToken(token)), 100);
});
