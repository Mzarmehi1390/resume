import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCallback);

export const PASSWORD_HASH_PREFIX = "scrypt";
export const MIN_PASSWORD_LENGTH = 10;
export const MAX_PASSWORD_LENGTH = 200;
export const DEFAULT_SCRYPT_PARAMETERS = Object.freeze({ N: 16_384, r: 8, p: 1, keyLength: 64, saltBytes: 16 });
const MAX_SCRYPT_N = 1 << 20;

/**
 * Validate a plaintext password before it is ever hashed.
 * Length is measured in characters; unicode passwords are normalized with NFKC
 * before hashing so visually identical input always authenticates (important
 * for Persian/Arabic keyboard variants).
 */
export function validatePassword(password) {
  if (typeof password !== "string") return { ok: false, reason: "password_type" };
  if (password.length < MIN_PASSWORD_LENGTH) return { ok: false, reason: "password_too_short" };
  if (password.length > MAX_PASSWORD_LENGTH) return { ok: false, reason: "password_too_long" };
  if (!password.trim()) return { ok: false, reason: "password_blank" };
  return { ok: true, reason: null };
}

function resolveParameters(options = {}) {
  const parameters = { ...DEFAULT_SCRYPT_PARAMETERS, ...options };
  if (!Number.isSafeInteger(parameters.N) || parameters.N < 1024 || parameters.N > MAX_SCRYPT_N) {
    throw new TypeError("Scrypt N must be an integer between 1024 and 1048576");
  }
  if (!Number.isSafeInteger(parameters.r) || parameters.r < 1 || parameters.r > 32) {
    throw new TypeError("Scrypt r must be an integer between 1 and 32");
  }
  if (!Number.isSafeInteger(parameters.p) || parameters.p < 1 || parameters.p > 16) {
    throw new TypeError("Scrypt p must be an integer between 1 and 16");
  }
  if (!Number.isSafeInteger(parameters.keyLength) || parameters.keyLength < 16 || parameters.keyLength > 128) {
    throw new TypeError("Scrypt key length must be between 16 and 128 bytes");
  }
  if (!Number.isSafeInteger(parameters.saltBytes) || parameters.saltBytes < 8 || parameters.saltBytes > 64) {
    throw new TypeError("Scrypt salt length must be between 8 and 64 bytes");
  }
  return parameters;
}

/**
 * Hash a password with scrypt.
 * The result is self-describing: `scrypt$N$r$p$saltBase64$hashBase64`, so future
 * parameter upgrades can be detected and rehashed on successful login.
 */
export async function hashPassword(password, options = {}) {
  const validation = validatePassword(password);
  if (!validation.ok) {
    throw Object.assign(new TypeError("Password does not satisfy the password policy"), { code: "INVALID_PASSWORD", reason: validation.reason });
  }
  const parameters = resolveParameters(options);
  const salt = randomBytes(parameters.saltBytes);
  const derived = await scrypt(password.normalize("NFKC"), salt, parameters.keyLength, {
    N: parameters.N,
    r: parameters.r,
    p: parameters.p,
    maxmem: 256 * 1024 * 1024
  });
  return [
    PASSWORD_HASH_PREFIX,
    parameters.N,
    parameters.r,
    parameters.p,
    salt.toString("base64"),
    Buffer.from(derived).toString("base64")
  ].join("$");
}

export function parsePasswordHash(stored) {
  if (typeof stored !== "string") return null;
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== PASSWORD_HASH_PREFIX) return null;
  const N = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  if (!Number.isSafeInteger(N) || N < 1024 || N > MAX_SCRYPT_N) return null;
  if (!Number.isSafeInteger(r) || r < 1 || r > 32) return null;
  if (!Number.isSafeInteger(p) || p < 1 || p > 16) return null;
  let salt;
  let hash;
  try {
    salt = Buffer.from(parts[4], "base64");
    hash = Buffer.from(parts[5], "base64");
  } catch {
    return null;
  }
  if (salt.length < 8 || hash.length < 16 || hash.length > 128) return null;
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(parts[4]) || !/^[A-Za-z0-9+/]+={0,2}$/.test(parts[5])) return null;
  return { N, r, p, salt, hash };
}

/**
 * Verify a password in constant time. Corrupt or unknown hash formats fail
 * closed instead of throwing, so authentication endpoints can return a generic
 * credential error.
 */
export async function verifyPassword(password, stored, options = {}) {
  if (typeof password !== "string" || !password || password.length > MAX_PASSWORD_LENGTH * 4) return false;
  const parsed = parsePasswordHash(stored);
  if (!parsed) return false;
  const maxmem = options.maxmem ?? 256 * 1024 * 1024;
  try {
    const derived = Buffer.from(await scrypt(password.normalize("NFKC"), parsed.salt, parsed.hash.length, {
      N: parsed.N,
      r: parsed.r,
      p: parsed.p,
      maxmem
    }));
    return derived.length === parsed.hash.length && timingSafeEqual(derived, parsed.hash);
  } catch {
    return false;
  }
}

/** True when a stored hash uses older/weaker parameters than the current defaults. */
export function passwordHashNeedsRehash(stored, options = {}) {
  const parsed = parsePasswordHash(stored);
  if (!parsed) return true;
  const parameters = resolveParameters(options);
  return parsed.N !== parameters.N || parsed.r !== parameters.r || parsed.p !== parameters.p || parsed.hash.length !== parameters.keyLength;
}
