import crypto from "node:crypto";
import { hashSessionToken } from "../infrastructure/security/session-tokens.js";
import { SESSION_TTL_MS } from "../infrastructure/security/session-policy.js";
import { isValidRole } from "../domain/roles.js";

const SESSION_TOKEN_PATTERN = /^[A-Za-z0-9._~-]{32,256}$/;
const PUBLIC_SESSION_ID_PATTERN = /^[0-9a-f-]{36}$/i;

function createdAtOf(value) {
  return typeof value === "number" ? value : value?.createdAt;
}

function isSessionRecord(value) {
  if (typeof value === "number") return Number.isSafeInteger(value) && value >= 0;
  return Boolean(value) && typeof value === "object" && !Array.isArray(value)
    && Number.isSafeInteger(value.createdAt) && value.createdAt >= 0
    && (value.userId === null || value.userId === undefined ||
      (typeof value.userId === "string" && value.userId.length > 0 && value.userId.length <= 100))
    && isValidRole(value.role);
}

function normalizeSessionUser(user) {
  if (!user || typeof user !== "object" || Array.isArray(user)) {
    throw new TypeError("Session user must be an object with a userId and role");
  }
  if (typeof user.userId !== "string" || !user.userId || user.userId.length > 100) {
    throw new TypeError("Session user requires a valid user ID");
  }
  if (!isValidRole(user.role)) throw new TypeError("Session user requires a valid role");
  return { userId: user.userId, role: user.role };
}

/**
 * Session lifecycle service.
 *
 * New sessions carry an owner (`userId`) and `role`; sessions created without an
 * owner keep the legacy numeric record shape so older stores and integrations
 * continue to work. Every mutation is serialized and rolled back on persistence
 * failure, which keeps the in-memory map and the on-disk file consistent.
 */
