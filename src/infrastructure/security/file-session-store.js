import { hashSessionToken } from "./session-tokens.js";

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
  ttlMs = 8 * 60 * 60 * 1000,
  log = () => {}
}) {
  if (!filePath || typeof exists !== "function" || typeof readFile !== "function" ||
      typeof mkdir !== "function" || typeof atomicWrite !== "function" ||
      typeof chmod !== "function") {
    throw new TypeError("Session store requires a file path and filesystem operations");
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
    await mkdir();
    await atomicWrite(filePath, JSON.stringify([...sessions.entries()], null, 2));
    await chmod(filePath, 0o600);
  }

  function pruneExpired(at = now()) {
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
    if (typeof token !== "string" || !token) return false;
    const createdAt = sessions.get(hashToken(token));
    return Number.isFinite(createdAt) && at - createdAt < ttlMs && at >= createdAt;
  }

  return { sessions, load, persist, pruneExpired, hasValidToken };
}
