import test from "node:test";
import assert from "node:assert/strict";
import { handleContactRoute } from "../src/http/routes/contact-routes.js";
import { createRateLimitService } from "../src/application/rate-limit-service.js";

function harness(overrides = {}) {
  const calls = [];
  const saved = [];
  const contactRateLimiter = createRateLimitService({ windowMs: 60_000 });
  const dependencies = {
    sendJson(_res, status, body) { calls.push({ status, body }); },
    readBody: async () => ({ name: "A User", email: "user@example.com", message: "Hello" }),
    jsonRequestAllowed: () => true,
    originAllowed: () => true,
    clientAddress: () => "127.0.0.1",
    messageService: { append: async (message) => saved.push(message) },
    contactRateLimiter,
    maxMessagesPerWindow: 5,
    createId: () => "message-1",
    log() {},
    ...overrides
  };
  return { calls, saved, contactRateLimiter, dependencies };
}

const request = { method: "POST", requestId: "request-1" };
const response = {};
const url = new URL("http://localhost/api/contact");

test("does not handle unrelated routes", async () => {
  const h = harness();
  assert.equal(await handleContactRoute(request, response, new URL("http://localhost/api/profile"), h.dependencies), false);
  assert.deepEqual(h.calls, []);
});

test("rejects invalid content type and origin before reading the body", async () => {
  let read = false;
  const h = harness({ jsonRequestAllowed: () => false, readBody: async () => { read = true; return {}; } });
  assert.equal(await handleContactRoute(request, response, url, h.dependencies), true);
  assert.equal(h.calls[0].status, 415);
  assert.equal(read, false);
});

test("rejects null, array, and non-string JSON payloads with a client error", async () => {
  for (const payload of [null, [], "hello", 42,
    { name: ["A"], email: "user@example.com", message: "Hello" },
    { name: "A", email: { address: "user@example.com" }, message: "Hello" },
    { name: "A", email: "user@example.com", message: { text: "Hello" } },
    { website: 42, name: "A", email: "user@example.com", message: "Hello" }]) {
    const h = harness({ readBody: async () => payload });
    await handleContactRoute(request, response, url, h.dependencies);
    assert.equal(h.calls[0].status, 400, "payload should be rejected: " + JSON.stringify(payload));
    assert.equal(h.saved.length, 0);
  }
});

test("persists a validated message with a stable identifier", async () => {
  const h = harness();
  assert.equal(await handleContactRoute(request, response, url, h.dependencies), true);
  assert.equal(h.calls[0].status, 201);
  assert.equal(h.saved.length, 1);
  assert.equal(h.saved[0].id, "message-1");
  assert.equal(h.saved[0].status, "unread");
  assert.equal(Object.hasOwn(h.saved[0], "userId"), false);
});

test("rejects invalid payloads and honeypot submissions", async () => {
  const invalid = harness({ readBody: async () => ({ name: "No email", email: "bad", message: "Hello" }) });
  await handleContactRoute(request, response, url, invalid.dependencies);
  assert.equal(invalid.calls[0].status, 400);
  assert.equal(invalid.saved.length, 0);

  const spam = harness({ readBody: async () => ({ website: "filled", name: "A", email: "a@example.com", message: "Hello" }) });
  await handleContactRoute(request, response, url, spam.dependencies);
  assert.equal(spam.calls[0].status, 400);
  assert.equal(spam.saved.length, 0);
});

test("enforces the per-client request limit", async () => {
  const h = harness({ maxMessagesPerWindow: 1 });
  await handleContactRoute(request, response, url, h.dependencies);
  await handleContactRoute(request, response, url, h.dependencies);
  assert.equal(h.calls[0].status, 201);
  assert.equal(h.calls[1].status, 429);
  assert.equal(h.saved.length, 1);
});

test("maps oversized bodies and persistence failures to safe responses", async () => {
  const oversized = harness({ readBody: async () => { throw new Error("body_too_large"); } });
  await handleContactRoute(request, response, url, oversized.dependencies);
  assert.equal(oversized.calls[0].status, 413);

  const failed = harness({ messageService: { append: async () => { throw new Error("disk unavailable"); } } });
  await handleContactRoute(request, response, url, failed.dependencies);
  assert.equal(failed.calls[0].status, 500);
});
