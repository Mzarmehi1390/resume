import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { chromium } from "playwright";

const require = createRequire(import.meta.url);
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dataDirectory = await mkdtemp(resolve(tmpdir(), "portfolio-browser-smoke-"));
const password = "Browser-QA-Owner-Password-2026!";
const email = "owner@example.test";
let serverProcess;
let browser;
let axeScriptPath;

async function freePort() {
  const probe = createServer();
  await new Promise((resolvePromise, reject) => {
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", resolvePromise);
  });
  const { port } = probe.address();
  await new Promise((resolvePromise, reject) => probe.close((error) => error ? reject(error) : resolvePromise()));
  return port;
}

async function waitForServer(url) {
  const deadline = Date.now() + 20_000;
  let lastError;
  while (Date.now() < deadline) {
    if (serverProcess.exitCode !== null) throw new Error("Application exited before becoming ready.");
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(1_000) });
      if (response.ok) return;
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 200));
  }
  throw new Error("Application did not become ready: " + (lastError?.message || "timeout"));
}

async function assertNoHorizontalOverflow(page, route, width) {
  const overflow = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth
  }));
  assert.ok(
    overflow.content <= overflow.viewport + 1,
    route + " overflows at " + width + "px: " + JSON.stringify(overflow)
  );
}

try {
  const port = await freePort();
  const origin = "http://127.0.0.1:" + port;
  serverProcess = spawn(process.execPath, ["server.js"], {
    cwd: root,
    env: {
      ...process.env,
      NODE_ENV: "test",
      HOST: "127.0.0.1",
      PORT: String(port),
      SITE_URL: origin,
      DATA_DIR: dataDirectory,
      ADMIN_EMAIL: email,
      ADMIN_NAME: "Browser QA Owner",
      ADMIN_PASSWORD: password,
      LOG_LEVEL: "silent",
      TRUST_PROXY: "false"
    },
    stdio: "ignore"
  });
  await waitForServer(origin + "/");

  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: "reduce", serviceWorkers: "block" });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  const publicRoutes = [
    "/", "/work.html", "/about.html", "/journal.html", "/contact.html",
    "/privacy.html", "/terms.html", "/search.html", "/en/", "/en/work.html"
  ];
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of publicRoutes) {
      const response = await page.goto(origin + route, { waitUntil: "domcontentloaded" });
      assert.equal(response?.status(), 200, route + " should render at " + width + "px");
      await page.locator("main h1").first().waitFor({ state: "visible" });
      await assertNoHorizontalOverflow(page, route, width);
    }
  }

  await page.setViewportSize({ width: 320, height: 850 });
  await page.goto(origin + "/", { waitUntil: "domcontentloaded" });
  await page.locator("#search-toggle").click();
  assert.equal(await page.locator("#search-toggle").getAttribute("aria-expanded"), "true");
  await page.locator("#header-search").waitFor({ state: "visible" });
  await page.locator("#header-search-input").press("Escape");
  await page.locator("#header-search").waitFor({ state: "hidden" });
  await page.locator("#menu-toggle").click();
  assert.equal(await page.locator("#menu-toggle").getAttribute("aria-expanded"), "true");
  await page.locator("#mobile-nav").waitFor({ state: "visible" });
  await page.locator("#menu-toggle").click();
  await page.locator("#mobile-nav").waitFor({ state: "hidden" });

  await page.goto(origin + "/admin.html", { waitUntil: "domcontentloaded" });
  await page.locator('#login-form input[name="email"]').fill(email);
  await page.locator('#login-form input[name="password"]').fill(password);
  await page.locator('#login-form button[type="submit"]').click();
  await page.locator("#dashboard").waitFor({ state: "visible", timeout: 15_000 });
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await assertNoHorizontalOverflow(page, "/admin.html", width);
  }
  await page.locator("#editor-tab").focus();
  await page.keyboard.press("End");
  assert.equal(await page.locator("#settings-tab-tab").getAttribute("aria-selected"), "true");
  await page.keyboard.press("Home");
  assert.equal(await page.locator("#editor-tab").getAttribute("aria-selected"), "true");
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.locator("#english-tab-tab").click();
  await page.locator("#english-profile-overrides").fill(JSON.stringify({
    name: "Browser QA Owner",
    role: "Browser QA Role",
    bio: "Browser QA biography",
    projects: [{
      title: "Browser QA project",
      type: "Automated test",
      description: "English locale search verification",
      tag: "QA",
      accent: "blue"
    }]
  }, null, 2));
  await page.locator("#english-site-overrides").fill(JSON.stringify({
    settings: {
      siteName: "Browser QA Portfolio",
      tagline: "Browser QA tagline",
      description: "Browser QA description"
    }
  }, null, 2));
  await page.locator("#save-english-content").click();
  await page.waitForFunction(() => document.querySelector("#english-content-status")?.textContent.includes("ترجمه‌های انگلیسی ذخیره شد."));
  const englishResponse = await page.goto(origin + "/en/?browser-smoke=" + Date.now(), { waitUntil: "domcontentloaded" });
  assert.equal(englishResponse?.status(), 200);
  const englishText = await page.locator("body").innerText();
  assert.ok(englishText.includes("Browser QA Owner"));
  assert.ok(englishText.includes("Browser QA tagline"));
  assert.ok((await page.title()).includes("Browser QA Role"));
  const englishSwitchText = await page.locator(".lang-switch").textContent();
  assert.ok(englishSwitchText?.includes("FA") && englishSwitchText.includes("Change language"));
  const searchResult = await page.evaluate(async () => {
    const response = await fetch("/api/search?q=Browser%20QA&lang=en");
    return { status: response.status, body: await response.json() };
  });
  assert.equal(searchResult.status, 200);
  assert.ok(searchResult.body.items.some((item) => item.title === "Browser QA project"));

  await page.goto(origin + "/admin.html", { waitUntil: "domcontentloaded" });
  await page.locator("#dashboard").waitFor({ state: "visible", timeout: 10_000 });
  await page.locator("#avatar-upload").setInputFiles({
    name: "browser-qa.png",
    mimeType: "image/png",
    buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...Array(2040).fill(0)])
  });
  await page.locator("#media-library-items [data-media-select]").first().waitFor({ state: "visible" });
  await page.locator("#media-library-items [data-media-select]").first().click();
  let contentSaveRequests = 0;
  await page.route("**/api/admin/site", async (route) => {
    if (route.request().method() === "PUT") contentSaveRequests += 1;
    await route.continue();
  });
  await page.locator("#save-profile").evaluate((button) => {
    button.click();
    button.click();
  });
  await page.waitForFunction(() => document.querySelector("#save-status")?.textContent.includes("تمام تغییرات ذخیره شد."));
  assert.equal(contentSaveRequests, 1, "rapid repeated CMS save clicks should send only one content write");
  await page.locator("#media-library-items [data-media-delete]").first().click();
  assert.ok((await page.locator("#media-library-status").innerText()).includes("این فایل در محتوای ذخیره‌شده"));
  assert.ok((await page.locator("#media-usage").innerText()).includes("کیلوبایت"));

  const axePath = require.resolve("axe-core/axe.min.js");
  const axeSource = await readFile(axePath, "utf8");
  axeScriptPath = resolve(root, "public", "__axe-smoke-" + process.pid + ".js");
  await writeFile(axeScriptPath, axeSource, { flag: "wx" });
  await page.goto(origin + "/?browser-smoke=" + Date.now(), { waitUntil: "domcontentloaded" });
  const persianSwitchText = await page.locator(".lang-switch").textContent();
  assert.ok(persianSwitchText?.includes("EN") && persianSwitchText.includes("تغییر زبان"));
  await page.addScriptTag({ url: origin + "/__axe-smoke-" + process.pid + ".js" });
  const axe = await page.evaluate(async () => window.axe.run(document, {
    runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] }
  }));
  const seriousViolations = axe.violations.filter((violation) => ["critical", "serious"].includes(violation.impact));
  assert.deepEqual(
    seriousViolations.map(({ id, impact, help, nodes }) => ({
      id, impact, help,
      nodes: nodes.map(({ target, html, failureSummary }) => ({ target, html, failureSummary }))
    })),
    [],
    "axe reported serious or critical accessibility violations"
  );
  assert.deepEqual(pageErrors, [], "browser runtime errors should not occur");

  console.log("Browser smoke passed: 30 responsive page renders, mobile search/menu, owner CMS, English SSR/search, media reference guard, and axe accessibility scan.");
} finally {
  if (browser) await browser.close();
  if (serverProcess && serverProcess.exitCode === null) {
    serverProcess.kill("SIGTERM");
    await Promise.race([
      new Promise((resolvePromise) => serverProcess.once("exit", resolvePromise)),
      new Promise((resolvePromise) => setTimeout(resolvePromise, 3_000))
    ]);
    if (serverProcess.exitCode === null) serverProcess.kill("SIGKILL");
  }
  if (axeScriptPath) await rm(axeScriptPath, { force: true });
  await rm(dataDirectory, { recursive: true, force: true });
}
