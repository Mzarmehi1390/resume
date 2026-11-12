# Modern Editorial Frontend Overhaul Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the portfolio's inconsistent Liquid Glass UI with an accessible, responsive Modern Editorial design across public, account, and admin pages while preserving existing behavior and backend contracts.

**Architecture:** Keep the zero-dependency Node.js server-rendered architecture and its shared HTML render functions. Split the presentation layer into focused CSS modules imported through the existing stylesheet entry points, consolidate repeated public shell behavior, and update page-specific markup/styles incrementally without changing routes or API semantics.

**Tech Stack:** Node.js 20+, native ES modules, HTML, CSS, browser JavaScript, Node built-in test runner; no new runtime dependencies.

**Spec:** `docs/superpowers/specs/2026-11-12-modern-editorial-design.md`

## Global Constraints

- Runtime supports Node.js >=20.11 and remains dependency-free.
- Preserve existing routes, server-side rendering, localization, content schemas, API contracts, forms, IDs, data attributes, and security boundaries.
- Keep Persian RTL and English LTR behavior correct.
- Do not weaken CSP, security headers, escaping, Origin checks, upload validation, authentication, or service-worker private-response exclusions.
- Work only on `design/modern-editorial-overhaul`; do not push directly to `main`.
- Avoid external JavaScript, icon CDNs, and required remote font loading.
- Do not invent or replace the site's actual portfolio content.

## Review Focus

- **RTL/LTR directionality:** mirrored layout, spacing, and directional icons remain correct; add locale-aware render assertions and manual FA/EN review.
- **Small viewport overflow:** 320px and 375px widths do not introduce horizontal scrolling; add responsive smoke assertions where DOM structure permits and manually inspect.
- **No-JavaScript/server-rendered baseline:** all public content remains present in SSR; verify existing view-render tests and route integration tests.
- **Interactive regressions:** menu, theme, locale, print, search, contact, account, and CMS actions retain their existing hooks; add tests for stable IDs/data attributes and run the complete suite.
- **Private-data exposure:** account/admin/API/upload responses remain uncached and security headers unchanged; run the existing HTTP security and service-worker tests.

---

## File Structure

### New files
- `public/styles/tokens.css` — light/dark semantic color, type, spacing, radius, and layout tokens.
- `public/styles/base.css` — reset, document defaults, typography, focus, links, form primitives, reduced-motion defaults.
- `public/styles/layout.css` — shared containers, grids, header/footer, navigation, responsive breakpoints.
- `public/styles/components.css` — buttons, icon buttons, cards, badges, stats, fields, status messages.
- `public/styles/public-pages.css` — home and secondary public page composition.
- `public/styles/admin-pages.css` — admin/account surface styling built on shared tokens.
- `public/icons.js` — small pure local SVG icon helper only if the existing markup cannot remain maintainable with direct inline SVG; no dependency.
- `test/views/modern-editorial.test.js` — stable SSR markup and accessibility-hook assertions, following existing test conventions.

### Existing files to modify
- `public/styles.css` — compatibility entry point importing public modules in deterministic order.
- `public/page.css` — compatibility entry point for secondary public pages, removing duplicate conflicting rules.
- `public/admin.css` — compatibility entry point for admin/account shared foundation.
- `public/account.css` — account-only additions after shared admin tokens.
- `src/views/render.js` — shared public shell, navigation, footer, reusable icon markup and public page templates.
- `public/index.html`, `public/about.html`, `public/work.html`, `public/contact.html`, `public/journal.html`, `public/search.html`, `public/admin.html`, `public/account.html` — only where shell classes, metadata, or semantic hooks need alignment.
- `public/app.js`, `public/page.js`, `public/admin.js` — only to preserve/enhance existing interactions and remove obsolete presentation-specific glyph handling.
- Existing test files under `test/` — extend current integration tests rather than duplicating coverage.

## Task 1: Establish the design tokens and global foundations

**Files:**
- Create: `public/styles/tokens.css`
- Create: `public/styles/base.css`
- Create: `public/styles/layout.css`
- Create: `public/styles/components.css`
- Modify: `public/styles.css`
- Test: `test/views/modern-editorial.test.js`

**Interfaces:**
- `styles.css` remains the stable public stylesheet URL and imports the four modules in the order tokens, base, layout, components.
- Tokens expose semantic custom properties for surfaces, text, borders, accent, typography, spacing, radii, and content width; components must consume semantic tokens rather than hard-coded palette values.