export function createAuthService({ sessionStore, persistSessions, createToken, now = Date.now, maxSessions = 10 }) {
  if (!sessionStore || typeof sessionStore.hasValidToken !== "function" ||
      typeof sessionStore.pruneExpired !== "function" ||
      !(sessionStore.sessions instanceof Map) ||
      typeof persistSessions !== "function" || typeof createToken !== "function" ||
      typeof now !== "function" || !Number.isSafeInteger(maxSessions) || maxSessions < 1 || maxSessions > 10_000) {
    throw new TypeError("Auth service requires a session store, persistence, token factory, and clock");
  }

  let mutationQueue = Promise.resolve();
  const publicSessionIds = new Map();
  function publicIdFor(key) {
    if (!publicSessionIds.has(key)) publicSessionIds.set(key, crypto.randomUUID());
    return publicSessionIds.get(key);
  }

  function prunePublicSessionIds() {
    for (const key of publicSessionIds.keys()) {
      if (!sessionStore.sessions.has(key)) publicSessionIds.delete(key);
    }
  }

  function serializeMutation(operation) {
    const result = mutationQueue.then(operation, operation);
    mutationQueue = result.catch(() => {});
    return result;
  }

  function snapshotSessions() {
    const snapshot = new Map();
    for (const [key, value] of sessionStore.sessions) {
      snapshot.set(key, typeof value === "number" ? value : { ...value });
    }
    return snapshot;
  }

  function restoreSessions(snapshot) {
    sessionStore.sessions.clear();
    for (const [key, value] of snapshot) sessionStore.sessions.set(key, value);
  }

  return Object.freeze({
    isAuthenticated(token) {
      if (typeof token !== "string" || !SESSION_TOKEN_PATTERN.test(token)) return false;
      return sessionStore.hasValidToken(token, now());
    },

    /** Resolve the authenticated principal for a token, or null. */
    getSession(token) {
      if (typeof token !== "string" || !SESSION_TOKEN_PATTERN.test(token)) return null;
      const at = now();
      if (!Number.isSafeInteger(at) || !sessionStore.hasValidToken(token, at)) return null;
      const value = sessionStore.sessions.get(hashSessionToken(token));
      if (!isSessionRecord(value)) return null;
      if (typeof value === "number") {
        return { userId: null, role: "admin", createdAt: value, legacy: true };
      }
      return { userId: value.userId ?? null, role: value.role, createdAt: value.createdAt, legacy: false };
    },

    createSession(user) {
      let sessionUser;
      try {
        sessionUser = user == null ? null : normalizeSessionUser(user);
      } catch (error) {
        return Promise.reject(error);
      }
      return serializeMutation(async () => {
        const token = createToken();
        if (typeof token !== "string" || !SESSION_TOKEN_PATTERN.test(token)) {
          throw new TypeError("Token factory must return a URL-safe token between 32 and 256 characters");
        }
        const key = hashSessionToken(token);
        if (sessionStore.sessions.has(key)) {
          throw Object.assign(new Error("Token factory returned a duplicate session token"), { code: "SESSION_TOKEN_CONFLICT" });
        }
        const createdAt = now();
        if (!Number.isSafeInteger(createdAt) || createdAt < 0) throw new TypeError("Session clock must return a valid timestamp");
        const before = snapshotSessions();
        try {
          // Remove stale records before applying the active-session ceiling.
          sessionStore.pruneExpired(createdAt);
          if (sessionStore.sessions.size >= maxSessions) {
            const oldest = [...sessionStore.sessions.entries()]
              .sort((left, right) => createdAtOf(left[1]) - createdAtOf(right[1]));
            const removeCount = sessionStore.sessions.size - maxSessions + 1;
            for (let index = 0; index < removeCount; index += 1) {
              sessionStore.sessions.delete(oldest[index][0]);
            }
          }
          const value = sessionUser ? { userId: sessionUser.userId, role: sessionUser.role, createdAt } : createdAt;
          sessionStore.sessions.set(key, value);
          publicIdFor(key);
          await persistSessions();
        } catch (error) {
          restoreSessions(before);
          prunePublicSessionIds();
          throw error;
        }
        prunePublicSessionIds();
        return token;
      });
    },

    listSessions(currentToken) {
      const at = now();
      const currentKey = typeof currentToken === "string" ? hashSessionToken(currentToken) : null;
      return [...sessionStore.sessions.entries()]
        .filter(([, value]) => {
          const createdAt = createdAtOf(value);
          return isSessionRecord(value) && at >= createdAt && at - createdAt < SESSION_TTL_MS;
        })
        .map(([key, value]) => ({
          id: publicIdFor(key),
          createdAt: createdAtOf(value),
          current: key === currentKey,
          userId: typeof value === "number" ? null : value.userId ?? null,
          role: typeof value === "number" ? "admin" : value.role
        }))
        .sort((a, b) => b.createdAt - a.createdAt);
    },

    revokeSessionById(id) {
      return serializeMutation(async () => {
        if (typeof id !== "string" || !PUBLIC_SESSION_ID_PATTERN.test(id)) return false;
        const entry = [...publicSessionIds.entries()].find(([, publicId]) => publicId === id);
        if (!entry) return false;
        const [key] = entry;
        if (!sessionStore.sessions.has(key)) { publicSessionIds.delete(key); return false; }
        const previous = sessionStore.sessions.get(key);
        sessionStore.sessions.delete(key);
        try { await persistSessions(); }
        catch (error) { sessionStore.sessions.set(key, previous); throw error; }
        publicSessionIds.delete(key);
        return true;
      });
    },

    revokeSession(token) {
      return serializeMutation(async () => {
        if (typeof token !== "string" || !SESSION_TOKEN_PATTERN.test(token)) return false;
        const key = hashSessionToken(token);
        if (!sessionStore.sessions.has(key)) return false;
        const previous = sessionStore.sessions.get(key);
        sessionStore.sessions.delete(key);
        try {
          await persistSessions();
        } catch (error) {
          sessionStore.sessions.set(key, previous);
          throw error;
        }
        publicSessionIds.delete(key);
        return true;
      });
    },

    /** Revoke every session belonging to one user (used when disabling/resetting an account). */
    revokeSessionsForUser(userId) {
      return serializeMutation(async () => {
        if (typeof userId !== "string" || !userId) return 0;
        const keys = [...sessionStore.sessions.entries()]
          .filter(([, value]) => typeof value === "object" && value.userId === userId)
          .map(([key]) => key);
        if (keys.length === 0) return 0;
        const before = snapshotSessions();
        for (const key of keys) sessionStore.sessions.delete(key);
        try {
          await persistSessions();
        } catch (error) {
          restoreSessions(before);
          throw error;
        }
        prunePublicSessionIds();
        return keys.length;
      });
    },

    /** Remove legacy and non-owner sessions while preserving this active owner's sessions. */
    revokeSessionsExceptUser(ownerId) {
      return serializeMutation(async () => {
        if (typeof ownerId !== "string" || !ownerId) throw new TypeError("Owner user ID is required");
        const keys = [...sessionStore.sessions.entries()]
          .filter(([, value]) => typeof value !== "object" || value.userId !== ownerId || value.role !== "admin")
          .map(([key]) => key);
        if (keys.length === 0) return 0;
        const before = snapshotSessions();
        for (const key of keys) sessionStore.sessions.delete(key);
        try {
          await persistSessions();
        } catch (error) {
          restoreSessions(before);
          throw error;
        }
        prunePublicSessionIds();
        return keys.length;
      });
    },

    revokeAllSessions() {
      return serializeMutation(async () => {
        if (sessionStore.sessions.size === 0) return 0;
        const before = snapshotSessions();
        const revoked = sessionStore.sessions.size;
        sessionStore.sessions.clear();
        try {
          await persistSessions();
        } catch (error) {
          restoreSessions(before);
          throw error;
        }
        publicSessionIds.clear();
        return revoked;
      });
    },

    pruneExpiredSessions() {
      return serializeMutation(async () => {
        const at = now();
        if (!Number.isSafeInteger(at) || at < 0) throw new TypeError("Session cleanup time must be a valid timestamp");
        const before = snapshotSessions();
        if (!sessionStore.pruneExpired(at)) return false;
        try {
          await persistSessions();
        } catch (error) {
          restoreSessions(before);
          throw error;
        }
        prunePublicSessionIds();
        return true;
      });
    }
  });
}
