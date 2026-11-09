import test from "node:test";
import assert from "node:assert/strict";
import { createUserService, USER_ERRORS } from "../src/application/user-service.js";
import {
  hashPassword,
  passwordHashNeedsRehash,
  verifyPassword
} from "../src/infrastructure/security/passwords.js";

const FAST = { N: 1024, r: 8, p: 1 };
const TIMESTAMP = "2026-01-01T00:00:00.000Z";

function createMemoryRepository() {
  let users = [];
  let revision = 1;
  const clone = (value) => (value ? { ...value } : null);
  return {
    count: () => users.length,
    countActiveAdmins: () => users.filter((entry) => entry.role === "admin" && entry.status === "active").length,
    getRevision: () => revision,
    findById: (id) => clone(users.find((entry) => entry.id === id)),
    findByEmail: (email) => clone(users.find((entry) => entry.email === String(email).toLowerCase())),
    create: async (entry) => {
      if (users.some((existing) => existing.email === entry.email)) {
        throw Object.assign(new Error("E-mail is already registered"), { code: "EMAIL_CONFLICT" });
      }
      users.push(clone(entry));
      revision += 1;
      return clone(entry);
    },
    update: async (id, changes) => {
      const index = users.findIndex((entry) => entry.id === id);
      if (index < 0) return null;
      const next = { ...users[index], ...changes, updatedAt: TIMESTAMP };
      if (users.some((entry, position) => position !== index && entry.email === next.email)) {
        throw Object.assign(new Error("E-mail is already registered"), { code: "EMAIL_CONFLICT" });
      }
      users[index] = next;
      revision += 1;
      return clone(next);
    },
    remove: async (id) => {
      const before = users.length;
      users = users.filter((entry) => entry.id !== id);
      revision += 1;
      return users.length < before;
    },
    list: ({ limit = 50, offset = 0, q = "", role = "all", status = "all" } = {}) => {
      const needle = String(q).toLowerCase();
      const filtered = users
        .filter((entry) => (role === "all" || entry.role === role) && (status === "all" || entry.status === status))
        .filter((entry) => !needle || entry.email.includes(needle) || entry.name.toLowerCase().includes(needle));
      return { items: filtered.slice(offset, offset + limit).map(clone), total: filtered.length, limit, offset };
    }
  };
}

function fixture() {
  const repository = createMemoryRepository();
  let counter = 0;
  const service = createUserService({
    repository,
    hashPassword,
    verifyPassword,
    passwordHashNeedsRehash: (hash) => passwordHashNeedsRehash(hash, FAST),
    now: () => TIMESTAMP,
    createId: () => `user-${++counter}`,
    passwordOptions: FAST
  });
  return { repository, service };
}

test("bootstraps exactly one administrator with a hashed password", async () => {
  const { repository, service } = fixture();
  const admin = await service.bootstrapAdmin({ email: "Admin@Example.com", password: "bootstrap-password" });
  assert.equal(admin.email, "admin@example.com");
  assert.equal(admin.role, "admin");
  assert.equal(admin.status, "active");
  assert.equal(admin.passwordHash, undefined, "public projection must not expose the hash");
  assert.match(repository.findByEmail("admin@example.com").passwordHash, /^scrypt\$/);
  assert.equal(await service.bootstrapAdmin({ email: "other@example.com", password: "bootstrap-password" }), null);
});

test("registers members and refuses duplicates or weak passwords", async () => {
  const { service } = fixture();
  const member = await service.register({ name: " Sara ", email: "SARA@example.com", password: "a-strong-password" });
  assert.equal(member.name, "Sara");
  assert.equal(member.email, "sara@example.com");
  assert.equal(member.role, "member");

  await assert.rejects(
    () => service.register({ name: "Sara", email: "sara@example.com", password: "a-strong-password" }),
    (error) => error.code === USER_ERRORS.EMAIL_TAKEN
  );
  await assert.rejects(
    () => service.register({ name: "Sara", email: "new@example.com", password: "short" }),
    (error) => error.code === USER_ERRORS.WEAK_PASSWORD
  );
  await assert.rejects(
    () => service.register({ name: "", email: "new@example.com", password: "a-strong-password" }),
    (error) => error.code === USER_ERRORS.INVALID_INPUT
  );
});

test("authenticates valid credentials and records the login time", async () => {
  const { repository, service } = fixture();
  await service.register({ name: "Sara", email: "sara@example.com", password: "a-strong-password" });
  const result = await service.authenticate({ email: "SARA@example.com", password: "a-strong-password" });
  assert.equal(result.ok, true);
  assert.equal(result.user.email, "sara@example.com");
  assert.equal(result.role, "member");
  assert.equal(repository.findByEmail("sara@example.com").lastLoginAt, TIMESTAMP);
});

test("returns a generic failure for unknown accounts and wrong passwords", async () => {
  const { service } = fixture();
  await service.register({ name: "Sara", email: "sara@example.com", password: "a-strong-password" });
  const unknown = await service.authenticate({ email: "nobody@example.com", password: "a-strong-password" });
  assert.equal(unknown.ok, false);
  assert.equal(unknown.reason, USER_ERRORS.INVALID_CREDENTIALS);
  const wrong = await service.authenticate({ email: "sara@example.com", password: "wrong-password-value" });
  assert.equal(wrong.ok, false);
  assert.equal(wrong.reason, USER_ERRORS.INVALID_CREDENTIALS);
});

