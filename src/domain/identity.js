/**
 * E-mail identity helpers shared by configuration, persistence, and services.
 * Addresses are stored normalized (trimmed, lower-cased) so uniqueness and
 * authentication are case-insensitive by construction.
 */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MAX_EMAIL_LENGTH = 254;

export function normalizeEmail(email) {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

export function isValidEmail(email) {
  return typeof email === "string" &&
    email.length > 0 &&
    email.length <= MAX_EMAIL_LENGTH &&
    EMAIL_PATTERN.test(email) &&
    !email.includes("..");
}
