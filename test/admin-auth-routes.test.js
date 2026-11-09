import test from "node:test";
import assert from "node:assert/strict";
import { handleAdminAuthRoute } from "../src/http/routes/admin-auth-routes.js";
import { hashSessionToken } from "../src/infrastructure/security/session-tokens.js";
import { createAuthService } from "../src/application/auth-service.js";
import { createRateLimitService } from "../src/application/rate-limit-service.js";
import { SESSION_TTL_MS, SESSION_COOKIE_MAX_AGE_SECONDS } from "../src/infrastructure/security/session-policy.js";

function harness(overrides = {}) {
  const calls = [];
  const auditEvents = [];
  const headers = {};
  const sessions = new Map();
  const loginRateLimiter = createRateLimitService({ windowMs: 60_000 });
  let persistCount = 0;
  const dependencies = {
    sendJson(_res, status, body) { calls.push({ status, body }); },
    readBody: async () => ({ password: "correct-password" }),
    jsonRequestAllowed: () => true,
    originAllowed: () => true,
    clientAddress: () => "127.0.0.1",
    secureStringEqual: (a, b) => a === b,
    cookies: () => ({}),
    audit: (_req, action) => auditEvents.push(action),
    loginRateLimiter,
    maxLoginAttempts: 2,
    adminPassword: "correct-password",
    persistSessions: async () => { persistCount += 1; },
    createToken: () => "11111111-2222-4333-8444-555555555555",
    isProduction: false,
    sessionCookieName: "admin_session",
    log() {},
    ...overrides
  };
  const sessionStore = {
    sessions,
    hasValidToken(token, at = Date.now()) {
      const createdAt = sessions.get(hashSessionToken(token));
      return Number.isFinite(createdAt) && at >= createdAt && at - createdAt < SESSION_TTL_MS;
    },
    pruneExpired(at = Date.now()) {
      let changed = false;
      for (const [key, createdAt] of sessions) {
        if (createdAt <= at - SESSION_TTL_MS) {
          sessions.delete(key);
          changed = true;
        }
      }
      return changed;
    }
  };
  dependencies.authService = overrides.authService || createAuthService({
    sessionStore,
    persistSessions: dependencies.persistSessions,
    createToken: dependencies.createToken
  });
  const response = { setHeader(name, value) { headers[name] = value; } };
  return { calls, auditEvents, headers, response, sessions, loginRateLimiter, dependencies, get persistCount() { return persistCount; } };
}

const login = new URL("http://localhost/api/admin/login");
const logout = new URL("http://localhost/api/admin/logout");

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
  assert.equal(await handleAdminAuthRoute({ method: "POST" }, h.response, login, h.dependencies), true);
  assert.equal(h.calls[0].status, 415);
  assert.equal(read, false);
});

test("records failed login attempts and enforces the attempt limit", async () => {
  const h = harness({ readBody: async () => ({ password: "wrong" }) });
  await handleAdminAuthRoute({ method: "POST" }, h.response, login, h.dependencies);
  await handleAdminAuthRoute({ method: "POST" }, h.response, login, h.dependencies);
  await handleAdminAuthRoute({ method: "POST" }, h.response, login, h.dependencies);
  assert.deepEqual(h.calls.map((call) => call.status), [401, 401, 429]);
  assert.deepEqual(h.auditEvents, ["auth.login.failed", "auth.login.failed", "auth.login.rate_limited"]);
});

test("stores only a hash of a successful session token and sets secure cookie attributes", async () => {
  const h = harness({ isProduction: true, sessionCookieName: "__Host-admin_session" });
  await handleAdminAuthRoute({ method: "POST", requestId: "request-1" }, h.response, login, h.dependencies);
  const token = "11111111-2222-4333-8444-555555555555";
  assert.equal(h.calls[0].status, 200);
  assert.equal(h.sessions.has(hashSessionToken(token)), true);
  assert.equal(h.sessions.has(token), false);
  assert.ok(h.headers["Set-Cookie"].includes(`Max-Age=${SESSION_COOKIE_MAX_AGE_SECONDS}; Secure`));
  assert.equal(h.persistCount, 1);
  assert.deepEqual(h.auditEvents, ["auth.login.succeeded"]);
});

