import test from "node:test";
import assert from "node:assert/strict";
import { handleAuthRoutes } from "../src/http/routes/auth-routes.js";
import { createAuthService } from "../src/application/auth-service.js";
import { createRateLimitService } from "../src/application/rate-limit-service.js";
import { hashSessionToken } from "../src/infrastructure/security/session-tokens.js";

function harness(overrides = {}) {
  const calls = [];
  const headers = {};
  const sessions = new Map();
  const users = new Map();
  const auditEvents = [];
  let tokenCount = 0;
  const store = {
    sessions,
    hasValidToken(token, at = Date.now()) {
      const value = sessions.get(hashSessionToken(token));
      const createdAt = typeof value === "number" ? value : value?.createdAt;
      return Number.isSafeInteger(createdAt) && at >= createdAt && at - createdAt < 8 * 60 * 60 * 1000;
    },
    pruneExpired() { return false; }
  };
  const authService = createAuthService({
    sessionStore: store,
    persistSessions: async () => {},
    createToken: () => `member-session-token-${++tokenCount}-long-enough`
  });
  const userService = {
    async register({ name, email, password }) {
      if (users.has(email)) throw Object.assign(new Error("duplicate"), { code: "EMAIL_TAKEN" });
      if (typeof password !== "string" || password.length < 10) throw Object.assign(new Error("weak"), { code: "WEAK_PASSWORD" });
      if (!name) throw Object.assign(new Error("invalid"), { code: "INVALID_INPUT" });
      const user = { id: `user-${users.size + 1}`, name, email, role: "member", status: "active" };
      users.set(email, user);
      return user;
    },
    async authenticate({ email, password }) {
      const user = users.get(email);
      if (!user || password !== "correct-password") return { ok: false, reason: "INVALID_CREDENTIALS" };
      if (user.status === "disabled") return { ok: false, reason: "ACCOUNT_DISABLED" };
      return { ok: true, user, role: user.role };
    },
    getById(id) { return [...users.values()].find((user) => user.id === id) ?? null; },
    async updateSelf(id, { name, email }) {
      const user = [...users.values()].find((entry) => entry.id === id);
      const conflict = email && users.get(email) && users.get(email).id !== id;
      if (conflict) throw Object.assign(new Error("duplicate"), { code: "EMAIL_TAKEN" });
      if (name !== undefined) user.name = name;
      if (email !== undefined) { users.delete(user.email); user.email = email; users.set(email, user); }
      return user;
    },
    async changePassword(_id, { currentPassword, newPassword }) {
      if (currentPassword !== "correct-password") throw Object.assign(new Error("bad"), { code: "INVALID_CREDENTIALS" });
      if (newPassword.length < 10) throw Object.assign(new Error("weak"), { code: "WEAK_PASSWORD" });
      return true;
    }
  };
  const dependencies = {
    sendJson(_res, status, body) { calls.push({ status, body }); },
    readBody: async () => ({}),
    jsonRequestAllowed: () => true,
    originAllowed: () => true,
    clientAddress: () => "192.0.2.5",
    cookies: () => ({}),
    authService,
    userService,
    sessionCookieName: "admin_session",
    isProduction: false,
    allowRegistration: true,
    loginRateLimiter: createRateLimitService({ windowMs: 60_000 }),
    registerRateLimiter: createRateLimitService({ windowMs: 600_000 }),
    maxLoginAttempts: 3,
    maxRegistrations: 2,
    audit: (_req, action) => auditEvents.push(action),
    log() {},
    ...overrides
  };
  const response = { setHeader(name, value) { headers[name] = value; } };
  return { calls, headers, response, sessions, users, authService, dependencies, auditEvents };
}

function registeredCookie(headers) {
  return headers["Set-Cookie"].split(";")[0].split("=")[1];
}

const registerUrl = new URL("http://localhost/api/auth/register");
const loginUrl = new URL("http://localhost/api/auth/login");
const meUrl = new URL("http://localhost/api/auth/me");
const passwordUrl = new URL("http://localhost/api/auth/password");
const sessionsUrl = new URL("http://localhost/api/auth/sessions");

