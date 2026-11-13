# Project Status and Technical Inventory

Review baseline: repository `Mzarmehi1390/resume`, primary branch `main`, 2026-11-13.

This document summarizes what the checked-in project and its existing documentation describe. It is not a claim that every path was executed or independently browser-tested during this review.

## 1. Product snapshot

- Package: `liquid-glass-portfolio`, version `1.2.0`.
- Stack: Node.js ES modules, native HTTP server, vanilla browser JavaScript/CSS/HTML.
- Runtime npm dependencies: none declared in `package.json`.
- UI: Liquid Glass visual system; Persian and English content/route support.
- Content: portfolio profile, projects/work, about/services, journal/posts, contact, search and legal pages.
- CMS: admin page for profile/site content, messages, settings, uploads and backups.
- Main-branch account model described by README: admin/editor/member with optional public registration.
- Persistence: filesystem under `DATA_DIR`; single-instance deployment is the supported topology.

## 2. Main-branch page and API map

Public page routes described by README:
- `/`, `/work.html`, `/about.html`, `/journal.html`, `/post.html?slug=…`, `/contact.html`
- `/search.html`, `/privacy.html`, `/terms.html`, `/404.html`
- English equivalents under `/en/…`
- `/account.html` and `/admin.html`

API families described by README:
- Public profile/site: `GET /api/profile`, `GET /api/site`, plus `/api/v1` aliases.
- Search: `GET /api/search`.
- Contact: `POST /api/contact`.
- Auth/member: `/api/auth/register`, login/logout, profile, password and sessions.
- Notifications: `/api/notifications`.
- Admin: login/session, content, messages, stats/export, uploads, users and backups.
- Operations: `/healthz`, `/readyz`, authenticated `/metrics`.

This is a high-level route inventory copied from the repository's README contract. Confirm actual route registration in `server.js` and `src/http/routes/` before changing or documenting a specific endpoint.

## 3. Runtime data and persistence

All mutable runtime data belongs under `DATA_DIR` (default `data/`); do not commit it.

Key stores documented in `docs/DATA-MODEL.md`:
- `content-state.json`: canonical versioned profile/site snapshot with revision.
- `profile.json`, `site.json`: legacy import sources when canonical state is absent.
- `users.json`: user records and password hashes (current main documentation).
- `sessions.json`: hashed session tokens.
- `messages.ndjson`: contact messages.
- `notifications.json`: per-account notifications.
- `uploads/`: media and metadata.
- `audit.ndjson`, `application.ndjson`: audit and application logs.
- `backups/`, `message-backups/`: checksummed backup sets.

The canonical content repository uses atomic/versioned writes and conflict protection. Backup restore is designed around checksum/revision checks. Read `DATA-MODEL.md` and repository implementations before changing serialization.

## 4. Architecture map

| Area | Main responsibility |
| --- | --- |
| `server.js` | Composition root, server setup and dependency wiring |
| `src/config/` | Environment configuration and default content |
| `src/domain/` | Validation, identity and role/capability rules |
| `src/application/` | Content, auth, users, search, messages, notifications and rate-limit use cases |
| `src/http/` | Request lifecycle, security headers, helpers and route handlers |
| `src/infrastructure/persistence/` | File repositories, migrations and backup adapters |
| `src/infrastructure/security/` | Password/session security and persistence |
| `src/infrastructure/logging/` | Structured and audit logs |
| `src/infrastructure/storage/` | Upload storage |
| `src/i18n/` | UI message catalogue and locale support |
| `src/views/` | Shared server-side page rendering |
| `public/` | HTML, browser JS, CSS, manifest and service worker |
| `test/` | Node.js unit/integration tests |
| `scripts/` | Syntax validation and maintenance scripts |

The detailed current/target boundaries are in `docs/ARCHITECTURE.md`. Its target tree is aspirational; do not assume every target module already exists.

## 5. Test and CI baseline

Package scripts:
- `npm run check`
- `npm test`
- `npm run verify` (both above)

Existing `docs/TESTING.md` and README report 293 Node.js tests and a GitHub Actions workflow running `npm ci`, syntax checks and tests on Node 22 and 24, plus a Docker image build. This review read the workflow definition but did not execute the suite or verify a successful live CI run. Browser E2E, Lighthouse and axe automation are explicitly listed as gaps in the existing testing guide.

