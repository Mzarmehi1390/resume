import { hashSessionToken } from "./session-tokens.js";
import { SESSION_TTL_MS } from "./session-policy.js";

const LEGACY_TOKEN_PATTERN = /^[0-9a-f-]{36}$/i;
const HASHED_TOKEN_PATTERN = /^[0-9a-f]{64}$/i;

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
      if (!Array.isArray(savedSessions) || savedSessions.length > 10_000) {
        throw new Error("Persisted session store has an invalid shape or exceeds the session limit");
      }

      const loaded = new Map();
      for (const entry of savedSessions) {
        if (!Array.isArray(entry) || entry.length !== 2) {
          throw new Error("Persisted session entry is invalid");
        }
        const [storedKey, createdAt] = entry;
        if (typeof storedKey !== "string" || !Number.isSafeInteger(createdAt) || createdAt < 0) {
          throw new Error("Persisted session entry contains invalid values");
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
        loaded.set(key, createdAt);
        if (isLegacyToken) migrated = true;
      }

      for (const [key, createdAt] of loaded) sessions.set(key, createdAt);
      return { migrated };
    } catch (error) {
      log("warn", "session_store.load_failed", { error: error.message });
      throw error;
    }
  }

  async function persist() {
    if (sessions.size > 10_000) throw new Error("Session store exceeds the session limit");
    const entries = [];
    for (const [key, createdAt] of sessions) {
      if (typeof key !== "string" || !HASHED_TOKEN_PATTERN.test(key) ||
          !Number.isSafeInteger(createdAt) || createdAt < 0) {
        throw new Error("Session store contains an invalid record");
      }
      entries.push([key, createdAt]);
    }
    await mkdir();
    await atomicWrite(filePath, JSON.stringify(entries, null, 2));
    await chmod(filePath, 0o600);
  }

  function pruneExpired(at = now()) {
    if (!Number.isSafeInteger(at) || at < 0) throw new TypeError("Session cleanup time must be a valid timestamp");
    const cutoff = at - ttlMs;
    let changed = false;
    for (const [tokenHash, createdAt] of sessions) {
      if (createdAt <= cutoff) {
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
    const createdAt = sessions.get(key);
    return Number.isFinite(createdAt) && at - createdAt < ttlMs && at >= createdAt;
  }

  return { sessions, load, persist, pruneExpired, hasValidToken };
}
