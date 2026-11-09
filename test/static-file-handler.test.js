import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { handleStaticFile } from "../src/http/static-file-handler.js";

const publicDir = join(process.cwd(), "test-public-fixture");

function response() {
  return {
    status: null, headers: null, body: null,
    writeHead(status, headers) { this.status = status; this.headers = headers; },
    end(body) { this.body = body; }
  };
}

function dependencies(files = {
  [join(publicDir, "index.html")]: "<main>home</main>",
  [join(publicDir, "404.html")]: "<h1>missing</h1>"
}) {
  return {
    publicDir,
    headers: { "X-Content-Type-Options": "nosniff" },
    contentTypes: { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8" },
    existsSync: (path) => Object.hasOwn(files, path),
    readFile(path, encoding, callback) {
      if (typeof encoding === "function") callback = encoding;
      if (!Object.hasOwn(files, path)) {
        callback(Object.assign(new Error("not found"), { code: "ENOENT" }));
        return;
      }
      callback(null, files[path]);
    },
    sendJson(res, status, body) {
      res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(body));
    }
  };
}

test("serves the index document with HTML cache policy", async () => {
  const res = response();
  await handleStaticFile({ method: "GET" }, res, new URL("http://example.test/"), dependencies());
  assert.equal(res.status, 200);
  assert.equal(res.body, "<main>home</main>");
  assert.equal(res.headers["Content-Type"], "text/html; charset=utf-8");
  assert.equal(res.headers["Cache-Control"], "no-cache");
  assert.equal(res.headers["X-Content-Type-Options"], "nosniff");
});

test("serves assets with a one-day cache and defaults unknown types to binary", async () => {
  const deps = dependencies({ [join(publicDir, "site.css")]: "body{}", [join(publicDir, "file.bin")]: "bytes" });
  const css = response();
  await handleStaticFile({ method: "GET" }, css, new URL("http://example.test/site.css"), deps);
  assert.equal(css.headers["Content-Type"], "text/css; charset=utf-8");
  assert.equal(css.headers["Cache-Control"], "no-cache");
  const binary = response();
  await handleStaticFile({ method: "GET" }, binary, new URL("http://example.test/file.bin"), deps);
  assert.equal(binary.headers["Content-Type"], "application/octet-stream");
});

test("uses no-store for admin documents and suppresses HEAD response bodies", async () => {
  const deps = dependencies({ [join(publicDir, "admin.html")]: "<main>admin</main>" });
  const admin = response();
  await handleStaticFile({ method: "GET" }, admin, new URL("http://example.test/admin.html"), deps);
  assert.equal(admin.headers["Cache-Control"], "no-store");
  const head = response();
  await handleStaticFile({ method: "HEAD" }, head, new URL("http://example.test/admin.html"), deps);
  assert.equal(head.status, 200);
  assert.equal(head.body, undefined);
});

test("returns the branded 404 page for missing and traversal paths", async () => {
  const deps = dependencies();
  for (const pathname of ["/missing.html", "/../outside.txt"]) {
    const res = response();
    const url = pathname.includes("..") ? { pathname } : new URL("http://example.test" + pathname);
    await handleStaticFile({ method: "GET" }, res, url, deps);
    assert.equal(res.status, 404);
    assert.equal(res.body, "<h1>missing</h1>");
  }
});

test("returns JSON errors for API misses, unsupported methods, and read failures", async () => {
  const deps = dependencies({ [join(publicDir, "broken.css")]: "unreadable" });
  const api = response();
  await handleStaticFile({ method: "GET" }, api, new URL("http://example.test/api/missing"), deps);
  assert.equal(api.status, 404);
  assert.match(api.body, /مسیر API پیدا نشد/);
  const method = response();
  await handleStaticFile({ method: "POST" }, method, new URL("http://example.test/"), deps);
  assert.equal(method.status, 405);
  const brokenDeps = { ...deps, readFile(_path, encodingOrCallback, maybeCallback) {
    const callback = typeof encodingOrCallback === "function" ? encodingOrCallback : maybeCallback;
    callback(new Error("disk failure"));
  } };
  const broken = response();
  await handleStaticFile({ method: "GET" }, broken, new URL("http://example.test/broken.css"), brokenDeps);
  assert.equal(broken.status, 500);
  assert.match(broken.body, /Could not read file/);
});

test("serves conditional 304 responses and gzip-compresses large assets", async () => {
  const bigCss = ".a{color:red}" + "x".repeat(2000);
  const deps = dependencies({ [join(publicDir, "big.css")]: bigCss });
  const first = response();
  await handleStaticFile({ method: "GET", headers: { "accept-encoding": "gzip" } }, first, new URL("http://example.test/big.css"), deps);
  assert.equal(first.status, 200);
  assert.equal(first.headers["Content-Encoding"], "gzip");
  assert.ok(Buffer.isBuffer(first.body));
  assert.match(first.headers.ETag, /^"[^"]+"$/);
  const second = response();
  await handleStaticFile({ method: "GET", headers: { "if-none-match": first.headers.ETag } }, second, new URL("http://example.test/big.css"), deps);
  assert.equal(second.status, 304);
  assert.equal(second.body, undefined);
  assert.equal(second.headers.ETag, first.headers.ETag);
});

test("does not compress admin no-store responses", async () => {
  const deps = dependencies({ [join(publicDir, "admin.html")]: "x".repeat(3000) });
  const res = response();
  await handleStaticFile({ method: "GET", headers: { "accept-encoding": "gzip" } }, res, new URL("http://example.test/admin.html"), deps);
  assert.equal(res.headers["Cache-Control"], "no-store");
  assert.equal(res.headers["Content-Encoding"], undefined);
});
