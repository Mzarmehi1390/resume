import { hashSessionToken } from "../infrastructure/security/session-tokens.js";

export function createAuthService({ sessionStore, persistSessions, createToken, now = Date.now }) {
  if (!sessionStore || typeof sessionStore.hasValidToken !== "function" ||
      !(sessionStore.sessions instanceof Map) ||
      typeof persistSessions !== "function" || typeof createToken !== "function" ||
      typeof now !== "function") {
    throw new TypeError("Auth service requires a session store, persistence, token factory, and clock");
  }

  return Object.freeze({
    isAuthenticated(token) {
      return sessionStore.hasValidToken(token, now());
    },

    async createSession() {
      const token = createToken();
      if (typeof token !== "string" || !token) throw new TypeError("Token factory must return a non-empty string");
      const key = hashSessionToken(token);
      sessionStore.sessions.set(key, now());
      try {
        await persistSessions();
      } catch (error) {
        sessionStore.sessions.delete(key);
        throw error;
      }
      return token;
    },

    async revokeSession(token) {
      if (typeof token !== "string" || !token) return false;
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
    }
  });
}
