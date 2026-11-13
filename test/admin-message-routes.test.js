import test from "node:test";
import assert from "node:assert/strict";
import { handleAdminMessageRoutes } from "../src/http/routes/admin-message-routes.js";

function harness(overrides = {}) {
  const calls = [];
  const response = {};
  const dependencies = {
    sendJson(_res, status, body) { calls.push({ status, body }); return { status, body }; },
    readBody: async () => ({}),
    jsonRequestAllowed: () => true,
    originAllowed: () => true,
    isAdmin: () => true,
    authorize: () => true,
    getProfile: () => ({ name: "Sample" }),
    getSite: () => ({ title: "Sample site" }),
    messageService: {
      list: async (options) => ({ items: [], total: 0, ...options }),
      getAll: async () => [],
      updateStatus: async () => null,
      listBackups: async () => [], createBackup: async () => ({ id: "backup-1", count: 0 }), restoreBackup: async () => ({ dryRun: true })
    },
    audit() {},
    log() {},
    readNdjson: async () => [],
    ...overrides
  };
  return { calls, response, dependencies };
}

test("returns false for routes outside the admin message group", async () => {
  const h = harness();
  assert.equal(await handleAdminMessageRoutes({ method: "GET" }, h.response, new URL("http://localhost/api/profile"), h.dependencies), false);
  assert.deepEqual(h.calls, []);
});

test("requires an authenticated admin for message listing", async () => {
  const h = harness({ authorize: () => false });
  const result = await handleAdminMessageRoutes({ method: "GET" }, h.response, new URL("http://localhost/api/admin/messages"), h.dependencies);
  assert.equal(result, true);
  assert.equal(h.calls.at(-1).status, 403);
});

test("validates message pagination before querying the repository", async () => {
  let queried = false;
  const h = harness({ messageService: { list: async () => { queried = true; return {}; } } });
  const result = await handleAdminMessageRoutes({ method: "GET" }, h.response, new URL("http://localhost/api/admin/messages?limit=500&status=invalid"), h.dependencies);
  assert.equal(result, true);
  assert.equal(h.calls.at(-1).status, 400);
  assert.equal(queried, false);
});

test("passes validated pagination filters to the message repository", async () => {
  let received;
  const h = harness({ messageService: { list: async (options) => { received = options; return { items: [], total: 0 }; } } });
  const result = await handleAdminMessageRoutes({ method: "GET" }, h.response, new URL("http://localhost/api/admin/messages?limit=10&offset=20&status=unread"), h.dependencies);
  assert.equal(result, true);
  assert.equal(h.calls.at(-1).status, 200);
  assert.deepEqual(received, { limit: 10, offset: 20, status: "unread" });
});

test("rejects cross-origin message status updates before reading the body", async () => {
  let bodyRead = false;
  const h = harness({ originAllowed: () => false, readBody: async () => { bodyRead = true; return { status: "read" }; } });
  const result = await handleAdminMessageRoutes({ method: "PATCH" }, h.response, new URL("http://localhost/api/admin/messages/message-1"), h.dependencies);
  assert.equal(result, true);
  assert.equal(h.calls.at(-1).status, 403);
  assert.equal(bodyRead, false);
});


test("exports current content through injected getters", async () => {
  const h = harness();
  const result = await handleAdminMessageRoutes({ method: "GET" }, h.response, new URL("http://localhost/api/admin/export"), h.dependencies);
  assert.equal(result, true);
  assert.equal(h.calls[0].status, 200);
  assert.deepEqual(h.calls[0].body.profile, { name: "Sample" });
  assert.deepEqual(h.calls[0].body.site, { title: "Sample site" });
});

test("reads audit events through an injected reader for admin statistics", async () => {
  const events = [{ action: "profile.updated" }];
  let read = false;
  const h = harness({
    readAuditEvents: async () => { read = true; return events; },
    messageService: { getAll: async () => [{ status: "unread" }, { status: "read" }] }
  });
  const result = await handleAdminMessageRoutes(
    { method: "GET" },
    h.response,
    new URL("http://localhost/api/admin/stats"),
    h.dependencies
  );
  assert.equal(result, true);
  assert.equal(read, true);
  assert.equal(h.calls[0].status, 200);
  assert.deepEqual(h.calls[0].body.audit, events);
  assert.deepEqual(h.calls[0].body.messages, { total: 2, unread: 1 });
});

test("rejects malformed message-backup restore bodies before invoking restore", async () => {
  for (const body of [null, [], "invalid", 42]) {
    let restored = false;
    const h = harness({
      readBody: async () => body,
      messageService: {
        listBackups: async () => [], createBackup: async () => ({}),
        restoreBackup: async () => { restored = true; return {}; }
      }
    });
    const result = await handleAdminMessageRoutes(
      { method: "POST" },
      h.response,
      new URL("http://localhost/api/admin/message-backups/backup-1/restore"),
      h.dependencies
    );
    assert.equal(result, true);
    assert.equal(h.calls.at(-1).status, 400);
    assert.equal(restored, false);
  }
});

test("returns not found for malformed message-backup identifiers", async () => {
  let restored = false;
  const h = harness({
    readBody: async () => ({ dryRun: true }),
    messageService: {
      listBackups: async () => [], createBackup: async () => ({}),
      restoreBackup: async () => { restored = true; return {}; }
    }
  });
  const result = await handleAdminMessageRoutes(
    { method: "POST" },
    h.response,
    new URL("http://localhost/api/admin/message-backups/%E0%A4%A/restore"),
    h.dependencies
  );
  assert.equal(result, true);
  assert.equal(h.calls.at(-1).status, 404);
  assert.equal(restored, false);
});
