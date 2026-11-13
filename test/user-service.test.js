import test from "node:test";
import assert from "node:assert/strict";
import { createUserService, USER_ERRORS } from "../src/application/user-service.js";
import { hashPassword, verifyPassword } from "../src/infrastructure/security/passwords.js";

const FAST = { N: 1024, r: 8, p: 1 };
const TIME = "2026-11-13T00:00:00.000Z";

async function fixture({ role = "admin", status = "active", needsRehash = false, onAudit = () => {}, beforePasswordChange = async () => {} } = {}) {
  const user = {
    id: "owner-1",
    name: "Site Owner",
    email: "owner@example.com",
    role,
    status,
    passwordHash: await hashPassword("owner-password-value", FAST),
    createdAt: TIME,
    updatedAt: TIME,
    lastLoginAt: null
  };
  let current = { ...user };
  const repository = {
    findByEmail: (email) => email === current.email ? { ...current } : null,
    findById: (id) => id === current.id ? { ...current } : null,
    update: async (id, changes) => {
      if (id !== current.id) return null;
      current = { ...current, ...changes, updatedAt: TIME };
      return { ...current };
    }
  };
  const service = createUserService({
    repository,
    hashPassword,
    verifyPassword,
    passwordHashNeedsRehash: () => needsRehash,
    now: () => TIME,
    passwordOptions: FAST,
    beforePasswordChange,
    onAudit
  });
  return { service, repository, get stored() { return { ...current }; } };
}

test("authenticates only the active owner and returns a hash-free identity", async () => {
  const h = await fixture();
  const result = await h.service.authenticate({ email: "OWNER@example.com", password: "owner-password-value" });
  assert.equal(result.ok, true);
  assert.equal(result.role, "admin");
  assert.equal(result.user.email, "owner@example.com");
  assert.equal(result.user.passwordHash, undefined);
  assert.equal(h.stored.lastLoginAt, TIME);
});

test("returns the same credential failure for unknown owners and incorrect passwords", async () => {
  const h = await fixture();
  const wrong = await h.service.authenticate({ email: "owner@example.com", password: "incorrect-password-value" });
  const unknown = await h.service.authenticate({ email: "missing@example.com", password: "incorrect-password-value" });
  assert.deepEqual(wrong, { ok: false, reason: USER_ERRORS.INVALID_CREDENTIALS });
  assert.deepEqual(unknown, { ok: false, reason: USER_ERRORS.INVALID_CREDENTIALS });
});

test("rejects legacy editor and member credentials even when their passwords are correct", async () => {
  for (const role of ["editor", "member"]) {
    const h = await fixture({ role });
    const result = await h.service.authenticate({ email: "owner@example.com", password: "owner-password-value" });
    assert.deepEqual(result, { ok: false, reason: USER_ERRORS.INVALID_CREDENTIALS });
    assert.equal(h.stored.lastLoginAt, null);
  }
});

test("rejects a disabled administrator account", async () => {
  const h = await fixture({ status: "disabled" });
  const result = await h.service.authenticate({ email: "owner@example.com", password: "owner-password-value" });
  assert.deepEqual(result, { ok: false, reason: USER_ERRORS.INVALID_CREDENTIALS });
});

test("rehashes an owner password when the configured policy requires it", async () => {
  const h = await fixture({ needsRehash: true });
  const oldHash = h.stored.passwordHash;
  const result = await h.service.authenticate({ email: "owner@example.com", password: "owner-password-value" });
  assert.equal(result.ok, true);
  assert.notEqual(h.stored.passwordHash, oldHash);
  assert.equal(await verifyPassword("owner-password-value", h.stored.passwordHash, FAST), true);
});

test("exposes only the owner identity projection and no account lifecycle operations", async () => {
  const h = await fixture();
  const identity = h.service.getById("owner-1");
  assert.equal(identity.email, "owner@example.com");
  assert.equal(identity.passwordHash, undefined);
  assert.equal("register" in h.service, false);
  assert.equal("createAccount" in h.service, false);
  assert.equal("adminUpdate" in h.service, false);
  assert.equal("deleteUser" in h.service, false);
});

test("validates the owner identity and credential dependencies", () => {
  assert.throws(() => createUserService({}), /requires an owner identity repository/);
  assert.throws(() => createUserService({
    repository: { findByEmail() {}, findById() {}, update() {} }
  }), /requires password hashing and verification/);
});

test("changes the owner password only after verifying the current password and revoking sessions", async () => {
  const events = [];
  const h = await fixture({ beforePasswordChange: async (userId) => events.push(`revoke:${userId}`) });
  const result = await h.service.changePassword({
    userId: "owner-1",
    currentPassword: "owner-password-value",
    newPassword: "a-new-owner-password"
  });
  assert.equal(result.ok, true);
  assert.deepEqual(events, ["revoke:owner-1"]);
  assert.equal(await verifyPassword("a-new-owner-password", h.stored.passwordHash, FAST), true);
  assert.equal(await verifyPassword("owner-password-value", h.stored.passwordHash, FAST), false);
});

test("rejects an incorrect current password without revoking sessions or changing the hash", async () => {
  const events = [];
  const h = await fixture({ beforePasswordChange: async () => events.push("revoked") });
  const oldHash = h.stored.passwordHash;
  const result = await h.service.changePassword({
    userId: "owner-1",
    currentPassword: "incorrect-current-password",
    newPassword: "a-new-owner-password"
  });
  assert.deepEqual(result, { ok: false, reason: USER_ERRORS.INVALID_CREDENTIALS });
  assert.deepEqual(events, []);
  assert.equal(h.stored.passwordHash, oldHash);
});

test("enforces password length, rejects reusing the current password, and never changes legacy accounts", async () => {
  const weak = await fixture();
  assert.equal((await weak.service.changePassword({
    userId: "owner-1",
    currentPassword: "owner-password-value",
    newPassword: "short"
  })).reason, USER_ERRORS.INVALID_PASSWORD);

  const same = await fixture();
  assert.equal((await same.service.changePassword({
    userId: "owner-1",
    currentPassword: "owner-password-value",
    newPassword: "owner-password-value"
  })).reason, USER_ERRORS.PASSWORD_UNCHANGED);

  const legacy = await fixture({ role: "editor" });
  assert.equal((await legacy.service.changePassword({
    userId: "owner-1",
    currentPassword: "owner-password-value",
    newPassword: "a-new-owner-password"
  })).reason, USER_ERRORS.INVALID_CREDENTIALS);
});

test("does not change the password if session revocation fails", async () => {
  const h = await fixture({ beforePasswordChange: async () => { throw new Error("session store unavailable"); } });
  const oldHash = h.stored.passwordHash;
  await assert.rejects(() => h.service.changePassword({
    userId: "owner-1",
    currentPassword: "owner-password-value",
    newPassword: "a-new-owner-password"
  }), /session store unavailable/);
  assert.equal(h.stored.passwordHash, oldHash);
});
