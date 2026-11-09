import test from "node:test";
import assert from "node:assert/strict";
import { handleAdminUserRoutes } from "../src/http/routes/admin-user-routes.js";

function harness(overrides = {}) {
  const calls = [];
  const revoked = [];
  const auditEvents = [];
  const users = new Map([
    ["admin-1", { id: "admin-1", name: "Admin", email: "admin@example.com", role: "admin", status: "active" }],
    ["member-1", { id: "member-1", name: "Member", email: "member@example.com", role: "member", status: "active" }]
  ]);
  const userService = {
    list({ limit = 50, offset = 0, q = "", role = "all", status = "all" } = {}) {
      const items = [...users.values()]
        .filter((user) => (role === "all" || user.role === role) && (status === "all" || user.status === status))
        .filter((user) => !q || user.email.includes(q.toLowerCase()) || user.name.toLowerCase().includes(q.toLowerCase()));
      return { items: items.slice(offset, offset + limit), total: items.length, limit, offset };
    },
    async createAccount({ name, email, password, role }) {
      if (!name || !email || !password) throw Object.assign(new Error("invalid"), { code: "INVALID_INPUT" });
      if (role && !["admin", "editor", "member"].includes(role)) throw Object.assign(new Error("role"), { code: "INVALID_INPUT" });
      const user = { id: `user-${users.size + 1}`, name, email, role: role || "member", status: "active" };
      users.set(user.id, user);
      return user;
    },
    getById(id) { return users.get(id) ?? null; },
    async adminUpdate(id, changes, { actorId } = {}) {
      const user = users.get(id);
      if (!user) throw Object.assign(new Error("missing"), { code: "USER_NOT_FOUND" });
      if (changes.role && id === actorId) throw Object.assign(new Error("self"), { code: "FORBIDDEN" });
      if (changes.status === "disabled" && user.role === "admin") throw Object.assign(new Error("last"), { code: "LAST_ADMIN" });
      Object.assign(user, changes);
      return user;
    },
    async deleteUser(id, { actorId } = {}) {
      if (id === actorId) throw Object.assign(new Error("self"), { code: "FORBIDDEN" });
      if (!users.has(id)) return false;
      users.delete(id);
      return true;
    },
    async changePassword() { return true; }
  };
  const dependencies = {
    sendJson(_res, status, body) { calls.push({ status, body }); },
    readBody: async () => ({}),
    jsonRequestAllowed: () => true,
    originAllowed: () => true,
    authorize: () => true,
    userService,
    authService: { async revokeSessionsForUser(id) { revoked.push(id); } },
    actorOf: () => ({ userId: "admin-1", role: "admin" }),
    audit: (_req, action) => auditEvents.push(action),
    log() {},
    ...overrides
  };
  const response = {};
  return { calls, users, revoked, auditEvents, response, dependencies };
}

const usersUrl = new URL("http://localhost/api/admin/users");

test("ignores unrelated routes", async () => {
  const h = harness();
  assert.equal(await handleAdminUserRoutes({ method: "GET" }, h.response, new URL("http://localhost/api/admin/profile"), h.dependencies), false);
});

test("requires users:manage for every user endpoint", async () => {
  const h = harness({ authorize: () => false });
  await handleAdminUserRoutes({ method: "GET" }, h.response, usersUrl, h.dependencies);
  await handleAdminUserRoutes({ method: "POST", headers: {} }, h.response, usersUrl, h.dependencies);
  await handleAdminUserRoutes({ method: "DELETE", headers: {} }, h.response, new URL("http://localhost/api/admin/users/member-1"), h.dependencies);
  assert.deepEqual(h.calls.map((call) => call.status), [403, 403, 403]);
  assert.deepEqual(h.auditEvents, []);
});

