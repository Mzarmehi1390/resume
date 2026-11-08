import test from "node:test";
import assert from "node:assert/strict";
import { PassThrough } from "node:stream";
import {
  clientAddress, cookies, escapeXml, jsonRequestAllowed, originAllowed,
  readBody, requestId, secureStringEqual, sendJson
} from "../src/http/http-utils.js";

test("validates request origins and JSON content types", () => {
  assert.equal(originAllowed({ headers: { host: "example.test", origin: "https://example.test" } }), true);
  assert.equal(originAllowed({ headers: { host: "example.test", origin: "https://attacker.test" } }), false);
  assert.equal(originAllowed({ headers: { host: "example.test", origin: "https://user@example.test" } }), false);
  assert.equal(originAllowed({ headers: { host: "example.test", origin: "https://example.test/path" } }), false);
  assert.equal(originAllowed({ headers: { host: "example.test", origin: "null" } }), false);
  assert.equal(originAllowed({ headers: { host: "example.test" } }), true);
  assert.equal(jsonRequestAllowed({ headers: { "content-type": "application/json; charset=utf-8" } }), true);
  assert.equal(jsonRequestAllowed({ headers: { "content-type": "text/plain" } }), false);
});

test("parses cookies safely and escapes XML values", () => {
  assert.deepEqual(cookies({ headers: { cookie: "admin_session=abc%20123; theme=dark; bad=%E0%A4%A" } }), {
    admin_session: "abc 123", theme: "dark", bad: ""
  });
  assert.equal(escapeXml("<tag a='x'>&\""), "&lt;tag a=&apos;x&apos;&gt;&amp;&quot;");
});

test("uses constant-time string comparison and validates request IDs", () => {
  assert.equal(secureStringEqual("same", "same"), true);
  assert.equal(secureStringEqual("same", "different"), false);
  const supplied = "123e4567-e89b-42d3-a456-426614174000";
  assert.equal(requestId({ headers: { "x-request-id": supplied } }), supplied);
  assert.match(requestId({ headers: {} }), /^[0-9a-f-]{36}$/);
});

test("resolves client addresses according to explicit proxy trust", () => {
  const req = { headers: { "x-forwarded-for": "203.0.113.4, 10.0.0.1" }, socket: { remoteAddress: "127.0.0.1" } };
  assert.equal(clientAddress(req), "127.0.0.1");
  assert.equal(clientAddress(req, true, 1, ["127.0.0.1"]), "10.0.0.1");
  assert.equal(clientAddress(req, true, 2, ["127.0.0.1"]), "203.0.113.4");
  assert.equal(clientAddress({ ...req, headers: { "x-forwarded-for": "198.51.100.9, 10.0.0.1" } }, true, 1, ["127.0.0.1"]), "10.0.0.1");
  assert.equal(clientAddress({ ...req, headers: { "x-forwarded-for": "spoofed, 10.0.0.1" } }, true, 1, ["127.0.0.1"]), "127.0.0.1");
  assert.equal(clientAddress({ ...req, headers: { "x-forwarded-for": "203.0.113.4" } }, true, 2, ["127.0.0.1"]), "127.0.0.1");
  assert.equal(clientAddress(req, true, 1), "127.0.0.1");
  assert.equal(clientAddress(req, true, 1, ["192.0.2.10"]), "127.0.0.1");
  assert.equal(clientAddress(req, true, 0, ["127.0.0.1"]), "127.0.0.1");
});

test("reads bounded JSON bodies and rejects invalid or oversized payloads", async () => {
  const request = (headers, body) => {
    const stream = new PassThrough();
    stream.headers = headers;
    stream.resume = stream.resume.bind(stream);
    process.nextTick(() => stream.end(body));
    return stream;
  };
  assert.deepEqual(await readBody(request({}, '{"ok":true}')), { ok: true });
  await assert.rejects(readBody(request({}, "{bad")), (error) => error.message === "invalid_json");
  await assert.rejects(readBody(request({ "content-length": "10001" }, "{}")), (error) => error.message === "body_too_large");
  await assert.rejects(readBody(request({}, JSON.stringify({ value: "x".repeat(10001) }))), (error) => error.message === "body_too_large");
  await assert.rejects(readBody(request({}, JSON.stringify({ value: "ش".repeat(6000) }))), (error) => error.message === "body_too_large");
  await assert.rejects(readBody(request({ "content-length": "not-a-number" }, "{}")), (error) => error.message === "invalid_content_length");
  await assert.rejects(readBody(request({}, Buffer.from([0xc3, 0x28]))), (error) => error.message === "invalid_json");
  await assert.rejects(readBody(request({}, "{}"), 0), TypeError);
});

test("sends JSON responses with no-store and defensive headers", () => {
  const response = {
    headers: null, body: null,
    writeHead(status, headers) { this.status = status; this.headers = headers; },
    end(body) { this.body = body; }
  };
  sendJson(response, 201, { ok: true });
  assert.equal(response.status, 201);
  assert.equal(response.headers["Cache-Control"], "no-store");
  assert.equal(response.headers["X-Content-Type-Options"], "nosniff");
  assert.deepEqual(JSON.parse(response.body), { ok: true });
});