- [ ] **Step 1: Add failing assertions for the design foundation** — assert the public entry point remains present and the CSS module import order is stable using the repository's existing test style.
- [ ] **Step 2: Run the targeted test and confirm it fails** — `node --test test/views/modern-editorial.test.js`.
- [ ] **Step 3: Implement tokens and base primitives** — define warm-paper light mode, charcoal dark mode, indigo accent, readable Persian/Latin font fallbacks, consistent focus rings, form controls, selection, and reduced-motion behavior.
- [ ] **Step 4: Implement shared layout and components** — define a centered responsive container, spacing scale, button variants, icon-button sizing, cards, tags, form status styles, and grid helpers.
- [ ] **Step 5: Wire modules through `public/styles.css`** — keep the URL unchanged and remove the old glass palette as the default foundation.
- [ ] **Step 6: Run targeted and full verification** — targeted test, `npm run check`, `npm test`.
- [ ] **Step 7: Commit** — `git add public/styles public/styles.css test/views/modern-editorial.test.js && git commit -m "feat(ui): add editorial design foundations"`.

## Task 2: Rebuild the shared public shell and navigation

**Files:**
- Modify: `src/views/render.js`
- Modify: `public/index.html`, `public/about.html`, `public/work.html`, `public/contact.html`, `public/journal.html`, `public/search.html`
- Modify: `public/app.js`, `public/page.js`
- Test: `test/views/modern-editorial.test.js` and existing route/view tests.

**Interfaces:**
- Preserve the exported view function names and signatures already consumed by the server and browser.
- Keep navigation URLs locale-aware through the existing `localePath` helper.
- Preserve `#main-content`, existing form IDs, theme/locale controls, and server-rendered content hooks unless a test proves a safe replacement.

- [ ] **Step 1: Add failing SSR tests** — verify the shared header includes a labeled navigation landmark, accessible menu toggle, locale/theme controls, skip link, one main landmark, and footer; assert `lang` and `dir` match FA/EN.
- [ ] **Step 2: Run targeted tests and confirm failures** — run the new test file and existing view tests.
- [ ] **Step 3: Implement editorial public header/footer** — align brand, nav, locale switch, theme toggle, and responsive menu with shared tokens; use local inline SVG for icon-only controls and explicit accessible labels.
- [ ] **Step 4: Add responsive menu behavior** — keyboard-operable open/close, Escape handling, focus visibility, and correct `aria-expanded`; preserve no-JS navigability where possible.
- [ ] **Step 5: Align public page shells** — remove duplicated or conflicting page header/footer treatment without duplicating server-side content rendering.
- [ ] **Step 6: Run tests** — view tests, `npm run check`, `npm test`.
- [ ] **Step 7: Commit** — `git add src/views/render.js public/index.html public/about.html public/work.html public/contact.html public/journal.html public/search.html public/app.js public/page.js test && git commit -m "feat(ui): unify editorial public navigation"`.

## Task 3: Apply editorial layouts to home and content pages

**Files:**
- Create: `public/styles/public-pages.css`
- Modify: `public/styles.css`, `public/page.css`, `src/views/render.js`
- Test: `test/views/modern-editorial.test.js` and existing SSR/page tests.

**Interfaces:**
- Continue using existing `renderHomeMain`, `renderPageContent`, `renderFooter`, and `handlePublicPageRoute` contracts.
- Keep profile/site content data-driven; never hard-code example portfolio projects into templates.

- [ ] **Step 1: Add failing structure tests** — assert home hero, work cards, experience, about, contact, and page hero use semantic landmarks/headings and existing content bindings.
- [ ] **Step 2: Run targeted tests and confirm failures**.
- [ ] **Step 3: Implement the editorial home composition** — typography-led hero, responsive profile/visual block, stats, project grid with image-safe placeholders, experience timeline, and contact panel.
- [ ] **Step 4: Implement secondary-page patterns** — readable article width for about/journal/post/legal, filter/search layout, consistent metadata, and clear empty states.
- [ ] **Step 5: Replace presentation glyphs in key actions** — arrow and external-link SVGs must be decorative and direction-aware; keep accessible text labels.
- [ ] **Step 6: Add page-specific CSS through `public/styles/public-pages.css` and keep `page.css` as a compatibility import/entry point**.
- [ ] **Step 7: Verify all public routes and both locales** — run route tests and full test suite; manually inspect 320, 375, 768, 1024, and 1440px.
- [ ] **Step 8: Commit** — `git add public/styles public/styles.css public/page.css src/views/render.js test && git commit -m "feat(ui): redesign public portfolio pages"`.

## Task 4: Bring account and admin into the same design system

**Files:**
- Create: `public/styles/admin-pages.css`
- Modify: `public/admin.css`, `public/account.css`, `public/admin.html`, `public/account.html`, `public/admin.js`
- Test: existing admin/account HTTP and view tests; add stable accessibility-hook assertions to `test/views/modern-editorial.test.js`.

**Interfaces:**
- Keep every existing form ID, field name, role/permission gate, API endpoint, pagination hook, and status output used by `public/admin.js` and `public/account.js`.
- Preserve `noindex,nofollow,noarchive` and authenticated access requirements.

