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
    env: { ...process.env, PORT: String(port), HOST: "127.0.0.1", DATA_DIR: dataDir, ADMIN_PASSWORD: "test-owner-password" },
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
  assert.match(homeHtml, /پورتفولیو/);
  assert.match(homeHtml, /home-contact-cta/);
  assert.match(homeHtml, /setup-note/);
  assert.doesNotMatch(homeHtml, /آریا نادری|فروشگاه آنلاین نُوا|استودیو سپهر/);
  assert.match(homeHtml, /data-locale="fa"/);
  assert.match(homeHtml, /href="\/theme.css"/);
  assert.ok(homeHtml.indexOf('<script src="/theme-init.js"></script>') < homeHtml.indexOf('rel="stylesheet"'));
  const appScript = await (await fetch(`http://127.0.0.1:${port}/app.js`)).text();
  assert.match(appScript, /contact-form/);
  const pageScript = await (await fetch(`http://127.0.0.1:${port}/page.js`)).text();
  assert.match(pageScript, /search-form/);
  assert.match(pageScript, /initSiteControls/);
  const siteUiScript = await (await fetch(`http://127.0.0.1:${port}/site-ui.js`)).text();
  assert.match(siteUiScript, /theme-toggle/);
  assert.match(siteUiScript, /menu-toggle/);
  assert.match(siteUiScript, /header-search-form/);
  assert.ok(siteUiScript.includes('fetch("/api/search?'));
  const editorialCss = await (await fetch(`http://127.0.0.1:${port}/styles/editorial.css`)).text();
  assert.match(editorialCss, /@media \(max-width: 840px\)/);
  assert.match(editorialCss, /\.menu-toggle \{ display: inline-grid; \}/);
  assert.match(editorialCss, /@media \(min-width: 841px\)/);
  assert.match(editorialCss, /\.site-header \{[\s\S]*width: 100%;/);
  const themeCss = await fetch(`http://127.0.0.1:${port}/theme.css`);
  assert.equal(themeCss.status, 200);
  assert.match(themeCss.headers.get("content-type"), /text\/css/);
  const themeCssText = await themeCss.text();
  assert.match(themeCssText, /--accent:#4659a8/);
  assert.match(themeCssText, /--color-accent:#4659a8/);
  const workPage = await (await fetch(`http://127.0.0.1:${port}/work.html`)).text();
  assert.match(workPage, /href="\/work.html" aria-current="page"/);
  assert.match(workPage, /هنوز پروژه‌ای برای نمایش ثبت نشده است/);
  const englishWork = await (await fetch(`http://127.0.0.1:${port}/en/work.html`)).text();
  assert.match(englishWork, /<html[^>]*lang="en" dir="ltr"/g);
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
  assert.equal((await profile.json()).projects.length, 0);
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
      assert.ok(body.includes('src="/page.js"'));
    }
  }
  const manifest = await fetch(`http://127.0.0.1:${port}/manifest.webmanifest`);
  assert.equal(manifest.status, 200);
  const themeBootstrap = await (await fetch(`http://127.0.0.1:${port}/theme-init.js`)).text();
  assert.match(themeBootstrap, /localStorage\.getItem/);
  assert.match(themeBootstrap, /themeColor\.content/);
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
  assert.match(serviceWorkerBody, /theme-init\.js/);
  assert.ok(serviceWorkerBody.includes("/site-ui.js"));
  for (const asset of ["/i18n.js", "/styles/tokens.css", "/styles/base.css", "/styles/layout.css", "/styles/components.css", "/styles/editorial.css"]) assert.ok(serviceWorkerBody.includes(asset), `offline shell should cache ${asset}`);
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
  assert.doesNotMatch(sitemapBody, /post\\.html\\?slug=/);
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
  assert.match(adminPage, /id="projects-editor"/);
  assert.match(adminPage, /id="experience-editor"/);
  assert.match(adminPage, /id="posts-editor"/);
  assert.match(adminPage, /id="stats-editor"/);
  assert.match(adminPage, /id="socials-editor"/);
  assert.match(adminPage, /id="navigation-editor"/);
  assert.match(adminPage, /id="testimonials-editor"/);
  assert.match(adminPage, /data-add-collection="projects"/);
  assert.match(adminPage, /aria-selected="true"/);
  const adminScript = await (await fetch(`http://127.0.0.1:${port}/admin.js`)).text();
  assert.match(adminScript, /ArrowLeft/);
  assert.match(adminScript, /event\.key === "Home"/);
  assert.match(adminScript, /dashboard\.focus\(\)/);
  assert.match(adminScript, /role", error \? "alert" : "status"/);
  assert.match(adminScript, /new AbortController/);
  assert.match(adminScript, /function renderCollection/);
  assert.match(adminScript, /function syncCollection/);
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
    body: JSON.stringify({ email: "admin@example.com", password: "test-owner-password" })
  });
  assert.equal(login.status, 200);
  const secondLogin = await fetch(`http://127.0.0.1:${port}/api/admin/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "admin@example.com", password: "test-owner-password" })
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
  assert.equal(initialAdminSite.posts.length, 0);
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
  let currentSite = await (await fetch(`http://127.0.0.1:${port}/api/admin/site`, { headers: { cookie } })).json();
  const originalAvatar = currentSite.profile.avatar || "";
  const uploadedMediaResponse = await fetch(`http://127.0.0.1:${port}/api/admin/uploads`, {
    method: "POST",
    headers: { cookie, "content-type": "image/png" },
    body: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4])
  });
  assert.equal(uploadedMediaResponse.status, 201);
  const uploadedMedia = (await uploadedMediaResponse.json()).file;
  const referenceSave = await fetch(`http://127.0.0.1:${port}/api/admin/site`, {
    method: "PUT",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify({ ...currentSite, profile: { ...currentSite.profile, avatar: uploadedMedia.url } })
  });
  assert.equal(referenceSave.status, 200);
  const referenceSavedBody = await referenceSave.json();
  currentSite = { ...referenceSavedBody.site, revision: referenceSavedBody.revision };
  const blockedMediaDelete = await fetch(`http://127.0.0.1:${port}/api/admin/uploads/${uploadedMedia.id}`, { method: "DELETE", headers: { cookie } });
  assert.equal(blockedMediaDelete.status, 409);
  const clearReferenceSave = await fetch(`http://127.0.0.1:${port}/api/admin/site`, {
    method: "PUT",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify({ ...currentSite, profile: { ...currentSite.profile, avatar: originalAvatar } })
  });
  assert.equal(clearReferenceSave.status, 200);
  const clearedReferenceBody = await clearReferenceSave.json();
  currentSite = { ...clearedReferenceBody.site, revision: clearedReferenceBody.revision };
  const allowedMediaDelete = await fetch(`http://127.0.0.1:${port}/api/admin/uploads/${uploadedMedia.id}`, { method: "DELETE", headers: { cookie } });
  assert.equal(allowedMediaDelete.status, 200);
  const englishProfileOverride = {
    ...(currentSite.profile.i18n?.en || {}),
    name: "English Owner",
    projects: [{ title: "English Project", type: "Product", description: "A translated project", tag: "UX", accent: "blue" }]
  };
  const englishSiteOverride = {
    ...(currentSite.i18n?.en || {}),
    settings: { ...(currentSite.i18n?.en?.settings || {}), siteName: "English Portfolio" }
  };
  const englishContentSave = await fetch(`http://127.0.0.1:${port}/api/admin/site`, {
    method: "PUT",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify({
      ...currentSite,
      profile: { ...currentSite.profile, i18n: { ...(currentSite.profile.i18n || {}), en: englishProfileOverride } },
      i18n: { ...(currentSite.i18n || {}), en: englishSiteOverride }
    })
  });
  assert.equal(englishContentSave.status, 200);
  const englishSavedBody = await englishContentSave.json();
  currentSite = { ...englishSavedBody.site, revision: englishSavedBody.revision };
  const englishHome = await fetch(`http://127.0.0.1:${port}/en/`);
  const englishHomeBody = await englishHome.text();
  assert.match(englishHomeBody, /English Owner/);
  assert.match(englishHomeBody, /English Portfolio/);
  const englishSearch = await fetch(`http://127.0.0.1:${port}/api/search?q=English%20Project&lang=en&type=project`);
  const englishSearchBody = await englishSearch.json();
  assert.equal(englishSearchBody.items[0].title, "English Project");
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
  const updated = await fetch(`http://127.0.0.1:${port}/api/admin/site`, {
    method: "PUT",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify({ ...currentSite, settings: { ...currentSite.settings, tagline: "چشم‌انداز تازه" } })
  });
  assert.equal(updated.status, 200);
  const updatedBody = await updated.json();
  assert.equal(updatedBody.revision, currentSite.revision + 1);
  const missingRevision = await fetch("http://127.0.0.1:" + port + "/api/admin/site", {
    method: "PUT",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify({ ...currentSite, revision: undefined })
  });
  assert.equal(missingRevision.status, 428);
  currentSite.revision = updatedBody.revision;
  assert.equal((await (await fetch(`http://127.0.0.1:${port}/api/site`)).json()).settings.tagline, "چشم‌انداز تازه");
  const staleUpdate = await fetch(`http://127.0.0.1:${port}/api/admin/site`, {
    method: "PUT",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify({ ...currentSite, revision: currentSite.revision - 1, settings: { ...currentSite.settings, tagline: "stale overwrite" } })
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

test("exposes only the owner login and retires public account and user-management routes", async () => {
  const base = `http://127.0.0.1:${port}`;
  for (const pathname of ["/api/auth/register", "/api/auth/login", "/api/auth/me", "/api/auth/password", "/api/auth/sessions"]) {
    const response = await fetch(base + pathname, {
      method: pathname === "/api/auth/me" || pathname === "/api/auth/sessions" ? "GET" : "POST",
      headers: { "content-type": "application/json" },
      body: pathname === "/api/auth/me" || pathname === "/api/auth/sessions" ? undefined : "{}"
    });
    assert.equal(response.status, 404, pathname);
  }
  for (const pathname of ["/account.html", "/en/account.html"]) {
    assert.equal((await fetch(base + pathname)).status, 404, pathname);
  }
  const adminPage = await (await fetch(base + "/admin.html")).text();
  assert.doesNotMatch(adminPage, /users-tab|user-create-form|account\.html|ویرایشگر نیز/);
  assert.match(adminPage, /فقط مدیر اصلی/);

  const login = await fetch(base + "/api/admin/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "admin@example.com", password: "test-owner-password" })
  });
  assert.equal(login.status, 200);
  const cookie = login.headers.get("set-cookie").split(";")[0];
  const identity = await (await fetch(base + "/api/admin/me", { headers: { cookie } })).json();
  assert.equal(identity.role, "admin");
  assert.equal(identity.capabilities.includes("users:manage"), false);
  assert.equal((await fetch(base + "/api/admin/users", { headers: { cookie } })).status, 404);
  assert.equal((await fetch(base + "/api/admin/users", {
    method: "POST",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify({ name: "Editor", email: "editor@example.com", password: "a-strong-password", role: "editor" })
  })).status, 404);
});

test("owner password change invalidates every session and requires the new password", async () => {
  const base = `http://127.0.0.1:${port}`;
  const login = async (password) => fetch(base + "/api/admin/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "admin@example.com", password })
  });
  const current = await login("test-owner-password");
  assert.equal(current.status, 200);
  const cookie = current.headers.get("set-cookie").split(";")[0];

  const changed = await fetch(base + "/api/admin/password", {
    method: "POST",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify({
      currentPassword: "test-owner-password",
      newPassword: "test-owner-password-updated"
    })
  });
  assert.equal(changed.status, 200);
  assert.match(changed.headers.get("set-cookie"), /Max-Age=0$/);
  assert.equal((await fetch(base + "/api/admin/me", { headers: { cookie } })).status, 401);
  assert.equal((await login("test-owner-password")).status, 401);
  assert.equal((await login("test-owner-password-updated")).status, 200);
});
