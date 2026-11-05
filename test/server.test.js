import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";

const port = 3197;
let server;

test.before(async () => {
  server = spawn(process.execPath, ["server.js"], { env: { ...process.env, PORT: String(port) }, stdio: "ignore" });
  for (let attempt = 0; attempt < 20; attempt += 1) {
    try {
      const response = await fetch(`http://localhost:${port}/healthz`);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error("Server did not start");
});

test.after(() => server?.kill());

test("serves the portfolio shell and security headers", async () => {
  const response = await fetch(`http://localhost:${port}/`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("x-request-id"), /^[0-9a-f-]{36}$/);
  assert.match(response.headers.get("content-security-policy"), /default-src 'self'/);
  assert.match(response.headers.get("content-security-policy"), /sha256-cXfVi7CtKK3vj9PAQ1oB5SZ6Hs8QCHTdLxH3qvThsDw=/);
  assert.match(await response.text(), /آریا نادری/);
});

test("returns profile data and health status", async () => {
  const health = await fetch(`http://localhost:${port}/healthz`);
  assert.deepEqual((await health.json()).status, "ok");
  const ready = await fetch(`http://localhost:${port}/readyz`);
  assert.equal(ready.status, 200);
  const profile = await fetch(`http://localhost:${port}/api/profile`);
  assert.equal(profile.status, 200);
  assert.equal(profile.headers.get("x-frame-options"), "DENY");
  assert.match(profile.headers.get("content-security-policy"), /default-src 'none'/);
  assert.equal((await profile.json()).projects.length, 3);
  const site = await fetch(`http://localhost:${port}/api/site`);
  assert.equal(site.status, 200);
  assert.equal((await site.json()).navigation.length, 5);
  for (const pathname of ["/about.html", "/work.html", "/journal.html", "/contact.html", "/post.html?slug=designing-for-clarity", "/admin.html"]) {
    const page = await fetch(`http://localhost:${port}${pathname}`);
    assert.equal(page.status, 200);
  }
});

test("serves an absolute sitemap and branded 404 page", async () => {
  const sitemap = await fetch(`http://localhost:${port}/sitemap.xml`);
  assert.equal(sitemap.status, 200);
  assert.match(await sitemap.text(), /http:\/\/localhost:3000\//);
  const robots = await fetch(`http://localhost:${port}/robots.txt`);
  assert.equal(robots.status, 200);
  assert.match(await robots.text(), /Sitemap: http:\/\/localhost:3000\/sitemap.xml/);
  const missing = await fetch(`http://localhost:${port}/missing-page`);
  assert.equal(missing.status, 404);
  assert.match(await missing.text(), /این صفحه/);
});

test("rejects invalid contact payloads", async () => {
  const response = await fetch(`http://localhost:${port}/api/contact`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: "test", email: "not-an-email", message: "" })
  });
  assert.equal(response.status, 400);
});

test("rate limits repeated contact submissions", async () => {
  const payload = JSON.stringify({ name: "test", email: "test@example.com", message: "hello" });
  let lastStatus = 0;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const response = await fetch(`http://localhost:${port}/api/contact`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: payload
    });
    lastStatus = response.status;
  }
  assert.equal(lastStatus, 429);
});

test("protects and authenticates the admin CMS", async () => {
  const denied = await fetch(`http://localhost:${port}/api/admin/profile`);
  assert.equal(denied.status, 401);
  const login = await fetch(`http://localhost:${port}/api/admin/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ password: "change-me-now" })
  });
  assert.equal(login.status, 200);
  const cookie = login.headers.get("set-cookie").split(";")[0];
  const site = await fetch(`http://localhost:${port}/api/admin/site`, { headers: { cookie } });
  assert.equal(site.status, 200);
  assert.equal((await site.json()).posts.length, 2);
  const stats = await fetch(`http://localhost:${port}/api/admin/stats`, { headers: { cookie } });
  assert.equal(stats.status, 200);
  const backup = await fetch(`http://localhost:${port}/api/admin/export`, { headers: { cookie } });
  assert.equal(backup.status, 200);
  assert.ok((await backup.json()).exportedAt);
  const currentSite = await (await fetch(`http://localhost:${port}/api/admin/site`, { headers: { cookie } })).json();
  const updated = await fetch(`http://localhost:${port}/api/admin/site`, {
    method: "PUT",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify({ ...currentSite, settings: { ...currentSite.settings, tagline: "چشم‌انداز تازه" } })
  });
  assert.equal(updated.status, 200);
  assert.equal((await (await fetch(`http://localhost:${port}/api/site`)).json()).settings.tagline, "چشم‌انداز تازه");
});
