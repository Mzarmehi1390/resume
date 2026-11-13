# Site-wide UI Cohesion and Content Architecture Implementation Plan

> For agentic workers: use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Deliver a consistent, responsive, accessible Modern Editorial website across public pages, account, and CMS, fixing navigation, SVG controls, content duplication, and theme flash at their shared causes.

**Architecture:** Keep server-rendered Node.js pages and zero runtime dependencies. Consolidate the public shell and reusable UI fragments in src/views/render.js, render the selected theme before first paint using a same-origin bootstrap plus server fallback, keep home content as concise CMS-driven previews, and apply the same semantic tokens to account/CMS.

**Tech Stack:** Node.js 20+, native ES modules, HTML, CSS, browser JavaScript, Node built-in test runner.

**Spec:** docs/superpowers/specs/2026-11-13-site-wide-cohesion-design.md

## Global Constraints
- Preserve existing routes, server-side rendering, localization, content schemas, API contracts, forms, IDs, data attributes, and security boundaries.
- Keep Persian RTL and English LTR behavior correct.
- Do not weaken CSP, security headers, escaping, Origin checks, upload validation, authentication, or service-worker private-response exclusions.
- Keep runtime dependencies at zero.
- Do not invent personal or portfolio content; unconfigured content uses empty states.
- Work only on design/modern-editorial-overhaul; do not push to main or merge without owner approval.

## Review Focus
- Theme preference and first paint: saved light/dark preference, missing/invalid cookie, blocked localStorage, and configured default must all produce a stable first paint.
- Navigation at breakpoints: 320/375/520/768/800/1024/1440px must not show both nav variants or hide the only usable nav.
- RTL/LTR: locale switch, active links, icons, page layout, and search form must remain directionally correct.
- Empty and partial CMS content: zero projects/posts/stats/experience and partially configured profiles must render meaningful empty states without fake content or broken markup.
- Authenticated surfaces: account and CMS preserve every existing form hook, permission-gated control, noindex metadata, and private response policy.

---

## Task 1: Establish one shared public shell and navigation

**Files:** src/views/render.js; src/http/routes/public-page-routes.js; public/index.html and all public secondary page shells; public/styles/layout.css; public/styles/components.css; public/styles/editorial.css; public/page.css; test/public-pages.test.js.

**Interfaces:**
- Add pure renderPublicHeader({ site, profile, locale, currentPath, t }) -> string and renderFooter({ profile, site, t, locale }) -> string in src/views/render.js.
- Reuse renderNav(navigation, currentPath, locale); desktop and mobile nav receive the same localized links and active-page state.
- Keep handlePublicPageRoute(req, res, url, dependencies) signature unchanged.

- [x] Step 1: Add failing SSR tests asserting every public page has one shared header, one desktop nav, one mobile nav, one consistent actions group, and shared footer; assert menu/search/theme/locale controls are nested in the shared actions container.
- [x] Step 2: Run node --test test/public-pages.test.js. Expected: fail on current page-specific/injected header markup.
- [x] Step 3: Implement shared SVG icon markup for menu, close, search, sun, moon, external-link, and directional arrows. Each SVG is decorative; icon-only buttons have localized accessible names.
- [x] Step 4: Implement shared public header/footer. Render brand, desktop nav, grouped search/theme/menu/locale actions, responsive mobile nav, and footer in one stable structure. Replace shell markup rather than appending controls after the closing header.
- [x] Step 5: Make public page shells structural only; remove duplicated header/footer/mobile-nav markup from static HTML shells without removing SSR content.
- [x] Step 6: Add shared responsive rules; desktop nav and mobile menu are mutually exclusive, action order and spacing are identical on every route, and logical CSS properties support RTL/LTR.
- [x] Step 7: Re-run targeted tests; expected PASS for home and all secondary public routes in Persian and English.
- [x] Step 8: Commit with message feat(ui): unify public shell and navigation.

## Task 2: Eliminate theme flash and top-edge artifacts

**Files:** create public/theme-init.js; modify src/http/routes/public-page-routes.js; public/app.js; public/page.js; public/styles/tokens.css; public/styles/legacy.css; public/styles/base.css; public/styles/editorial.css; test/public-pages.test.js; test/server.test.js.