test("refuses authentication for disabled accounts but keeps the password valid", async () => {
  const { repository, service } = fixture();
  const member = await service.register({ name: "Sara", email: "sara@example.com", password: "a-strong-password" });
  await repository.update(member.id, { status: "disabled" });
  const result = await service.authenticate({ email: "sara@example.com", password: "a-strong-password" });
  assert.equal(result.ok, false);
  assert.equal(result.reason, USER_ERRORS.ACCOUNT_DISABLED);
});

test("updates the user's own profile with e-mail uniqueness", async () => {
  const { service } = fixture();
  const first = await service.register({ name: "Sara", email: "sara@example.com", password: "a-strong-password" });
  await service.register({ name: "Reza", email: "reza@example.com", password: "a-strong-password" });
  const updated = await service.updateSelf(first.id, { name: "Sara Ahmadi", email: "sara.ahmadi@example.com" });
  assert.equal(updated.name, "Sara Ahmadi");
  assert.equal(updated.email, "sara.ahmadi@example.com");
  await assert.rejects(
    () => service.updateSelf(first.id, { email: "reza@example.com" }),
    (error) => error.code === USER_ERRORS.EMAIL_TAKEN
  );
  await assert.rejects(() => service.updateSelf("missing", { name: "x" }), /User not found/);
});

test("changes a password only with the current password", async () => {
  const { service } = fixture();
  const member = await service.register({ name: "Sara", email: "sara@example.com", password: "a-strong-password" });
  await assert.rejects(
    () => service.changePassword(member.id, { currentPassword: "wrong-password-value", newPassword: "another-strong-password" }),
    (error) => error.code === USER_ERRORS.INVALID_CREDENTIALS
  );
  await service.changePassword(member.id, { currentPassword: "a-strong-password", newPassword: "another-strong-password" });
  assert.equal((await service.authenticate({ email: "sara@example.com", password: "another-strong-password" })).ok, true);
  assert.equal((await service.authenticate({ email: "sara@example.com", password: "a-strong-password" })).ok, false);
});

test("protects the last active administrator", async () => {
  const { service } = fixture();
  const admin = await service.bootstrapAdmin({ email: "admin@example.com", password: "bootstrap-password" });
  await assert.rejects(
    () => service.adminUpdate(admin.id, { status: "disabled" }, { actorId: "someone-else" }),
    (error) => error.code === USER_ERRORS.LAST_ADMIN
  );
  await assert.rejects(
    () => service.adminUpdate(admin.id, { role: "editor" }, { actorId: "someone-else" }),
    (error) => error.code === USER_ERRORS.LAST_ADMIN
  );
  await assert.rejects(
    () => service.deleteUser(admin.id, { actorId: "someone-else" }),
    (error) => error.code === USER_ERRORS.LAST_ADMIN
  );
});

test("forbids self-demotion, self-disable, and self-deletion", async () => {
  const { service } = fixture();
  const admin = await service.bootstrapAdmin({ email: "admin@example.com", password: "bootstrap-password" });
  const secondAdmin = await service.adminUpdate(
    (await service.register({ name: "Second", email: "second@example.com", password: "a-strong-password" })).id,
    { role: "admin" },
    { actorId: admin.id }
  );
  assert.equal(secondAdmin.role, "admin");
  await assert.rejects(
    () => service.adminUpdate(secondAdmin.id, { role: "editor" }, { actorId: secondAdmin.id }),
    (error) => error.code === USER_ERRORS.FORBIDDEN
  );
  await assert.rejects(
    () => service.deleteUser(secondAdmin.id, { actorId: secondAdmin.id }),
    (error) => error.code === USER_ERRORS.FORBIDDEN
  );
});

test("allows an administrator to delete a member but not the last admin", async () => {
  const { service } = fixture();
  const admin = await service.bootstrapAdmin({ email: "admin@example.com", password: "bootstrap-password" });
  const member = await service.register({ name: "Sara", email: "sara@example.com", password: "a-strong-password" });
  assert.equal(await service.deleteUser(member.id, { actorId: admin.id }), true);
  assert.equal(service.getById(member.id), null);
  await assert.rejects(
    () => service.deleteUser(admin.id, { actorId: "other-admin" }),
    (error) => error.code === USER_ERRORS.LAST_ADMIN
  );
});

test("lists users without exposing password hashes", async () => {
  const { service } = fixture();
  await service.bootstrapAdmin({ email: "admin@example.com", password: "bootstrap-password" });
  await service.register({ name: "Sara", email: "sara@example.com", password: "a-strong-password" });
  const page = service.list({ limit: 10 });
  assert.equal(page.total, 2);
  assert.ok(page.items.every((entry) => entry.passwordHash === undefined));
});

test("validates required dependencies", () => {
  assert.throws(() => createUserService({}), /requires a user repository/);
});
