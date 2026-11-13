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
    },
    pruneExpired(at = 100) {
      let changed = false;
      for (const [key, createdAt] of sessions) {
        if (createdAt <= at - 1000) { sessions.delete(key); changed = true; }
      }
      return changed;
    }
  };
  const service = createAuthService({
    sessionStore,
    persistSessions: async () => { persisted += 1; },
    createToken: () => "opaque-session-token-with-at-least-32-chars",
    now: () => 100,
    ...overrides
  });
  return { service, sessions, get persisted() { return persisted; } };
}

test("creates and persists only a hash of a new session token", async () => {
  const h = fixture();
  const token = await h.service.createSession();
  assert.equal(token, "opaque-session-token-with-at-least-32-chars");
  assert.equal(h.sessions.has(hashSessionToken(token)), true);
  assert.equal(h.sessions.has(token), false);
  assert.equal(h.persisted, 1);
});

test("rejects weak or malformed tokens from the token factory", async () => {
  for (const token of ["short-token", "x".repeat(257), "token with spaces and more than thirty-two characters"]) {
    const h = fixture({ createToken: () => token });
    await assert.rejects(h.service.createSession(), /URL-safe token/);
    assert.equal(h.sessions.size, 0);
    assert.equal(h.persisted, 0);
  }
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

test("does not hash, authenticate, or persist malformed session tokens", async () => {
  const h = fixture();
  assert.equal(h.service.isAuthenticated("short"), false);
  assert.equal(await h.service.revokeSession("x".repeat(10_000)), false);
  assert.equal(h.persisted, 0);
});

test("does not persist when revoking an unknown token", async () => {
  const h = fixture();
  assert.equal(await h.service.revokeSession("unknown-token-that-is-long-enough-32"), false);
  assert.equal(h.persisted, 0);
});

test("serializes concurrent mutations and rejects duplicate generated tokens", async () => {
  let persistCalls = 0;
  const h = fixture({
    persistSessions: async () => {
      persistCalls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
  });
  const results = await Promise.allSettled([
    h.service.createSession(),
    h.service.createSession()
  ]);
  assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
  assert.equal(results.filter((result) => result.status === "rejected" && result.reason.code === "SESSION_TOKEN_CONFLICT").length, 1);
  assert.equal(h.sessions.size, 1);
  assert.equal(persistCalls, 1);
});

test("continues processing queued mutations after a persistence failure", async () => {
  let attempts = 0;
  const sessions = new Map();
  const sessionStore = {
    sessions,
    hasValidToken(token, at = 100) {
      const createdAt = sessions.get(hashSessionToken(token));
      return Number.isFinite(createdAt) && at >= createdAt && at - createdAt < 1000;
    },
    pruneExpired(at = 100) {
      let changed = false;
      for (const [key, createdAt] of sessions) {
        if (createdAt <= at - 1000) { sessions.delete(key); changed = true; }
      }
      return changed;
    }
  };
  let tokenCount = 0;
  const service = createAuthService({
    sessionStore,
    createToken: () => `queued-session-token-${++tokenCount}-with-sufficient-length`,
    now: () => 100,
    persistSessions: async () => {
      attempts += 1;
      if (attempts === 1) throw new Error("disk unavailable");
    }
  });
  const results = await Promise.allSettled([service.createSession(), service.createSession()]);
  assert.equal(results[0].status, "rejected");
  assert.equal(results[1].status, "fulfilled");
  assert.equal(sessions.size, 1);
  assert.equal(attempts, 2);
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


test("serializes expiry cleanup with session mutations and persists removals", async () => {
  let currentTime = 100;
  const sessions = new Map();
  let persistCalls = 0;
  const sessionStore = {
    sessions,
    hasValidToken(token, at) {
      const createdAt = sessions.get(hashSessionToken(token));
      return Number.isSafeInteger(createdAt) && at >= createdAt && at - createdAt < 1000;
    },
    pruneExpired(at) {
      let changed = false;
      for (const [key, createdAt] of sessions) {
        if (createdAt <= at - 1000) { sessions.delete(key); changed = true; }
      }
      return changed;
    }
  };
  const service = createAuthService({
    sessionStore,
    createToken: () => "session-token-created-for-expiry-check",
    now: () => currentTime,
    persistSessions: async () => { persistCalls += 1; }
  });
  const token = await service.createSession();
  currentTime = 1100;
  assert.equal(await service.pruneExpiredSessions(), true);
  assert.equal(service.isAuthenticated(token), false);
  assert.equal(sessions.size, 0);
  assert.equal(persistCalls, 2);
  assert.equal(await service.pruneExpiredSessions(), false);
  assert.equal(persistCalls, 2);
});

test("restores all sessions when expiry cleanup persistence fails", async () => {
  let currentTime = 100;
  let shouldFail = false;
  const sessions = new Map();
  const sessionStore = {
    sessions,
    hasValidToken(token, at) {
      const createdAt = sessions.get(hashSessionToken(token));
      return Number.isSafeInteger(createdAt) && at >= createdAt && at - createdAt < 1000;
    },
    pruneExpired(at) {
      let changed = false;
      for (const [key, createdAt] of sessions) {
        if (createdAt <= at - 1000) { sessions.delete(key); changed = true; }
      }
      return changed;
    }
  };
  const service = createAuthService({
    sessionStore,
    createToken: () => "session-token-for-cleanup-rollback-test",
    now: () => currentTime,
    persistSessions: async () => { if (shouldFail) throw new Error("disk unavailable"); }
  });
  const token = await service.createSession();
  const key = hashSessionToken(token);
  currentTime = 1100;
  shouldFail = true;
  await assert.rejects(service.pruneExpiredSessions(), /disk unavailable/);
  assert.equal(sessions.get(key), 100);
});


test("enforces the active-session ceiling by revoking the oldest session", async () => {
  let currentTime = 100;
  let tokenCount = 0;
  const sessions = new Map();
  const sessionStore = {
    sessions,
    hasValidToken(token, at = currentTime) {
      const createdAt = sessions.get(hashSessionToken(token));
      return Number.isSafeInteger(createdAt) && at >= createdAt && at - createdAt < 1000;
    },
    pruneExpired(at = currentTime) {
      let changed = false;
      for (const [key, createdAt] of sessions) {
        if (createdAt <= at - 1000) { sessions.delete(key); changed = true; }
      }
      return changed;
    }
  };
  const service = createAuthService({
    sessionStore,
    persistSessions: async () => {},
    createToken: () => `session-token-number-${++tokenCount}-with-sufficient-length`,
    now: () => currentTime,
    maxSessions: 2
  });

  const first = await service.createSession();
  currentTime += 1;
  const second = await service.createSession();
  currentTime += 1;
  const third = await service.createSession();

  assert.equal(service.isAuthenticated(first), false);
  assert.equal(service.isAuthenticated(second), true);
  assert.equal(service.isAuthenticated(third), true);
  assert.equal(sessions.size, 2);
});

test("restores sessions evicted by the active-session ceiling when persistence fails", async () => {
  let currentTime = 100;
  let tokenCount = 0;
  let shouldFail = false;
  const sessions = new Map();
  const sessionStore = {
    sessions,
    hasValidToken(token, at = currentTime) {
      const createdAt = sessions.get(hashSessionToken(token));
      return Number.isSafeInteger(createdAt) && at >= createdAt && at - createdAt < 1000;
    },
    pruneExpired() { return false; }
  };
  const service = createAuthService({
    sessionStore,
    persistSessions: async () => { if (shouldFail) throw new Error("disk unavailable"); },
    createToken: () => `rollback-session-token-${++tokenCount}-sufficient-length`,
    now: () => currentTime,
    maxSessions: 1
  });
  const original = await service.createSession();
  currentTime += 1;
  shouldFail = true;
  await assert.rejects(service.createSession(), /disk unavailable/);
  assert.equal(service.isAuthenticated(original), true);
  assert.equal(sessions.size, 1);
});

test("rejects invalid active-session limits", () => {
  const h = fixture();
  assert.throws(() => createAuthService({
    sessionStore: { sessions: new Map(), hasValidToken() {}, pruneExpired() {} },
    persistSessions: async () => {},
    createToken: () => "valid-session-token-with-more-than-32-chars",
    maxSessions: 0
  }), /session store, persistence/);
});


test("revokes every active session and persists once", async () => {
  let tokenCount = 0;
  const sessions = new Map();
  const service = createAuthService({
    sessionStore: {
      sessions,
      hasValidToken(token, at = 100) {
        const createdAt = sessions.get(hashSessionToken(token));
        return Number.isSafeInteger(createdAt) && at >= createdAt && at - createdAt < 1000;
      },
      pruneExpired() { return false; }
    },
    persistSessions: async () => {},
    createToken: () => `bulk-revoke-session-${++tokenCount}-long-enough`,
    now: () => 100
  });
  const first = await service.createSession();
  const second = await service.createSession();
  assert.equal(await service.revokeAllSessions(), 2);
  assert.equal(service.isAuthenticated(first), false);
  assert.equal(service.isAuthenticated(second), false);
  assert.equal(sessions.size, 0);
  assert.equal(await service.revokeAllSessions(), 0);
});

test("restores all sessions when bulk revocation persistence fails", async () => {
  let tokenCount = 0;
  let shouldFail = false;
  const sessions = new Map();
  const service = createAuthService({
    sessionStore: {
      sessions,
      hasValidToken(token, at = 100) {
        const createdAt = sessions.get(hashSessionToken(token));
        return Number.isSafeInteger(createdAt) && at >= createdAt && at - createdAt < 1000;
      },
      pruneExpired() { return false; }
    },
    persistSessions: async () => { if (shouldFail) throw new Error("disk unavailable"); },
    createToken: () => `bulk-rollback-session-${++tokenCount}-long-enough`,
    now: () => 100
  });
  const token = await service.createSession();
  shouldFail = true;
  await assert.rejects(service.revokeAllSessions(), /disk unavailable/);
  assert.equal(service.isAuthenticated(token), true);
  assert.equal(sessions.size, 1);
});


test("lists sessions with opaque public identifiers and revokes only the selected session", async () => {
  let tokenCount = 0;
  let currentTime = 500;
  const sessions = new Map();
  const service = createAuthService({
    sessionStore: {
      sessions,
      hasValidToken(token, at = currentTime) {
        const createdAt = sessions.get(hashSessionToken(token));
        return Number.isSafeInteger(createdAt) && at >= createdAt && at - createdAt < 1000;
      },
      pruneExpired() { return false; }
    },
    persistSessions: async () => {},
    createToken: () => `opaque-session-token-${++tokenCount}-long-enough`,
    now: () => currentTime
  });
  const first = await service.createSession();
  currentTime += 1;
  const second = await service.createSession();
  const listed = service.listSessions(second);
  assert.equal(listed.length, 2);
  assert.equal(listed.filter((item) => item.current).length, 1);
  assert.equal(listed.find((item) => item.current).createdAt, currentTime);
  assert.ok(listed.every((item) => /^[0-9a-f-]{36}$/i.test(item.id)));
  assert.ok(listed.every((item) => !JSON.stringify(item).includes(first) && !JSON.stringify(item).includes(second)));
  assert.equal(await service.revokeSessionById(listed.find((item) => !item.current).id), true);
  assert.equal(service.isAuthenticated(first), false);
  assert.equal(service.isAuthenticated(second), true);
  assert.equal(service.listSessions(second).length, 1);
});

test("restores a selected session when individual revocation persistence fails", async () => {
  let shouldFail = false;
  const sessions = new Map();
  const service = createAuthService({
    sessionStore: {
      sessions,
      hasValidToken(token, at = 100) {
        const createdAt = sessions.get(hashSessionToken(token));
        return Number.isSafeInteger(createdAt) && at >= createdAt && at - createdAt < 1000;
      },
      pruneExpired() { return false; }
    },
    persistSessions: async () => { if (shouldFail) throw new Error("disk unavailable"); },
    createToken: () => "individual-revoke-session-token-long-enough",
    now: () => 100
  });
  await service.createSession();
  const [session] = service.listSessions();
  shouldFail = true;
  await assert.rejects(service.revokeSessionById(session.id), /disk unavailable/);
  assert.equal(service.listSessions().length, 1);
});


test("drops public identifiers for sessions evicted by the active-session ceiling", async () => {
  let tokenCount = 0;
  let timestamp = 100;
  const sessions = new Map();
  const service = createAuthService({
    sessionStore: {
      sessions,
      hasValidToken(token, at = timestamp) {
        const createdAt = sessions.get(hashSessionToken(token));
        return Number.isSafeInteger(createdAt) && at >= createdAt && at - createdAt < 1000;
      },
      pruneExpired() { return false; }
    },
    persistSessions: async () => {},
    createToken: () => `session-ceiling-token-${String(++tokenCount).padStart(20, "0")}`,
    now: () => timestamp,
    maxSessions: 1
  });
  const firstToken = await service.createSession();
  const [firstSession] = service.listSessions();
  timestamp += 1;
  const secondToken = await service.createSession();
  assert.equal(service.isAuthenticated(firstToken), false);
  assert.equal(service.isAuthenticated(secondToken), true);
  assert.equal(service.listSessions().length, 1);
  assert.equal(await service.revokeSessionById(firstSession.id), false);
});

function scopedFixture() {
  const sessions = new Map();
  let persisted = 0;
  const createdAt = (value) => (typeof value === "number" ? value : value?.createdAt);
  const sessionStore = {
    sessions,
    hasValidToken(token, at = 100) {
      const value = sessions.get(hashSessionToken(token));
      const created = createdAt(value);
      return Number.isSafeInteger(created) && at >= created && at - created < 1000;
    },
    pruneExpired(at = 100) {
      let changed = false;
      for (const [key, value] of sessions) {
        if (createdAt(value) <= at - 1000) { sessions.delete(key); changed = true; }
      }
      return changed;
    }
  };
  let tokenCount = 0;
  const service = createAuthService({
    sessionStore,
    persistSessions: async () => { persisted += 1; },
    createToken: () => `scoped-session-token-${++tokenCount}-long-enough`,
    now: () => 100
  });
  return { service, sessions, get persisted() { return persisted; } };
}

test("stores the owning user and role on new sessions", async () => {
  const h = scopedFixture();
  const token = await h.service.createSession({ userId: "owner-1", role: "admin" });
  assert.deepEqual(h.sessions.get(hashSessionToken(token)), { userId: "owner-1", role: "admin", createdAt: 100 });
  assert.deepEqual(h.service.getSession(token), { userId: "owner-1", role: "admin", createdAt: 100, legacy: false });
  const [listed] = h.service.listSessions(token);
  assert.equal(listed.userId, "owner-1");
  assert.equal(listed.role, "admin");
  assert.equal(listed.current, true);
});

test("rejects sessions without a valid owner or role", async () => {
  const h = scopedFixture();
  await assert.rejects(() => h.service.createSession({ userId: "", role: "editor" }), /valid user ID/);
  await assert.rejects(() => h.service.createSession({ userId: "user-1", role: "owner" }), /active owner role/);
  await assert.rejects(() => h.service.createSession({ userId: "user-1", role: "editor" }), /active owner role/);
  await assert.rejects(() => h.service.createSession({ userId: "user-1", role: "member" }), /active owner role/);
  await assert.rejects(() => h.service.createSession("user-1"), /must be an object/);
  assert.equal(h.sessions.size, 0);
});

test("resolves legacy numeric sessions as legacy admin sessions", async () => {
  const h = scopedFixture();
  const token = "legacy-session-token-with-enough-characters";
  h.sessions.set(hashSessionToken(token), 90);
  assert.deepEqual(h.service.getSession(token), { userId: null, role: "admin", createdAt: 90, legacy: true });
  assert.equal(h.service.listSessions(token)[0].userId, null);
});

test("revokes only the sessions owned by one user", async () => {
  const h = scopedFixture();
  const first = await h.service.createSession({ userId: "user-1", role: "member" });
  const second = await h.service.createSession({ userId: "user-2", role: "member" });
  const third = await h.service.createSession({ userId: "user-1", role: "admin" });
  assert.equal(await h.service.revokeSessionsForUser("user-1"), 2);
  assert.equal(h.service.isAuthenticated(first), false);
  assert.equal(h.service.isAuthenticated(third), false);
  assert.equal(h.service.isAuthenticated(second), true);
  assert.equal(await h.service.revokeSessionsForUser("user-1"), 0);
});

test("restores user sessions when bulk user revocation cannot persist", async () => {
  const sessions = new Map();
  let fail = false;
  let tokenCount = 0;
  const store = {
    sessions,
    hasValidToken(token, at = 100) {
      const value = sessions.get(hashSessionToken(token));
      const created = typeof value === "number" ? value : value.createdAt;
      return Number.isSafeInteger(created) && at >= created && at - created < 1000;
    },
    pruneExpired() { return false; }
  };
  const service = createAuthService({
    sessionStore: store,
    persistSessions: async () => { if (fail) throw new Error("disk unavailable"); },
    createToken: () => `revoke-user-session-${++tokenCount}-long-enough`,
    now: () => 100
  });
  const token = await service.createSession({ userId: "user-1", role: "member" });
  fail = true;
  await assert.rejects(() => service.revokeSessionsForUser("user-1"), /disk unavailable/);
  assert.equal(service.isAuthenticated(token), true);
  assert.equal(sessions.size, 1);
});

test("revokes legacy and non-owner sessions while preserving the active owner", async () => {
  const h = scopedFixture();
  const owner = await h.service.createSession({ userId: "owner-1", role: "admin" });
  const otherAdmin = await h.service.createSession({ userId: "admin-2", role: "admin" });
  const editor = "legacy-editor-session-token-with-enough-characters";
  const legacy = "legacy-numeric-session-token-with-enough-characters";
  h.sessions.set(hashSessionToken(editor), { userId: "editor-1", role: "editor", createdAt: 100 });
  h.sessions.set(hashSessionToken(legacy), 90);

  assert.equal(await h.service.revokeSessionsExceptUser("owner-1"), 3);
  assert.equal(h.service.isAuthenticated(owner), true);
  assert.equal(h.service.isAuthenticated(otherAdmin), false);
  assert.equal(h.service.isAuthenticated(editor), false);
  assert.equal(h.service.isAuthenticated(legacy), false);
  assert.equal(h.service.listSessions(owner).length, 1);
});

test("restores every session when owner-session cleanup persistence fails", async () => {
  const sessions = new Map();
  let fail = false;
  let tokenCount = 0;
  const service = createAuthService({
    sessionStore: {
      sessions,
      hasValidToken(token, at = 100) {
        const value = sessions.get(hashSessionToken(token));
        const created = typeof value === "number" ? value : value?.createdAt;
        return Number.isSafeInteger(created) && at >= created && at - created < 1000;
      },
      pruneExpired() { return false; }
    },
    persistSessions: async () => { if (fail) throw new Error("disk unavailable"); },
    createToken: () => `owner-cleanup-session-${++tokenCount}-long-enough`,
    now: () => 100
  });
  const owner = await service.createSession({ userId: "owner-1", role: "admin" });
  const editor = "legacy-editor-session-for-cleanup-rollback-test";
  sessions.set(hashSessionToken(editor), { userId: "editor-1", role: "editor", createdAt: 100 });
  fail = true;
  await assert.rejects(() => service.revokeSessionsExceptUser("owner-1"), /disk unavailable/);
  assert.equal(service.isAuthenticated(owner), true);
  assert.equal(service.isAuthenticated(editor), true);
  assert.equal(sessions.size, 2);
});
