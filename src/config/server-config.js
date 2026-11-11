import { isIP } from "node:net";
import { isAbsolute, resolve } from "node:path";
import { isValidEmail, normalizeEmail } from "../domain/identity.js";

const DEFAULT_PORT = 3000;
const DEFAULT_HOST = "0.0.0.0";
const DEFAULT_SITE_URL = "http://localhost:3000";
const DEFAULT_ADMIN_EMAIL = "admin@example.com";
const LOG_LEVELS = ["debug", "info", "warn", "error", "silent"];

function parseLogLevel(value) {
  if (value === undefined || value === null || value === "") return "info";
  const level = String(value).toLowerCase();
  if (!LOG_LEVELS.includes(level)) throw new TypeError(`LOG_LEVEL must be one of: ${LOG_LEVELS.join(", ")}`);
  return level;
}

function parseAdminEmail(value, isProduction = false) {
  if (isProduction && (typeof value !== "string" || value.trim() === "")) {
    throw new TypeError("ADMIN_EMAIL is required in production.");
  }
  const email = normalizeEmail(value || DEFAULT_ADMIN_EMAIL);
  if (!isValidEmail(email)) throw new TypeError("ADMIN_EMAIL must be a valid e-mail address.");
  return email;
}

function parseMessageRetentionDays(value, isProduction = false) {
  if (isProduction && (value === undefined || value === null || value === "")) {
    throw new TypeError("MESSAGE_RETENTION_DAYS must be set explicitly in production (0 keeps messages forever).");
  }
  if (value === undefined || value === null || value === "") return 0;
  const days = Number(value);
  if (!Number.isSafeInteger(days) || days < 0 || days > 3650) {
    throw new TypeError("MESSAGE_RETENTION_DAYS must be an integer between 0 and 3650.");
  }
  return days;
}

function parseContactEmailConfig(env) {
  const apiKey = String(env.EMAIL_API_KEY || "").trim();
  const from = String(env.EMAIL_FROM || "").trim();
  const recipient = normalizeEmail(env.CONTACT_NOTIFICATION_EMAIL || "");
  const configuredCount = [apiKey, from, recipient].filter(Boolean).length;
  if (configuredCount !== 0 && configuredCount !== 3) {
    throw new TypeError("EMAIL_API_KEY, EMAIL_FROM, and CONTACT_NOTIFICATION_EMAIL must be set together.");
  }
  if (configuredCount === 0) return { emailApiKey: "", emailFrom: "", contactNotificationEmail: "" };

  const senderMatch = from.match(/^.*<([^<>]+)>$/);
  const senderAddress = (senderMatch ? senderMatch[1] : from).trim();
  if (/[\\u0000-\\u001f\\u007f]/.test(from) || !isValidEmail(senderAddress)) {
    throw new TypeError("EMAIL_FROM must contain a valid sender e-mail address.");
  }
  if (!isValidEmail(recipient)) {
    throw new TypeError("CONTACT_NOTIFICATION_EMAIL must be a valid e-mail address.");
  }
  return { emailApiKey: apiKey, emailFrom: from, contactNotificationEmail: recipient };
}

function parsePort(value) {
  if (value === undefined || value === null || value === "") return DEFAULT_PORT;
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new TypeError("PORT must be an integer between 1 and 65535.");
  }
  return port;
}

function parseTrustedProxyHops(value) {
  if (value === undefined || value === null || value === "") return 1;
  const hops = Number(value);
  if (!Number.isSafeInteger(hops) || hops < 1 || hops > 10) {
    throw new TypeError("TRUST_PROXY_HOPS must be an integer between 1 and 10.");
  }
  return hops;
}

function parseTrustedProxyAddresses(value) {
  if (value === undefined || value === null || value.trim() === "") return Object.freeze([]);
  const addresses = value.split(",").map((item) => item.trim());
  if (addresses.some((address) => isIP(address) === 0) || new Set(addresses).size !== addresses.length) {
    throw new TypeError("TRUST_PROXY_ADDRESSES must be a comma-separated list of unique IP addresses.");
  }
  return Object.freeze(addresses);
}

function parseSiteUrl(value, isProduction = false) {
  if (isProduction && (typeof value !== "string" || value.trim() === "")) {
    throw new TypeError("SITE_URL is required in production.");
  }
  const raw = value || DEFAULT_SITE_URL;
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new TypeError("SITE_URL must be a valid absolute URL.");
  }
  if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) {
    throw new TypeError("SITE_URL must use HTTP or HTTPS and must not contain credentials.");
  }
  if (isProduction && parsed.protocol !== "https:") {
    throw new TypeError("SITE_URL must use HTTPS in production.");
  }
  if (parsed.pathname !== "/" || parsed.search || parsed.hash) {
    throw new TypeError("SITE_URL must be an origin without a path, query, or fragment.");
  }
  return parsed.origin;
}

/**
 * Resolve and validate the process environment once, at startup.
 * The returned object is immutable so runtime modules share one configuration.
 */
export function createServerConfig(env = process.env, rootDirectory = process.cwd()) {
  const isProduction = env.NODE_ENV === "production";
  const configuredDataDir = env.DATA_DIR;
  const dataDir = configuredDataDir
    ? (isAbsolute(configuredDataDir) ? resolve(configuredDataDir) : resolve(rootDirectory, configuredDataDir))
    : resolve(rootDirectory, "data");
  const adminPassword = env.ADMIN_PASSWORD || (isProduction ? "" : "change-me-now");
  if (isProduction && !adminPassword) throw new TypeError("ADMIN_PASSWORD is required in production.");

  return Object.freeze({
    rootDirectory: resolve(rootDirectory),
    dataDir,
    port: parsePort(env.PORT),
    host: env.HOST || DEFAULT_HOST,
    siteUrl: parseSiteUrl(env.SITE_URL, isProduction),
    isProduction,
    trustProxy: env.TRUST_PROXY === "true",
    trustedProxyHops: parseTrustedProxyHops(env.TRUST_PROXY_HOPS),
    trustedProxyAddresses: parseTrustedProxyAddresses(env.TRUST_PROXY_ADDRESSES),
    adminPassword,
    adminEmail: parseAdminEmail(env.ADMIN_EMAIL, isProduction),
    adminName: (env.ADMIN_NAME || "Site administrator").slice(0, 120),
    allowRegistration: env.ALLOW_REGISTRATION === "true",
    messageRetentionDays: parseMessageRetentionDays(env.MESSAGE_RETENTION_DAYS, isProduction),
    ...parseContactEmailConfig(env),
    logLevel: parseLogLevel(env.LOG_LEVEL)
  });
}
