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
  assert.throws(() => limiter.record(""), /non-empty string/);
});


test("bounds the number of tracked clients and evicts the least recently used key", () => {
  const limiter = createRateLimitService({ windowMs: 1_000, now: () => 10, maxEntries: 2 });
  limiter.record("first");
  limiter.record("second");
  limiter.count("first");
  limiter.record("third");
  assert.equal(limiter.size(), 2);
  assert.equal(limiter.count("first"), 1);
  assert.equal(limiter.count("second"), 0);
  assert.equal(limiter.count("third"), 1);
});

test("bounds events per client without growing memory indefinitely", () => {
  const limiter = createRateLimitService({ windowMs: 10_000, now: () => 10, maxEventsPerKey: 2 });
  limiter.record("client");
  limiter.record("client");
  limiter.record("client");
  assert.equal(limiter.count("client"), 2);
  assert.equal(limiter.size(), 1);
});

test("validates key lengths, timestamps, and capacity configuration", () => {
  const limiter = createRateLimitService({ windowMs: 100, now: () => 10 });
  assert.throws(() => limiter.record("x".repeat(257)), /at most 256/);
  assert.throws(() => limiter.record("client", -1), /valid non-negative integer/);
  assert.throws(() => limiter.count("client", Number.NaN), /valid non-negative integer/);
  assert.throws(() => createRateLimitService({ windowMs: 100, maxEntries: 0 }), /positive limits/);
  assert.throws(() => createRateLimitService({ windowMs: 100, maxEventsPerKey: 0 }), /positive limits/);
});

test("prunes active and expired clients safely while refreshing active recency", () => {
  let now = 0;
  const limiter = createRateLimitService({ windowMs: 50, now: () => now, maxEntries: 3 });
  limiter.record("active");
  limiter.record("expired");
  now = 25;
  limiter.record("active");
  now = 50;
  assert.equal(limiter.pruneExpired(), 1);
  assert.equal(limiter.count("active"), 1);
  assert.equal(limiter.size(), 1);
});
