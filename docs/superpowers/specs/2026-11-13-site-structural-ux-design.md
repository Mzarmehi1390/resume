# Site Structural UX and Layout Audit — Design

> **Architecture update (2026-11-13):** The account registration/login and public account-page requirements below are historical and are superseded by the approved single-owner administration model. Do not recreate public account routes, registration, member login, or collaborator functionality. The shared layout, navigation, RTL/LTR, accessibility, and owner-CMS design requirements remain useful where consistent with the current implementation.

Date: 2026-11-13
Repository: Mzarmehi1390/resume
Status: Approved for implementation by the repository owner through the explicit request to audit and redesign the whole site.

## Intent

Make every page behave as a coherent, usable product rather than a collection of visually related templates. The current branch contains regressions that escaped its CSS-contract tests: account form panels can ignore their `hidden` state because author CSS sets `form { display: flex }`; the public header is constrained to the content column instead of spanning the viewport; and the admin/account root background can show through collapsed top margins as a dark strip.

## User-visible outcomes

- The account page shows exactly one authentication form at a time. Selecting Login or Register switches the visible panel in place; it does not scroll/focus-jump to the first input.
- Tabs and panels expose synchronized `aria-selected`, `aria-controls`, `role=tab/tabpanel`, and roving keyboard focus where applicable.
- The CMS tabs and every other stateful panel obey the HTML `hidden` attribute regardless of display rules for forms, grids, cards, or panels.
- The public header background and bottom border span the full viewport at every supported width. Its inner content remains aligned to the site content grid.
- No dark root/background strip is exposed above the first page content or around short pages. Root, body, and page-shell backgrounds agree in light and dark themes; vertical spacing is created with padding/layout gaps rather than collapsing first-child margins.
- Public, account, and admin pages share a predictable spacing, typography, color, form, panel, focus, and responsive contract.
- All public routes, account states, CMS tabs, error/empty states, Persian RTL, English LTR, theme preference, and narrow/wide layouts have regression coverage.
- Existing routes, content schemas, form IDs/names, API contracts, authentication/authorization, session behavior, upload validation, CSP, cache rules, and private-data exclusions remain intact.

## Scope

Audit the full application surface:
- Public pages: home, about, work, journal, post, contact, search, privacy, terms, and 404.
- Account: login, registration, dashboard, profile update, password change, notifications, sessions, logout.
- CMS: login, content editor, messages, settings, users, collection repeaters, backup/restore, permissions.
- Shared UI: navigation, theme, locale, header/footer, forms, tabs, buttons, SVG controls, empty/error/loading states.
- Engineering: CSS import order/cascade, semantic HTML, accessibility, RTL/LTR, responsive breakpoints, JS event/state behavior, SSR, security boundaries, PWA cache, automated tests and CI.

## Architecture

Keep the existing server-rendered Node.js application, native ES modules, and zero runtime dependencies. Define a strict cross-surface visibility rule in shared admin/account styles so `[hidden]` always wins over component display rules. Make auth tabs a small explicit state machine whose selected tab and visible form always agree. Keep the public header full-bleed with its content aligned using responsive inline padding, avoiding unnecessary wrapper duplication. Set root/body surfaces explicitly and prevent top-margin collapse from revealing the root canvas. Add behavior-oriented regression tests alongside existing route and server tests.

## Approaches

1. **Shared layout and state contracts (selected).** Fix hidden-state semantics, tab behavior, full-bleed header geometry, and root/page background flow at their shared CSS/HTML/JS boundaries. It fits the current SSR and zero-dependency architecture and prevents the same defect recurring in other panels.
2. **Patch individual pages.** Add one-off styles to account, admin, and selected public pages. Rejected because the same cascade and spacing bugs can reappear elsewhere and the contracts remain inconsistent.
3. **Framework migration.** Rejected because it expands the risk and scope without solving the immediate cascade/state defects more directly; it also conflicts with the current zero-runtime-dependency architecture.

## Constraints and non-goals

- Preserve all existing routes, localized paths, query parameters, metadata, form IDs, field names, data attributes, API contracts, roles, permissions, auth/session behavior, and storage formats.
- Do not weaken CSP, security headers, Origin checks, rate limits, password policy, upload validation, private-response caching, or service-worker exclusions.
- Keep Persian RTL and English LTR correct.
- No new runtime dependencies or external UI/icon CDN.
- Do not use visual-only patches to hide layout defects; correct their layout or cascade source.
- Do not claim browser, screen-reader, axe, or Lighthouse verification unless those tools were actually run.

## Acceptance criteria

1. Login and Register each show only their own form; switching tabs does not jump to an input; keyboard and screen-reader state remains synchronized.
2. Every CMS/account tab panel and hidden form is actually absent from layout when hidden, even when its selector has `display:flex`, `grid`, or `block`.
3. Public header is viewport-wide at 320, 375, 768, 1024, and 1440 CSS px, while its contents align to the 1180px content grid.
4. No dark strip is visible at the top of public/account/admin pages or on short-page/overscroll backgrounds in light/dark themes.
5. No horizontal overflow, overlapping controls, broken tab navigation, or directionality regression at the target widths.
6. Existing functional, security, localization, route, and persistence tests remain green.
7. CI runs syntax checks and the full Node test suite on supported Node versions and builds the Docker image.
8. Browser visual QA and automated accessibility/performance audits are reported separately as complete or outstanding based on actual evidence.
