import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";

const COMPRESSIBLE = /^(text\/|application\/(json|xml|javascript|manifest\+json)|image\/svg\+xml)/i;
const MAX_COMPRESS_BYTES = 1024 * 1024;

export function acceptsGzip(req) {
  const header = String(req.headers?.["accept-encoding"] || "");
  return /(^|,)\s*gzip\s*(;|,|$)/i.test(header);
}

export function isCompressible(contentType) {
  return COMPRESSIBLE.test(String(contentType || ""));
}

/**
 * Compress a text response when it is worth it. Small bodies stay as-is to avoid
 * overhead, and an absent `Accept-Encoding` never receives an encoded body.
 */
export function encodeBody(req, body, contentType) {
  const buffer = Buffer.isBuffer(body) ? body : Buffer.from(String(body), "utf8");
  if (buffer.length < 1024 || buffer.length > MAX_COMPRESS_BYTES ||
      !isCompressible(contentType) || !acceptsGzip(req)) {
    return { body, buffer, encoding: null };
  }
  return { body: gzipSync(buffer, { level: 6 }), buffer, encoding: "gzip" };
}

export function etagFor(body) {
  const buffer = Buffer.isBuffer(body) ? body : Buffer.from(String(body), "utf8");
  return `"${createHash("sha1").update(buffer).digest("base64url")}"`;
}

export function isNotModified(req, etag) {
  const header = req.headers?.["if-none-match"];
  if (typeof header !== "string" || !header) return false;
  return header.split(",").some((candidate) => candidate.trim() === etag || candidate.trim() === "*");
}
