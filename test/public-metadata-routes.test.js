import test from "node:test";
import assert from "node:assert/strict";
import { handlePublicMetadataRoute } from "../src/http/routes/public-metadata-routes.js";

function response() {
  return {
    status: null, headers: null, body: null,
    writeHead(status, headers) { this.status = status; this.headers = headers; },
    end(body) { this.body = body; }
  };
}

const site = { posts: [{ slug: "hello-world" }, { slug: "a&b" }], pages: [{path:"/pages/case-study",locale:"fa"},{path:"/pages/case-study",locale:"en"},{path:"/pages/only-fa",locale:"fa"}] };
const dependencies = {
  siteUrl: "https://portfolio.example",
  headers: { "X-Content-Type-Options": "nosniff" },
  escapeXml: (value) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;"),
  getSite: () => site
};

test("builds an escaped sitemap from current published posts", () => {
  const res = response();
  const handled = handlePublicMetadataRoute({ method: "GET" }, res, { pathname: "/sitemap.xml" }, dependencies);
  assert.equal(handled, true);
  assert.equal(res.status, 200);
  assert.equal(res.headers["Content-Type"], "application/xml; charset=utf-8");
  assert.equal(res.headers["Cache-Control"], "public, max-age=3600");
  assert.match(res.body, /https:\/\/portfolio\.example\//);
  assert.match(res.body, /post\.html\?slug=hello-world/);
  assert.match(res.body, /post\.html\?slug=a%26b/);
  assert.equal(res.headers["X-Content-Type-Options"], "nosniff");
  assert.match(res.body, /xmlns:xhtml/);
  assert.match(res.body, /hreflang="en" href="https:\/\/portfolio\.example\/en\/"/);
  assert.match(res.body, /https:\/\/portfolio\.example\/en\/work\.html/);
  assert.ok(res.body.includes("https://portfolio.example/pages/case-study"));
  assert.ok(res.body.includes("https://portfolio.example/pages/only-fa"));
  assert.ok(!res.body.includes("https://portfolio.example/en/pages/only-fa"));
});

test("serves robots policy with the canonical sitemap URL", () => {
  const res = response();
  assert.equal(handlePublicMetadataRoute({ method: "GET" }, res, { pathname: "/robots.txt" }, dependencies), true);
  assert.equal(res.status, 200);
  assert.equal(res.headers["Content-Type"], "text/plain; charset=utf-8");
  assert.match(res.body, /Disallow: \/admin\.html/);
  assert.match(res.body, /Disallow: \/api\//);
  assert.match(res.body, /Sitemap: https:\/\/portfolio\.example\/sitemap\.xml/);
});

test("leaves unrelated paths and non-GET requests to later handlers", () => {
  const res = response();
  assert.equal(handlePublicMetadataRoute({ method: "POST" }, res, { pathname: "/robots.txt" }, dependencies), false);
  assert.equal(handlePublicMetadataRoute({ method: "GET" }, res, { pathname: "/not-found" }, dependencies), false);
  assert.equal(res.status, null);
});
