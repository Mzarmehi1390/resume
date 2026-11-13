# Engineering roadmap

Last reviewed: 2026-11-13  
Canonical implementation branch: `design/modern-editorial-overhaul`

This roadmap describes the actual state of the canonical single-owner application. It is not a promise that unverified browser or production checks have passed.

## Product quality principles

- A control is not complete until its success, failure, loading, empty, and disabled states work.
- Public content and private operational data must have separate access and retention rules.
- Every API input is validated at the boundary; output is encoded for its rendering context.
- Changes to persistent data must be atomic, recoverable, and covered by regression tests.
- Accessibility, responsive behavior, and performance are release criteria, not optional polish.
- Production readiness must be demonstrated by automated checks and deployment evidence.

## Current baseline

The canonical branch already includes:

- A dependency-free Node.js SSR application with separate HTTP, application, domain, persistence, security, and rendering modules.
- Single-owner administration; no public registration, member accounts, collaborator roles, or user-management surface.
- Owner identity provisioning, scrypt password hashes, session-token hashing, session revocation, password changes, login throttling, and legacy multi-user migration with a verified backup before pruning.
- Versioned atomic profile/site content snapshots with optimistic revisions.
- Stable contact-message IDs, paginated/filterable inbox, retention controls, checksummed backup/restore, audit logs, and owner notifications.
- Owner media library with content-reference deletion protection.
- Bilingual Persian/English SSR, locale-aware search, shared responsive navigation, theme persistence, and structured repeatable CMS editors.
- Automated syntax/unit/integration tests and a Chromium/Playwright CI smoke suite.

These are source-level implementation facts. They do not imply that the latest branch head has passed CI or that live production behavior has been verified.

## Remaining work — prioritized

### P0 — Re-establish trustworthy verification on the exact branch head

- Obtain a complete GitHub Actions run for the current canonical HEAD.
- Confirm Node.js 22 and 24 jobs complete `npm ci`, `npm run check`, and `npm test`.
- Confirm Docker image build and Chromium/Playwright + axe smoke job complete.
- Distinguish runner/infrastructure failures (for example, jobs created with no runner assignment or steps) from actual test failures.
- Do not reuse an older green result as evidence for a newer commit.

**Exit criteria:** all required jobs are green for the exact commit SHA proposed for release.

### P1 — Finish UX and accessibility acceptance

- Perform visual review at 320, 375, 768, 1024, and 1440 CSS px in light and dark themes.
- Inspect public routes and every owner CMS tab with real, partial, and empty content.
- Run automated axe scans and resolve serious/critical findings.
- Complete keyboard and screen-reader review for navigation, search, tabs, forms, error messages, and status announcements.
- Run Lighthouse against a deployed preview and review performance, accessibility, best practices, and SEO.
- Confirm Persian RTL and English LTR layout, language switching, date/content rendering, and focus behavior.

**Exit criteria:** recorded browser/a11y evidence and no unresolved critical accessibility or responsive defects.

### P2 — Close product and content gaps

- Replace JSON textarea editing for English overrides with a schema-aware structured editor while preserving server-side validation and atomic revision-guarded saves.
- Add a machine-readable OpenAPI description for the supported public/admin API contracts.
- Consider a lightweight trend visualization for the owner overview only if it answers a useful operational question.
- Review all empty, partial, success, failure, loading, and disabled states across public forms and CMS workflows.
- Review Persian and English copy, SEO metadata, social previews, privacy/terms accuracy, and all external links using owner-approved real content.

**Exit criteria:** every retained capability has a complete UI → route → application/domain → persistence → authorization → test path.

### P3 — Operational hardening and production evidence

- Verify production secrets, HTTPS, trusted-proxy configuration, persistent volume, health/readiness behavior, graceful shutdown, and log redaction.
- Verify off-host backups and restore in a staging environment.
- Keep the documented single-process/file-store deployment assumption; do not scale to multiple independent replicas without shared persistence and rate limiting.
- Add persistent/shared rate limiting only if the deployment topology changes or abuse evidence justifies it.
- Evaluate SQLite/Postgres migration only when operational needs justify the added complexity; retain a tested migration and rollback path.

**Exit criteria:** reproducible staging deployment, verified backup/restore, and documented rollback.

## Architecture boundaries

- Keep HTTP routing thin and delegate use-cases to application services.
- Keep domain validation independent of HTTP and filesystem details.
- Keep persistence adapters responsible for schema validation, atomic writes, revisions, and backup integrity.
- Keep all private authorization enforced server-side; hiding a CMS control is never an authorization boundary.
- Keep legacy role parsing/migration code only while required to safely preserve and migrate old data. It must not re-enable runtime member/editor access.
- Preserve zero runtime dependencies unless a separately reviewed requirement justifies a dependency.

## Release gates

A phase is not complete until its acceptance criteria are met, the exact candidate commit has green CI, relevant browser/operational checks are recorded, and the behavior is documented. A successful build alone is not proof of production readiness. Do not merge the canonical branch into `main`, tag a release, or deploy until the release checklist is satisfied.
