import test from "node:test";
import assert from "node:assert/strict";
import {
  hashPassword,
  passwordHashNeedsRehash,
  parsePasswordHash,
  validatePassword,
  verifyPassword
} from "../src/infrastructure/security/passwords.js";

const FAST = { N: 1024, r: 8, p: 1 };

test("enforces the password policy boundaries", () => {
  assert.equal(validatePassword("short").ok, false);
  assert.equal(validatePassword("123456789").ok, false);
  assert.equal(validatePassword("1234567890").ok, true);
  assert.equal(validatePassword("x".repeat(200)).ok, true);
  assert.equal(validatePassword("x".repeat(201)).ok, false);
  assert.equal(validatePassword("          ").ok, false);
  assert.equal(validatePassword(null).ok, false);
});

test("hashes with a self-describing scrypt format and verifies it", async () => {
  const hash = await hashPassword("correct horse battery", FAST);
  assert.match(hash, /^scrypt\$1024\$8\$1\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/);
  const parsed = parsePasswordHash(hash);
  assert.ok(parsed);
  assert.equal(parsed.N, 1024);
  assert.equal(parsed.hash.length, 64);
  assert.equal(await verifyPassword("correct horse battery", hash), true);
  assert.equal(await verifyPassword("incorrect horse battery", hash), false);
});

test("produces a different salt and hash for the same password", async () => {
  const first = await hashPassword("same-password-value", FAST);
  const second = await hashPassword("same-password-value", FAST);
  assert.notEqual(first, second);
  assert.equal(await verifyPassword("same-password-value", first), true);
  assert.equal(await verifyPassword("same-password-value", second), true);
});

test("normalizes unicode passwords before hashing and verification", async () => {
  // NFKC maps the "ﬁ" ligature to "fi"; visually identical input must authenticate.
  const hash = await hashPassword("ﬁnal-secret-value", FAST);
  assert.equal(await verifyPassword("final-secret-value", hash), true);
});

test("fails closed for malformed, truncated, or unknown hash formats", async () => {
  for (const stored of [
    "",
    "plaintext-password",
    "scrypt$1024$8$1$only-four-parts",
    "bcrypt$1024$8$1$c2FsdA==$aGFzaA==",
    "scrypt$abc$8$1$c2FsdA==$aGFzaA==",
    "scrypt$1024$8$1$***$***"
  ]) {
    assert.equal(await verifyPassword("anything-at-all", stored), false);
  }
  assert.equal(parsePasswordHash("scrypt$1024$8$1$c2FsdA==$aGFzaA=="), null);
});

test("rejects tampered hashes without throwing", async () => {
  const hash = await hashPassword("tamper-resistant-password", FAST);
  const parts = hash.split("$");
  parts[5] = Buffer.alloc(64, 1).toString("base64");
  assert.equal(await verifyPassword("tamper-resistant-password", parts.join("$")), false);
});

test("refuses to hash a password that violates the policy", async () => {
  await assert.rejects(() => hashPassword("short", FAST), /does not satisfy the password policy/);
});

test("detects hashes that need rehashing after a parameter upgrade", async () => {
  const hash = await hashPassword("rehash-me-please", FAST);
  assert.equal(passwordHashNeedsRehash(hash, FAST), false);
  assert.equal(passwordHashNeedsRehash(hash, { N: 2048, r: 8, p: 1 }), true);
  assert.equal(passwordHashNeedsRehash("not-a-hash", FAST), true);
});

test("validates scrypt parameters instead of accepting unsafe values", async () => {
  for (const options of [{ N: 0 }, { N: 2048.5 }, { r: 0 }, { p: 0 }, { keyLength: 8 }, { saltBytes: 2 }]) {
    await assert.rejects(() => hashPassword("parameter-check-password", options), TypeError);
  }
});
