import test from "node:test";
import assert from "node:assert/strict";
import { handlePublicContentRoute } from "../src/http/routes/public-content-routes.js";

function response() {
  return { status: null, body: null, end(body) { this.body = JSON.parse(body); } };
}
function sendJson(res, status, body) { res.status = status; res.end(JSON.stringify(body)); }
const profile = { name: "Sample", role: "Designer" };
const site = { title: "Portfolio", posts: [{ slug: "hello" }] };
const deps = { sendJson, getProfile: () => profile, getSite: () => site };

test("serves the current public profile", () => {
  const res = response();
  assert.equal(handlePublicContentRoute({ method: "GET" }, res, { pathname: "/api/profile" }, deps), true);
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, profile);
});

test("serves site content with the current profile snapshot", () => {
  const res = response();
  assert.equal(handlePublicContentRoute({ method: "GET" }, res, { pathname: "/api/site" }, deps), true);
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { ...site, profile, locale: "fa" });
});

test("leaves unsupported methods and unrelated routes untouched", () => {
  const res = response();
  assert.equal(handlePublicContentRoute({ method: "POST" }, res, { pathname: "/api/profile" }, deps), false);
  assert.equal(handlePublicContentRoute({ method: "GET" }, res, { pathname: "/api/other" }, deps), false);
  assert.equal(res.status, null);
});