test("rolls back a session when persistence fails", async () => {
  const h = harness({ persistSessions: async () => { throw new Error("disk unavailable"); } });
  await handleAdminAuthRoute({ method: "POST", requestId: "request-1" }, h.response, login, h.dependencies);
  assert.equal(h.calls[0].status, 503);
  assert.equal(h.sessions.size, 0);
});

test("logout revokes hashed session and expires the cookie", async () => {
  const token = "11111111-2222-4333-8444-555555555555";
  const h = harness({ cookies: () => ({ admin_session: token }) });
  h.sessions.set(hashSessionToken(token), Date.now());
  await handleAdminAuthRoute({ method: "POST" }, h.response, logout, h.dependencies);
  assert.equal(h.calls[0].status, 200);
  assert.equal(h.sessions.size, 0);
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
  await handleAdminAuthRoute({ method: "POST" }, h.response, logout, h.dependencies);
  assert.equal(h.calls[0].status, 200);
  assert.equal(h.sessions.size, 0);
  assert.match(h.headers["Set-Cookie"], /^__Host-admin_session=; HttpOnly; SameSite=Strict; Path=\/; Max-Age=0; Secure$/);
});

test("logout rejects an untrusted origin without revoking the session", async () => {
  const token = "11111111-2222-4333-8444-555555555555";
  const h = harness({ cookies: () => ({ admin_session: token }), originAllowed: () => false });
  h.sessions.set(hashSessionToken(token), Date.now());
  await handleAdminAuthRoute({ method: "POST" }, h.response, logout, h.dependencies);
  assert.equal(h.calls[0].status, 403);
  assert.equal(h.sessions.size, 1);
});

test("rejects a cross-origin login before reading credentials", async () => {
  let read = false;
  const h = harness({ originAllowed: () => false, readBody: async () => { read = true; return {}; } });
  await handleAdminAuthRoute({ method: "POST" }, h.response, login, h.dependencies);
  assert.equal(h.calls[0].status, 403);
  assert.equal(read, false);
});

test("reports logout persistence failures without claiming success", async () => {
  const token = "11111111-2222-4333-8444-555555555555";
  const h = harness({
    cookies: () => ({ admin_session: token }),
    persistSessions: async () => { throw new Error("disk unavailable"); }
  });
  h.sessions.set(hashSessionToken(token), Date.now());
  await handleAdminAuthRoute({ method: "POST", requestId: "request-2" }, h.response, logout, h.dependencies);
  assert.equal(h.calls[0].status, 503);
  assert.equal(h.headers["Set-Cookie"], undefined);
});


test("reserves attempts before awaiting body parsing under concurrent login requests", async () => {
  let releaseBody;
  const bodyGate = new Promise((resolve) => { releaseBody = resolve; });
  const h = harness({ readBody: async () => { await bodyGate; return { password: "wrong" }; } });
  const first = handleAdminAuthRoute({ method: "POST" }, h.response, login, h.dependencies);
  const second = handleAdminAuthRoute({ method: "POST" }, h.response, login, h.dependencies);
  const third = await handleAdminAuthRoute({ method: "POST" }, h.response, login, h.dependencies);
  assert.equal(third, true);
  assert.equal(h.calls[0].status, 429);
  releaseBody();
  await Promise.all([first, second]);
  assert.deepEqual(h.calls.map((call) => call.status).sort(), [401, 401, 429]);
  assert.equal(h.loginRateLimiter.count("127.0.0.1"), 2);
});

test("malformed login bodies still consume a reserved attempt", async () => {
  const h = harness({ readBody: async () => { throw new Error("body_too_large"); } });
  await handleAdminAuthRoute({ method: "POST" }, h.response, login, h.dependencies);
  assert.equal(h.calls[0].status, 413);
  assert.equal(h.loginRateLimiter.count("127.0.0.1"), 1);
});

test("failed session persistence does not clear the reserved login attempt", async () => {
  const h = harness({ persistSessions: async () => { throw new Error("disk unavailable"); } });
  await handleAdminAuthRoute({ method: "POST", requestId: "request-1" }, h.response, login, h.dependencies);
  assert.equal(h.calls[0].status, 503);
  assert.equal(h.loginRateLimiter.count("127.0.0.1"), 1);
});