test("lists and filters users with pagination", async () => {
  const h = harness();
  await handleAdminUserRoutes({ method: "GET" }, h.response, new URL("http://localhost/api/admin/users?limit=1&offset=0&role=admin"), h.dependencies);
  assert.equal(h.calls[0].status, 200);
  assert.equal(h.calls[0].body.total, 1);
  assert.equal(h.calls[0].body.items[0].id, "admin-1");
  assert.deepEqual(h.calls[0].body.roles, ["admin", "editor", "member"]);

  await handleAdminUserRoutes({ method: "GET" }, h.response, new URL("http://localhost/api/admin/users?limit=0"), h.dependencies);
  assert.equal(h.calls[1].status, 400);
});

test("creates an account with an explicit role", async () => {
  const h = harness({ readBody: async () => ({ name: "Editor", email: "editor@example.com", password: "a-strong-password", role: "editor" }) });
  await handleAdminUserRoutes({ method: "POST", headers: {} }, h.response, usersUrl, h.dependencies);
  assert.equal(h.calls[0].status, 201);
  assert.equal(h.calls[0].body.user.role, "editor");
  assert.deepEqual(h.auditEvents, ["user.created"]);
});

test("rejects cross-origin and non-JSON user creation before reading the body", async () => {
  let read = false;
  const crossOrigin = harness({ originAllowed: () => false, readBody: async () => { read = true; return {}; } });
  await handleAdminUserRoutes({ method: "POST", headers: {} }, crossOrigin.response, usersUrl, crossOrigin.dependencies);
  assert.equal(crossOrigin.calls[0].status, 403);
  assert.equal(read, false);

  const wrongType = harness({ jsonRequestAllowed: () => false, readBody: async () => { read = true; return {}; } });
  await handleAdminUserRoutes({ method: "POST", headers: {} }, wrongType.response, usersUrl, wrongType.dependencies);
  assert.equal(wrongType.calls[0].status, 415);
  assert.equal(read, false);
});

test("revokes sessions when a role or status changes", async () => {
  const h = harness({ readBody: async () => ({ role: "editor" }) });
  await handleAdminUserRoutes({ method: "PATCH", headers: {} }, h.response, new URL("http://localhost/api/admin/users/member-1"), h.dependencies);
  assert.equal(h.calls[0].status, 200);
  assert.deepEqual(h.revoked, ["member-1"]);
  assert.deepEqual(h.auditEvents, ["user.updated"]);
});

test("maps self-demotion and last-admin protection to safe responses", async () => {
  const self = harness({ readBody: async () => ({ role: "editor" }) });
  await handleAdminUserRoutes({ method: "PATCH", headers: {} }, self.response, new URL("http://localhost/api/admin/users/admin-1"), self.dependencies);
  assert.equal(self.calls[0].status, 403);

  const last = harness({ readBody: async () => ({ status: "disabled" }) });
  last.users.set("admin-2", { id: "admin-2", name: "Second Admin", email: "admin2@example.com", role: "admin", status: "active" });
  await handleAdminUserRoutes({ method: "PATCH", headers: {} }, last.response, new URL("http://localhost/api/admin/users/admin-2"), last.dependencies);
  assert.equal(last.calls[0].status, 409);
});

test("deletes a user and revokes their sessions", async () => {
  const h = harness();
  await handleAdminUserRoutes({ method: "DELETE", headers: {} }, h.response, new URL("http://localhost/api/admin/users/member-1"), h.dependencies);
  assert.equal(h.calls[0].status, 200);
  assert.deepEqual(h.revoked, ["member-1"]);
  assert.deepEqual(h.auditEvents, ["user.deleted"]);

  const missing = harness();
  await handleAdminUserRoutes({ method: "DELETE", headers: {} }, missing.response, new URL("http://localhost/api/admin/users/missing"), missing.dependencies);
  assert.equal(missing.calls[0].status, 404);
});

test("resets a password and revokes the account sessions", async () => {
  const h = harness({ readBody: async () => ({ newPassword: "another-strong-password" }) });
  await handleAdminUserRoutes({ method: "POST", headers: {} }, h.response, new URL("http://localhost/api/admin/users/member-1/password"), h.dependencies);
  assert.equal(h.calls[0].status, 200);
  assert.deepEqual(h.revoked, ["member-1"]);
  assert.deepEqual(h.auditEvents, ["user.password_reset"]);
});
