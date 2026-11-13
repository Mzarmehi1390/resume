import { capabilitiesFor } from "../src/domain/roles.js";
import test from "node:test";
import assert from "node:assert/strict";
import { handleAdminAuthRoute } from "../src/http/routes/admin-auth-routes.js";
import { hashSessionToken } from "../src/infrastructure/security/session-tokens.js";
import { createAuthService } from "../src/application/auth-service.js";
import { createRateLimitService } from "../src/application/rate-limit-service.js";
import { SESSION_TTL_MS, SESSION_COOKIE_MAX_AGE_SECONDS } from "../src/infrastructure/security/session-policy.js";

const ADMIN = { id: "admin-1", name: "Admin", email: "admin@example.com", role: "admin", status: "active" };
const EDITOR = { id: "editor-1", name: "Editor", email: "editor@example.com", role: "editor", status: "active" };
const MEMBER = { id: "member-1", name: "Member", email: "member@example.com", role: "member", status: "active" };
const KNOWN_USERS = [ADMIN, EDITOR, MEMBER];

function harness(overrides = {}) {
  const calls = [];
  const auditEvents = [];
  const headers = {};
  const sessions = new Map();
  const loginRateLimiter = createRateLimitService({ windowMs: 60_000 });
  let persistCount = 0;
  let tokenCount = 0;
  const createdAtOf = (value) => (typeof value === "number" ? value : value?.createdAt);
  const sessionStore = {
    sessions,
    hasValidToken(token, at = Date.now()) {
      const value = sessions.get(hashSessionToken(token));
      const createdAt = createdAtOf(value);
      return Number.isSafeInteger(createdAt) && at >= createdAt && at - createdAt < SESSION_TTL_MS;
    },
    pruneExpired(at = Date.now()) {
      let changed = false;
      for (const [key, value] of sessions) {
        if (createdAtOf(value) <= at - SESSION_TTL_MS) { sessions.delete(key); changed = true; }
      }
      return changed;
    }
  };
  const userService = overrides.userService ?? {
    async authenticate({ email, password }) {
      const user = KNOWN_USERS.find((entry) => entry.email === String(email).toLowerCase());
      if (!user || password !== "correct-password") return { ok: false, reason: "INVALID_CREDENTIALS" };
      return { ok: true, user, role: user.role };
    },
    getById(id) { return KNOWN_USERS.find((entry) => entry.id === id) ?? null; }
  };
  const dependencies = {
    sendJson(_res, status, body) { calls.push({ status, body }); },
    readBody: async () => ({ email: "admin@example.com", password: "correct-password" }),
    jsonRequestAllowed: () => true,
    originAllowed: () => true,
    clientAddress: () => "127.0.0.1",
    cookies: () => ({}),
    audit: (_req, action) => auditEvents.push(action),
    loginRateLimiter,
    maxLoginAttempts: 2,
    isProduction: false,
    sessionCookieName: "admin_session",
    log() {},
    userService,
    ownerEmail: ADMIN.email,
    ...overrides
  };
  dependencies.authService = overrides.authService || createAuthService({
    sessionStore,
    persistSessions: overrides.persistSessions || (async () => { persistCount += 1; }),
    createToken: overrides.createToken || (() => `session-token-${++tokenCount}-long-enough-for-pattern`)
  });
  const response = { setHeader(name, value) { headers[name] = value; } };
  return {
    calls, auditEvents, headers, response, sessions, loginRateLimiter, dependencies,
    get persistCount() { return persistCount; }
  };
}

const loginUrl = new URL("http://localhost/api/admin/login");
const logoutUrl = new URL("http://localhost/api/admin/logout");
const logoutAllUrl = new URL("http://localhost/api/admin/logout-all");
const meUrl = new URL("http://localhost/api/admin/me");

test("rejects a stale owner session after the persisted owner is no longer an active admin", async () => {
  const changedOwner = { ...ADMIN, role: "editor" };
  const h = harness({
    userService: {
      async authenticate() { return { ok: true, user: ADMIN, role: "admin" }; },
      getById(id) { return id === ADMIN.id ? changedOwner : null; }
    }
  });
  const token = await h.dependencies.authService.createSession({ userId: ADMIN.id, role: "admin" });
  h.dependencies.cookies = () => ({ admin_session: token });
  await handleAdminAuthRoute({ method: "GET" }, h.response, meUrl, h.dependencies);
  assert.equal(h.calls[0].status, 401);
});

