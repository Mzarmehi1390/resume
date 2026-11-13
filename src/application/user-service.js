import { isValidEmail, normalizeEmail } from "../domain/identity.js";

/** Only the owner-facing credential and identity projection remain in runtime. */
export const USER_ERRORS = Object.freeze({
  INVALID_CREDENTIALS: "INVALID_CREDENTIALS",
  ACCOUNT_DISABLED: "ACCOUNT_DISABLED"
});

export function createUserService({
  repository,
  hashPassword,
  verifyPassword,
  passwordHashNeedsRehash = () => false,
  now = () => new Date().toISOString(),
  passwordOptions = {},
  onAudit = () => {}
}) {
  if (!repository || typeof repository.findByEmail !== "function" ||
      typeof repository.findById !== "function" || typeof repository.update !== "function") {
    throw new TypeError("User service requires an owner identity repository");
  }
  if (typeof hashPassword !== "function" || typeof verifyPassword !== "function") {
    throw new TypeError("User service requires password hashing and verification");
  }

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

  return Object.freeze({
    toPublic,

    /** Authenticate the owner without revealing whether an e-mail exists. */
    async authenticate({ email, password }) {
      const normalizedEmail = normalizeEmail(email);
      const user = normalizedEmail && isValidEmail(normalizedEmail)
        ? repository.findByEmail(normalizedEmail)
        : null;
      const candidatePassword = typeof password === "string" ? password : "";
      if (!user) {
        await verifyPassword(candidatePassword, await decoyHash(), passwordOptions).catch(() => false);
        return { ok: false, reason: USER_ERRORS.INVALID_CREDENTIALS };
      }
      const valid = await verifyPassword(candidatePassword, user.passwordHash, passwordOptions);
      if (!valid) return { ok: false, reason: USER_ERRORS.INVALID_CREDENTIALS };
      if (user.role !== "admin" || user.status !== "active") {
        return { ok: false, reason: USER_ERRORS.INVALID_CREDENTIALS };
      }
      if (passwordHashNeedsRehash(user.passwordHash, passwordOptions)) {
        try {
          await repository.update(user.id, { passwordHash: await hashPassword(candidatePassword, passwordOptions) });
        } catch (error) {
          onAudit({ action: "user.rehash_failed", userId: user.id, error: error.message });
        }
      }
      await persistLoginTimestamp(user);
      return { ok: true, user: toPublic(repository.findById(user.id) || user), role: "admin" };
    },

    getById(id) {
      return toPublic(repository.findById(id));
    }
  });
}
