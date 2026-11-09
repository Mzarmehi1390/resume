import { randomUUID } from "node:crypto";
import { isValidRole, ROLES } from "../domain/roles.js";
import { isValidEmail, normalizeEmail } from "../domain/identity.js";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH, validatePassword } from "../infrastructure/security/passwords.js";

const NAME_MAX_LENGTH = 120;

export const USER_ERRORS = Object.freeze({
  INVALID_INPUT: "INVALID_INPUT",
  EMAIL_TAKEN: "EMAIL_TAKEN",
  INVALID_CREDENTIALS: "INVALID_CREDENTIALS",
  USER_NOT_FOUND: "USER_NOT_FOUND",
  ACCOUNT_DISABLED: "ACCOUNT_DISABLED",
  LAST_ADMIN: "LAST_ADMIN",
  FORBIDDEN: "FORBIDDEN",
  WEAK_PASSWORD: "WEAK_PASSWORD"
});

function userError(code, message) {
  return Object.assign(new Error(message), { code });
}

function cleanName(value) {
  return typeof value === "string" ? value.trim().slice(0, NAME_MAX_LENGTH) : "";
}

/**
 * Application service for accounts, credentials, and roles.
 *
 * The service owns the business invariants that must never be bypassed by an
 * HTTP adapter: password policy, e-mail uniqueness, and the guarantee that at
 * least one active administrator always remains.
 */