test("rejects an owner session when the persisted owner account is disabled", async () => {
  const disabledOwner = { ...ADMIN, status: "disabled" };
  const h = harness({
    userService: {
      async authenticate() { return { ok: true, user: ADMIN, role: "admin" }; },
      getById(id) { return id === ADMIN.id ? disabledOwner : null; }
    }
  });
  const token = await h.dependencies.authService.createSession({ userId: ADMIN.id, role: "admin" });
  h.dependencies.cookies = () => ({ admin_session: token });
  await handleAdminAuthRoute({ method: "GET" }, h.response, meUrl, h.dependencies);
  assert.equal(h.calls[0].status, 401);
});


test("session cookie and server use the same whole-second lifetime", () => {
  assert.equal(SESSION_COOKIE_MAX_AGE_SECONDS, SESSION_TTL_MS / 1000);
});

test("ignores routes outside admin authentication", async () => {
  const h = harness();
  assert.equal(await handleAdminAuthRoute({ method: "GET" }, {}, new URL("http://localhost/api/profile"), h.dependencies), false);
  assert.deepEqual(h.calls, []);
});

test("rejects login content type before reading credentials", async () => {
  let read = false;
  const h = harness({ jsonRequestAllowed: () => false, readBody: async () => { read = true; return {}; } });
  assert.equal(await handleAdminAuthRoute({ method: "POST" }, h.response, loginUrl, h.dependencies), true);
  assert.equal(h.calls[0].status, 415);
  assert.equal(read, false);
});

test("records failed login attempts and enforces the attempt limit", async () => {
  const h = harness({ readBody: async () => ({ email: "admin@example.com", password: "wrong" }) });
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await handleAdminAuthRoute({ method: "POST" }, h.response, loginUrl, h.dependencies);
  }
  assert.deepEqual(h.calls.map((call) => call.status), [401, 401, 429]);
  assert.deepEqual(h.auditEvents, ["auth.login.failed", "auth.login.failed", "auth.login.rate_limited"]);
});

test("enforces the per-account login limit across different client addresses", async () => {
  let address = 0;
  const h = harness({
    readBody: async () => ({ email: "admin@example.com", password: "wrong" }),
    clientAddress: () => `192.0.2.${++address}`
  });
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await handleAdminAuthRoute({ method: "POST" }, h.response, loginUrl, h.dependencies);
  }
  assert.deepEqual(h.calls.map((call) => call.status), [401, 401, 429]);
  assert.equal(h.loginRateLimiter.count("email:admin@example.com"), 2);
  assert.deepEqual(h.auditEvents, [
    "auth.login.failed",
    "auth.login.failed",
    "auth.login.rate_limited"
  ]);
});

test("authenticates the owner with an explicit email and password", async () => {
  const h = harness({ isProduction: true, sessionCookieName: "__Host-admin_session" });
  await handleAdminAuthRoute({ method: "POST", requestId: "request-1" }, h.response, loginUrl, h.dependencies);
  assert.equal(h.calls[0].status, 200);
  const [token] = [...h.sessions.keys()];
  assert.match(token, /^[0-9a-f]{64}$/, "session keys must be hashes");
  const record = h.sessions.get(token);
  assert.equal(record.userId, "admin-1");
  assert.equal(record.role, "admin");
  assert.match(h.headers["Set-Cookie"], new RegExp(`Max-Age=${SESSION_COOKIE_MAX_AGE_SECONDS}; Secure`));
  assert.equal(h.persistCount, 1);
  assert.deepEqual(h.auditEvents, ["auth.login.succeeded"]);
});

