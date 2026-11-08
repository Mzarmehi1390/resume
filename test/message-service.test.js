import test from "node:test";
import assert from "node:assert/strict";
import { createMessageService } from "../src/application/message-service.js";

function setup() {
  const calls = [];
  const repository = Object.fromEntries(["listPage", "readAll", "updateStatus", "append"].map((name) => [name, async (...args) => { calls.push([name, ...args]); return name; }]));
  const backupManager = Object.fromEntries(["list", "create", "restore"].map((name) => [name, async (...args) => { calls.push([name, ...args]); return name; }]));
  return { calls, repository, backupManager, service: createMessageService({ repository, backupManager }) };
}

test("delegates message reads, updates, and submissions to the repository", async () => {
  const h = setup();
  assert.equal(await h.service.list({ limit: 10, offset: 5, status: "unread" }), "listPage");
  assert.equal(await h.service.getAll(), "readAll");
  assert.equal(await h.service.updateStatus("msg-1", "read"), "updateStatus");
  assert.equal(await h.service.append({ id: "msg-2" }), "append");
  assert.deepEqual(h.calls, [
    ["listPage", { limit: 10, offset: 5, status: "unread" }],
    ["readAll"],
    ["updateStatus", "msg-1", "read"],
    ["append", { id: "msg-2" }]
  ]);
});

test("coordinates backup listing, creation, and guarded restoration", async () => {
  const h = setup();
  assert.equal(await h.service.listBackups(), "list");
  assert.equal(await h.service.createBackup(), "create");
  assert.equal(await h.service.restoreBackup("backup-1", { dryRun: false, expectedChecksum: "abc" }), "restore");
  assert.deepEqual(h.calls, [
    ["list"], ["create"], ["restore", "backup-1", { dryRun: false, expectedChecksum: "abc" }]
  ]);
});

test("validates repository and backup dependencies", () => {
  assert.throws(() => createMessageService({}), /required/);
  assert.throws(() => createMessageService({
    repository: { listPage() {} },
    backupManager: { list() {}, create() {}, restore() {} }
  }), /readAll/);
});
