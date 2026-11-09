import crypto from "node:crypto";
import { hashSessionToken } from "../infrastructure/security/session-tokens.js";
import { SESSION_TTL_MS } from "../infrastructure/security/session-policy.js";

const SESSION_TOKEN_PATTERN = /^[A-Za-z0-9._~-]{32,256}$/;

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

  return Object.freeze({
    isAuthenticated(token) {
      if (typeof token !== "string" || !SESSION_TOKEN_PATTERN.test(token)) return false;
      return sessionStore.hasValidToken(token, now());
    },

    createSession() {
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
        const before = new Map(sessionStore.sessions);
        try {
          // Remove stale records before applying the active-session ceiling.
          sessionStore.pruneExpired(createdAt);
          if (sessionStore.sessions.size >= maxSessions) {
            const oldest = [...sessionStore.sessions.entries()]
              .sort((left, right) => left[1] - right[1]);
            const removeCount = sessionStore.sessions.size - maxSessions + 1;
            for (let index = 0; index < removeCount; index += 1) {
              sessionStore.sessions.delete(oldest[index][0]);
            }
          }
          sessionStore.sessions.set(key, createdAt);
          publicIdFor(key);
          await persistSessions();
        } catch (error) {
          sessionStore.sessions.clear();
          for (const [existingKey, existingCreatedAt] of before) {
            sessionStore.sessions.set(existingKey, existingCreatedAt);
          }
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
        .filter(([, createdAt]) => Number.isSafeInteger(createdAt) && at >= createdAt && at - createdAt < SESSION_TTL_MS)
        .map(([key, createdAt]) => ({ id: publicIdFor(key), createdAt, current: key === currentKey }))
        .sort((a, b) => b.createdAt - a.createdAt);
    },
    revokeSessionById(id) {
      return serializeMutation(async () => {
        if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) return false;
        const entry = [...publicSessionIds.entries()].find(([, publicId]) => publicId === id);
        if (!entry) return false;
        const [key] = entry;
        if (!sessionStore.sessions.has(key)) { publicSessionIds.delete(key); return false; }
        const createdAt = sessionStore.sessions.get(key);
        sessionStore.sessions.delete(key);
        try { await persistSessions(); }
        catch (error) { sessionStore.sessions.set(key, createdAt); throw error; }
        publicSessionIds.delete(key);
        return true;
      });
    },
    revokeSession(token) {
      return serializeMutation(async () => {
        if (typeof token !== "string" || !SESSION_TOKEN_PATTERN.test(token)) return false;
        const key = hashSessionToken(token);
        if (!sessionStore.sessions.has(key)) return false;
        const createdAt = sessionStore.sessions.get(key);
        sessionStore.sessions.delete(key);
        try {
          await persistSessions();
        } catch (error) {
          sessionStore.sessions.set(key, createdAt);
          throw error;
        }
        publicSessionIds.delete(key);
        return true;
      });
    },

    revokeAllSessions() {
      return serializeMutation(async () => {
        if (sessionStore.sessions.size === 0) return 0;
        const before = new Map(sessionStore.sessions);
        const revoked = sessionStore.sessions.size;
        sessionStore.sessions.clear();
        try {
          await persistSessions();
        } catch (error) {
          for (const [key, createdAt] of before) sessionStore.sessions.set(key, createdAt);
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
        const before = new Map(sessionStore.sessions);
        if (!sessionStore.pruneExpired(at)) return false;
        try {
          await persistSessions();
        } catch (error) {
          sessionStore.sessions.clear();
          for (const [key, createdAt] of before) sessionStore.sessions.set(key, createdAt);
          throw error;
        }
        prunePublicSessionIds();
        return true;
      });
    }
  });
}