test("authenticates the owner by password when the optional email is omitted", async () => {
  const h = harness({ readBody: async () => ({ password: "correct-password" }) });
  await handleAdminAuthRoute({ method: "POST" }, h.response, loginUrl, h.dependencies);
  assert.equal(h.calls[0].status, 200);
  const [token] = [...h.sessions.keys()];
  assert.equal(h.sessions.get(token).userId, "admin-1");
  assert.deepEqual(h.auditEvents, ["auth.login.succeeded"]);
});

test("rejects an editor account from the single-owner admin login", async () => {
  const h = harness({ readBody: async () => ({ email: "EDITOR@example.com", password: "correct-password" }) });
  await handleAdminAuthRoute({ method: "POST" }, h.response, loginUrl, h.dependencies);
  assert.equal(h.calls[0].status, 403);
  assert.equal(h.sessions.size, 0);
  assert.deepEqual(h.auditEvents, ["auth.login.denied_role"]);
});

test("refuses a legacy member account in the owner login endpoint", async () => {
  const h = harness({ readBody: async () => ({ email: "member@example.com", password: "correct-password" }) });
  await handleAdminAuthRoute({ method: "POST" }, h.response, loginUrl, h.dependencies);
  assert.equal(h.calls[0].status, 403);
  assert.equal(h.sessions.size, 0);
  assert.deepEqual(h.auditEvents, ["auth.login.denied_role"]);
});

test("rolls back a session when persistence fails", async () => {
  const h = harness({ persistSessions: async () => { throw new Error("disk unavailable"); } });
  await handleAdminAuthRoute({ method: "POST", requestId: "request-1" }, h.response, loginUrl, h.dependencies);
  assert.equal(h.calls[0].status, 503);
  assert.equal(h.sessions.size, 0);
});

test("logout revokes the hashed session and expires the cookie", async () => {
  const h = harness();
  const token = await h.dependencies.authService.createSession({ userId: "admin-1", role: "admin" });
  h.dependencies.cookies = () => ({ admin_session: token });
  h.sessions.set(hashSessionToken("another-session-token-long-enough-here"), Date.now());
  await handleAdminAuthRoute({ method: "POST" }, h.response, logoutUrl, h.dependencies);
  assert.equal(h.calls[0].status, 200);
  assert.equal(h.sessions.has(hashSessionToken(token)), false);
  assert.equal(h.sessions.size, 1);
  assert.match(h.headers["Set-Cookie"], /Max-Age=0$/);
  assert.deepEqual(h.auditEvents, ["auth.logout.succeeded"]);
});

test("production logout expires the host-prefixed session cookie", async () => {
  const token = "11111111-2222-4333-8444-555555555555";
  const h = harness({
    isProduction: true,
    sessionCookieName: "__Host-admin_session",
    cookies: () => ({ "__Host-admin_session": token })
  });
  h.sessions.set(hashSessionToken(token), Date.now());
  await handleAdminAuthRoute({ method: "POST" }, h.response, logoutUrl, h.dependencies);
  assert.equal(h.calls[0].status, 200);
  assert.equal(h.sessions.size, 0);
  assert.match(h.headers["Set-Cookie"], /^__Host-admin_session=; HttpOnly; SameSite=Strict; Path=\/; Max-Age=0; Secure$/);
});

test("logout rejects an untrusted origin without revoking the session", async () => {
  const token = "11111111-2222-4333-8444-555555555555";
  const h = harness({ cookies: () => ({ admin_session: token }), originAllowed: () => false });
  h.sessions.set(hashSessionToken(token), Date.now());
  await handleAdminAuthRoute({ method: "POST" }, h.response, logoutUrl, h.dependencies);
  assert.equal(h.calls[0].status, 403);
  assert.equal(h.sessions.size, 1);
});

test("rejects a cross-origin login before reading credentials", async () => {
  let read = false;
  const h = harness({ originAllowed: () => false, readBody: async () => { read = true; return {}; } });
  await handleAdminAuthRoute({ method: "POST" }, h.response, loginUrl, h.dependencies);
  assert.equal(h.calls[0].status, 403);
  assert.equal(read, false);
});

