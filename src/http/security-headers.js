import { randomBytes } from "node:crypto";

/**
 * Build the baseline response headers applied to every HTTP request.
 * The returned object is safe to spread into individual responses.
 */
export function createSecurityHeaders({ isProduction = false } = {}) {
  const nonce = randomBytes(18).toString("base64url");
  const headers = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Content-Security-Policy": [
      "default-src 'self'",
      "base-uri 'self'",
      `script-src 'self' 'nonce-${nonce}'`,
      `style-src 'self' https://fonts.googleapis.com 'nonce-${nonce}'`,
      "font-src 'self' https://fonts.gstatic.com",
      "img-src 'self' data:",
      "connect-src 'self'",
      "object-src 'none'",
      "frame-ancestors 'none'",
      "frame-src 'self'",
      "form-action 'self'",
      "manifest-src 'self'",
      "worker-src 'self' blob:"
    ].join("; "),
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
    "X-Permitted-Cross-Domain-Policies": "none",
    "Origin-Agent-Cluster": "?1"
  };
  if (isProduction) headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains";
  return Object.freeze(headers);
}
