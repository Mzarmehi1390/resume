import test from "node:test";
import assert from "node:assert/strict";
import { beginRequestContext } from "../src/http/request-context.js";

function createResponse() {
  const headers = {};
  const listeners = {};
  return {
    headers, listeners, statusCode: 200,
    setHeader(name, value) { headers[name] = value; },
    once(event, callback) { listeners[event] = callback; },
    finish(statusCode = this.statusCode) { this.statusCode = statusCode; listeners.finish(); }
  };
}

test("initializes URL, request ID, baseline headers, and request count", () => {
  const req = { url: "/projects?sort=recent", method: "GET", headers: { host: "portfolio.test" } };
  const res = createResponse();
  const metrics = { requests: 0, errors: 0 };
  const context = beginRequestContext(req, res, {
    createRequestId: () => "request-123",
    headers: { "X-Frame-Options": "DENY" },
    metrics,
    log() {},
    now: () => 100
  });
  assert.equal(context.url.href, "http://portfolio.test/projects?sort=recent");
  assert.equal(context.url.pathname, "/projects");
  assert.equal(req.requestId, "request-123");
  assert.equal(res.headers["X-Request-ID"], "request-123");
  assert.equal(res.headers["X-Frame-Options"], "DENY");
  assert.equal(metrics.requests, 1);
});

test("logs completed requests with duration and counts server errors", () => {
  const req = { url: "/api/failure", method: "POST", headers: { host: "localhost" } };
  const res = createResponse();
  const metrics = { requests: 0, errors: 0 };
  const entries = [];
  let time = 500;
  beginRequestContext(req, res, {
    createRequestId: () => "req-failure",
    headers: {},
    metrics,
    log: (...entry) => entries.push(entry),
    now: () => time
  });
  time = 537;
  res.finish(503);
  assert.equal(metrics.requests, 1);
  assert.equal(metrics.errors, 1);
  assert.deepEqual(entries, [["info", "http.request", {
    requestId: "req-failure", method: "POST", path: "/api/failure", status: 503, durationMs: 37
  }]]);
});

test("does not count successful responses as errors", () => {
  const req = { url: "/", method: "GET", headers: {} };
  const res = createResponse();
  const metrics = { requests: 0, errors: 0 };
  beginRequestContext(req, res, {
    createRequestId: () => "req-ok", headers: {}, metrics, log() {}, now: () => 10
  });
  res.finish(204);
  assert.equal(metrics.errors, 0);
});