test("reports logout persistence failures without claiming success", async () => {
  const token = "11111111-2222-4333-8444-555555555555";
  const h = harness({
    cookies: () => ({ admin_session: token }),
    persistSessions: async () => { throw new Error("disk unavailable"); }
  });
  h.sessions.set(hashSessionToken(token), { userId: "admin-1", role: "admin", createdAt: Date.now() });
  await handleAdminAuthRoute({ method: "POST", requestId: "request-2" }, h.response, logoutUrl, h.dependencies);
  assert.equal(h.calls[0].status, 503);
  assert.equal(h.headers["Set-Cookie"], undefined);
});

test("reserves attempts before awaiting body parsing under concurrent login requests", async () => {
  let releaseBody;
  const bodyGate = new Promise((resolve) => { releaseBody = resolve; });
  const h = harness({ readBody: async () => { await bodyGate; return { email: "admin@example.com", password: "wrong" }; } });
  const first = handleAdminAuthRoute({ method: "POST" }, h.response, loginUrl, h.dependencies);
  const second = handleAdminAuthRoute({ method: "POST" }, h.response, loginUrl, h.dependencies);
  const third = await handleAdminAuthRoute({ method: "POST" }, h.response, loginUrl, h.dependencies);
  assert.equal(third, true);
  assert.equal(h.calls[0].status, 429);
  releaseBody();
  await Promise.all([first, second]);
  assert.deepEqual(h.calls.map((call) => call.status).sort(), [401, 401, 429]);
  assert.equal(h.loginRateLimiter.count("127.0.0.1"), 2);
});

test("malformed login bodies still consume a reserved attempt", async () => {
  const h = harness({ readBody: async () => { throw new Error("body_too_large"); } });
  await handleAdminAuthRoute({ method: "POST" }, h.response, loginUrl, h.dependencies);
  assert.equal(h.calls[0].status, 413);
  assert.equal(h.loginRateLimiter.count("127.0.0.1"), 1);
});

test("failed session persistence does not clear the reserved login attempt", async () => {
  const h = harness({ persistSessions: async () => { throw new Error("disk unavailable"); } });
  await handleAdminAuthRoute({ method: "POST", requestId: "request-1" }, h.response, loginUrl, h.dependencies);
  assert.equal(h.calls[0].status, 503);
  assert.equal(h.loginRateLimiter.count("127.0.0.1"), 1);
});

test("returns the authenticated administrator identity and capabilities", async () => {
  const h = harness();
  const token = await h.dependencies.authService.createSession({ userId: "admin-1", role: "admin" });
  h.dependencies.cookies = () => ({ admin_session: token });
  await handleAdminAuthRoute({ method: "GET" }, h.response, new URL("http://localhost/api/admin/me"), h.dependencies);
  assert.equal(h.calls[0].status, 200);
  assert.equal(h.calls[0].body.user.email, "admin@example.com");
  assert.equal(h.calls[0].body.role, "admin");
  assert.deepEqual(h.calls[0].body.capabilities, capabilitiesFor("admin"));
  assert.equal(h.calls[0].body.legacy, false);
});

test("changes the owner password, revokes every session, and expires the cookie", async () => {
  const h = harness({ readBody: async () => ({
    currentPassword: "correct-current-password",
    newPassword: "a-new-owner-password"
  }) });
  const token = await h.dependencies.authService.createSession({ userId: ADMIN.id, role: "admin" });
  h.dependencies.cookies = () => ({ admin_session: token });
  h.dependencies.userService.changePassword = async ({ userId, currentPassword, newPassword }) => {
    assert.equal(userId, ADMIN.id);
    assert.equal(currentPassword, "correct-current-password");
    assert.equal(newPassword, "a-new-owner-password");
    await h.dependencies.authService.revokeAllSessions();
    return { ok: true, user: ADMIN };
  };
  await handleAdminAuthRoute({ method: "POST" }, h.response, new URL("http://localhost/api/admin/password"), h.dependencies);
  assert.equal(h.calls[0].status, 200);
  assert.equal(h.sessions.size, 0);
  assert.match(h.headers["Set-Cookie"], /Max-Age=0$/);
  assert.deepEqual(h.auditEvents, ["auth.password_change.succeeded"]);
});

