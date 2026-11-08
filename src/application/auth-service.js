import { hashSessionToken } from "../infrastructure/security/session-tokens.js";

const SESSION_TOKEN_PATTERN = /^[A-Za-z0-9._~-]{32,256}$/;

export function createAuthService({ sessionStore, persistSessions, createToken, now = Date.now }) {
  if (!sessionStore || typeof sessionStore.hasValidToken !== "function" ||
      typeof sessionStore.pruneExpired !== "function" ||
      !(sessionStore.sessions instanceof Map) ||
      typeof persistSessions !== "function" || typeof createToken !== "function" ||
      typeof now !== "function") {
    throw new TypeError("Auth service requires a session store, persistence, token factory, and clock");
  }

  let mutationQueue = Promise.resolve();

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
        sessionStore.sessions.set(key, createdAt);
        try {
          await persistSessions();
        } catch (error) {
          sessionStore.sessions.delete(key);
          throw error;
        }
        return token;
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
        return true;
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
        return true;
      });
    }
  });
}
