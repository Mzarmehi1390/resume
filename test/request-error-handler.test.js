import test from "node:test";
import assert from "node:assert/strict";
import { handleRequestError } from "../src/http/request-error-handler.js";

test("logs an unhandled request error and sends a generic 500 response", () => {
  const calls = [];
  const res = { headersSent: false, destroy() { calls.push(["destroy"]); } };
  handleRequestError(new Error("database detail"), res, {
    log: (...args) => calls.push(["log", ...args]),
    sendJson: (...args) => calls.push(["sendJson", ...args])
  });

  assert.deepEqual(calls, [
    ["log", "error", "request.unhandled_error", { error: "database detail" }],
    ["sendJson", res, 500, { error: "خطای داخلی سرور." }]
  ]);
});

test("destroys the response when headers have already been sent", () => {
  const calls = [];
  const res = { headersSent: true, destroy() { calls.push("destroy"); } };
  handleRequestError("stream failed", res, {
    log: (...args) => calls.push(args),
    sendJson: () => calls.push("sendJson")
  });

  assert.equal(calls[0][2].error, "stream failed");
  assert.equal(calls[1], "destroy");
  assert.equal(calls.includes("sendJson"), false);
});

test("validates required dependencies", () => {
  assert.throws(() => handleRequestError(new Error("x"), {}, {}), /dependencies/);
});
