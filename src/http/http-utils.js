import crypto from "node:crypto";
import { isIP } from "node:net";

export function sendJson(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'"
  });
  res.end(JSON.stringify(payload));
}

export function readBody(req, maxBytes = 10_000) {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) {
    return Promise.reject(new TypeError("Request body limit must be a positive safe integer"));
  }
  return new Promise((resolve, reject) => {
    const chunks = [];
    let receivedBytes = 0;
    let settled = false;
    const declaredLengthHeader = req.headers?.["content-length"];
    if (declaredLengthHeader !== undefined) {
      const declaredLength = Number(declaredLengthHeader);
      if (!/^\d+$/.test(String(declaredLengthHeader)) ||
          !Number.isSafeInteger(declaredLength) || declaredLength > maxBytes) {
        settled = true;
        req.resume();
        reject(new Error(declaredLength > maxBytes ? "body_too_large" : "invalid_content_length"));
        return;
      }
    }
    req.on("data", (chunk) => {
      if (settled) return;
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      receivedBytes += buffer.length;
      if (receivedBytes > maxBytes) {
        settled = true;
        chunks.length = 0;
        reject(new Error("body_too_large"));
        req.resume();
        return;
      }
      chunks.push(buffer);
    });
    req.on("end", () => {
      if (settled) return;
      settled = true;
      try {
        const bytes = Buffer.concat(chunks, receivedBytes);
        const body = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
        resolve(JSON.parse(body || "{}"));
      } catch {
        reject(new Error("invalid_json"));
      }
    });
    req.on("error", (error) => {
      if (settled) return;
      settled = true;
      reject(error);
    });
  });
}

/**
 * Read a raw binary body with a hard byte limit.
 * Used for image uploads where the payload is not JSON; the declared length is
 * checked before receiving data and the streaming limit is enforced as well.
 */
export function readBinaryBody(req, maxBytes = 2 * 1024 * 1024) {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) {
    return Promise.reject(new TypeError("Binary body limit must be a positive safe integer"));
  }
  return new Promise((resolve, reject) => {
    const chunks = [];
    let receivedBytes = 0;
    let settled = false;
    const declaredLengthHeader = req.headers?.["content-length"];
    if (declaredLengthHeader !== undefined) {
      const declaredLength = Number(declaredLengthHeader);
      if (!/^\d+$/.test(String(declaredLengthHeader)) || !Number.isSafeInteger(declaredLength) || declaredLength > maxBytes) {
        req.resume();
        reject(new Error("body_too_large"));
        return;
      }
    }
    req.on("data", (chunk) => {
      if (settled) return;
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      receivedBytes += buffer.length;
      if (receivedBytes > maxBytes) {
        settled = true;
        chunks.length = 0;
        reject(new Error("body_too_large"));
        req.resume();
        return;
      }
      chunks.push(buffer);
    });
    req.on("end", () => {
      if (settled) return;
      settled = true;
      resolve(Buffer.concat(chunks, receivedBytes));
    });
    req.on("error", (error) => {
      if (settled) return;
      settled = true;
      reject(error);
    });
  });
}

export function escapeXml(value) {  return String(value).replace(/[<>&'"]/g, (character) => ({
    "<": "&lt;",
    ">": "&gt;",
    "&": "&amp;",
    "'": "&apos;",
    '"': "&quot;"
  })[character]);
}

export function secureStringEqual(left, right) {
  const leftBuffer = Buffer.from(String(left));
  const rightBuffer = Buffer.from(String(right));
  if (leftBuffer.length !== rightBuffer.length) return false;
  return crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

export function clientAddress(req, trustProxy = false, trustedProxyHops = 1, trustedProxyAddresses = []) {
  const remoteAddress = req.socket?.remoteAddress || "unknown";
  if (!trustProxy || !Number.isSafeInteger(trustedProxyHops) || trustedProxyHops < 1 ||
      !Array.isArray(trustedProxyAddresses) || !trustedProxyAddresses.includes(remoteAddress)) return remoteAddress;

  const forwardedFor = req.headers?.["x-forwarded-for"];
  if (typeof forwardedFor !== "string") return remoteAddress;
  const addresses = forwardedFor.split(",").map((value) => value.trim());
  if (addresses.some((address) => isIP(address) === 0) || addresses.length < trustedProxyHops) return remoteAddress;

  // The trusted edge proxy must append the address it observed. Select from
  // the right so client-supplied values at the left cannot spoof the limiter key.
  return addresses[addresses.length - trustedProxyHops];
}

export function originAllowed(req) {
  const origin = req.headers?.origin;
  if (!origin) return true;
  try {
    const parsed = new URL(origin);
    return ["http:", "https:"].includes(parsed.protocol) &&
      !parsed.username && !parsed.password &&
      parsed.host === req.headers.host &&
      parsed.origin === `${parsed.protocol}//${req.headers.host}` &&
      !parsed.search && !parsed.hash && (parsed.pathname === "/" || parsed.pathname === "");
  } catch {
    return false;
  }
}

export function jsonRequestAllowed(req) {
  return String(req.headers["content-type"] || "").toLowerCase().split(";")[0].trim() === "application/json";
}

export function requestId(req) {
  const candidate = String(req.headers["x-request-id"] || "");
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(candidate)
    ? candidate
    : crypto.randomUUID();
}

export function cookies(req) {
  const parsed = {};
  for (const part of (req.headers.cookie || "").split(";").filter(Boolean)) {
    const [key, ...value] = part.trim().split("=");
    if (!key) continue;
    try {
      parsed[key] = decodeURIComponent(value.join("="));
    } catch {
      parsed[key] = "";
    }
  }
  return parsed;
}