- [ ] **Step 1: Add failing tests** — assert account/admin documents retain noindex metadata, skip links, form IDs, accessible field labels, and expected dashboard landmarks.
- [ ] **Step 2: Run tests to confirm failures**.
- [ ] **Step 3: Implement shared account/admin tokens and surfaces** — consistent paper/ink surfaces, compact data tables/lists, clear action hierarchy, responsive panels, readable forms, and explicit success/error states.
- [ ] **Step 4: Improve admin dashboard responsiveness** — metrics wrap cleanly, forms and message rows stack at mobile widths, action groups remain operable without overflow.
- [ ] **Step 5: Align account login/register/dashboard views** — keep auth flows and session management unchanged while improving layout and status feedback.
- [ ] **Step 6: Run admin/account integration tests and full verification** — `npm run verify`.
- [ ] **Step 7: Commit** — `git add public/admin.css public/account.css public/styles/admin-pages.css public/admin.html public/account.html public/admin.js test && git commit -m "feat(ui): align account and admin interfaces"`.

## Task 5: Responsive, accessibility, icon, and performance hardening

**Files:**
- Modify: `public/styles/base.css`, `public/styles/layout.css`, `public/styles/components.css`, `public/styles/public-pages.css`, `public/styles/admin-pages.css`
- Modify: `src/views/render.js`, `public/app.js`, `public/page.js`, `public/admin.js` only where needed.
- Test: `test/views/modern-editorial.test.js` and relevant existing accessibility/security tests.

**Interfaces:**
- Maintain WCAG-aligned semantic labels and keyboard interaction; decorative SVGs use `aria-hidden="true"`.
- Keep `prefers-reduced-motion` behavior centralized in `base.css`.

- [ ] **Step 1: Add failing tests for reduced-motion and accessible icon controls** — verify icon-only buttons have accessible names and rendered SVGs are hidden from assistive tech when decorative.
- [ ] **Step 2: Implement directional icon variants and responsive rules** — avoid Unicode symbols for core controls, flip directional arrows in RTL, and prevent fixed-width overflow.
- [ ] **Step 3: Audit focus, contrast, and status announcements** — ensure keyboard focus is visible, controls have labels, and form/admin feedback is announced.
- [ ] **Step 4: Optimize assets and rendering** — set intrinsic dimensions/aspect ratios for image slots, lazy-load below-fold images, avoid layout shift, and remove unused legacy glass/animation CSS.
- [ ] **Step 5: Run all tests and inspect security-sensitive diffs** — `npm run verify`; confirm no changes to CSP, auth, upload, Origin, persistence, or cache policy.
- [ ] **Step 6: Commit** — `git add public/styles src/views/render.js public/app.js public/page.js public/admin.js test && git commit -m "fix(ui): harden responsive and accessible behavior"`.

## Task 6: Final cross-page verification and handoff

**Files:**
- Modify: `docs/TESTING.md` only if the new manual QA checklist or test commands need documenting.
- Modify: `docs/DEVELOPMENT-HANDOFF.md` only if it is actively maintained and the new frontend boundaries need a durable note.

- [ ] **Step 1: Run clean verification** — `npm run verify` on the final branch state; record exact test totals and failures.
- [ ] **Step 2: Inspect every route** — home, about, work, journal, post, contact, search, privacy, terms, account, and admin in FA/EN where available.
- [ ] **Step 3: Inspect viewport matrix** — 320, 375, 768, 1024, 1440 CSS pixels, light/dark, keyboard-only, and reduced-motion.
- [ ] **Step 4: Run browser accessibility/performance checks if browser tooling exists** — run axe/Lighthouse and report unavailable checks honestly.
- [ ] **Step 5: Review final diff** — ensure no user data, runtime config, or `data/` changes; no new dependencies; no unrelated backend edits.
- [ ] **Step 6: Prepare pull request** — summarize changed pages, test evidence, remaining manual checks, and screenshots if available; do not merge without owner approval.

---

## Execution Order and Self-Review

Tasks are intentionally sequential: tokens precede shell; shell precedes page compositions; account/admin then reuse the foundation; hardening and cross-page verification close the branch.

Spec coverage:
- Visual language, typography, colors, grid, cards, motion: Tasks 1 and 3.
- Shared navigation, icons, page coherence: Task 2.
- All public pages and localization: Tasks 2 and 3.
- Account/admin consistency: Task 4.
- Responsive, accessibility, performance: Tasks 1, 3, 4, and 5.
- Security/performance guardrails and no backend rewrites: Tasks 4–6.
- Tests, browser review, no-JS SSR, private-response caching: Tasks 2–6.

Type/interface consistency: Existing exported view functions and API contracts are preserved; CSS module imports are static; tests use Node's built-in runner.

Proportion: Six independently reviewable tasks, each with test and verification steps; no framework migration or backend refactor is included.
