import test from "node:test";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { createServerConfig } from "../src/config/server-config.js";

const root = resolve("/srv/portfolio");

test("uses safe development defaults", () => {
  const config = createServerConfig({}, root);
  assert.equal(config.port, 3000);
  assert.equal(config.host, "0.0.0.0");
  assert.equal(config.dataDir, resolve(root, "data"));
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
    ADMIN_PASSWORD: "configured-secret",
    ADMIN_EMAIL: "owner@example.com",
    MESSAGE_RETENTION_DAYS: "0"
  }, root);
  assert.equal(config.dataDir, resolve(root, "runtime-data"));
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

test("production requires an explicit administrator password", () => {
  assert.throws(() => createServerConfig({
    NODE_ENV: "production",
    SITE_URL: "https://portfolio.example",
    ADMIN_EMAIL: "owner@example.com",
    MESSAGE_RETENTION_DAYS: "0"
  }), /ADMIN_PASSWORD is required/);
});

test("exposes account, registration, and logging configuration defaults", () => {
  const config = createServerConfig({}, root);
  assert.equal(config.adminEmail, "admin@example.com");
  assert.equal(config.adminName, "Site administrator");
  assert.equal(config.allowRegistration, false);
  assert.equal(config.logLevel, "info");

  const configured = createServerConfig({
    ADMIN_EMAIL: "Owner@Example.COM",
    ADMIN_NAME: "Owner",
    ALLOW_REGISTRATION: "true",
    LOG_LEVEL: "warn"
  }, root);
  assert.equal(configured.adminEmail, "owner@example.com");
  assert.equal(configured.adminName, "Owner");
  assert.equal(configured.allowRegistration, true);
  assert.equal(configured.logLevel, "warn");
});

test("rejects invalid admin e-mail and log level values", () => {
  assert.throws(() => createServerConfig({ ADMIN_EMAIL: "not-an-email" }, root), /ADMIN_EMAIL must be/);
  assert.throws(() => createServerConfig({ LOG_LEVEL: "verbose" }, root), /LOG_LEVEL must be/);
});


test("configures optional contact email as an all-or-nothing provider", () => {
  const disabled = createServerConfig({}, root);
  assert.equal(disabled.emailApiKey, "");
  assert.equal(disabled.emailFrom, "");
  assert.equal(disabled.contactNotificationEmail, "");

  const configured = createServerConfig({
    EMAIL_API_KEY: "re_test_secret",
    EMAIL_FROM: "Portfolio <site@example.com>",
    CONTACT_NOTIFICATION_EMAIL: "owner@example.com"
  }, root);
  assert.equal(configured.emailApiKey, "re_test_secret");
  assert.equal(configured.emailFrom, "Portfolio <site@example.com>");
  assert.equal(configured.contactNotificationEmail, "owner@example.com");

  for (const env of [
    { EMAIL_API_KEY: "re_secret" },
    { EMAIL_FROM: "site@example.com" },
    { CONTACT_NOTIFICATION_EMAIL: "owner@example.com" }
  ]) {
    assert.throws(() => createServerConfig(env, root), /EMAIL_API_KEY, EMAIL_FROM, and CONTACT_NOTIFICATION_EMAIL must be set together/);
  }
  assert.throws(() => createServerConfig({
    EMAIL_API_KEY: "re_secret",
    EMAIL_FROM: "site@example.com",
    CONTACT_NOTIFICATION_EMAIL: "not-an-email"
  }, root), /CONTACT_NOTIFICATION_EMAIL must be a valid e-mail address/);
});
