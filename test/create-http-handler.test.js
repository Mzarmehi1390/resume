import test from "node:test";
import assert from "node:assert/strict";
import { createHttpHandler } from "../src/http/create-http-handler.js";

function setup(overrides = {}) {
  const calls = [];
  const res = {};
  const deps = {
    createSecurityHeaders: () => ({ "X-Test": "yes" }),
    beginRequestContext: (_req, _res, options) => {
      calls.push(["context", options.headers]);
      return { url: { pathname: "/sample" } };
    },
    routes: [
      async (_req, _res, url) => { calls.push(["first", url.pathname]); return false; },
      (_req, _res, url) => { calls.push(["second", url.pathname]); return true; }
    ],
    handleStaticFile: (_req, _res, url, options) => {
      calls.push(["static", url.pathname, options.headers]);
      return "static-result";
    },
    ...overrides
  };
  return { calls, res, handler: createHttpHandler(deps) };
}

test("creates request security headers and dispatches routes in order", async () => {
  const { calls, res, handler } = setup();
  await handler({ method: "GET" }, res);
  assert.deepEqual(calls.map((call) => call[0]), ["context", "first", "second"]);
  assert.deepEqual(calls[0][1], { "X-Test": "yes" });
});

test("stops dispatch after the first route that handles the request", async () => {
  const { calls, handler } = setup();
  await handler({}, {});
  assert.equal(calls.some((call) => call[0] === "static"), false);
});

test("falls back to static delivery when no route handles the request", async () => {
  const { calls, handler } = setup({
    routes: [() => false],
    handleStaticFile: (_req, _res, _url, options) => {
      calls.push(["static", options.headers]);
      return "served";
    }
  });
  assert.equal(await handler({}, {}), "served");
  assert.deepEqual(calls.at(-1), ["static", { "X-Test": "yes" }]);
});

test("rejects invalid route configuration", () => {
  assert.throws(() => createHttpHandler({}), /createSecurityHeaders/);
  assert.throws(() => createHttpHandler({
    createSecurityHeaders() {}, beginRequestContext() {}, handleStaticFile() {}, routes: [null]
  }), /routes/);
});
