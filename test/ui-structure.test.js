import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("admin and account CSS never overrides the hidden attribute", async () => {
  const [admin, editorial, account] = await Promise.all([
    read("../public/admin.css"),
    read("../public/styles/admin-editorial.css"),
    read("../public/account.css")
  ]);
  const styles = [admin, editorial, account].join("\n");
  assert.match(styles, /\[hidden\]\s*\{\s*display:\s*none\s*!important;?\s*\}/i);
});

test("account login and registration are mutually exclusive accessible tab panels", async () => {
  const [html, script] = await Promise.all([
    read("../public/account.html"),
    read("../public/account.js")
  ]);
  const loginStart = html.indexOf('id="login-tab"');
  const loginTab = html.slice(loginStart, html.indexOf(">", loginStart));
  const registerStart = html.indexOf('id="register-tab"');
  const registerTab = html.slice(registerStart, html.indexOf(">", registerStart));
  assert.match(loginTab, /aria-controls="login-form"/);
  assert.match(loginTab, /aria-selected="true"/);
  assert.match(registerTab, /aria-controls="register-form"/);
  assert.match(registerTab, /aria-selected="false"/);
  assert.match(html, /<form id="login-form"[^>]*role="tabpanel"/);
  assert.match(html, /<form id="register-form"[^>]*role="tabpanel"[^>]*hidden/);
  assert.match(script, /function activateTab\(name\)/);
  assert.match(script, /\$\("#login-form"\)\.hidden = name !== "login"/);
  assert.match(script, /\$\("#register-form"\)\.hidden = name !== "register"/);
  assert.doesNotMatch(script, /firstField\?\.focus\(\)/);
  assert.match(script, /\["ArrowLeft", "ArrowRight", "Home", "End"\]/);
  assert.match(script, /tab\.tabIndex = active \? 0 : -1/);
});

test("CMS tab buttons and panels expose matching accessible relationships", async () => {
  const html = await read("../public/admin.html");
  const script = await read("../public/admin.js");
  for (const [tab, panel] of [["editor-tab", "editor"], ["messages-tab-tab", "messages-tab"], ["settings-tab-tab", "settings-tab"], ["users-tab-btn", "users-tab"]]) {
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
  assert.match(html, /id="users-tab"[^>]*hidden/);
  assert.match(script, /item\.hidden = item\.id !== tab\.dataset\.tab/);
  assert.match(script, /\["ArrowLeft", "ArrowRight", "Home", "End"\]/);
  assert.match(script, /item\.tabIndex = item === tab \? 0 : -1/);
  assert.match(script, /const rtl = document\.documentElement\.dir === "rtl"/);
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


test("auth and CMS pages bootstrap the shared theme before styles and avoid oversized top gaps", async () => {
  const [account, admin, layout, editorial, adminStyles] = await Promise.all([
    read("../public/account.html"),
    read("../public/admin.html"),
    read("../public/styles/layout.css"),
    read("../public/styles/editorial.css"),
    read("../public/styles/admin-editorial.css")
  ]);
  for (const html of [account, admin]) {
    assert.ok(html.indexOf('<script src="/theme-init.js"></script>') < html.indexOf('<link rel="stylesheet"'));
  }
  assert.match(layout, /\.hero\s*\{[^}]*padding-block:\s*clamp\(48px, 7vw, 96px\)/s);
  assert.match(editorial, /\.page-hero\s*\{\s*margin-top:\s*clamp\(32px, 4vw, 56px\)/);
  assert.match(adminStyles, /\.login-panel\s*\{\s*margin:\s*0 auto;/);
});


test("account and CMS async errors are announced in the panel where they occur", async () => {
  const [accountHtml, accountScript, adminHtml, adminScript] = await Promise.all([
    read("../public/account.html"),
    read("../public/account.js"),
    read("../public/admin.html"),
    read("../public/admin.js")
  ]);
  assert.match(accountScript, /function showInlineError\(container, error\)/);
  assert.match(accountScript, /showInlineError\(\$\("#sessions"\), error\)/);
  assert.match(accountScript, /showInlineError\(\$\("#notifications"\), error\)/);
  assert.match(adminHtml, /id="sessions-status"/);
  assert.match(adminHtml, /id="metrics-status"/);
  assert.match(adminHtml, /id="notifications-status"/);
  assert.match(adminHtml, /id="messages-status"/);
  for (const id of ["sessions", "metrics", "notifications", "messages"]) {
    assert.ok(adminScript.includes(`$("#${id}-status")`), `missing local status target for ${id}`);
  }
  assert.match(adminScript, /await loadIdentity\(\);[\s\S]*loadMessages\(\)\.catch/);
  assert.doesNotMatch(adminScript, /loadMessages\([^)]*\)\.catch\(\(error\) => status\(\$\("#save-status"/);
  assert.ok(accountHtml.includes('id="sessions"') && accountHtml.includes('id="notifications"'));
});
