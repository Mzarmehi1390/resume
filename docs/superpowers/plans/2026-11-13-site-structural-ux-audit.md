# Site Structural UX and Layout Audit Implementation Plan

> **Architecture update (2026-11-13):** The account registration/login surface described in the original plan is superseded by the approved single-owner model. Do not recreate `public/account.html`, account registration, member login, or collaborator flows. Retain only the still-relevant shared layout, navigation, hidden-state, RTL/LTR, accessibility, and owner-CMS requirements. The canonical implementation and current acceptance criteria are documented in `docs/superpowers/plans/2026-11-13-single-owner-cms-vertical-slices.md` and `docs/ENGINEERING-ROADMAP.md`.

> For agentic workers: use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Correct the account/CMS interaction model, full-bleed public header, top-edge/root background artifacts, and cross-site layout contracts with regression tests.

**Architecture:** Keep SSR and native browser controls. Make `[hidden]` authoritative across admin/account styles, use explicit accessible tab state, make the public header full width with content-aligned inline padding, and align root/body/page backgrounds while preventing margin collapse.

**Tech Stack:** Node.js 20+, native ES modules and test runner, HTML, CSS, browser JavaScript, GitHub Actions.

**Spec:** docs/superpowers/specs/2026-11-13-site-structural-ux-design.md

## Global Constraints

- Preserve routes, SSR, localization, data contracts, forms, IDs, field names, roles, permissions, auth/session behavior, and persistence.
- Keep Persian RTL and English LTR correct.
- Do not weaken CSP, Origin checks, security headers, upload validation, rate limits, password policy, or private cache rules.
- Keep zero runtime dependencies.
- Do not merge to main without owner approval.
- Browser-only claims require actual browser evidence.

## Review Focus

- CSS cascade: hidden forms/panels with author-level display rules must remain absent from layout.
- Auth state: direct load, Login/Register switches, keyboard tab navigation, validation errors, and failed network requests must not desynchronize selected tab and visible form.
- Layout geometry: viewport-wide header, content-grid alignment, narrow viewports, long brand labels, and action wrapping.
- Root canvas: first-child margins, short pages, body min-height, light/dark root backgrounds, and mobile browser safe-area/overscroll.
- Admin state: hidden tabs/panels, role-gated Users tab, and keyboard navigation must remain synchronized without exposing unavailable content.

---

## Task 1: Reproduce hidden-state cascade failures

**Files:** `test/ui-structure.test.js` (create); `public/admin.css`; `public/styles/admin-editorial.css`; `public/account.css`; `public/account.html`; `public/admin.html`.

**Interfaces:**
- The HTML `hidden` attribute is the single visibility source of truth for inactive auth forms and tab panels.
- CSS must guarantee `[hidden] { display: none !important; }` after every author-level display rule.

- [x] Add tests asserting account login/register forms both exist, exactly one is initially selected/visible by markup state, and shared admin/account styles enforce hidden precedence.
- [x] Add tests asserting CMS tab buttons map to panels and the non-selected panels are marked hidden at initial state and after script activation.
- [x] Run `node --test test/ui-structure.test.js`; expected RED because author CSS declares form display without a shared hidden override and CMS panels lack a tested visibility contract.
- [x] Add the authoritative hidden rule at the end of both admin/account shared styles, and add explicit initial hidden state to every inactive CMS tab panel.
- [x] Run the targeted test; expected PASS.

## Task 2: Make account authentication tabs behave as tabs

**Files:** `public/account.html`; `public/account.js`; `public/account.css`; `test/ui-structure.test.js`.

**Interfaces:**
- `activateTab(name)` updates selected tab, `aria-selected`, `tabIndex`, and the matching form's `hidden` state.
- Keep focus on the activated tab; do not call `focus()` on the first input after pointer activation.
- Login and Register forms use `role="tabpanel"`, `aria-labelledby`, and matching `aria-controls`.

- [x] Add failing tests for no automatic first-input focus, correct selected-tab defaults, matching tab/panel relationships, and only the active panel being exposed.
- [x] Run the targeted test; expected RED on the current focus-jump and incomplete tab-panel semantics.
- [x] Implement the minimal explicit tab state behavior; keep form validation and API submissions unchanged.
- [x] Run targeted and auth-related tests; expected PASS.