**Interfaces:**
- Bootstrap sets document.documentElement.dataset.theme synchronously from a validated theme cookie, then legacy localStorage.theme, before stylesheets load.
- Server parses only valid theme=light|dark cookie and emits matching data-theme plus body theme class; otherwise uses site.settings.defaultTheme.
- Client theme changes update root/body class, localStorage (best effort), and theme cookie (Path=/; Max-Age=31536000; SameSite=Lax).

- [x] Step 1: Add failing tests asserting valid theme cookie overrides site default; invalid/missing cookie falls back; rendered HTML includes bootstrap before public stylesheet links; invalid cookie values are ignored.
- [x] Step 2: Run node --test test/public-pages.test.js test/server.test.js. Expected: fail on absent cookie/bootstrap behavior.
- [x] Step 3: Implement server theme resolution and emit root data attribute and body theme class before response generation.
- [x] Step 4: Implement synchronous same-origin bootstrap loaded before stylesheets; safely read cookie/localStorage and set root theme without inline script.
- [x] Step 5: Align client persistence and CSS; theme toggles update cookie, localStorage, root data attribute, and body class. Semantic token selectors and body surfaces agree without dark default flash.
- [x] Step 6: Remove obsolete ambient decoration from shells and conflicting sticky-header offsets; use one header top/width rule and avoid reserved empty strips.
- [x] Step 7: Re-run targeted tests; expected PASS and inspect returned HTML ordering/theme selectors.
- [x] Step 8: Commit with message fix(ui): prevent theme flash and header artifacts.

## Task 3: Separate home previews from dedicated page content and remove fake defaults

**Files:** src/views/render.js; src/config/default-content.js; data/profile.json and data/site.json only after confirming seed/production semantics and preserving schema; public/styles/editorial.css; public/page.css; test/public-pages.test.js; test/server.test.js; relevant config/content tests.

**Interfaces:**
- renderHomeMain({ profile, site, t, locale }) remains the home renderer.
- renderPageContent({ page, site, profile, post, t, locale, pageNumber, query }) remains the dedicated-page renderer.
- Shared preview helpers consume existing CMS profile/site structures; no new API shape.

- [x] Step 1: Add failing content tests asserting home shows no more than three project previews, short profile preview, no full experience timeline or full journal article list, and links to dedicated pages; assert empty arrays/blank optional fields do not create fabricated metrics/cards/testimonials.
- [x] Step 2: Run node --test test/public-pages.test.js. Expected: fail against current long-form home composition.
- [x] Step 3: Inspect default content seeding, data initialization, and tests before changing tracked JSON; never overwrite a user's persisted content.
- [x] Step 4: Implement concise home composition: hero, optional stats only when supplied, selected project previews, short about excerpt, contact CTA. Dedicated pages retain full content.
- [x] Step 5: Implement honest empty states; empty projects/posts/skills/experience/stats/socials render a localized neutral empty/setup state or omit the section. No fabricated examples or invented personal claims.
- [x] Step 6: Verify full, partial, and empty CMS data; run relevant content validation tests.
- [x] Step 7: Commit with message refactor(content): separate home previews from full pages.

## Task 4: Complete the account and CMS component system

**Files:** public/admin.css; public/account.css; public/styles/admin-editorial.css; public/admin.html; public/account.html; public/admin.js; src/http/routes/admin-content-routes.js; test/admin-content-routes.test.js; test/server.test.js.

**Interfaces:**
- Preserve every current form ID, input name, API endpoint, role/permission gate, tab ID, output/status node, and hidden state.
- Reuse semantic tokens for paper/surface/ink/muted/line/accent/success/danger/focus.

- [x] Step 1: Add failing assertions that account/admin documents retain noindex metadata, skip links, accessible names, form hooks, and responsive layout markers.
- [x] Step 2: Run relevant account/admin tests; expected failure on missing common shell/token hooks.
- [x] Step 3: Consolidate admin/account tokens; map controls, cards, tabs, metrics, alerts, and session rows to semantic tokens in light/dark.
- [x] Step 4: Refine CMS information architecture; add structured repeaters for projects, experience, posts, stats, socials, navigation, and testimonials; validate them before save and protect administrator-only navigation server-side.
- [x] Step 5: Refine account login/register/dashboard views; keep auth flows and session management unchanged while improving layout and status feedback.
- [x] Step 6: Verify account/admin integration tests including security and cache assertions.
- [x] Step 7: Commit with message feat(ui): unify account and cms experience.

