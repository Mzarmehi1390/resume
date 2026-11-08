import test from "node:test";
import assert from "node:assert/strict";
import { configureHttpServer, createGracefulShutdown } from "../src/http/server-lifecycle.js";

test("configures bounded HTTP server timeouts", () => {
  const server = {};
  assert.equal(configureHttpServer(server), server);
  assert.deepEqual(server, {
    keepAliveTimeout: 5_000,
    headersTimeout: 10_000,
    requestTimeout: 15_000,
    maxRequestsPerSocket: 100
  });
});

test("graceful shutdown closes the server, cleans up, flushes, and exits once", async () => {
  const calls = [];
  const server = { close(callback) { calls.push("close"); callback(); } };
  const shutdown = createGracefulShutdown({
    server,
    cleanup: () => calls.push("cleanup"),
    flush: async () => calls.push("flush"),
    log: { log: () => {}, error: () => {} },
    exit: (code) => calls.push(`exit:${code}`)
  });

  const first = shutdown("SIGTERM");
  const second = shutdown("SIGINT");
  assert.equal(first, second);
  assert.equal(await first, 0);
  assert.deepEqual(calls, ["cleanup", "close", "flush", "exit:0"]);
});

test("reports failure when pending audit events cannot be flushed", async () => {
  const calls = [];
  const shutdown = createGracefulShutdown({
    server: { close(callback) { callback(); } },
    flush: async () => { throw new Error("disk unavailable"); },
    log: { log: () => {}, error: (message) => calls.push(message) },
    exit: (code) => calls.push(`exit:${code}`)
  });

  assert.equal(await shutdown("SIGINT"), 1);
  assert.deepEqual(calls, [
    "Could not flush pending events during shutdown",
    "exit:1"
  ]);
});

test("still flushes after the server close callback reports an error", async () => {
  const calls = [];
  const shutdown = createGracefulShutdown({
    server: { close(callback) { callback(new Error("close failed")); } },
    flush: async () => calls.push("flush"),
    log: { log: () => {}, error: (message) => calls.push(message) },
    exit: (code) => calls.push(`exit:${code}`)
  });

  assert.equal(await shutdown("SIGTERM"), 1);
  assert.deepEqual(calls, ["Graceful shutdown failed", "flush", "exit:1"]);
});
