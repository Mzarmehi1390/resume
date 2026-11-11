import test from "node:test";
import assert from "node:assert/strict";
import { handleSystemRoute } from "../src/http/routes/system-routes.js";

function response() {
  return { status: null, body: null, writeHead() {}, end(body) { this.body = JSON.parse(body); } };
}
function sendJson(res, status, body) { res.status = status; res.end(JSON.stringify(body)); }
const base = {
  sendJson, startedAt: "2026-01-01T00:00:00.000Z",
  uptime: () => 12.6, metrics: { requests: 9, errors: 2 },
  isAdmin: () => true, dataDir: "/data", mkdir() {},
  stat: (_path, callback) => callback(null),
  checkWritable() {},
  getProfile: () => ({}), getSite: () => ({})
};

test("serves health status without exposing operational details", () => {
  const res = response();
  assert.equal(handleSystemRoute({ method: "GET" }, res, { pathname: "/healthz" }, base), true);
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { status: "ok", service: "portfolio", startedAt: base.startedAt });
});

test("reports readiness only after storage and content checks succeed", async () => {
  const res = response();
  assert.equal(await handleSystemRoute({ method: "GET" }, res, { pathname: "/readyz" }, base), true);
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.checks, { storage: "ok", configuration: "ok" });
});

test("fails readiness when the data directory is not writable", async () => {
  const res = response();
  const events = [];
  const deps = {
    ...base,
    checkWritable: () => { throw new Error("permission denied"); },
    log: (...args) => events.push(args)
  };
  await handleSystemRoute({ method: "GET", requestId: "req-2" }, res, { pathname: "/readyz" }, deps);
  assert.equal(res.status, 503);
  assert.deepEqual(res.body.checks, { storage: "failed", configuration: "failed" });
  assert.equal(events[0][2].error, "permission denied");
});

test("returns a safe readiness failure and logs the underlying cause", async () => {
  const res = response();
  const events = [];
  const deps = { ...base, stat: (_path, callback) => callback(new Error("disk unavailable")), log: (...args) => events.push(args) };
  await handleSystemRoute({ method: "GET", requestId: "req-1" }, res, { pathname: "/readyz" }, deps);
  assert.equal(res.status, 503);
  assert.deepEqual(res.body.checks, { storage: "failed", configuration: "failed" });
  assert.equal(events[0][2].requestId, "req-1");
});

test("protects metrics and returns rounded uptime for admins", () => {
  const denied = response();
  handleSystemRoute({ method: "GET" }, denied, { pathname: "/metrics" }, { ...base, isAdmin: () => false });
  assert.equal(denied.status, 401);
  const allowed = response();
  handleSystemRoute({ method: "GET" }, allowed, { pathname: "/metrics" }, base);
  assert.equal(allowed.status, 200);
  assert.deepEqual(allowed.body, { uptimeSeconds: 13, requests: 9, errors: 2 });
});

test("does not claim unrelated routes or unsupported methods", () => {
  const res = response();
  assert.equal(handleSystemRoute({ method: "POST" }, res, { pathname: "/healthz" }, base), false);
  assert.equal(handleSystemRoute({ method: "GET" }, res, { pathname: "/unknown" }, base), false);
});