## Task 5: Accessibility, responsive hardening, and final verification

**Files:** public/styles/base.css; public/styles/layout.css; public/styles/components.css; public/styles/editorial.css; public/page.css; public/styles/admin-editorial.css; src/views/render.js; public/app.js; public/page.js; test/public-pages.test.js; test/server.test.js; all existing tests.

**Interfaces:**
- Decorative SVGs remain hidden from assistive technology; icon-only buttons have localized accessible names.
- Shared menu supports pointer, keyboard, Escape, and focus return.
- Reduced motion is centralized in base.css.

- [x] Step 1: Add failing assertions for accessible names, SVG child placement, one nav toggle per page, focus hooks, skip links, and reduced-motion CSS.
- [x] Step 2: Add deterministic CSS contract tests for 320/375/768/1024/1440 breakpoints; verify menu visibility selectors and no contradictory rules.
- [x] Step 3: Remove obsolete duplicated declarations and text glyphs for core controls, use logical properties and consistent sizing, prevent overflow, and provide empty states.
- [x] Step 4: Verify final CI on head 4f7073d2dcc2ae364a5cd24cc6e373fb1b0b94e7; npm run check and npm test both passed on Node.js 22 and 24, and Docker image build passed. CI runs the same check/test commands as npm run verify.
- [x] Step 5: Review security-sensitive changes; no auth/session, upload validation, CSP, Origin, private API cache, or public/private route boundary was weakened. Added regression coverage for editor-vs-admin navigation permissions and PWA offline asset cache.
- [x] Step 6: Commit with message fix(ui): harden site-wide responsive and accessible behavior.

## Implementation progress (2026-11-13)

- Shared SSR header/footer and consistent desktop/mobile navigation are implemented across all public content routes.
- Theme cookie + synchronous bootstrap prevents the saved light/dark preference from flashing after navigation; the PWA cache includes the bootstrap, locale module, and modular public stylesheets.
- Home is a concise preview page; full skills, experience, socials, services, projects, posts, and contact form are kept on dedicated pages. Demo seed data and fictional branding were removed from first-run defaults.
- CMS now has structured collection editors for repeatable content and a server-side permission guard for administrator-only navigation changes.
- Latest full CI on head 4f7073d2dcc2ae364a5cd24cc6e373fb1b0b94e7 passed: Node.js 22/24 syntax and test suites plus Docker build. Browser visual QA, screen-reader review, and Lighthouse/axe audits have not been performed in this environment.

## Follow-up implementation: inline header search (2026-11-13)

- Replaced the header's dedicated-search-page link with an accessible disclosure button and an inline search panel shared by every SSR public route.
- Added keyboard behavior: opening moves focus to the query field, ArrowDown moves to the first result, Escape closes and restores focus, and outside clicks dismiss the panel.
- Search results are requested from the existing public search API, escaped before rendering, announced through a live region, and include a locale-prefixed link to the full results page.
- Search API now resolves the requested locale and searches localized profile/site overrides; multi-term matching accepts a meaningful partial match and ranks entries matching more terms above weaker matches.
- Added responsive panel styles and bumped the PWA shell cache version so offline clients refresh the updated shared UI.
- Added structural tests for disclosure semantics, shared rendering, script behavior, and responsive styling. The current head must pass CI before this follow-up is considered verified; browser/assistive-technology checks remain outstanding.

## Final QA and handoff
- Inspect every public route in FA and EN where available, plus account and CMS.
- Inspect 320, 375, 768, 1024, and 1440 CSS px in light and dark themes.
- Verify saved theme on direct load and internal navigation; verify no flash and no top-edge artifact.
- Verify desktop nav at wide widths and mobile menu at narrow widths, with identical action placement across routes.
- Verify home summaries link to dedicated pages and no fake data is rendered for empty content.
- CI equivalent of npm run verify passed on final branch head: npm run check and npm test on Node.js 22/24, plus Docker build. Browser visual QA and accessibility audits remain a manual release gate.
- Claim browser QA/axe/Lighthouse only if actually run; do not merge the draft PR without owner approval.