export function createUserService({
  repository,
  hashPassword,
  verifyPassword,
  passwordHashNeedsRehash = () => false,
  now = () => new Date().toISOString(),
  createId = () => randomUUID(),
  passwordOptions = {},
  onAudit = () => {}
}) {
  if (!repository || typeof repository.findByEmail !== "function" || typeof repository.findById !== "function" ||
      typeof repository.create !== "function" || typeof repository.update !== "function" ||
      typeof repository.countActiveAdmins !== "function" || typeof repository.list !== "function") {
    throw new TypeError("User service requires a user repository");
  }
  if (typeof hashPassword !== "function" || typeof verifyPassword !== "function" || typeof createId !== "function") {
    throw new TypeError("User service requires password hashing, verification, and an ID factory");
  }

  // A fixed hash keeps failed lookups as expensive as real ones, so response
  // timing does not reveal whether an e-mail address is registered.
  let decoyHashPromise;
  function decoyHash() {
    decoyHashPromise ??= hashPassword("decoy-password-value", passwordOptions);
    return decoyHashPromise;
  }

  function toPublic(user) {
    if (!user) return null;
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      lastLoginAt: user.lastLoginAt ?? null
    };
  }

  async function persistLoginTimestamp(user) {
    try {
      await repository.update(user.id, { lastLoginAt: now() });
    } catch (error) {
      onAudit({ action: "user.last_login_persist_failed", userId: user.id, error: error.message });
    }
  }

  async function createAccount({ name, email, password, role = "member" }) {
    const normalizedEmail = normalizeEmail(email);
    const cleanedName = cleanName(name);
    if (!cleanedName) throw userError(USER_ERRORS.INVALID_INPUT, "Name is required");
    if (!isValidEmail(normalizedEmail)) throw userError(USER_ERRORS.INVALID_INPUT, "A valid e-mail address is required");
    if (!isValidRole(role)) throw userError(USER_ERRORS.INVALID_INPUT, "Invalid role");
    const policy = validatePassword(password);
    if (!policy.ok) throw userError(USER_ERRORS.WEAK_PASSWORD, "Password does not satisfy the password policy");
    if (repository.findByEmail(normalizedEmail)) throw userError(USER_ERRORS.EMAIL_TAKEN, "E-mail address is already registered");

    const timestamp = now();
    const user = {
      id: createId(),
      name: cleanedName,
      email: normalizedEmail,
      role,
      status: "active",
      passwordHash: await hashPassword(password, passwordOptions),
      createdAt: timestamp,
      updatedAt: timestamp,
      lastLoginAt: null
    };
    try {
      return toPublic(await repository.create(user));
    } catch (error) {
      if (error.code === "EMAIL_CONFLICT") throw userError(USER_ERRORS.EMAIL_TAKEN, "E-mail address is already registered");
      throw error;
    }
  }

  return Object.freeze({
    toPublic,

    /** Create the first administrator from deployment configuration. Idempotent. */
    async bootstrapAdmin({ email, password, name = "Admin" }) {
      if (repository.count() > 0) return null;
      const normalizedEmail = normalizeEmail(email);
      if (!isValidEmail(normalizedEmail)) throw userError(USER_ERRORS.INVALID_INPUT, "ADMIN_EMAIL must be a valid e-mail address");
      const hash = await hashPassword(password, passwordOptions);
      const timestamp = now();
      const admin = {
        id: createId(),
        name: cleanName(name) || "Admin",
        email: normalizedEmail,
        role: "admin",
        status: "active",
        passwordHash: hash,
        createdAt: timestamp,
        updatedAt: timestamp,
        lastLoginAt: null
      };
      try {
        return toPublic(await repository.create(admin));
      } catch (error) {
        if (error.code === "EMAIL_CONFLICT") return null;
        throw error;
      }
    },

    register({ name, email, password }) {
      return createAccount({ name, email, password, role: "member" });
    },

    /** Create an account with an explicit role (administrators only). */
    createAccount(args) {
      return createAccount(args);
    },

    /** Authenticate credentials. Always returns the same shape to avoid enumeration. */
    async authenticate({ email, password }) {
      const normalizedEmail = normalizeEmail(email);
      const user = normalizedEmail ? repository.findByEmail(normalizedEmail) : null;
      if (!user) {
        await verifyPassword(password, await decoyHash(), passwordOptions).catch(() => false);
        return { ok: false, reason: USER_ERRORS.INVALID_CREDENTIALS };
      }
      const valid = await verifyPassword(password, user.passwordHash, passwordOptions);
      if (!valid) return { ok: false, reason: USER_ERRORS.INVALID_CREDENTIALS };
      if (user.status !== "active") return { ok: false, reason: USER_ERRORS.ACCOUNT_DISABLED };
      if (passwordHashNeedsRehash(user.passwordHash, passwordOptions)) {
        try {
          await repository.update(user.id, { passwordHash: await hashPassword(password, passwordOptions) });
        } catch (error) {
          onAudit({ action: "user.rehash_failed", userId: user.id, error: error.message });
        }
      }
      await persistLoginTimestamp(user);
      return { ok: true, user: toPublic(repository.findById(user.id) || user), role: user.role };
    },

    getById(id) {
      return toPublic(repository.findById(id));
    },

    list(options = {}) {
      const page = repository.list(options);
      return { ...page, items: page.items.map(toPublic) };
    },

    async updateSelf(id, { name, email }) {
      const user = repository.findById(id);
      if (!user) throw userError(USER_ERRORS.USER_NOT_FOUND, "User not found");
      const changes = {};
      if (name !== undefined) {
        const cleanedName = cleanName(name);
        if (!cleanedName) throw userError(USER_ERRORS.INVALID_INPUT, "Name is required");
        changes.name = cleanedName;
      }
      if (email !== undefined) {
        const normalizedEmail = normalizeEmail(email);
        if (!isValidEmail(normalizedEmail)) throw userError(USER_ERRORS.INVALID_INPUT, "A valid e-mail address is required");
        if (normalizedEmail !== user.email && repository.findByEmail(normalizedEmail)) {
          throw userError(USER_ERRORS.EMAIL_TAKEN, "E-mail address is already registered");
        }
        changes.email = normalizedEmail;
      }
      if (Object.keys(changes).length === 0) return toPublic(user);
      try {
        return toPublic(await repository.update(id, changes));
      } catch (error) {
        if (error.code === "EMAIL_CONFLICT") throw userError(USER_ERRORS.EMAIL_TAKEN, "E-mail address is already registered");
        throw error;
      }
    },

    async changePassword(id, { currentPassword, newPassword, requireCurrent = true }) {
      const user = repository.findById(id);
      if (!user) throw userError(USER_ERRORS.USER_NOT_FOUND, "User not found");
      if (typeof newPassword !== "string" || newPassword.length < MIN_PASSWORD_LENGTH || newPassword.length > MAX_PASSWORD_LENGTH) {
        throw userError(USER_ERRORS.WEAK_PASSWORD, "Password does not satisfy the password policy");
      }
      const policy = validatePassword(newPassword);
      if (!policy.ok) throw userError(USER_ERRORS.WEAK_PASSWORD, "Password does not satisfy the password policy");
      if (requireCurrent) {
        if (!(await verifyPassword(String(currentPassword ?? ""), user.passwordHash, passwordOptions))) {
          throw userError(USER_ERRORS.INVALID_CREDENTIALS, "Current password is incorrect");
        }
      }
      await repository.update(id, { passwordHash: await hashPassword(newPassword, passwordOptions) });
      return true;
    },

    async adminUpdate(id, changes, { actorId } = {}) {
      const user = repository.findById(id);
      if (!user) throw userError(USER_ERRORS.USER_NOT_FOUND, "User not found");
      const next = { ...user };
      if (changes.role !== undefined) {
        if (!isValidRole(changes.role)) throw userError(USER_ERRORS.INVALID_INPUT, "Invalid role");
        if (changes.role !== user.role && id === actorId) {
          throw userError(USER_ERRORS.FORBIDDEN, "Administrators cannot change their own role");
        }
        next.role = changes.role;
      }
      if (changes.status !== undefined) {
        if (!["active", "disabled"].includes(changes.status)) throw userError(USER_ERRORS.INVALID_INPUT, "Invalid status");
        if (id === actorId && changes.status === "disabled") {
          throw userError(USER_ERRORS.FORBIDDEN, "Administrators cannot disable their own account");
        }
        next.status = changes.status;
      }
      if (changes.name !== undefined) {
        const cleanedName = cleanName(changes.name);
        if (!cleanedName) throw userError(USER_ERRORS.INVALID_INPUT, "Name is required");
        next.name = cleanedName;
      }
      if (changes.email !== undefined) {
        const normalizedEmail = normalizeEmail(changes.email);
        if (!isValidEmail(normalizedEmail)) throw userError(USER_ERRORS.INVALID_INPUT, "A valid e-mail address is required");
        next.email = normalizedEmail;
      }
      const patch = { name: next.name, email: next.email, role: next.role, status: next.status };
      const losesAdminAccess = user.role === "admin" && user.status === "active" &&
        (next.role !== "admin" || next.status !== "active");
      if (losesAdminAccess && repository.countActiveAdmins() <= 1) {
        throw userError(USER_ERRORS.LAST_ADMIN, "At least one active administrator must remain");
      }
      try {
        const updated = await repository.update(id, patch);
        if (!updated) throw userError(USER_ERRORS.USER_NOT_FOUND, "User not found");
        return toPublic(updated);
      } catch (error) {
        if (error.code === "EMAIL_CONFLICT") throw userError(USER_ERRORS.EMAIL_TAKEN, "E-mail address is already registered");
        throw error;
      }
    },

    async deleteUser(id, { actorId } = {}) {
      const user = repository.findById(id);
      if (!user) throw userError(USER_ERRORS.USER_NOT_FOUND, "User not found");
      if (id === actorId) throw userError(USER_ERRORS.FORBIDDEN, "You cannot delete your own account");
      if (user.role === "admin" && user.status === "active" && repository.countActiveAdmins() <= 1) {
        throw userError(USER_ERRORS.LAST_ADMIN, "At least one active administrator must remain");
      }
      return repository.remove(id);
    },

    roles: ROLES
  });
}