test("does not revoke the owner session when the current password is incorrect", async () => {
  const h = harness({ readBody: async () => ({ currentPassword: "wrong", newPassword: "a-new-owner-password" }) });
  const token = await h.dependencies.authService.createSession({ userId: ADMIN.id, role: "admin" });
  h.dependencies.cookies = () => ({ admin_session: token });
  h.dependencies.userService.changePassword = async () => ({ ok: false, reason: "INVALID_CREDENTIALS" });
  await handleAdminAuthRoute({ method: "POST" }, h.response, new URL("http://localhost/api/admin/password"), h.dependencies);
  assert.equal(h.calls[0].status, 403);
  assert.equal(h.dependencies.authService.isAuthenticated(token), true);
  assert.equal(h.headers["Set-Cookie"], undefined);
  assert.deepEqual(h.auditEvents, ["auth.password_change.failed"]);
});

test("logout-all revokes every remaining session and expires the owner cookie", async () => {
  const h = harness();
  const first = await h.dependencies.authService.createSession({ userId: "admin-1", role: "admin" });
  const second = await h.dependencies.authService.createSession({ userId: "admin-1", role: "admin" });
  const other = "legacy-editor-session-token-with-enough-characters";
  h.sessions.set(hashSessionToken(other), { userId: "editor-1", role: "editor", createdAt: Date.now() });
  h.dependencies.cookies = () => ({ admin_session: first });
  await handleAdminAuthRoute({ method: "POST" }, h.response, logoutAllUrl, h.dependencies);
  assert.equal(h.calls[0].status, 200);
  assert.equal(h.calls[0].body.revokedSessions, 3);
  assert.equal(h.dependencies.authService.isAuthenticated(first), false);
  assert.equal(h.dependencies.authService.isAuthenticated(second), false);
  assert.equal(h.dependencies.authService.isAuthenticated(other), false);
  assert.match(h.headers["Set-Cookie"], /Max-Age=0$/);
  assert.deepEqual(h.auditEvents, ["auth.logout_all.succeeded"]);
});

test("logout-all requires a valid session and trusted origin", async () => {
  const unauthenticated = harness();
  await handleAdminAuthRoute({ method: "POST" }, unauthenticated.response, logoutAllUrl, unauthenticated.dependencies);
  assert.equal(unauthenticated.calls[0].status, 401);

  const token = "11111111-2222-4333-8444-555555555555";
  const untrusted = harness({ cookies: () => ({ admin_session: token }), originAllowed: () => false });
  untrusted.sessions.set(hashSessionToken(token), Date.now());
  await handleAdminAuthRoute({ method: "POST" }, untrusted.response, logoutAllUrl, untrusted.dependencies);
  assert.equal(untrusted.calls[0].status, 403);
  assert.equal(untrusted.sessions.size, 1);
});

test("logout-all reports persistence failure without expiring the cookie", async () => {
  const token = "11111111-2222-4333-8444-555555555555";
  const h = harness({ persistSessions: async () => { throw new Error("disk unavailable"); } });
  h.sessions.set(hashSessionToken(token), { userId: "admin-1", role: "admin", createdAt: Date.now() });
  h.dependencies.cookies = () => ({ admin_session: token });
  await handleAdminAuthRoute({ method: "POST" }, h.response, logoutAllUrl, h.dependencies);
  assert.equal(h.calls[0].status, 503);
  assert.equal(h.sessions.size, 1);
  assert.equal(h.headers["Set-Cookie"], undefined);
});

test("lists active sessions and selectively revokes one", async () => {
  const h = harness();
  const token = await h.dependencies.authService.createSession({ userId: "admin-1", role: "admin" });
  h.dependencies.cookies = () => ({ admin_session: token });
  await handleAdminAuthRoute({ method: "GET" }, h.response, new URL("http://localhost/api/admin/sessions"), h.dependencies);
  assert.equal(h.calls[0].status, 200);
  const listed = h.calls[0].body.items;
  assert.equal(listed.length, 1);
  assert.equal(listed[0].current, true);
  assert.equal(listed[0].userId, "admin-1");
  assert.match(listed[0].id, /^[0-9a-f-]{36}$/i);
  assert.equal(JSON.stringify(listed).includes(token), false);

  await handleAdminAuthRoute({ method: "DELETE" }, h.response, new URL(`http://localhost/api/admin/sessions/${listed[0].id}`), h.dependencies);
  assert.equal(h.calls[1].status, 200);
  assert.equal(h.sessions.size, 0);
  assert.match(h.headers["Set-Cookie"], /Max-Age=0$/);
  assert.deepEqual(h.auditEvents, ["auth.session_revoked"]);
});

