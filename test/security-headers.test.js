import test from "node:test";
import assert from "node:assert/strict";
import { createSecurityHeaders } from "../src/http/security-headers.js";

test("creates the shared defensive response header policy", () => {
  const headers = createSecurityHeaders();
  assert.equal(headers["X-Content-Type-Options"], "nosniff");
  assert.equal(headers["X-Frame-Options"], "DENY");
  assert.equal(headers["Referrer-Policy"], "strict-origin-when-cross-origin");
  assert.match(headers["Content-Security-Policy"], /default-src 'self'/);
  assert.match(headers["Content-Security-Policy"], /object-src 'none'/);
  assert.match(headers["Content-Security-Policy"], /frame-ancestors 'none'/);
  assert.doesNotMatch(headers["Content-Security-Policy"], /sha256-/);
  assert.equal(headers["Cross-Origin-Opener-Policy"], "same-origin");
  assert.equal(headers["Cross-Origin-Resource-Policy"], "same-origin");
  assert.equal(headers["X-Permitted-Cross-Domain-Policies"], "none");
  assert.equal(headers["Origin-Agent-Cluster"], "?1");
  assert.equal(headers["Strict-Transport-Security"], undefined);
  assert.equal(Object.isFrozen(headers), true);
});

test("enables HSTS only for production responses", () => {
  const headers = createSecurityHeaders({ isProduction: true });
  assert.equal(headers["Strict-Transport-Security"], "max-age=31536000; includeSubDomains");
});

test("issues a unique CSP nonce usable by isolated custom elements", () => {
  const first = createSecurityHeaders();
  const second = createSecurityHeaders();
  const nonce = first["Content-Security-Policy"].match(/nonce-([A-Za-z0-9_-]+)/)?.[1];
  assert.ok(nonce);
  assert.notEqual(nonce, second["Content-Security-Policy"].match(/nonce-([A-Za-z0-9_-]+)/)?.[1]);
  assert.match(first["Content-Security-Policy"], /script-src 'self' 'nonce-/);
  assert.match(first["Content-Security-Policy"], /style-src 'self' https:\/\/fonts\.googleapis\.com 'nonce-/);
  assert.match(first["Content-Security-Policy"], /worker-src 'self' blob:/);
  assert.match(first["Content-Security-Policy"], /frame-src 'self'/);
  assert.doesNotMatch(first["Content-Security-Policy"], /unsafe-eval/);
});
