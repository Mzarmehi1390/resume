import { SESSION_COOKIE_MAX_AGE_SECONDS } from "../infrastructure/security/session-policy.js";

/**
 * Build the `Set-Cookie` value for a session token.
 * `SameSite=Strict` plus an origin check on mutating requests provides the CSRF
 * boundary; `HttpOnly` keeps the token out of reach of scripts and `Secure` is
 * added in production (where the `__Host-` prefix requires it).
 */
export function buildSessionCookie(name, token, { secure = false, maxAgeSeconds = SESSION_COOKIE_MAX_AGE_SECONDS } = {}) {
  return `${name}=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAgeSeconds}${secure ? "; Secure" : ""}`;
}

export function buildExpiredSessionCookie(name, { secure = false } = {}) {
  return `${name}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secure ? "; Secure" : ""}`;
}
