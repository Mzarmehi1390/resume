import test from "node:test";
import assert from "node:assert/strict";
import { createServerConfig } from "../src/config/server-config.js";

test("uses safe development defaults", () => {
  const config = createServerConfig({}, "/srv/portfolio");
  assert.equal(config.port, 3000);
  assert.equal(config.host, "0.0.0.0");
  assert.equal(config.dataDir, "/srv/portfolio/data");
  assert.equal(config.siteUrl, "http://localhost:3000");
  assert.equal(config.isProduction, false);
  assert.equal(config.trustProxy, false);
  assert.equal(config.trustedProxyHops, 1);
  assert.deepEqual(config.trustedProxyAddresses, []);
  assert.equal(config.adminPassword, "change-me-now");
  assert.equal(Object.isFrozen(config), true);
});

test("resolves configured values and normalizes the site URL", () => {
  const config = createServerConfig({
    NODE_ENV: "production",
    DATA_DIR: "./runtime-data",
    PORT: "8080",
    HOST: "127.0.0.1",
    SITE_URL: "https://portfolio.example/",
    TRUST_PROXY: "true",
    TRUST_PROXY_HOPS: "2",
    TRUST_PROXY_ADDRESSES: "127.0.0.1, ::1",
    ADMIN_PASSWORD: "configured-secret"
  }, "/srv/portfolio");
  assert.equal(config.dataDir, "/srv/portfolio/runtime-data");
  assert.equal(config.port, 8080);
  assert.equal(config.host, "127.0.0.1");
  assert.equal(config.siteUrl, "https://portfolio.example");
  assert.equal(config.isProduction, true);
  assert.equal(config.trustProxy, true);
  assert.equal(config.trustedProxyHops, 2);
  assert.deepEqual(config.trustedProxyAddresses, ["127.0.0.1", "::1"]);
  assert.equal(Object.isFrozen(config.trustedProxyAddresses), true);
  assert.equal(config.adminPassword, "configured-secret");
});

test("rejects invalid ports instead of silently selecting a fallback", () => {
  for (const PORT of ["abc", "0", "65536", "3.5"]) {
    assert.throws(() => createServerConfig({ PORT }), /PORT must be an integer/);
  }
});

test("rejects unsupported or credential-bearing site URLs", () => {
  assert.throws(() => createServerConfig({ SITE_URL: "ftp://example.com" }), /SITE_URL must use HTTP or HTTPS/);
  assert.throws(() => createServerConfig({ SITE_URL: "https://user:pass@example.com" }), /must not contain credentials/);
});

test("rejects invalid trusted proxy hop counts", () => {
  for (const TRUST_PROXY_HOPS of ["0", "-1", "1.5", "11", "many"]) {
    assert.throws(() => createServerConfig({ TRUST_PROXY_HOPS }), /TRUST_PROXY_HOPS must be an integer/);
  }
});

test("rejects invalid or duplicate trusted proxy addresses", () => {
  for (const TRUST_PROXY_ADDRESSES of ["not-an-ip", "127.0.0.1, 127.0.0.1", "10.0.0.1/24"]) {
    assert.throws(() => createServerConfig({ TRUST_PROXY_ADDRESSES }), /TRUST_PROXY_ADDRESSES must be/);
  }
});

test("production without an explicit admin password remains unconfigured", () => {
  const config = createServerConfig({ NODE_ENV: "production" });
  assert.equal(config.adminPassword, "");
});