test("ignores unrelated routes", async () => {
  const h = harness();
  assert.equal(await handleAuthRoutes({ method: "GET" }, h.response, new URL("http://localhost/api/profile"), h.dependencies), false);
  assert.deepEqual(h.calls, []);
});

test("registers a member, starts a session, and sets a strict cookie", async () => {
  const h = harness({
    readBody: async () => ({ name: "Sara", email: "sara@example.com", password: "a-strong-password" })
  });
  await handleAuthRoutes({ method: "POST" }, h.response, registerUrl, h.dependencies);
  assert.equal(h.calls[0].status, 201);
  assert.equal(h.calls[0].body.user.role, "member");
  assert.equal(h.calls[0].body.user.passwordHash, undefined);
  assert.match(h.headers["Set-Cookie"], /HttpOnly; SameSite=Strict; Path=\//);
  const token = decodeURIComponent(registeredCookie(h.headers));
  const session = h.authService.getSession(token);
  assert.equal(session.userId, "user-1");
  assert.equal(session.role, "member");
  assert.equal(session.legacy, false);
  assert.deepEqual(h.auditEvents, ["auth.register.succeeded"]);
});

test("refuses registration when disabled or when the rate limit is reached", async () => {
  const disabled = harness({ allowRegistration: false });
  await handleAuthRoutes({ method: "POST" }, disabled.response, registerUrl, disabled.dependencies);
  assert.equal(disabled.calls[0].status, 403);

  const limited = harness({
    maxRegistrations: 1,
    readBody: async () => ({ name: "Sara", email: "sara@example.com", password: "a-strong-password" })
  });
  await handleAuthRoutes({ method: "POST" }, limited.response, registerUrl, limited.dependencies);
  await handleAuthRoutes({ method: "POST" }, limited.response, registerUrl, limited.dependencies);
  assert.deepEqual(limited.calls.map((call) => call.status), [201, 429]);
});

test("maps duplicate e-mail and weak passwords to explicit API errors", async () => {
  const h = harness();
  h.users.set("sara@example.com", { id: "user-1", name: "Sara", email: "sara@example.com", role: "member", status: "active" });
  h.dependencies.readBody = async () => ({ name: "Sara", email: "sara@example.com", password: "a-strong-password" });
  await handleAuthRoutes({ method: "POST" }, h.response, registerUrl, h.dependencies);
  assert.equal(h.calls[0].status, 409);

  const weak = harness({ readBody: async () => ({ name: "Sara", email: "other@example.com", password: "short" }) });
  await handleAuthRoutes({ method: "POST" }, weak.response, registerUrl, weak.dependencies);
  assert.equal(weak.calls[0].status, 400);
  assert.match(weak.calls[0].body.error, /۱۰/);
});

test("rejects honeypot and cross-origin registrations", async () => {
  const bot = harness({ readBody: async () => ({ name: "Bot", email: "bot@example.com", password: "a-strong-password", website: "spam.example" }) });
  await handleAuthRoutes({ method: "POST" }, bot.response, registerUrl, bot.dependencies);
  assert.equal(bot.calls[0].status, 400);
  assert.equal(bot.users.size, 0);

  const crossOrigin = harness({ originAllowed: () => false });
  await handleAuthRoutes({ method: "POST" }, crossOrigin.response, registerUrl, crossOrigin.dependencies);
  assert.equal(crossOrigin.calls[0].status, 403);
});

test("logs a member in and refuses disabled or unknown accounts", async () => {
  const h = harness({ readBody: async () => ({ email: "sara@example.com", password: "correct-password" }) });
  h.users.set("sara@example.com", { id: "user-1", name: "Sara", email: "sara@example.com", role: "member", status: "active" });
  await handleAuthRoutes({ method: "POST" }, h.response, loginUrl, h.dependencies);
  assert.equal(h.calls[0].status, 200);
  assert.equal(h.calls[0].body.capabilities.includes("profile:self"), true);
  assert.match(h.headers["Set-Cookie"], /Max-Age=/);

  h.users.get("sara@example.com").status = "disabled";
  await handleAuthRoutes({ method: "POST" }, h.response, loginUrl, h.dependencies);
  assert.equal(h.calls[1].status, 403);

  const h2 = harness({ readBody: async () => ({ email: "nobody@example.com", password: "correct-password" }) });
  await handleAuthRoutes({ method: "POST" }, h2.response, loginUrl, h2.dependencies);
  assert.equal(h2.calls[0].status, 401);
});

test("returns and updates the current account for a member session", async () => {
  const h = harness();
  h.users.set("sara@example.com", { id: "user-1", name: "Sara", email: "sara@example.com", role: "member", status: "active" });
  const token = await h.authService.createSession({ userId: "user-1", role: "member" });
  h.dependencies.cookies = () => ({ admin_session: token });
  await handleAuthRoutes({ method: "GET" }, h.response, meUrl, h.dependencies);
  assert.equal(h.calls[0].status, 200);
  assert.deepEqual(h.calls[0].body.user.email, "sara@example.com");

  h.dependencies.readBody = async () => ({ name: "Sara Ahmadi" });
  await handleAuthRoutes({ method: "PATCH" }, h.response, meUrl, h.dependencies);
  assert.equal(h.calls[1].status, 200);
  assert.equal(h.calls[1].body.user.name, "Sara Ahmadi");
  assert.deepEqual(h.auditEvents, ["auth.profile.updated"]);
});

test("rejects account access without a user-backed session", async () => {
  const h = harness();
  const token = "legacy-session-token-with-enough-characters";
  h.sessions.set(hashSessionToken(token), Date.now());
  h.dependencies.cookies = () => ({ admin_session: token });
  await handleAuthRoutes({ method: "GET" }, h.response, meUrl, h.dependencies);
  assert.equal(h.calls[0].status, 401);
});

test("changing a password revokes every session and clears the cookie", async () => {
  const h = harness();
  h.users.set("sara@example.com", { id: "user-1", name: "Sara", email: "sara@example.com", role: "member", status: "active" });
  const first = await h.authService.createSession({ userId: "user-1", role: "member" });
  const second = await h.authService.createSession({ userId: "user-1", role: "member" });
  h.dependencies.cookies = () => ({ admin_session: first });
  h.dependencies.readBody = async () => ({ currentPassword: "correct-password", newPassword: "another-strong-password" });
  await handleAuthRoutes({ method: "POST" }, h.response, passwordUrl, h.dependencies);
  assert.equal(h.calls[0].status, 200);
  assert.equal(h.calls[0].body.reauthenticate, true);
  assert.equal(h.authService.isAuthenticated(first), false);
  assert.equal(h.authService.isAuthenticated(second), false);
  assert.match(h.headers["Set-Cookie"], /Max-Age=0/);
});

test("lists only the member's own sessions and refuses cross-account revocation", async () => {
  const h = harness();
  const own = await h.authService.createSession({ userId: "user-1", role: "member" });
  const other = await h.authService.createSession({ userId: "user-2", role: "member" });
  h.dependencies.cookies = () => ({ admin_session: own });
  await handleAuthRoutes({ method: "GET" }, h.response, sessionsUrl, h.dependencies);
  assert.equal(h.calls[0].status, 200);
  assert.equal(h.calls[0].body.items.length, 1);
  assert.equal(h.calls[0].body.items[0].userId, "user-1");

  const otherSession = h.authService.listSessions(other).find((item) => item.userId === "user-2");
  await handleAuthRoutes({ method: "DELETE" }, h.response, new URL(`http://localhost/api/auth/sessions/${otherSession.id}`), h.dependencies);
  assert.equal(h.calls[1].status, 403);
  assert.equal(h.authService.isAuthenticated(other), true);
});

test("logout revokes the session and expires the cookie", async () => {
  const h = harness();
  const token = await h.authService.createSession({ userId: "user-1", role: "member" });
  h.dependencies.cookies = () => ({ admin_session: token });
  await handleAuthRoutes({ method: "POST" }, h.response, new URL("http://localhost/api/auth/logout"), h.dependencies);
  assert.equal(h.calls[0].status, 200);
  assert.equal(h.authService.isAuthenticated(token), false);
  assert.match(h.headers["Set-Cookie"], /Max-Age=0/);
});