## Task 3: Make public header full-bleed and align inner content

**Files:** `public/styles/layout.css`; `public/styles/editorial.css`; `test/ui-structure.test.js`; `test/public-pages.test.js`.

**Interfaces:**
- `.site-header` spans `width: 100%` and uses inline padding to align content to `--content-width`.
- At <=840px the same header remains full width, with 16px minimum side padding and the existing responsive nav behavior.
- Do not change public header renderer signatures or route composition.

- [x] Add failing CSS contract tests for viewport-wide header geometry at desktop and mobile breakpoints.
- [x] Run targeted tests; expected RED because current CSS constrains header width to the content column and narrows it again on mobile.
- [x] Implement full-bleed width and responsive content-aligned padding; remove contradictory width rules in layout/editorial layers.
- [x] Run public page and responsive CSS tests; expected PASS.

## Task 4: Remove root-background strips and collapsed top gaps

**Files:** `public/styles/legacy.css`; `public/styles/tokens.css`; `public/styles/base.css`; `public/admin.css`; `public/styles/admin-editorial.css`; `public/account.css`; `public/admin.html`; `public/account.html`; `test/ui-structure.test.js`; `test/server.test.js`.

**Interfaces:**
- Public root canvas background follows `--color-paper` for both `data-theme=light|dark`.
- Admin/account root canvas follows `--admin-paper` for both themes.
- Account/admin shell vertical spacing uses parent padding or a non-collapsing layout context, not a first-child top margin that exposes a different root canvas.

- [x] Add failing tests for root/body theme surface alignment, body min-height/margin reset, and non-collapsing shell spacing.
- [x] Run targeted tests; expected RED on existing root background and shell margin rules.
- [x] Implement root background variables, body layout reset, and shell padding-based spacing without adding decorative overlays.
- [x] Run targeted and server tests; expected PASS.

## Task 5: Audit CMS tab state, responsive forms, and accessibility

**Files:** `public/admin.html`; `public/admin.js`; `public/styles/admin-editorial.css`; `public/admin.css`; `test/ui-structure.test.js`; relevant existing admin tests.

**Interfaces:**
- Every tab button's `aria-controls` points to one panel; each panel is a `tabpanel` labelled by its tab.
- Inactive panels carry `hidden`; active panel is visible; hidden role-gated tabs remain hidden and cannot be activated.
- Preserve all CMS IDs, permission checks, and editor behavior.

- [x] Add tests for tab/panel mapping, inactive hidden panels, role-gated Users tab, and arrow/Home/End keyboard behavior.
- [x] Run targeted tests; expected RED on missing initial panel hidden states or mismatched relationships.
- [x] Fix only the state/semantics defects revealed; retain existing CMS data and API logic.
- [x] Run all admin/auth tests; expected PASS.

## Task 6: Cross-surface regression audit and final verification

**Files:** public page shells and styles; account/admin UI; `test/ui-structure.test.js`; `test/public-pages.test.js`; `test/server.test.js`; docs.

- [x] Audit every route and shell: public pages, 404, account, admin, login, dashboard, and all CMS tabs.
- [x] Review RTL/LTR, theme bootstrap, responsive breakpoints, focus visibility, reduced motion, empty/loading/error states, and PWA asset cache at source/test level.
- [x] Run `npm run check` and `npm test` on Node.js 22 and 24 through CI; run Docker build.
- [x] Review security-sensitive diffs and verify auth/session, permissions, CSP, Origin, upload, and private cache behavior are unchanged.
- [x] Record browser visual QA, screen-reader review, axe, and Lighthouse as outstanding if no browser/audit runner is available; do not infer their results from CI.


## Remaining verification outside the current environment

The code-level audit and automated CI are complete. These checks still require a real browser/device or assistive-technology runner and are intentionally not reported as passed:

- [ ] Visual browser QA at 320, 375, 768, 1024, and 1440 CSS px in light and dark themes, including public pages, account, and every CMS tab.
- [ ] Screen-reader review with NVDA or VoiceOver for auth tabs, CMS tabs, form errors, and status announcements.
- [ ] Automated axe accessibility scan.
- [ ] Lighthouse performance, accessibility, best-practices, and SEO runs against a deployed preview.
