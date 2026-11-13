import test from "node:test";
import assert from "node:assert/strict";
import { handleAdminContentRoutes, CONTENT_BODY_LIMIT_BYTES } from "../src/http/routes/admin-content-routes.js";

function harness(overrides = {}) {
  const calls = [];
  const response = { headers: {}, setHeader(name, value) { this.headers[name] = value; } };
  const contentRepository = { get: () => ({ revision: 7 }) };
  const dependencies = {
    sendJson(_res, status, body) { calls.push({ status, body }); return { status, body }; },
    readBody: async () => ({}),
    jsonRequestAllowed: () => true,
    originAllowed: () => true,
    isAdmin: () => true,
    authorize: () => true,
    validProfile: () => true,
    validSite: () => true,
    contentRepository,
    getProfile: () => ({ name: "Sample" }),
    getSite: () => ({ title: "Sample site" }),
    saveProfile: async (profile) => profile,
    saveSite: async (site) => ({ profile: { name: "Sample" }, site }),
    contentBackupManager: {
      list: async () => [],
      create: async () => ({ id: "content-backup-1", revision: 7 }),
      restore: async (_id, options) => ({ preview: options.dryRun })
    },
    audit() {},
    log() {},
    ...overrides
  };
  return { calls, response, dependencies };
}

test("returns false for routes outside the admin content group", async () => {
  const h = harness();
  assert.equal(await handleAdminContentRoutes({ method: "GET" }, h.response, new URL("http://localhost/api/profile"), h.dependencies), false);
  assert.deepEqual(h.calls, []);
});

test("requires an authenticated admin for profile reads", async () => {
  const h = harness({ authorize: () => false });
  assert.equal(await handleAdminContentRoutes({ method: "GET" }, h.response, new URL("http://localhost/api/admin/profile"), h.dependencies), true);
  assert.equal(h.calls[0].status, 403);
});

test("returns profile with its revision ETag", async () => {
  const h = harness();
  assert.equal(await handleAdminContentRoutes({ method: "GET" }, h.response, new URL("http://localhost/api/admin/profile"), h.dependencies), true);
  assert.equal(h.response.headers.ETag, '"7"');
  assert.equal(h.calls[0].status, 200);
  assert.deepEqual(h.calls[0].body, { name: "Sample" });
});

test("rejects profile writes from untrusted origins before reading body", async () => {
  let bodyRead = false;
  const h = harness({ originAllowed: () => false, readBody: async () => { bodyRead = true; return {}; } });
  assert.equal(await handleAdminContentRoutes({ method: "PUT", headers: {} }, h.response, new URL("http://localhost/api/admin/profile"), h.dependencies), true);
  assert.equal(h.calls[0].status, 403);
  assert.equal(bodyRead, false);
});

test("requires an If-Match revision before saving profile content", async () => {
  let saved = false;
  const h = harness({ readBody: async () => ({ name: "Updated" }), saveProfile: async () => { saved = true; } });
  assert.equal(await handleAdminContentRoutes({ method: "PUT", headers: {} }, h.response, new URL("http://localhost/api/admin/profile"), h.dependencies), true);
  assert.equal(h.calls[0].status, 428);
  assert.equal(saved, false);
});

test("validates content-backup restore preview input", async () => {
  const h = harness({ readBody: async () => ({ dryRun: "yes", expectedRevision: 7 }) });
  assert.equal(await handleAdminContentRoutes({ method: "POST", headers: {} }, h.response, new URL("http://localhost/api/admin/backups/backup-1/restore"), h.dependencies), true);
  assert.equal(h.calls[0].status, 400);
});

test("rejects null, array, and primitive restore payloads without invoking restore", async () => {
  for (const body of [null, [], "restore", 7]) {
    let restored = false;
    const h = harness({
      readBody: async () => body,
      contentBackupManager: {
        list: async () => [],
        create: async () => ({}),
        restore: async () => { restored = true; return {}; }
      }
    });
    await handleAdminContentRoutes(
      { method: "POST", headers: {} },
      h.response,
      new URL("http://localhost/api/admin/backups/content-backup-1/restore"),
      h.dependencies
    );
    assert.equal(h.calls[0].status, 400);
    assert.equal(restored, false);
  }
});

test("refreshes the application content snapshot after a successful backup restore", async () => {
  let refreshed = 0;
  const h = harness({
    readBody: async () => ({ dryRun: false, expectedRevision: 7 }),
    refreshContent: () => { refreshed += 1; }
  });
  const handled = await handleAdminContentRoutes(
    { method: "POST", headers: {}, requestId: "req-restore" },
    h.response,
    new URL("http://localhost/api/admin/backups/content-backup-1/restore"),
    h.dependencies
  );
  assert.equal(handled, true);
  assert.equal(h.calls[0].status, 200);
  assert.equal(refreshed, 1);
});

test("allows content saves that exceed the small login-body limit", async () => {
  const limits = [];
  const h = harness({
    readBody: async (_req, maxBytes) => {
      limits.push(maxBytes);
      return { ...{}, revision: 7, settings: {} };
    }
  });
  await handleAdminContentRoutes(
    { method: "PUT", headers: {} },
    h.response,
    new URL("http://localhost/api/admin/site"),
    h.dependencies
  );
  assert.deepEqual(limits, [CONTENT_BODY_LIMIT_BYTES]);
  assert.ok(CONTENT_BODY_LIMIT_BYTES > 10_000, "content limit must exceed the login limit");
});

test("does not refresh application content during a dry-run backup preview", async () => {
  let refreshed = 0;
  const h = harness({
    readBody: async () => ({ dryRun: true, expectedRevision: 7 }),
    refreshContent: () => { refreshed += 1; }
  });
  await handleAdminContentRoutes(
    { method: "POST", headers: {} },
    h.response,
    new URL("http://localhost/api/admin/backups/content-backup-1/restore"),
    h.dependencies
  );
  assert.equal(refreshed, 0);
});



test("content editors cannot change administrator-only navigation", async () => {
  let saved = false;
  const currentSite = {
    settings: { defaultTheme: "light" },
    navigation: [{ label: "Home", href: "/" }]
  };
  const nextSite = {
    revision: 7,
    settings: { defaultTheme: "light" },
    navigation: [{ label: "Injected link", href: "/unexpected" }],
    profile: { name: "Editor" }
  };
  const h = harness({
    authorize: (_req, capability) => capability === "content:write",
    getSite: () => currentSite,
    readBody: async () => nextSite,
    saveSite: async () => { saved = true; }
  });
  await handleAdminContentRoutes(
    { method: "PUT", headers: {}, requestId: "req-editor-nav" },
    h.response,
    new URL("http://localhost/api/admin/site"),
    h.dependencies
  );
  assert.equal(h.calls[0].status, 403);
  assert.equal(saved, false);
});
