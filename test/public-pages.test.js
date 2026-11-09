import test from "node:test";
import assert from "node:assert/strict";
import { handlePublicPageRoute } from "../src/http/routes/public-page-routes.js";
import { handlePublicContentRoute } from "../src/http/routes/public-content-routes.js";
import { handlePublicModuleRoute } from "../src/http/routes/public-module-routes.js";

const HTML = `<!doctype html><html lang="fa" dir="rtl"><head><title>Old</title><meta name="description" content="old" /><link rel="canonical" href="/" /><meta property="og:url" content="/" /></head><body><header class="site-header"></header><main></main></body></html>`;

const site = {
  settings: {
    siteName: "آریا نادری",
    tagline: "شعار",
    description: "توضیح",
    accent: "#c5b7ff",
    defaultTheme: "dark",
    showAvailability: true
  },
  navigation: [],
  services: [],
  posts: [],
  i18n: {
    en: {
      settings: { siteName: "Aria Naderi", description: "English description" }
    }
  }
};

const profile = { name: "آریا نادری", role: "طراح محصول" };

function response() {
  return {
    status: null,
    headers: null,
    body: null,
    writeHead(status, headers) { this.status = status; this.headers = headers; },
    end(body) { this.body = body; }
  };
}

function pageDependencies(overrides = {}) {
  return {
    publicDir: "/public",
    readFile: async () => HTML,
    siteUrl: "https://example.com",
    getSite: () => site,
    getProfile: () => profile,
    headers: { "X-Content-Type-Options": "nosniff" },
    log: () => {},
    ...overrides
  };
}

test("renders localized metadata, canonical URLs, and hreflang links", async () => {
  const res = response();
  const handled = await handlePublicPageRoute(
    { method: "GET" },
    res,
    new URL("https://example.com/en/about.html"),
    pageDependencies()
  );
  assert.equal(handled, true);
  assert.equal(res.status, 200);
  assert.match(res.headers["Content-Type"], /text\/html/);
  assert.equal(res.headers["Vary"], "Accept-Encoding, Accept-Language, Cookie");
  assert.match(res.body, /<html lang="en" dir="ltr">/);
  assert.match(res.body, /<title>A closer look at my path\. — آریا نادری<\/title>/);
  assert.match(res.body, /rel="canonical" href="https:\/\/example.com\/en\/about.html"/);
  assert.match(res.body, /hreflang="fa" href="https:\/\/example.com\/about.html"/);
  assert.match(res.body, /hreflang="en" href="https:\/\/example.com\/en\/about.html"/);
  assert.match(res.body, /hreflang="x-default"/);
  assert.match(res.body, /og:locale" content="en_US"/);
  assert.match(res.body, /class="icon-button lang-switch"/);
  assert.match(res.body, /data-locale="en"/);
});

test("keeps Persian as the default and builds localized post metadata", async () => {
  const res = response();
  const postsSite = {
    ...site,
    posts: [{ slug: "one", title: "یادداشت یک", excerpt: "خلاصه", content: "متن", date: "۱", readTime: "۲" }]
  };
  await handlePublicPageRoute(
    { method: "GET" },
    res,
    new URL("http://localhost/post.html?slug=one"),
    pageDependencies({ getSite: () => postsSite })
  );
  assert.match(res.body, /<html lang="fa" dir="rtl">/);
  assert.match(res.body, /<title>یادداشت یک — آریا نادری<\/title>/);
  assert.match(res.body, /canonical" href="https:\/\/example.com\/post.html\?slug=one"/);
  assert.match(res.body, /meta name="description" content="خلاصه"/);
});

test("supports HEAD requests and ignores unknown or non-GET requests", async () => {
  const head = response();
  await handlePublicPageRoute({ method: "HEAD" }, head, new URL("http://localhost/"), pageDependencies());
  assert.equal(head.status, 200);
  assert.equal(head.body, undefined);

  assert.equal(await handlePublicPageRoute({ method: "POST" }, response(), new URL("http://localhost/"), pageDependencies()), false);
  assert.equal(await handlePublicPageRoute({ method: "GET" }, response(), new URL("http://localhost/unknown.html"), pageDependencies()), false);
});

test("falls back to static handling when the page file cannot be read", async () => {
  const handled = await handlePublicPageRoute(
    { method: "GET" },
    response(),
    new URL("http://localhost/"),
    pageDependencies({ readFile: async () => { throw new Error("ENOENT"); } })
  );
  assert.equal(handled, false);
});

test("serves localized public content including profile and locale", async () => {
  const calls = [];
  const deps = {
    sendJson(_res, status, body) { calls.push({ status, body }); },
    getProfile: () => profile,
    getSite: () => site
  };
  await handlePublicContentRoute({ method: "GET" }, {}, new URL("http://localhost/api/site?lang=en"), deps);
  assert.equal(calls[0].body.locale, "en");
  assert.equal(calls[0].body.settings.siteName, "Aria Naderi");
  assert.equal(calls[0].body.profile.name, "آریا نادری");

  await handlePublicContentRoute({ method: "GET" }, {}, new URL("http://localhost/api/v1/profile?lang=en"), deps);
  assert.equal(calls[1].status, 200);
  assert.equal(calls[1].body.role, "طراح محصول");
});

test("serves the shared locale catalogue as a browser module", async () => {
  const res = response();
  const handled = await handlePublicModuleRoute({ method: "GET" }, res, new URL("http://localhost/locales.js"), {
    readFile: async () => "export const MESSAGES = {};",
    rootDirectory: "/app",
    headers: {}
  });
  assert.equal(handled, true);
  assert.match(res.headers["Content-Type"], /text\/javascript/);
  assert.match(res.body, /MESSAGES/);
  assert.equal(await handlePublicModuleRoute({ method: "GET" }, response(), new URL("http://localhost/other.js"), { readFile: async () => "", rootDirectory: "/app", headers: {} }), false);
});

test("supports conditional requests for rendered pages", async () => {
  const first = response();
  await handlePublicPageRoute({ method: "GET" }, first, new URL("http://localhost/about.html"), pageDependencies());
  assert.match(first.headers.ETag, /^"[^"]+"$/);
  const second = response();
  await handlePublicPageRoute({ method: "GET", headers: { "if-none-match": first.headers.ETag } }, second, new URL("http://localhost/about.html"), pageDependencies());
  assert.equal(second.status, 304);
  assert.equal(second.body, undefined);
});
