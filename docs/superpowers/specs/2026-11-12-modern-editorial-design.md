# Modern Editorial Frontend Overhaul — Design

Date: 2026-11-12
Repository: Mzarmehi1390/resume
Status: Proposed — awaiting owner approval

## Intent

Replace the inconsistent Liquid Glass visual layer with a cohesive, polished Modern Editorial design for a bilingual personal-resume and portfolio platform. The site should feel like a carefully art-directed digital publication: clear hierarchy, expressive but restrained typography, generous whitespace, deliberate grids, strong project imagery, and quiet interaction details. The result must work across public pages and authenticated account/CMS surfaces without sacrificing existing behavior.

## Goals

- Establish one visual system across home, about, work, journal, post, contact, search, legal, account, and admin pages.
- Make responsive behavior intentional from small phones through wide desktop screens, using mobile-first layouts and no horizontal overflow.
- Preserve Persian/English localization, correct RTL/LTR direction, existing routes, server-rendered content, forms, search, account, CMS, uploads, and permissions.
- Replace fragile text-glyph icons with a consistent, accessible icon treatment using local inline SVG (no runtime icon dependency).
- Improve semantic structure, keyboard navigation, focus visibility, reduced-motion behavior, form feedback, and contrast.
- Modularize frontend styles and browser code where it improves ownership and reuse.
- Keep runtime dependency count at zero unless an evidence-backed requirement justifies a dependency.
- Validate the changes with the existing test suite and targeted responsive/accessibility checks.

## Non-goals

- Rewriting the Node HTTP server, domain/application services, persistence model, or authentication architecture.
- Changing content schemas, URLs, API contracts, roles, registration policy, or user-facing capabilities.
- Replacing server-side rendering with a client-side framework.
- Introducing a new CMS, database, analytics, tracking, or third-party UI kit.
- Changing the site's actual profile content or inventing portfolio projects.

## Current-state findings

- The app is a Node.js 20+ server-rendered site with zero runtime dependencies.
- Public HTML shells are enhanced by browser scripts; shared server rendering lives in `src/views/render.js`.
- The frontend currently has separate global/page/admin/account stylesheets, with duplicated tokens and visibly inconsistent shell patterns.
- The public design relies on a dark glass aesthetic, ambient gradients, and text glyphs for several controls; page-level templates have different navigation affordances.
- The account and admin areas have their own styling systems.
- The project already has substantial server-side security controls and a 293-test suite documented by the project. The redesign should preserve those boundaries and avoid unnecessary backend changes.
- The current architecture intentionally separates domain, application, infrastructure, HTTP, and view rendering. The new work stays inside the presentation layer unless a proven defect requires otherwise.

## Approaches considered

1. **Modern Editorial (selected).** Light-first warm paper palette with deep ink text, a restrained dark mode, a vivid but limited accent, editorial typography, structured grids, generous spacing, strong project thumbnails, and consistent navigation. It gives a portfolio/resume the clearest professional identity while improving scanning and readability.
2. **Premium Liquid Glass.** Retain the existing dark/glass direction but refine contrast, surfaces, and responsive behavior. Lowest visual migration cost, but preserves much of the current visual character and does less to solve the requested overhaul.
3. **Swiss Minimal.** Strict monochrome geometry, dense typographic grids, and minimal decoration. Highly coherent and fast, but risks feeling austere and gives project imagery and personal identity less room.

Modern Editorial is recommended because the site’s primary job is to communicate a person’s experience and work clearly; content hierarchy and legibility should lead, while decorative effects remain secondary.

## Design direction

