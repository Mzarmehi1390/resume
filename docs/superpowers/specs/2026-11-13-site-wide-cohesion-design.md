# Site-wide UI Cohesion and Content Architecture — Design

Date: 2026-11-13
Repository: Mzarmehi1390/resume
Status: Approved for implementation by the repository owner

## Intent
Complete the approved Modern Editorial redesign by making the portfolio, public pages, and single-owner CMS behave as one coherent product. Resolve navigation placement, mobile breakpoint, SVG-button, duplicated-shell, content duplication, theme flash, top-edge artifact, and incomplete page UX issues at their shared causes.

## User-visible outcomes
- One responsive public header and footer rendered by shared server-side view functions on every public route.
- Desktop navigation is visible only at desktop breakpoints; the menu trigger is visible only at mobile/tablet breakpoints and remains inside the same header action group.
- Every icon-only control uses one icon-button contract and a local inline SVG that is a child of the button; no text glyphs for core navigation/theme/search controls.
- All public pages use the same header, navigation, theme, locale switch, spacing, page container, and footer.
- Theme choice is correct before first paint and remains consistent across route changes, including existing localStorage preferences and the server-configured default.
- Home is a concise landing page with selected summaries and clear links; full project, biography, journal, article, and contact content lives on its dedicated page. Shared content is rendered from the same CMS data without duplicating full sections.
- Sample/demo content is not presented as verified personal information. Empty or unconfigured sections use explicit empty states; actual content remains editable through the CMS.
- Owner CMS login, dashboard, editor forms, tables/lists, settings, notifications, and session management share the same token and component system. Public account and collaborator surfaces do not exist.
- No top-edge artifact, horizontal overflow, misplaced controls, inaccessible SVG buttons, or inconsistent mobile/desktop navigation at 320, 375, 768, 1024, and 1440 CSS px.

## Architecture
Keep the existing Node.js server-rendered architecture, native ES modules, and zero runtime dependencies. src/views/render.js owns shared public shell and reusable view fragments. src/http/routes/public-page-routes.js composes the shell and page-specific body for all public routes. A small same-origin, synchronous theme bootstrap runs before public stylesheets to apply a saved theme before first paint; server-rendered theme state remains the no-JavaScript fallback. CSS is organized into semantic tokens, foundations, layout, reusable components, public-page composition, and owner-CMS composition. The CMS remains the single source of truth for profile/site content.

## Approaches
1. Shared server-rendered shell and semantic component system (selected). Move repeated header/footer/navigation/icon markup into shared view functions and keep page content data-driven. It fits the existing SSR architecture, avoids dependencies, fixes alignment at its source, and preserves no-JavaScript output.
2. Client-side shell injection. Rejected because it causes layout shift, makes no-JS output incomplete, and worsens visible theme/menu flash.
3. Framework migration. Rejected because it introduces runtime/build dependencies and rewrites working server-rendered/security-sensitive surfaces without need.

## Constraints and non-goals
- Preserve existing public routes, localized URLs, query parameters, SSR metadata, form IDs, field names, data attributes, API contracts, roles, permissions, auth/session behavior, upload validation, CSP, cache rules, and service-worker private-data exclusions.
- Do not modify domain, persistence, authentication, or authorization behavior unless a test demonstrates a required presentation integration defect.
- No external icon CDN, runtime UI framework, or new runtime dependency.
- Do not invent personal names, employment, client projects, testimonials, statistics, or credentials. Use verified existing content only; unconfigured content must be empty or clearly marked for setup.
- Keep Persian RTL and English LTR directionality correct, including directional icons.
- Support keyboard interaction, visible focus, semantic landmarks, accessible names, reduced motion, and WCAG AA contrast targets.
- Keep main untouched; all work remains on design/modern-editorial-overhaul until owner review.

## Acceptance criteria
1. Public header markup is emitted by one shared renderer on home, about, work, journal, post, contact, search, privacy, and terms pages.
2. Desktop and mobile nav controls are mutually exclusive at every supported viewport; menu, search, locale, and theme controls have identical order and alignment on all pages.
3. Each icon-only button contains a decorative inline SVG and has a localized accessible name.
4. Selected theme is applied before stylesheets paint on first visit, on internal navigation, and after changing the theme; no dark-to-light flash.
5. No unexpected top gap/strip, no horizontal scroll at target widths, and no overlapping/stuck nav controls.
6. Home contains only summaries/previews; dedicated pages contain full details; empty data does not generate fabricated cards or fake metrics.
7. Owner CMS UI uses shared semantic design tokens in light and dark modes, with mobile-operable forms, actions, tabs, metrics, and lists.
8. Existing security, route, localization, API, auth, upload, and content validation tests remain green.

## Implementation decisions
- Use the existing native test runner and current route/view test conventions.
- Add a same-origin pre-paint theme bootstrap and a cookie-backed server preference, retaining localStorage as a compatibility source.
- Keep all shared UI fragments pure and escaped in src/views/render.js.
- Keep CSS imports deterministic and remove conflicting legacy declarations only after equivalent behavior is covered by tests.
