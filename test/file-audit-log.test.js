import test from "node:test";
import assert from "node:assert/strict";
import { createFileAuditLog } from "../src/infrastructure/logging/file-audit-log.js";

function request(requestId = "request-1") {
  return { requestId, socket: { remoteAddress: "127.0.0.1" } };
}

test("writes structured audit events in order with request metadata", async () => {
  const writes = [];
  const calls = [];
  const audit = createFileAuditLog({
    filePath: "/data/audit.ndjson",
    mkdir: async () => calls.push("mkdir"),
    appendFile: async (path, line, encoding) => {
      calls.push("append");
      writes.push({ path, entry: JSON.parse(line), encoding });
    },
    now: () => "2026-11-08T12:00:00.000Z"
  });

  await Promise.all([
    audit.record(request("r1"), "profile.updated"),
    audit.record(request("r2"), "site.updated", { sections: ["hero", "about"] })
  ]);

  assert.deepEqual(calls, ["mkdir", "append", "mkdir", "append"]);
  assert.deepEqual(writes.map((item) => item.entry), [
    { timestamp: "2026-11-08T12:00:00.000Z", action: "profile.updated", requestId: "r1", ip: "127.0.0.1" },
    { timestamp: "2026-11-08T12:00:00.000Z", action: "site.updated", requestId: "r2", ip: "127.0.0.1", sections: ["hero", "about"] }
  ]);
  assert.ok(writes.every((item) => item.path === "/data/audit.ndjson" && item.encoding === "utf8"));
});

test("rotates the current file before it exceeds its configured size", async () => {
  const files = new Map();
  const path = "/data/audit.ndjson";
  const statFile = async (name) => {
    if (!files.has(name)) throw Object.assign(new Error("missing"), { code: "ENOENT" });
    return { size: Buffer.byteLength(files.get(name), "utf8") };
  };
  const audit = createFileAuditLog({
    filePath: path,
    mkdir: async () => {},
    statFile,
    renameFile: async (from, to) => {
      if (!files.has(from)) throw Object.assign(new Error("missing"), { code: "ENOENT" });
      files.set(to, files.get(from));
      files.delete(from);
    },
    removeFile: async (name) => {
      if (!files.has(name)) throw Object.assign(new Error("missing"), { code: "ENOENT" });
      files.delete(name);
    },
    appendFile: async (name, line) => files.set(name, (files.get(name) || "") + line),
    maxBytes: 300,
    maxEventBytes: 256,
    maxBackups: 2,
    now: () => "2026-11-08T12:00:00.000Z"
  });

  await audit.record(request(), "first.event", { note: "a".repeat(80) });
  await audit.record(request(), "second.event", { note: "b".repeat(80) });
  assert.match(files.get(path), /second\.event/);
  assert.match(files.get(`${path}.1`), /first\.event/);
});

test("continues after a failed append and reports the failure", async () => {
  const events = [];
  let attempts = 0;
  const audit = createFileAuditLog({
    filePath: "/data/audit.ndjson",
    mkdir: async () => {},
    appendFile: async () => {
      attempts += 1;
      if (attempts === 1) throw new Error("disk unavailable");
    },
    onError: (error, entry) => events.push({ message: error.message, action: entry.action })
  });

  await audit.record(request(), "first.event");
  await audit.record(request(), "second.event");
  await audit.flush();
  assert.equal(attempts, 2);
  assert.deepEqual(events, [{ message: "disk unavailable", action: "first.event" }]);
});

test("rejects invalid actions, reserved metadata, invalid timestamps, and oversized events", async () => {
  const audit = createFileAuditLog({
    filePath: "/audit",
    mkdir: async () => {},
    appendFile: async () => {},
    now: () => "2026-11-08T12:00:00.000Z",
    maxEventBytes: 256
  });
  await assert.rejects(audit.record(null, "action"), TypeError);
  await assert.rejects(audit.record(request(), ""), TypeError);
  await assert.rejects(audit.record(request(), "not an action"), TypeError);
  await assert.rejects(audit.record(request(), "safe.action", { action: "override" }), TypeError);
  await assert.rejects(audit.record(request(), "safe.action", { note: "x".repeat(300) }), /size limit/);

  const invalidClock = createFileAuditLog({
    filePath: "/audit",
    mkdir: async () => {},
    appendFile: async () => {},
    now: () => "not-a-date"
  });
  await assert.rejects(invalidClock.record(request(), "safe.action"), /timestamp/);
});

test("rejects invalid rotation configuration", () => {
  assert.throws(() => createFileAuditLog({
    filePath: "/audit", mkdir: async () => {}, appendFile: async () => {}, maxBackups: -1
  }), TypeError);
});
