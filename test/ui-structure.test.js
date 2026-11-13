import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { renderPublicHeader } from "../src/views/render.js";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("admin CSS preserves native hidden semantics", async () => {
  const [admin, editorial] = await Promise.all([
    read("../public/admin.css"),
    read("../public/styles/admin-editorial.css")
  ]);
  assert.match(admin + editorial, /\[hidden\]\s*\{\s*display:\s*none\s*!important;?\s*\}/i);
});

test("CMS tab buttons and panels expose matching accessible relationships", async () => {
  const html = await read("../public/admin.html");
  const script = await read("../public/admin.js");
  for (const [tab, panel] of [["editor-tab", "editor"], ["messages-tab-tab", "messages-tab"], ["settings-tab-tab", "settings-tab"]]) {
    const tabStart = html.indexOf(`id="${tab}"`);
    const tabMarkup = html.slice(tabStart, html.indexOf(">", tabStart));
    const panelStart = html.indexOf(`id="${panel}"`);
    const panelMarkup = html.slice(panelStart, html.indexOf(">", panelStart));
    assert.match(tabMarkup, new RegExp(`aria-controls="${panel}"`));
    assert.match(panelMarkup, /role="tabpanel"/);
  }
  assert.match(html, /id="editor"[^>]*role="tabpanel"/);
  assert.match(html, /id="messages-tab"[^>]*hidden/);
  assert.match(html, /id="settings-tab"[^>]*hidden/);
  assert.match(script, /item\.hidden = item\.id !== tab\.dataset\.tab/);
  assert.match(script, /\["ArrowLeft", "ArrowRight", "Home", "End"\]/);
  assert.match(script, /item\.tabIndex = item === tab \? 0 : -1/);
  assert.match(script, /const rtl = document\.documentElement\.dir === "rtl"/);
});

test("language switch accessible name combines its visible code and localized explanation", () => {
  const labels = {
    "theme.toggle": "Change theme",
    "search.label": "Search",
    "menu.open": "Open menu",
    "header.cta": "Contact"
  };
  const render = (locale) => renderPublicHeader({
    site: { navigation: [], settings: { siteName: "Portfolio" } },
    profile: { name: "Portfolio" },
    locale,
    currentPath: "/",
    t: (key) => key === "lang.switch" ? (locale === "en" ? "Switch language" : "تغییر زبان") : labels[key] || key,
    theme: "light"
  });
  assert.ok(render("fa").includes('<span>EN</span><span class="visually-hidden" data-i18n="lang.switch">تغییر زبان</span>'));
  assert.ok(render("en").includes('<span>FA</span><span class="visually-hidden" data-i18n="lang.switch">Switch language</span>'));
});

