import test from "node:test";
import assert from "node:assert/strict";
import { createFileJsonLog } from "../src/infrastructure/logging/file-json-log.js";

function harness({ maxBytes = 1_000, maxBackups = 2, initial = {} } = {}) {
  const files = new Map(Object.entries(initial));
  const operations = [];
  const errors = [];
  const log = createFileJsonLog({
    filePath: "/data/application.ndjson",
    mkdir: async () => { operations.push("mkdir"); },
    appendFile: async (path, line) => {
      operations.push(["append", path]);
      files.set(path, (files.get(path) || "") + line);
    },
    statFile: async (path) => {
      if (!files.has(path)) throw Object.assign(new Error("missing"), { code: "ENOENT" });
      return { size: Buffer.byteLength(files.get(path), "utf8") };
    },
    renameFile: async (source, destination) => {
      if (!files.has(source)) throw Object.assign(new Error("missing"), { code: "ENOENT" });
      files.set(destination, files.get(source));
      files.delete(source);
      operations.push(["rename", source, destination]);
    },
    removeFile: async (path) => {
      files.delete(path);
      operations.push(["remove", path]);
    },
    now: () => "2026-01-01T00:00:00.000Z",
    maxBytes,
    maxBackups,
    onError: (error) => errors.push(error)
  });
  return { log, files, operations, errors };
}

test("writes serialized NDJSON entries and creates the directory once", async () => {
  const { log, files, operations } = harness();
  await Promise.all([
    log.write("info", "one", { requestId: "a" }),
    log.write("error", "two", { error: "boom" })
  ]);
  await log.flush();

  assert.equal(operations.filter((operation) => operation === "mkdir").length, 1);
  const lines = files.get("/data/application.ndjson").trim().split("\n").map((line) => JSON.parse(line));
  assert.deepEqual(lines.map((line) => line.event), ["one", "two"]);
  assert.equal(lines[0].timestamp, "2026-01-01T00:00:00.000Z");
  assert.equal(lines[0].level, "info");
  assert.equal(lines[1].error, "boom");
});

test("rotates the log when the size limit would be exceeded", async () => {
  const { log, files, operations } = harness({ maxBytes: 120, maxBackups: 2 });
  await log.write("info", "first", { payload: "x".repeat(40) });
  await log.write("info", "second", { payload: "x".repeat(40) });
  await log.write("info", "third", { payload: "x".repeat(40) });
  await log.write("info", "fourth", { payload: "x".repeat(40) });
  await log.flush();

  assert.ok(operations.some((operation) => Array.isArray(operation) && operation[0] === "rename"));
  assert.ok(files.has("/data/application.ndjson.1"));
  assert.ok(files.size <= 4);
});

test("rejects non-serializable details instead of writing a corrupt line", async () => {
  const { log, files, errors } = harness();
  const circular = {};
  circular.self = circular;
  await assert.rejects(() => log.write("info", "cycle", { circular }), /JSON serializable/);
  assert.equal(files.size, 0);
  assert.equal(errors.length, 0);
});

test("reports write failures through onError and keeps the queue usable", async () => {
  const errors = [];
  const failing = createFileJsonLog({
    filePath: "/data/blocked.ndjson",
    mkdir: async () => {},
    appendFile: async () => { throw new Error("EACCES"); },
    statFile: async () => ({ size: 0 }),
    onError: (error) => errors.push(error)
  });
  await failing.write("info", "fails", {});
  await failing.write("info", "still-queued", {});
  await failing.flush();
  assert.equal(errors.length, 2);
  assert.match(errors[0].message, /EACCES/);

  const healthy = harness();
  await healthy.log.write("info", "after", {});
  await healthy.log.flush();
  assert.match(healthy.files.get("/data/application.ndjson"), /after/);
});