test("rejects editor sessions from the owner-only admin session API", async () => {
  const h = harness();
  const editorToken = "legacy-editor-session-token-with-enough-characters";
  h.sessions.set(hashSessionToken(editorToken), { userId: "editor-1", role: "editor", createdAt: Date.now() });
  h.dependencies.cookies = () => ({ admin_session: editorToken });
  await handleAdminAuthRoute({ method: "GET" }, h.response, new URL("http://localhost/api/admin/sessions"), h.dependencies);
  assert.equal(h.calls[0].status, 401);
  assert.equal(h.dependencies.authService.isAuthenticated(editorToken), true);
});

test("selective session revocation rejects untrusted origins", async () => {
  const h = harness({ originAllowed: () => false });
  const token = await h.dependencies.authService.createSession({ userId: "admin-1", role: "admin" });
  h.dependencies.cookies = () => ({ admin_session: token });
  const [session] = h.dependencies.authService.listSessions(token);
  await handleAdminAuthRoute({ method: "DELETE" }, h.response, new URL(`http://localhost/api/admin/sessions/${session.id}`), h.dependencies);
  assert.equal(h.calls[0].status, 403);
  assert.equal(h.sessions.size, 1);
});


test("rejects non-object password-change JSON bodies as client errors", async () => {
  for (const body of [null, [], "invalid", 42]) {
    let changePasswordCalled = false;
    const h = harness({ readBody: async () => body });
    const token = await h.dependencies.authService.createSession({ userId: ADMIN.id, role: "admin" });
    h.dependencies.cookies = () => ({ admin_session: token });
    h.dependencies.userService.changePassword = async () => {
      changePasswordCalled = true;
      return { ok: true, user: ADMIN };
    };

    await handleAdminAuthRoute(
      { method: "POST" },
      h.response,
      new URL("http://localhost/api/admin/password"),
      h.dependencies
    );

    assert.equal(h.calls[0].status, 400, `body ${String(body)} should be rejected as invalid input`);
    assert.equal(changePasswordCalled, false);
    assert.equal(h.headers["Set-Cookie"], undefined);
  }
});

test("rejects non-object login JSON bodies without authenticating", async () => {
  for (const body of [null, [], "invalid", 42]) {
    let authenticateCalled = false;
    const h = harness({
      readBody: async () => body,
      userService: {
        async authenticate() {
          authenticateCalled = true;
          return { ok: true, user: ADMIN, role: "admin" };
        },
        getById(id) { return id === ADMIN.id ? ADMIN : null; }
      }
    });

    await handleAdminAuthRoute({ method: "POST" }, h.response, loginUrl, h.dependencies);

    assert.equal(h.calls[0].status, 400);
    assert.equal(authenticateCalled, false);
    assert.equal(h.sessions.size, 0);
  }
});


test("returns client errors for malformed password-change JSON", async () => {
  for (const message of ["invalid_json", "invalid_content_length"]) {
    let changePasswordCalled = false;
    const h = harness({ readBody: async () => { throw new Error(message); } });
    const token = await h.dependencies.authService.createSession({ userId: ADMIN.id, role: "admin" });
    h.dependencies.cookies = () => ({ admin_session: token });
    h.dependencies.userService.changePassword = async () => {
      changePasswordCalled = true;
      return { ok: true, user: ADMIN };
    };

    await handleAdminAuthRoute(
      { method: "POST" },
      h.response,
      new URL("http://localhost/api/admin/password"),
      h.dependencies
    );

    assert.equal(h.calls[0].status, 400);
    assert.equal(changePasswordCalled, false);
    assert.equal(h.headers["Set-Cookie"], undefined);
  }
});
