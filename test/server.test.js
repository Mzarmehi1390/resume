import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

let port;
let dataDir;
let server;

test.before(async () => {
  dataDir = await mkdtemp(join(tmpdir(), "portfolio-test-"));
  const probe = createServer();
  await new Promise((resolve) => probe.listen(0, "127.0.0.1", resolve));
  port = probe.address().port;
  await new Promise((resolve, reject) => probe.close((error) => error ? reject(error) : resolve()));
  server = spawn(process.execPath, ["server.js"], {
    env: { ...process.env, PORT: String(port), HOST: "127.0.0.1", DATA_DIR: dataDir, ALLOW_REGISTRATION: "true" },
    stdio: "ignore"
  });
  for (let attempt = 0; attempt < 20; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/healthz`);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error("Server did not start");
});

test.after(async () => {
  if (server && server.exitCode === null) {
    server.kill();
    await new Promise((resolve) => server.once("exit", resolve));
  }
  if (dataDir) await rm(dataDir, { recursive: true, force: true });
});

test("serves the portfolio shell and security headers", async () => {
  const response = await fetch(`http://127.0.0.1:${port}/`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("x-request-id"), /^[0-9a-f-]{36}$/);
  const suppliedId = await fetch(`http://127.0.0.1:${port}/healthz`, { headers: { "x-request-id": "not-a-uuid" } });
  assert.match(suppliedId.headers.get("x-request-id"), /^[0-9a-f-]{36}$/);
  assert.match(response.headers.get("content-security-policy"), /default-src 'self'/);
  assert.match(response.headers.get("content-security-policy"), /object-src 'none'/);
  assert.doesNotMatch(response.headers.get("content-security-policy"), /sha256-/);
  assert.equal(response.headers.get("cross-origin-opener-policy"), "same-origin");
  const homeHtml = await response.text();
  assert.match(homeHtml, /آریا نادری/);
  assert.match(homeHtml, /فروشگاه آنلاین نُوا/);
  assert.match(homeHtml, /id="projects"/);
  assert.match(homeHtml, /data-locale="fa"/);
  assert.match(homeHtml, /href="\/theme.css"/);
  const appScript = await (await fetch(`http://127.0.0.1:${port}/app.js`)).text();
  assert.match(appScript, /contact-form/);
  const pageScript = await (await fetch(`http://127.0.0.1:${port}/page.js`)).text();
  assert.match(pageScript, /search-form/);
  assert.match(pageScript, /theme-toggle/);
  const themeCss = await fetch(`http://127.0.0.1:${port}/theme.css`);
  assert.equal(themeCss.status, 200);
  assert.match(themeCss.headers.get("content-type"), /text\/css/);
  assert.match(await themeCss.text(), /--accent:#c5b7ff/);
  const workPage = await (await fetch(`http://127.0.0.1:${port}/work.html`)).text();
  assert.match(workPage, /href="\/work.html" aria-current="page"/);
  assert.match(workPage, /فروشگاه آنلاین نُوا/);
  const englishWork = await (await fetch(`http://127.0.0.1:${port}/en/work.html`)).text();
  assert.match(englishWork, /<html lang="en" dir="ltr">/);
  assert.match(englishWork, /Work that makes a difference\./);
});

test("returns profile data and health status", async () => {
  const health = await fetch(`http://127.0.0.1:${port}/healthz`);
  assert.deepEqual((await health.json()).status, "ok");
  assert.equal(health.headers.get("x-content-type-options"), "nosniff");
  const ready = await fetch(`http://127.0.0.1:${port}/readyz`);
  assert.equal(ready.status, 200);
  assert.deepEqual((await ready.json()).checks.storage, "ok");
  assert.deepEqual((await (await fetch(`http://127.0.0.1:${port}/readyz`)).json()).checks.configuration, "ok");
  const profile = await fetch(`http://127.0.0.1:${port}/api/profile`);
  assert.equal(profile.status, 200);
  assert.equal(profile.headers.get("x-frame-options"), "DENY");
  assert.match(profile.headers.get("content-security-policy"), /default-src 'none'/);
  assert.equal((await profile.json()).projects.length, 3);
  const site = await fetch(`http://127.0.0.1:${port}/api/site`);
  assert.equal(site.status, 200);
  assert.equal((await site.json()).navigation.length, 5);
  for (const pathname of ["/about.html", "/work.html", "/journal.html", "/contact.html", "/search.html", "/privacy.html", "/terms.html", "/post.html?slug=designing-for-clarity", "/admin.html"]) {
    const page = await fetch(`http://127.0.0.1:${port}${pathname}`);
    assert.equal(page.status, 200);
    if (pathname === "/admin.html") assert.equal(page.headers.get("cache-control"), "no-store");
    if (pathname === "/privacy.html" || pathname === "/terms.html") {
      const body = await page.text();
      assert.match(body, /manifest\.webmanifest/);
      assert.match(body, /sw-register\.js/);
    }
  }
  const manifest = await fetch(`http://127.0.0.1:${port}/manifest.webmanifest`);
  assert.equal(manifest.status, 200);
  const serviceWorker = await fetch(`http://127.0.0.1:${port}/sw.js`);
  assert.equal(serviceWorker.status, 200);
  const serviceWorkerBody = await serviceWorker.text();
  assert.match(serviceWorkerBody, /portfolio-shell-v\d+/);
  for (const pathname of ["/work.html", "/about.html", "/journal.html", "/contact.html", "/search.html", "/post.html"]) {
    assert.match(serviceWorkerBody, new RegExp(`"${pathname.replace(".", "\\.")}"`));
  }
  assert.match(serviceWorkerBody, /uploads\//);
  assert.match(serviceWorkerBody, /\/account/);
  assert.match(serviceWorkerBody, /response\.ok/);
  assert.match(serviceWorkerBody, /cache-control/);
  assert.match(serviceWorkerBody, /set-cookie/);
  assert.match(serviceWorkerBody, /sw-register\.js/);
  assert.match(serviceWorkerBody, /"\/404\.html"/);
  assert.match(serviceWorkerBody, /url\.pathname === "\/post\.html"/);
  assert.match(serviceWorkerBody, /event\.request\.mode === "navigate"/);
  assert.match(serviceWorkerBody, /statusText: "Offline"/);
  assert.match(serviceWorkerBody, /fallbackPath/);
  assert.match(serviceWorkerBody, /"\/404\.html"/);
});

test("serves an absolute sitemap and branded 404 page", async () => {
  const sitemap = await fetch(`http://127.0.0.1:${port}/sitemap.xml`);
  assert.equal(sitemap.status, 200);
  const sitemapBody = await sitemap.text();
  assert.match(sitemapBody, /http:\/\/localhost:3000\//);
  assert.match(sitemapBody, /http:\/\/localhost:3000\/work\.html/);
  assert.match(sitemapBody, /http:\/\/localhost:3000\/privacy\.html/);
  assert.match(sitemapBody, /http:\/\/localhost:3000\/terms\.html/);
  assert.match(sitemapBody, /post\.html\?slug=designing-for-clarity/);
  const robots = await fetch(`http://127.0.0.1:${port}/robots.txt`);
  assert.equal(robots.status, 200);
  const robotsBody = await robots.text();
  assert.match(robotsBody, /Disallow: \/admin\.html/);
  assert.match(robotsBody, /Disallow: \/api\//);
  assert.match(robotsBody, /Disallow: \/metrics/);
  assert.match(robotsBody, /Sitemap: http:\/\/localhost:3000\/sitemap.xml/);
  const missing = await fetch(`http://127.0.0.1:${port}/missing-page`);
  assert.equal(missing.status, 404);
  assert.match(await missing.text(), /این صفحه/);
  const notFoundPage = await (await fetch(`http://127.0.0.1:${port}/404.html`)).text();
  assert.match(notFoundPage, /noindex, nofollow, noarchive/);
  assert.match(notFoundPage, /manifest\.webmanifest/);
  assert.match(notFoundPage, /sw-register\.js/);
  assert.match(notFoundPage, /tabindex="-1"/);
  assert.match(notFoundPage, /skip-link/);
  const adminPage = await (await fetch(`http://127.0.0.1:${port}/admin.html`)).text();
  assert.match(adminPage, /skip-link/);
  assert.match(adminPage, /id="admin-main"/);
  assert.match(adminPage, /role="tablist"/);
  assert.match(adminPage, /aria-selected="true"/);
  const adminScript = await (await fetch(`http://127.0.0.1:${port}/admin.js`)).text();
  assert.match(adminScript, /ArrowLeft/);
  assert.match(adminScript, /event\.key === "Home"/);
  assert.match(adminScript, /dashboard\.focus\(\)/);
  assert.match(adminScript, /role", error \? "alert" : "status"/);
  assert.match(adminScript, /new AbortController/);
  assert.match(adminScript, /پاسخ‌گویی سرور طول کشید/);
  for (const pathname of ["/privacy.html", "/terms.html"]) {
    const body = await (await fetch(`http://127.0.0.1:${port}${pathname}`)).text();
    assert.match(body, /skip-link/);
    assert.match(body, /id="main-content"/);
  }
  const pageScript = await (await fetch(`http://127.0.0.1:${port}/page.js`)).text();
  assert.match(pageScript, /contact-form/);
  assert.match(pageScript, /search-form/);
  const missingApi = await fetch(`http://127.0.0.1:${port}/api/not-found`);
  assert.equal(missingApi.status, 404);
  assert.equal(missingApi.headers.get("content-type"), "application/json; charset=utf-8");
});

test("rejects invalid contact payloads", async () => {
  const wrongContentType = await fetch(`http://127.0.0.1:${port}/api/contact`, {
    method: "POST",
    headers: { "content-type": "text/plain" },
    body: "name=test"
  });
  assert.equal(wrongContentType.status, 415);
  const response = await fetch(`http://127.0.0.1:${port}/api/contact`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: "test", email: "not-an-email", message: "" })
  });
  assert.equal(response.status, 400);
  const spam = await fetch(`http://127.0.0.1:${port}/api/contact`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ website: "https://spam.example", name: "test", email: "test@example.com", message: "hello" })
  });
  assert.equal(spam.status, 400);
  const crossOrigin = await fetch(`http://127.0.0.1:${port}/api/contact`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: "https://evil.example" },
    body: JSON.stringify({ name: "test", email: "test@example.com", message: "hello" })
  });
  assert.equal(crossOrigin.status, 403);
  const wrongPort = await fetch(`http://127.0.0.1:${port}/api/contact`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://localhost:3198" },
    body: JSON.stringify({ name: "test", email: "test@example.com", message: "hello" })
  });
  assert.equal(wrongPort.status, 403);
  const oversized = await fetch(`http://127.0.0.1:${port}/api/contact`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: "test", email: "test@example.com", message: "x".repeat(10_001) })
  });
  assert.equal(oversized.status, 413);
});