## 6. Branch inventory (reviewed 2026-11-13)

| Branch | Compare to main | Changed paths | Summary |
| --- | ---: | ---: | --- |
| `main` | baseline | — | Current documentation baseline |
| `content/sample-portfolio-profile` | identical (0 ahead / 0 behind) | 0 | No unique changes relative to main |
| `design/modern-editorial-overhaul` | 469 ahead / 0 behind | 104 | Large editorial redesign and single-owner migration; removes account/member auth and user-management routes/tests; adds single-owner migration, browser smoke script, style layers and design plans/specs |
| `codex/stabilize-deploy-defaults-20261110` | 168 ahead / 0 behind | 61 | Deployment/config hardening, page-builder/schema, email service, rendering/security changes and tests |

The counts are the compare API's reported metadata at review time. They do not establish that either large branch is safe to merge. Inspect fresh diffs and branch heads before integration. The content branch is identical to main according to the compare result.

### Important product decision conflict

Main's README describes a multi-user product with public registration and admin/editor/member roles. The design branch adds `single-owner-migration.js` and removes member account/auth and user-admin routes/tests. This is a material product/authorization decision, not just a visual redesign. Do not mix code from both models without a clear owner decision and a tested migration/rollback plan.

## 7. Existing documentation quality / caveats

- README, `AUDIT-1.2.md`, `ARCHITECTURE.md`, `SECURITY.md`, `TESTING.md` and `DEPLOYMENT.md` contain substantial detail.
- `docs/DEVELOPMENT-HANDOFF.md` contains stale statements: it names `content/sample-portfolio-profile` as the working branch, says SSR is incomplete, and describes a simpler set of user/session files. Those statements should not be treated as current main facts without source verification.
- `docs/AUDIT.md` is a historical v1.1 audit; use `AUDIT-1.2.md` for later status.
- Some README sections describe product capabilities in broad terms; route implementation and tests remain authoritative.
- Dated Superpowers documents are plans/specifications, not evidence of completed implementation.

## 8. Prioritized engineering backlog

### P0 — establish a single product baseline
1. Decide whether the product is multi-user (main) or single-owner (design branch).
2. Select the intended branch as the integration baseline and document the decision.
3. Review branch-specific migrations and data-file changes before merging.

### P1 — confidence and operability
1. Add browser E2E coverage for navigation, theme, contact, CMS editing, auth and responsive layouts.
2. Add accessibility automation (axe) and Lighthouse/performance budgets.
3. Verify deployment configuration and persistent-volume behavior in a staging environment.
4. Add a machine-readable OpenAPI/API contract or equivalent route contract tests.
5. Test backup/restore and startup migration against representative, sanitized fixtures.

### P2 — product and maintainability
1. Replace JSON-oriented CMS editing with validated structured forms/page-builder only after reviewing the deployment branch implementation.
2. Complete transactional email flows (verification/recovery/notifications) if required; current docs identify email as incomplete.
3. Decide whether/when to move persistence, sessions and rate limits to SQLite/Postgres/Redis for multi-instance operation.
4. Review remaining duplicated page chrome/styles and simplify CSS layers without regressing responsive behavior.
5. Review the remaining fixed/legacy assets and update documentation to match actual routing and cache behavior.

### P3 — release readiness
1. Confirm real profile/project content and obtain permission for all assets.
2. Configure production secrets and HTTPS.
3. Run full automated and manual QA on the exact release commit.
4. Test an off-host backup and restore procedure.
5. Complete `docs/RELEASE-CHECKLIST.md`.

## 9. What was and was not done in this review

Done:
- Read the main README, package metadata, lockfile, existing handoff, architecture/data model/security/testing/deployment/audit documentation and CI workflow.
- Listed branches and compared the three non-main branches with main.
- Identified documentation drift and the multi-user vs single-owner branch conflict.
- Added this project-status and AI-handoff documentation.

Not done:
- No application source code was changed in this documentation pass.
- No local checkout, npm install, test run, browser run, security scan or deployment was performed.
- No branch was merged, rebased, cherry-picked or rewritten.
- CI success was not independently verified.

Keep this distinction in future handoffs. Update this file whenever branch topology, product model, test counts or release state changes.