test("client-side locale translation updates the hidden language switch explanation", async () => {
  const script = await read("../public/i18n.js");
  assert.match(script, /querySelectorAll\("\\[data-i18n\\]"\)/);
  assert.doesNotMatch(script, /lang-switch[\\s\\S]*setAttribute\("aria-label"/);
});

test("public header is full bleed while its contents follow the content grid", async () => {
  const [layout, editorial] = await Promise.all([
    read("../public/styles/layout.css"),
    read("../public/styles/editorial.css")
  ]);
  const styles = layout + "\n" + editorial;
  assert.match(styles, /\.site-header\s*\{[^}]*width:\s*100%/s);
  assert.match(styles, /padding-inline:\s*max\(/);
  assert.doesNotMatch(styles, /\.site-header\s*\{[^}]*width:\s*min\(var\(--content-width\)/s);
  assert.match(styles, /@media \(max-width: 840px\)/);
  assert.match(styles, /@media \(max-width: 360px\)/);
  assert.match(styles, /@media \(min-width: 841px\)/);
});

test("public and admin root canvases match the active page surfaces", async () => {
  const [legacy, tokens, base, admin, editorial] = await Promise.all([
    read("../public/styles/legacy.css"),
    read("../public/styles/tokens.css"),
    read("../public/styles/base.css"),
    read("../public/admin.css"),
    read("../public/styles/admin-editorial.css")
  ]);
  assert.doesNotMatch(legacy, /:root\s*\{[^}]*background:\s*#0d0d12/s);
  assert.match(tokens, /:root\s*\{[^}]*background:\s*var\(--color-paper\)/s);
  assert.match(base, /html\s*\{[^}]*background:\s*var\(--color-paper\)/s);
  assert.match(editorial, /:root\s*\{[^}]*background:\s*var\(--admin-paper\)/s);
  assert.match(editorial, /\.admin-shell\s*\{[^}]*padding-block:/s);
  assert.doesNotMatch(editorial, /\.admin-shell\s*\{[^}]*margin:\s*clamp\(/s);
  assert.match(admin, /body\s*\{[^}]*margin:\s*0/s);
});


test("CMS async errors are announced in their corresponding panels", async () => {
  const [adminHtml, adminScript] = await Promise.all([
    read("../public/admin.html"),
    read("../public/admin.js")
  ]);
  for (const id of ["sessions", "metrics", "notifications", "messages"]) {
    assert.ok(adminHtml.includes(`id="${id}-status"`));
    assert.ok(adminScript.includes(`$("#${id}-status")`));
  }
  assert.match(adminScript, /await loadIdentity\(\);[\s\S]*loadMessages\(\)\.catch/);
  assert.doesNotMatch(adminScript, /loadMessages\([^)]*\)\.catch\(\(error\) => status\(\$\("#save-status"/);
});

test("owner password change is available only inside the authenticated CMS settings", async () => {
  const [html, script, styles] = await Promise.all([
    read("../public/admin.html"),
    read("../public/admin.js"),
    read("../public/styles/admin-editorial.css")
  ]);
  assert.match(html, /id="owner-password-form"/);
  assert.match(html, /name="currentPassword"[^>]*autocomplete="current-password"/);
  assert.match(html, /name="newPassword"[^>]*autocomplete="new-password"/);
  assert.match(html, /name="confirmPassword"[^>]*autocomplete="new-password"/);
  assert.match(html, /id="owner-password-status"[^>]*role="status"/);
  assert.match(script, /request\("\/api\/admin\/password"/);
  assert.match(script, /setTimeout\(\(\) => location\.reload\(\), 900\)/);
});


test("inline header search has an accessible panel and client interactions", async () => {
  const [html, script, pageScript, styles] = await Promise.all([
    read("../src/views/render.js"),
    read("../public/site-ui.js"),
    read("../public/page.js"),
    read("../public/styles/editorial.css")
  ]);
  assert.match(html, /id="header-search"[^>]*hidden/);
  assert.match(html, /aria-controls="header-search"/);
  assert.match(html, /id="header-search-form"/);
  assert.match(html, /id="header-search-results"[^>]*aria-live="polite"/);
  assert.match(script, /header-search-form/);
  assert.ok(script.includes('fetch("/api/search?'));
  assert.ok(pageScript.includes("localePrefix + item.href"));
  assert.match(script, /event\.key === "Escape"/);
  assert.match(script, /aria-expanded/);
  assert.match(styles, /\.header-search/);
  assert.match(styles, /\.header-search\[hidden\]/);
});


test("media usage formatter presents byte, kilobyte, and megabyte ranges accurately", async () => {
  const script = await read("../public/admin.js");
  assert.match(script, /if \(value < 1024\) return number\(value, 0\) \+ " بایت"/);
  assert.match(script, /if \(value < 1024 \* 1024\) return number\(value \/ 1024, 1\) \+ " کیلوبایت"/);
  assert.match(script, /return number\(value \/ \(1024 \* 1024\), 2\) \+ " مگابایت"/);
  assert.match(script, /Number\.isFinite\(parsed\)/);
});

test("owner CMS includes a safe media library with usage and content-reference guards", async () => {
  const [html, script, styles] = await Promise.all([
    read("../public/admin.html"),
    read("../public/admin.js"),
    read("../public/styles/admin-editorial.css")
  ]);
  assert.match(html, /id="media-library-items"/);
  assert.match(html, /id="media-usage"/);
  assert.match(html, /id="refresh-media"/);
  assert.match(html, /id="load-more-media"/);
  assert.match(html, /id="media-library-status"/);
  assert.ok(script.includes('request("/api/admin/uploads")'));
  assert.ok(script.includes("mediaUrlIsReferenced"));
  assert.ok(script.includes("data-media-select"));
  assert.ok(script.includes("data-media-delete"));
  assert.ok(script.includes("maxFiles"));
  assert.ok(script.includes("mediaVisibleCount"));
  assert.ok(script.includes("slice(0, mediaVisibleCount)"));
  assert.match(styles, /\.media-library-grid/);
  assert.match(styles, /\.media-card/);
});


test("owner CMS exposes validated English profile and site override editors", async () => {
  const [html, script, styles] = await Promise.all([
    read("../public/admin.html"),
    read("../public/admin.js"),
    read("../public/styles/admin-editorial.css")
  ]);
  assert.match(html, /data-tab="english-tab"/);
  assert.match(html, /id="english-content-form"/);
  assert.match(html, /id="english-profile-overrides"/);
  assert.match(html, /id="english-site-overrides"/);
  assert.match(html, /id="save-english-content"/);
  assert.ok(script.includes("fillEnglishOverrides"));
  assert.ok(script.includes("parseOverrideObject"));
  assert.ok(script.includes("safeAdminLink"));
  assert.ok(script.includes("url.origin !== location.origin"));
  assert.ok(script.includes('request("/api/admin/site"'));
  assert.match(styles, /\.json-editor/);
});
