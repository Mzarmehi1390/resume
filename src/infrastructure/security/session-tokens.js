import { createHash } from "node:crypto";

export function hashSessionToken(token) {
  if (typeof token !== "string" || !token) throw new TypeError("Session token is required");
  return createHash("sha256").update(token).digest("hex");
}