test("rate limits repeated contact submissions", async () => {
  const payload = JSON.stringify({ name: "test", email: "test@example.com", message: "hello" });
  let lastStatus = 0;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const response = await fetch(`http://127.0.0.1:${port}/api/contact`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: payload
    });
    lastStatus = response.status;
  }
  assert.equal(lastStatus, 429);
});

test("protects and authenticates the admin CMS", async () => {
  const denied = await fetch(`http://127.0.0.1:${port}/api/admin/profile`);
  assert.equal(denied.status, 403);
  const malformedCookie = await fetch(`http://127.0.0.1:${port}/api/admin/profile`, {
    headers: { cookie: "admin_session=%E0%A4%A" }
  });
  assert.equal(malformedCookie.status, 403);
  const oversizedLogin = await fetch(`http://127.0.0.1:${port}/api/admin/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ password: "x".repeat(10_001) })
  });
  assert.equal(oversizedLogin.status, 413);
  const login = await fetch(`http://127.0.0.1:${port}/api/admin/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ password: "change-me-now" })
  });
  assert.equal(login.status, 200);
  const secondLogin = await fetch(`http://127.0.0.1:${port}/api/admin/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ password: "change-me-now" })
  });
  assert.equal(secondLogin.status, 200);
  const loginCookie = login.headers.get("set-cookie");
  assert.match(loginCookie, /HttpOnly/);
  assert.match(loginCookie, /SameSite=Strict/);
  assert.match(loginCookie, /Max-Age=28800/);
  const cookie = loginCookie.split(";")[0];
  const authenticated = await fetch(`http://127.0.0.1:${port}/api/admin/profile`, { headers: { cookie } });
  assert.equal(authenticated.status, 200);
  const initialProfileRevision = authenticated.headers.get("etag");
  assert.equal(initialProfileRevision, "\"1\"");
  const sessionStats = await stat(join(dataDir, "sessions.json"));
  // POSIX permission bits are not enforced on Windows; assert them only where supported.
  if (process.platform !== "win32") assert.equal(sessionStats.mode & 0o777, 0o600);
  const site = await fetch(`http://127.0.0.1:${port}/api/admin/site`, { headers: { cookie } });
  assert.equal(site.status, 200);
  const initialAdminSite = await site.json();
  assert.equal(initialAdminSite.posts.length, 2);
  assert.equal(initialAdminSite.revision, 1);
  const stats = await fetch(`http://127.0.0.1:${port}/api/admin/stats`, { headers: { cookie } });
  assert.equal(stats.status, 200);
  const messagePage = await fetch("http://127.0.0.1:" + port + "/api/admin/messages?limit=2&offset=0&status=all", { headers: { cookie } });
  assert.equal(messagePage.status, 200);
  const messagePageBody = await messagePage.json();
  assert.equal(messagePageBody.items.length, 2);
  assert.ok(messagePageBody.total >= 2);
  assert.ok(messagePageBody.items.every((item) => typeof item.id === "string" && item.id.length > 0));
  const archivedMessage = await fetch("http://127.0.0.1:" + port + "/api/admin/messages/" + encodeURIComponent(messagePageBody.items[0].id), {
    method: "PATCH",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify({ status: "archived" })
  });
  assert.equal(archivedMessage.status, 200);
  const archivedPage = await fetch("http://127.0.0.1:" + port + "/api/admin/messages?status=archived", { headers: { cookie } });
  assert.equal(archivedPage.status, 200);
  assert.ok((await archivedPage.json()).items.some((item) => item.id === messagePageBody.items[0].id));
  const updatedStats = await fetch("http://127.0.0.1:" + port + "/api/admin/stats", { headers: { cookie } });
  const updatedStatsBody = await updatedStats.json();
  assert.equal(updatedStatsBody.messages.unread, updatedStatsBody.messages.total - 1);
  const invalidPage = await fetch("http://127.0.0.1:" + port + "/api/admin/messages?limit=500&status=unknown", { headers: { cookie } });
  assert.equal(invalidPage.status, 400);
  const metrics = await fetch(`http://127.0.0.1:${port}/metrics`);
  assert.equal(metrics.status, 401);
  const privateMetrics = await fetch(`http://127.0.0.1:${port}/metrics`, { headers: { cookie } });
  assert.equal(privateMetrics.status, 200);
  const metricsBody = await privateMetrics.json();
  assert.ok(metricsBody.requests > 0);
  assert.ok(metricsBody.errors >= 0);
  const backup = await fetch(`http://127.0.0.1:${port}/api/admin/export`, { headers: { cookie } });
  assert.equal(backup.status, 200);
  assert.ok((await backup.json()).exportedAt);
  const currentSite = await (await fetch(`http://127.0.0.1:${port}/api/admin/site`, { headers: { cookie } })).json();
  const backupCreated = await fetch("http://127.0.0.1:" + port + "/api/admin/backups", { method: "POST", headers: { cookie, "content-type": "application/json" }, body: "{}" });
  assert.equal(backupCreated.status, 201);
  const backupMetadata = (await backupCreated.json()).backup;
  const backupList = await fetch("http://127.0.0.1:" + port + "/api/admin/backups", { headers: { cookie } });
  assert.ok((await backupList.json()).items.some((item) => item.id === backupMetadata.id && item.valid));
  const backupPreview = await fetch("http://127.0.0.1:" + port + "/api/admin/backups/" + encodeURIComponent(backupMetadata.id) + "/restore", {
    method: "POST",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify({ dryRun: true, expectedRevision: currentSite.revision })
  });
  assert.equal(backupPreview.status, 200);
  assert.equal((await backupPreview.json()).dryRun, true);
  const backupRestore = await fetch("http://127.0.0.1:" + port + "/api/admin/backups/" + encodeURIComponent(backupMetadata.id) + "/restore", {
    method: "POST",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify({ dryRun: false, expectedRevision: currentSite.revision })
  });
  assert.equal(backupRestore.status, 200);
  const messageBackupCreated = await fetch(`http://127.0.0.1:${port}/api/admin/message-backups`, {
    method: "POST", headers: { cookie, "content-type": "application/json" }, body: "{}"
  });
  assert.equal(messageBackupCreated.status, 201);
  const messageBackup = (await messageBackupCreated.json()).backup;
  assert.ok(messageBackup.count >= 1);
  const messageBackupList = await fetch(`http://127.0.0.1:${port}/api/admin/message-backups`, { headers: { cookie } });
  assert.ok((await messageBackupList.json()).items.some((item) => item.id === messageBackup.id && item.valid));
  const messageBackupPreviewResponse = await fetch(`http://127.0.0.1:${port}/api/admin/message-backups/${encodeURIComponent(messageBackup.id)}/restore`, {
    method: "POST", headers: { cookie, "content-type": "application/json" }, body: JSON.stringify({ dryRun: true })
  });
  assert.equal(messageBackupPreviewResponse.status, 200);
  const messageBackupPreview = await messageBackupPreviewResponse.json();
  assert.equal(messageBackupPreview.dryRun, true);
  const messageBackupRestore = await fetch(`http://127.0.0.1:${port}/api/admin/message-backups/${encodeURIComponent(messageBackup.id)}/restore`, {
    method: "POST", headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify({ dryRun: false, expectedChecksum: messageBackupPreview.currentChecksum })
  });
  assert.equal(messageBackupRestore.status, 200);
  assert.equal((await messageBackupRestore.json()).restored, true);
  currentSite.revision = (await backupRestore.json()).currentRevision;
  currentSite.draftRevision = currentSite.revision;
  const syncPost = {
    slug: "cms-sync-contract",
    title: "آزمون همگامی محتوا",
    excerpt: "محتوا باید همه جا تازه باشد",
    content: "<script>alert('x')</script>",
    date: "۱۴۰۴/۰۱/۰۱",
    readTime: "۱ دقیقه"
  };
  const syncPostEn = {
    ...syncPost,
    title: "CMS synchronization proof",
    excerpt: "Fresh content on every public surface",
    content: "Localized content appears consistently."
  };
  const englishSite = currentSite.i18n?.en || {};
  const syncPages = [
    { schemaVersion: 1, path: "/pages/cms-sync", locale: "fa", title: "صفحهٔ یکپارچه", description: "توضیح سئوی یکپارچه", blocks: [{ id: "sync-fa", type: "richText", version: 1, data: { heading: "CMS page sync", paragraphs: ["sync proof text"] } }] },
    { schemaVersion: 1, path: "/pages/cms-sync", locale: "en", title: "Integrated page", description: "Integrated SEO description", blocks: [{ id: "sync-en", type: "richText", version: 1, data: { heading: "CMS page sync", paragraphs: ["sync proof text"] } }] }
  ];
  const nextSite = {
    ...currentSite,
    settings: { ...currentSite.settings, tagline: "چشم‌انداز تازه" },
    posts: [...currentSite.posts, syncPost],
    pages: [...(currentSite.pages || []), ...syncPages],
    i18n: {
      ...(currentSite.i18n || {}),
      en: { ...englishSite, posts: [...(englishSite.posts || []), syncPostEn] }
    }
  };
  const updated = await fetch(`http://127.0.0.1:${port}/api/admin/site`, {
    method: "PUT",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify(nextSite)
  });
  assert.equal(updated.status, 200);
  const updatedBody = await updated.json();
  assert.equal(updatedBody.revision, currentSite.revision + 1);
  assert.equal(updatedBody.draftRevision, updatedBody.revision);

  const anonymousPreview = await fetch(`http://127.0.0.1:${port}/?preview=1`);
  assert.equal(anonymousPreview.status, 403);
  assert.equal(anonymousPreview.headers.get("cache-control"), "no-store");
  const authenticatedPreview = await fetch(`http://127.0.0.1:${port}/?preview=1`, { headers: { cookie } });
  assert.equal(authenticatedPreview.status, 200);
  assert.equal(authenticatedPreview.headers.get("cache-control"), "no-store");
  assert.match(authenticatedPreview.headers.get("x-robots-tag"), /noindex/);
  assert.equal(authenticatedPreview.headers.get("x-frame-options"), null);
  assert.match(authenticatedPreview.headers.get("content-security-policy"), /frame-ancestors .self./);
  const previewHtml = await authenticatedPreview.text();
  assert.match(previewHtml, /چشم‌انداز تازه/);
  assert.doesNotMatch(previewHtml, /rel="canonical"/);
  const draftPagePreview = await fetch(`http://127.0.0.1:${port}/pages/cms-sync?preview=1`, { headers: { cookie } });
  assert.equal(draftPagePreview.status, 200);
  assert.match(await draftPagePreview.text(), /sync proof text/);
  const anonymousDraftPagePreview = await fetch(`http://127.0.0.1:${port}/pages/cms-sync?preview=1`);
  assert.equal(anonymousDraftPagePreview.status, 403);

  const beforePublish = await (await fetch(`http://127.0.0.1:${port}/api/site`)).json();
  assert.equal(beforePublish.settings.tagline, initialAdminSite.settings.tagline);
  assert.ok(!beforePublish.posts.some((post) => post.slug === syncPost.slug));
  assert.ok(!beforePublish.pages?.some((page) => page.path === "/pages/cms-sync"));
  const publishResponse = await fetch(`http://127.0.0.1:${port}/api/admin/publish`, {
    method: "POST",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify({ expectedRevision: updatedBody.draftRevision })
  });
  assert.equal(publishResponse.status, 200);
  const publishBody = await publishResponse.json();
  assert.equal(publishBody.draftRevision, updatedBody.draftRevision);
  assert.ok(publishBody.publishedRevision > initialAdminSite.revision);

  const publicFa = await (await fetch(`http://127.0.0.1:${port}/api/site`)).json();
  const publicEn = await (await fetch(`http://127.0.0.1:${port}/api/site?lang=en`)).json();
  assert.equal(publicFa.settings.tagline, "چشم‌انداز تازه");
  assert.ok(publicFa.posts.some((post) => post.slug === syncPost.slug && post.title === syncPost.title));
  assert.ok(publicEn.posts.some((post) => post.slug === syncPost.slug && post.title === syncPostEn.title));
  assert.ok(publicFa.pages.some((page) => page.path === "/pages/cms-sync" && page.title === "صفحهٔ یکپارچه"));
  assert.ok(publicEn.pages.some((page) => page.path === "/pages/cms-sync" && page.title === "Integrated page"));
  const searchPage = await (await fetch(`http://127.0.0.1:${port}/api/search?q=sync%20proof&type=page`)).json();
  assert.ok(searchPage.items.some((item) => item.href === "/pages/cms-sync"));
  const pagePreview = await fetch(`http://127.0.0.1:${port}/pages/cms-sync?preview=1`, { headers: { cookie } });
  assert.equal(pagePreview.status, 200);
  assert.match(await pagePreview.text(), /sync proof text/);
  const cmsPage = await (await fetch(`http://127.0.0.1:${port}/pages/cms-sync`)).text();
  assert.match(cmsPage, /sync proof text/);
  const cmsSitemap = await (await fetch(`http://127.0.0.1:${port}/sitemap.xml`)).text();
  assert.ok(cmsSitemap.includes("/pages/cms-sync"));

  const home = await (await fetch(`http://127.0.0.1:${port}/`)).text();
  const journalFa = await (await fetch(`http://127.0.0.1:${port}/journal.html`)).text();
  const journalEn = await (await fetch(`http://127.0.0.1:${port}/en/journal.html`)).text();
  const postFa = await (await fetch(`http://127.0.0.1:${port}/post.html?slug=${syncPost.slug}`)).text();
  const postEn = await (await fetch(`http://127.0.0.1:${port}/en/post.html?slug=${syncPost.slug}`)).text();
  assert.match(home, /چشم‌انداز تازه/);
  assert.match(journalFa, /آزمون همگامی محتوا/);
  assert.match(journalEn, /CMS synchronization proof/);
  assert.match(postFa, /&lt;script&gt;alert\(&#39;x&#39;\)&lt;\/script&gt;/);
  assert.match(postEn, /CMS synchronization proof/);

  const searchFa = await (await fetch(`http://127.0.0.1:${port}/api/search?q=${encodeURIComponent("آزمون همگامی محتوا")}&type=post&lang=fa`)).json();
  const searchEn = await (await fetch(`http://127.0.0.1:${port}/api/search?q=${encodeURIComponent("CMS synchronization proof")}&type=post&lang=en`)).json();
  assert.ok(searchFa.items.some((item) => item.title === syncPost.title));
  assert.ok(searchEn.items.some((item) => item.title === syncPostEn.title && item.href === `/en/post.html?slug=${syncPost.slug}`));

  const sitemapAfterEdit = await (await fetch(`http://127.0.0.1:${port}/sitemap.xml`)).text();
  assert.match(sitemapAfterEdit, new RegExp(`/post\\.html\\?slug=${syncPost.slug}`));
  assert.match(sitemapAfterEdit, new RegExp(`/en/post\\.html\\?slug=${syncPost.slug}`));

  const missingRevision = await fetch("http://127.0.0.1:" + port + "/api/admin/site", {
    method: "PUT",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify({ ...currentSite, revision: undefined, draftRevision: undefined })
  });
  assert.equal(missingRevision.status, 428);
  currentSite.revision = updatedBody.draftRevision;
  currentSite.draftRevision = updatedBody.draftRevision;
  assert.equal((await (await fetch(`http://127.0.0.1:${port}/api/site`)).json()).settings.tagline, "چشم‌انداز تازه");
  const staleUpdate = await fetch(`http://127.0.0.1:${port}/api/admin/site`, {
    method: "PUT",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify({ ...currentSite, revision: currentSite.revision - 1, draftRevision: currentSite.draftRevision - 1, settings: { ...currentSite.settings, tagline: "stale overwrite" } })
  });
  assert.equal(staleUpdate.status, 409);
  assert.equal((await staleUpdate.json()).currentRevision, currentSite.revision);
  const staleProfileUpdate = await fetch("http://127.0.0.1:" + port + "/api/admin/profile", {
    method: "PUT",
    headers: { cookie, "content-type": "application/json", "if-match": initialProfileRevision },
    body: JSON.stringify(initialAdminSite.profile)
  });
  assert.equal(staleProfileUpdate.status, 409);
  const invalid = await fetch(`http://127.0.0.1:${port}/api/admin/site`, {
    method: "PUT",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify({ ...currentSite, navigation: [{ label: "bad", href: "javascript:alert(1)" }] })
  });
  assert.equal(invalid.status, 400);
  const invalidProfile = await fetch(`http://127.0.0.1:${port}/api/admin/profile`, {
    method: "PUT",
    headers: { cookie, "content-type": "application/json", "if-match": String(currentSite.revision) },
    body: JSON.stringify({ bio: "invalid" })
  });
  assert.equal(invalidProfile.status, 400);
  const crossOriginUpdate = await fetch(`http://127.0.0.1:${port}/api/admin/site`, {
    method: "PUT",
    headers: { cookie, "content-type": "application/json", origin: "https://evil.example" },
    body: JSON.stringify(currentSite)
  });
  assert.equal(crossOriginUpdate.status, 403);
  const secondCookie = secondLogin.headers.get("set-cookie").split(";")[0];
  const logoutAll = await fetch(`http://127.0.0.1:${port}/api/admin/logout-all`, {
    method: "POST",
    headers: { cookie, "content-type": "application/json" },
    body: "{}"
  });
  assert.equal(logoutAll.status, 200);
  assert.equal((await logoutAll.json()).revokedSessions, 2);
  assert.match(logoutAll.headers.get("set-cookie"), /Max-Age=0/);
  const revokedFirstSession = await fetch(`http://127.0.0.1:${port}/api/admin/site`, { headers: { cookie } });
  const revokedSecondSession = await fetch(`http://127.0.0.1:${port}/api/admin/site`, { headers: { cookie: secondCookie } });
  assert.equal(revokedFirstSession.status, 403);
  assert.equal(revokedSecondSession.status, 403);
});

test("supports member accounts, role-scoped staff access, and user lifecycle", async () => {
  const base = `http://127.0.0.1:${port}`;
  const suffix = String(Date.now());
  const memberEmail = `member-${suffix}@example.com`;
  const editorEmail = `editor-${suffix}@example.com`;
  const authConfig = await fetch(`${base}/api/auth/config`);
  assert.equal(authConfig.status, 200);
  assert.equal((await authConfig.json()).allowRegistration, true);

  const registered = await fetch(`${base}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: "Member", email: memberEmail, password: "a-strong-password" })
  });
  assert.equal(registered.status, 201);
  const memberCookie = registered.headers.get("set-cookie").split(";")[0];
  const memberBody = await registered.json();
  assert.equal(memberBody.role, "member");
  assert.ok(memberBody.capabilities.includes("profile:self"));
  assert.equal(memberBody.capabilities.includes("users:manage"), false);

  const memberMe = await fetch(`${base}/api/auth/me`, { headers: { cookie: memberCookie } });
  assert.equal(memberMe.status, 200);
  assert.equal((await memberMe.json()).user.email, memberEmail);
  assert.equal((await fetch(`${base}/api/admin/site`, { headers: { cookie: memberCookie } })).status, 403);
  assert.equal((await fetch(`${base}/api/admin/users`, { headers: { cookie: memberCookie } })).status, 403);

  const adminLogin = await fetch(`${base}/api/admin/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "admin@example.com", password: "change-me-now" })
  });
  assert.equal(adminLogin.status, 200);
  const adminCookie = adminLogin.headers.get("set-cookie").split(";")[0];
  const adminMe = await (await fetch(`${base}/api/admin/me`, { headers: { cookie: adminCookie } })).json();
  assert.equal(adminMe.role, "admin");
  assert.ok(adminMe.capabilities.includes("users:manage"));

  const created = await fetch(`${base}/api/admin/users`, {
    method: "POST",
    headers: { cookie: adminCookie, "content-type": "application/json" },
    body: JSON.stringify({ name: "Editor", email: editorEmail, password: "a-strong-password", role: "editor" })
  });
  assert.equal(created.status, 201);
  const editorId = (await created.json()).user.id;

  const editorLogin = await fetch(`${base}/api/admin/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: editorEmail, password: "a-strong-password" })
  });
  assert.equal(editorLogin.status, 200);
  const editorCookie = editorLogin.headers.get("set-cookie").split(";")[0];
  assert.equal((await editorLogin.json()).role, "editor");
  assert.equal((await fetch(`${base}/api/admin/site`, { headers: { cookie: editorCookie } })).status, 200);
  assert.equal((await fetch(`${base}/api/admin/users`, { headers: { cookie: editorCookie } })).status, 403);
  assert.equal((await fetch(`${base}/api/admin/backups`, {
    method: "POST",
    headers: { cookie: editorCookie, "content-type": "application/json" },
    body: "{}"
  })).status, 403);

  const editorSite = await (await fetch(`${base}/api/admin/site`, { headers: { cookie: editorCookie } })).json();
  const settingsChange = await fetch(`${base}/api/admin/site`, {
    method: "PUT",
    headers: { cookie: editorCookie, "content-type": "application/json" },
    body: JSON.stringify({ ...editorSite, settings: { ...editorSite.settings, tagline: "changed by editor" } })
  });
  assert.equal(settingsChange.status, 403);

  const memberId = memberBody.user.id;
  const disabled = await fetch(`${base}/api/admin/users/${memberId}`, {
    method: "PATCH",
    headers: { cookie: adminCookie, "content-type": "application/json" },
    body: JSON.stringify({ status: "disabled" })
  });
  assert.equal(disabled.status, 200);
  assert.equal((await fetch(`${base}/api/auth/me`, { headers: { cookie: memberCookie } })).status, 401);
  const disabledLogin = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: memberEmail, password: "a-strong-password" })
  });
  assert.equal(disabledLogin.status, 403);

  const admins = await (await fetch(`${base}/api/admin/users?role=admin`, { headers: { cookie: adminCookie } })).json();
  const lastAdmin = admins.items.find((user) => user.email === "admin@example.com");
  assert.ok(lastAdmin);
  const selfDemotion = await fetch(`${base}/api/admin/users/${lastAdmin.id}`, {
    method: "PATCH",
    headers: { cookie: adminCookie, "content-type": "application/json" },
    body: JSON.stringify({ role: "editor" })
  });
  assert.equal(selfDemotion.status, 403);
  assert.equal((await fetch(`${base}/api/admin/users/${editorId}`, { method: "DELETE", headers: { cookie: adminCookie } })).status, 200);
  assert.equal((await fetch(`${base}/api/admin/users/${editorId}`, { headers: { cookie: adminCookie } })).status, 404);
});
