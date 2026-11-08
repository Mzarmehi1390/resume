import test from "node:test";
import assert from "node:assert/strict";
import { createRateLimitService } from "../src/application/rate-limit-service.js";

test("counts only events inside the sliding time window", () => {
  let now = 1_000;
  const limiter = createRateLimitService({ windowMs: 100, now: () => now });
  limiter.record("client");
  now = 1_050;
  limiter.record("client");
  assert.equal(limiter.count("client"), 2);
  now = 1_100;
  assert.equal(limiter.count("client"), 1);
});

test("checks limits without consuming an attempt", () => {
  const limiter = createRateLimitService({ windowMs: 1_000, now: () => 10 });
  limiter.record("client");
  assert.equal(limiter.isLimited("client", 2), false);
  assert.equal(limiter.count("client"), 1);
  limiter.record("client");
  assert.equal(limiter.isLimited("client", 2), true);
});

test("clears a client's history after successful authentication", () => {
  const limiter = createRateLimitService({ windowMs: 1_000, now: () => 10 });
  limiter.record("client");
  assert.equal(limiter.clear("client"), true);
  assert.equal(limiter.count("client"), 0);
  assert.equal(limiter.clear("client"), false);
});

test("prunes expired clients and validates configuration", () => {
  let now = 0;
  const limiter = createRateLimitService({ windowMs: 50, now: () => now });
  limiter.record("client");
  now = 50;
  assert.equal(limiter.pruneExpired(), 1);
  assert.equal(limiter.size(), 0);
  assert.throws(() => createRateLimitService({ windowMs: 0 }), /positive window/);
  assert.throws(() => limiter.isLimited("client", 0), /positive integer/);
});

test("requires a non-empty key when recording", () => {
  const limiter = createRateLimitService({ windowMs: 100 });
  assert.throws(() => limiter.record(""), /key is required/);
});