test("logout-all revokes every session and expires the current cookie", async () => {
  const token = "11111111-2222-4333-8444-555555555555";
  const secondToken = "22222222-3333-4444-8555-666666666666";
  const h = harness({ cookies: () => ({ admin_session: token }) });
  h.sessions.set(hashSessionToken(token), Date.now());
  h.sessions.set(hashSessionToken(secondToken), Date.now());
  const url = new URL("http://localhost/api/admin/logout-all");
  await handleAdminAuthRoute({ method: "POST" }, h.response, url, h.dependencies);
  assert.equal(h.calls[0].status, 200);
  assert.equal(h.calls[0].body.revokedSessions, 2);
  assert.equal(h.sessions.size, 0);
  assert.match(h.headers["Set-Cookie"], /Max-Age=0$/);
  assert.deepEqual(h.auditEvents, ["auth.logout_all.succeeded"]);
});

test("logout-all requires a valid session and trusted origin", async () => {
  const url = new URL("http://localhost/api/admin/logout-all");
  const unauthenticated = harness();
  await handleAdminAuthRoute({ method: "POST" }, unauthenticated.response, url, unauthenticated.dependencies);
  assert.equal(unauthenticated.calls[0].status, 401);

  const token = "11111111-2222-4333-8444-555555555555";
  const untrusted = harness({ cookies: () => ({ admin_session: token }), originAllowed: () => false });
  untrusted.sessions.set(hashSessionToken(token), Date.now());
  await handleAdminAuthRoute({ method: "POST" }, untrusted.response, url, untrusted.dependencies);
  assert.equal(untrusted.calls[0].status, 403);
  assert.equal(untrusted.sessions.size, 1);
});

test("logout-all reports persistence failure without expiring the cookie", async () => {
  const token = "11111111-2222-4333-8444-555555555555";
  const h = harness({
    cookies: () => ({ admin_session: token }),
    persistSessions: async () => { throw new Error("disk unavailable"); }
  });
  h.sessions.set(hashSessionToken(token), Date.now());
  await handleAdminAuthRoute({ method: "POST" }, h.response, new URL("http://localhost/api/admin/logout-all"), h.dependencies);
  assert.equal(h.calls[0].status, 503);
  assert.equal(h.sessions.size, 1);
  assert.equal(h.headers["Set-Cookie"], undefined);
});


test("lists active sessions and selectively revokes a session through authenticated routes", async () => {
  const token = "11111111-2222-4333-8444-555555555555";
  const h = harness({ cookies: () => ({ admin_session: token }) });
  await h.dependencies.authService.createSession();
  const listUrl = new URL("http://localhost/api/admin/sessions");
  await handleAdminAuthRoute({ method: "GET" }, h.response, listUrl, h.dependencies);
  assert.equal(h.calls[0].status, 200);
  const listed = h.calls[0].body.items;
  assert.equal(listed.length, 1);
  assert.equal(listed[0].current, true);
  assert.match(listed[0].id, /^[0-9a-f-]{36}$/i);
  assert.equal(JSON.stringify(listed).includes(token), false);
  const deleteUrl = new URL("http://localhost/api/admin/sessions/" + listed[0].id);
  await handleAdminAuthRoute({ method: "DELETE" }, h.response, deleteUrl, h.dependencies);
  assert.equal(h.calls[1].status, 200);
  assert.equal(h.sessions.size, 0);
  assert.match(h.headers["Set-Cookie"], /Max-Age=0$/);
  assert.deepEqual(h.auditEvents, ["auth.session_revoked"]);
});

test("selective session revocation rejects untrusted origins", async () => {
  const token = "11111111-2222-4333-8444-555555555555";
  const h = harness({ cookies: () => ({ admin_session: token }), originAllowed: () => false });
  await h.dependencies.authService.createSession();
  const [session] = h.dependencies.authService.listSessions(token);
  const url = new URL("http://localhost/api/admin/sessions/" + session.id);
  await handleAdminAuthRoute({ method: "DELETE" }, h.response, url, h.dependencies);
  assert.equal(h.calls[0].status, 403);
  assert.equal(h.sessions.size, 1);
});