- **Canvas:** warm off-white / paper surface in light mode; deep charcoal in dark mode. Avoid glass blur as a foundational surface treatment.
- **Typography:** a clear Persian-capable sans for body and headings, with a restrained mono face for metadata and labels. Keep external font loading optional/fallback-safe; do not make the layout depend on a remote font.
- **Color:** ink, paper, muted gray, hairline borders, and one confident editorial accent (proposal: cobalt/indigo) with a secondary warm highlight used sparingly.
- **Layout:** centered max-width content, consistent page gutters, responsive column system, aligned section headings, predictable spacing scale, and readable line lengths.
- **Navigation:** one shared public header/footer pattern with responsive menu behavior, locale switch, theme toggle, and icon controls; account/admin receive matching design tokens and coherent navigation while retaining their distinct information architecture.
- **Cards and content:** project cards prioritize imagery, title, category, and concise description; journal/search/legal pages use readable editorial text widths and clear metadata.
- **Motion:** small purposeful transitions only; respect `prefers-reduced-motion`, never use animation to communicate essential state.
- **Icons:** local inline SVG icons with consistent stroke/size, decorative icons hidden from assistive tech, and accessible labels on icon-only buttons.

## Architecture and implementation decisions

- Keep the existing Node.js, static asset delivery, server-rendered page templates, and API contracts.
- Introduce modular CSS under `public/styles/` (tokens, reset/base, layout, components, public-page patterns, and shared admin/account foundations). Keep compatibility entry points such as `/styles.css`, `/page.css`, `/admin.css`, and `/account.css` while pages are migrated.
- Consolidate repeated public navigation/footer markup through the existing view layer; do not add a frontend framework.
- Extract only genuinely reusable browser behavior (menu, theme, locale, icon/button state) into small focused modules or helpers; keep page-specific interactions near their owning page.
- Preserve all existing data attributes, element IDs, form names, API paths, and server-rendering hooks unless a targeted test proves a safe migration.
- Use inline SVG markup or a tiny local icon helper; do not load an icon CDN or add a dependency.
- Keep content and security-sensitive escaping/validation on the existing trusted server/domain boundaries. Frontend validation is usability only, never the security boundary.
- Make changes on the dedicated branch `design/modern-editorial-overhaul`; do not push directly to `main`.

## Accessibility and responsive acceptance criteria

- All pages have one clear main landmark, logical heading order, skip link, and visible keyboard focus.
- Interactive controls have accessible names; icon-only controls have labels; tabs and menus expose appropriate state.
- Text and controls meet WCAG AA contrast where practical; status/error/success messages are announced and not color-only.
- Layout is tested at 320, 375, 768, 1024, and 1440 CSS-pixel widths; no accidental horizontal scrolling.
- RTL and LTR are tested independently, including navigation, forms, cards, directional icons, and spacing.
- Reduced-motion preference disables nonessential animation.
- Forms, search, theme, locale, account and CMS interactions remain functional.

## Security and performance guardrails

- Do not weaken CSP, security headers, session handling, Origin checks, output escaping, upload validation, or service-worker cache exclusions.
- Avoid inline scripts, remote JS, third-party icon/font scripts, and new runtime dependencies.
- Keep images dimensioned and responsive; lazy-load below-the-fold imagery where appropriate and avoid layout shifts.
- Keep CSS modular but avoid excessive requests; use a small set of stylesheets and cacheable local assets.
- Verify the service worker does not cache private/account/admin/API/upload responses.

## Validation

- Run `npm run check` and `npm test` (or `npm run verify`) after each coherent migration slice.
- Add/adjust tests for server-rendered structure and critical UI hooks without snapshotting volatile content.
- Manually review public and private routes at the target viewport widths in both locales and both themes.
- Run browser accessibility checks (axe or equivalent) and Lighthouse if a browser test environment is available; report unavailable checks rather than claiming they passed.
- Inspect the final diff for accidental data changes, removed form hooks, unsafe HTML, new dependencies, or unrelated backend edits.

## Builder-owned decisions

The implementer may choose exact type scale, spacing values, breakpoints, CSS module boundaries, icon paths, and component class names, provided they satisfy the direction and acceptance criteria above. If an implementation choice would change a route, content model, authentication behavior, or dependency policy, stop and seek approval.
