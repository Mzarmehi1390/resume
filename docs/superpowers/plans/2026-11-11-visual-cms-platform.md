# Visual CMS and Publishing Platform Implementation Plan

> For agentic workers: REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** Add a visual, draft-first CMS with secure preview, publishing/history, composable pages, design tokens, and sandboxed custom front-end elements.

**Architecture:** Upgrade the file-backed repository and content service so editors write draft while anonymous readers consume published data. Use validated block documents and one SSR renderer; render custom code only inside an opaque-origin sandbox iframe.

**Tech Stack:** Existing Node.js built-ins and HTML/CSS/JavaScript UI; no runtime dependencies.

**Spec:** §docs/superpowers/specs/2026-11-11-cms-platform-design.md§

## Global Constraints
- Preserve and migrate v1 content; never expose drafts through public routes.
- Keep atomic persistence, If-Match conflicts, authorization/origin checks, audit logging, and escaping.
- Never run CMS code in Node or grant the sandbox same-origin/network/storage access.
- Keep Node.js 20.11+ and use npm audit, npm run check, npm test, and Docker build in CI.

## Review Focus
- Migration leaves current public content unchanged.
- Draft-only and malformed publish do not alter public output.
- Preview denies anonymous/expired sessions and sends no-store/noindex.
- Concurrent editors conflict safely.
- Sandboxed code cannot reach parent DOM, server APIs, storage, or network; invalid/large messages are rejected.
- Unknown schema/block versions fail safely.

### Task 1: Draft/published persistence and APIs
**Files:** §src/infrastructure/persistence/file-content-repository.js§, §src/application/content-service.js§, §src/http/routes/admin-content-routes.js§, §server.js§; tests in existing repository/service/route tests.
- [x] Write failing tests for v1 migration, draft save isolation, publish, stale conflict, restore, restart persistence.
- [x] Implement v2 state with draft/published snapshots and immutable revision history capped at 50.
- [x] Route admin saves to draft; add publish, revision list, preview read, and confirmed restore APIs with role capability, origin, If-Match, and audit enforcement.
- [x] Keep existing API shapes compatible where possible; run focused and full tests.

### Task 2: Published readers and preview
**Files:** public content/page/search/metadata/sitemap routes, server wiring, security headers; §test/server.test.js§.
- [x] Prove failing contract: draft save is invisible to public consumers and visible only to authorized preview.
- [x] Route all anonymous readers through published snapshot.
- [x] Add authenticated preview HTML/data, no-store, noindex, safe path validation, and session expiry checks.
- [x] Test publish updates page, API, search, metadata, and sitemap together.

### Task 3: Page/block and theme schema
**Files:** create §src/domain/page-schema.js§; modify §src/domain/validation.js§ and defaults; add §test/page-schema.test.js§.
- [x] Test valid/invalid block types, versions, duplicate IDs, links, theme tokens, custom manifests and bounds.
- [ ] Implement versioned page schema and allowlisted block catalog: hero, richText, projectGrid, timeline, skills, services, testimonials, postList, contact CTA, spacer, image, columns, customElement.
- [x] Add validated semantic theme/layout tokens and migration fallback to current templates.

### Task 4: Shared rendering
**Files:** create §src/views/block-renderers.js§; modify §src/views/render.js§, page routes, §public/theme.css§; render tests.
- [ ] Test every block, malicious text, unknown type, and layout token rendering.
- [x] Implement one escaped renderer used by public SSR and authenticated preview; preserve legacy fallback.
- [x] Ensure published read model only; add stable safe fallback for unknown block versions.

### Task 5: Visual CMS editor
**Files:** §public/admin.html§, §public/admin.js§, §public/admin.css§; create §public/admin-page-builder.js§; add admin asset/contract tests.
- [ ] Test editor controls and API contract, keyboard reorder, draft conflict, publish/history/restore.
- [x] Build accessible block palette/canvas with pointer and keyboard reorder, selection, duplicate/delete, nested column editing, structured forms, and desktop/tablet/mobile preview.
- [ ] Add global layout/token and Persian/English editor controls.
- [x] Add debounced autosave, draft revision/conflict feedback, preview, publish confirmation, history, and rollback UI.

### Task 6: Custom element sandbox
**Files:** create §public/admin-custom-elements.js§ and §public/custom-element-sandbox.js§; modify admin UI, security headers, block renderers; add security tests.
- [ ] Test definition schema, input/output size bounds, origin/source checks, timeout, and malicious messages.
- [ ] Add draft CRUD and code editor for versioned custom elements and scoped CSS.
- [ ] Execute only inside iframe sandbox allow-scripts, without same-origin; apply restrictive iframe CSP and bounded worker protocol.
- [ ] Render same isolated element contract in preview and published pages, with fail-closed fallback.

### Task 7: Acceptance and operations
**Files:** integration tests, README, data model and deployment docs.
- [ ] Test edit → preview → publish → all public surfaces → rollback, including roles/locales/cache headers.
- [ ] Document author workflow, migration, rollback, sandbox boundary, backups, and staging release.
- [ ] Run npm audit, syntax checks, full tests, and Docker build; record commit and CI.
- [ ] Keep PR draft until staging and owner-content gates pass.
