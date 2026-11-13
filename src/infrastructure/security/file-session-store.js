import { hashSessionToken } from "./session-tokens.js";
import { SESSION_TTL_MS } from "./session-policy.js";
import { isValidRole } from "../../domain/roles.js";

const LEGACY_TOKEN_PATTERN = /^[0-9a-f-]{36}$/i;
const HASHED_TOKEN_PATTERN = /^[0-9a-f]{64}$/i;
const MAX_SESSIONS = 10_000;

function createdAtOf(value) {
  return typeof value === "number" ? value : value?.createdAt;
}

function validValue(value) {
  if (typeof value === "number") return Number.isSafeInteger(value) && value >= 0;
  return Boolean(value) && typeof value === "object" && !Array.isArray(value)
    && Number.isSafeInteger(value.createdAt) && value.createdAt >= 0
    && isValidRole(value.role)
    && (value.userId === null || value.userId === undefined ||
      (typeof value.userId === "string" && value.userId.length > 0 && value.userId.length <= 100));
}

/**
 * File-backed session store.
 *
 * Records are persisted as a JSON array. Legacy numeric records (`[hash, createdAt]`)
 * remain readable so an upgrade does not log everybody out; new records carry the
 * owning user and role. Unknown or corrupt records fail closed.
 */
export function createFileSessionStore({
  filePath,
  sessions = new Map(),
  exists,
  readFile,
  mkdir,
  atomicWrite,
  chmod,
  hashToken = hashSessionToken,
  now = Date.now,
  ttlMs = SESSION_TTL_MS,
  log = () => {}
}) {
  if (!filePath || typeof exists !== "function" || typeof readFile !== "function" ||
      typeof mkdir !== "function" || typeof atomicWrite !== "function" ||
      typeof chmod !== "function" || !(sessions instanceof Map) ||
      typeof hashToken !== "function" || typeof now !== "function" ||
      typeof log !== "function" || !Number.isSafeInteger(ttlMs) || ttlMs <= 0) {
    throw new TypeError("Session store requires valid storage operations, a session map, clock, hash function, and positive lifetime");
  }

  async function load() {
    let migrated = false;
    if (!exists(filePath)) return { migrated };

    try {
      const savedSessions = JSON.parse(await readFile(filePath, "utf8"));
      if (!Array.isArray(savedSessions) || savedSessions.length > MAX_SESSIONS) {
        throw new Error("Persisted session store has an invalid shape or exceeds the session limit");
      }

      const loaded = new Map();
      for (const entry of savedSessions) {
        let storedKey;
        let value;
        if (Array.isArray(entry)) {
          if (entry.length !== 2) throw new Error("Persisted session entry is invalid");
          const [key, createdAt] = entry;
          if (typeof key !== "string" || !Number.isSafeInteger(createdAt) || createdAt < 0) {
            throw new Error("Persisted session entry contains invalid values");
          }
          storedKey = key;
          value = createdAt;
        } else if (entry && typeof entry === "object" && !Array.isArray(entry)) {
          if (typeof entry.key !== "string" || !Number.isSafeInteger(entry.createdAt) ||
              entry.createdAt < 0 || !isValidRole(entry.role) ||
              (entry.userId !== null && entry.userId !== undefined &&
                (typeof entry.userId !== "string" || entry.userId.length === 0 || entry.userId.length > 100))) {
            throw new Error("Persisted session entry contains invalid values");
          }
          storedKey = entry.key;
          value = {
            userId: entry.userId ?? null,
            role: entry.role,
            createdAt: entry.createdAt
          };
        } else {
          throw new Error("Persisted session entry is invalid");
        }

        const isLegacyToken = LEGACY_TOKEN_PATTERN.test(storedKey);
        const key = HASHED_TOKEN_PATTERN.test(storedKey)
          ? storedKey
          : isLegacyToken ? hashToken(storedKey) : null;
        // Unknown legacy formats are ignored for backwards compatibility.
        if (!key) continue;
        if (typeof key !== "string" || !HASHED_TOKEN_PATTERN.test(key)) {
          throw new Error("Session hash function returned an invalid key");
        }
        if (loaded.has(key)) throw new Error("Persisted session store contains duplicate token hashes");
        loaded.set(key, value);
        if (isLegacyToken) migrated = true;
      }

      // Existing snapshots may have been created with permissive defaults; tighten before loading tokens.
      await chmod(filePath, 0o600);
      for (const [key, value] of loaded) sessions.set(key, value);
      return { migrated };
    } catch (error) {
      log("warn", "session_store.load_failed", { error: error.message });
      throw error;
    }
  }

  async function persist() {
    if (sessions.size > MAX_SESSIONS) throw new Error("Session store exceeds the session limit");
    const entries = [];
    for (const [key, value] of sessions) {
      if (typeof key !== "string" || !HASHED_TOKEN_PATTERN.test(key) || !validValue(value)) {
        throw new Error("Session store contains an invalid record");
      }
      entries.push(typeof value === "number"
        ? [key, value]
        : { key, userId: value.userId ?? null, role: value.role, createdAt: value.createdAt });
    }
    await mkdir();
    await atomicWrite(filePath, JSON.stringify(entries, null, 2));
    await chmod(filePath, 0o600);
  }

  function pruneExpired(at = now()) {
    if (!Number.isSafeInteger(at) || at < 0) throw new TypeError("Session cleanup time must be a valid timestamp");
    const cutoff = at - ttlMs;
    let changed = false;
    for (const [tokenHash, value] of sessions) {
      if (createdAtOf(value) <= cutoff) {
        sessions.delete(tokenHash);
        changed = true;
      }
    }
    return changed;
  }

  function hasValidToken(token, at = now()) {
    if (typeof token !== "string" || !token || !Number.isSafeInteger(at) || at < 0) return false;
    const key = hashToken(token);
    if (typeof key !== "string" || !HASHED_TOKEN_PATTERN.test(key)) return false;
    const value = sessions.get(key);
    if (!validValue(value)) return false;
    const createdAt = createdAtOf(value);
    return Number.isFinite(createdAt) && at - createdAt < ttlMs && at >= createdAt;
  }

  return { sessions, load, persist, pruneExpired, hasValidToken };
}
