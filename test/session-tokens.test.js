import test from "node:test";
import assert from "node:assert/strict";
import { hashSessionToken } from "../src/infrastructure/security/session-tokens.js";

test("hashes session tokens deterministically without retaining the raw token", () => {
  const token = "sample-session-token-for-tests";
  const firstHash = hashSessionToken(token);
  assert.match(firstHash, /^[0-9a-f]{64}$/);
  assert.equal(hashSessionToken(token), firstHash);
  assert.notEqual(firstHash, token);
  assert.notEqual(hashSessionToken("another-session-token"), firstHash);
});

test("rejects empty or non-string session tokens", () => {
  assert.throws(() => hashSessionToken(""), /required/);
  assert.throws(() => hashSessionToken(null), /required/);
});
