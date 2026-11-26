# AI Development Handoff

> Canonical handoff for the next AI/developer. Read this file and `PROJECT-STATUS.md` before editing code.
>
> **Hourly autonomous runs must also follow `docs/AUTONOMOUS-DEV.md` as the operational protocol.**

## Repository identity

- Repository: `Mzarmehi1390/resume`
- Product name in package metadata: `liquid-glass-portfolio`
- Current documented application version: `1.2.0`
- Primary baseline examined: `main`
- Runtime: native Node.js ES modules; no runtime npm dependencies are declared.
- Default local URL: `http://localhost:3000`

This is a bilingual Persian/English portfolio and content-management platform. The current repository README describes a multi-user product (admin/editor/member), public registration, member account pages, a CMS, search, notifications, uploads, SSR, and PWA behavior. Treat the code on the checked-out branch as the source of truth; documentation and branch variants have inconsistencies noted below.

## Mandatory reading order

1. `docs/AUTONOMOUS-DEV.md` — operational protocol, backlog, and run rules for autonomous agents.
2. `README.md` — user-facing overview, routes, API summary, commands.
3. `docs/PROJECT-STATUS.md` — verified baseline, branch inventory, gaps and priorities.
4. `docs/ARCHITECTURE.md` — module responsibilities and boundaries.
5. `docs/DATA-MODEL.md` — file persistence, revision semantics and SQL migration sketch.
6. `docs/SECURITY.md` — threat model and security controls.
7. `docs/TESTING.md` — test commands, coverage and manual QA.
8. `docs/DEPLOYMENT.md` and `.env.example` — runtime configuration and deployment.
9. `docs/DEVELOPMENT-HANDOFF.md` — supplementary developer setup notes.
10. Relevant dated plans/specs under `docs/superpowers/` are proposals/decision records, not proof that every planned item is implemented.

## Start here

Requirements: Node.js >= 20.11 and npm.

```bash
npm ci
npm run dev
```

Open `http://localhost:3000`.

Useful commands:

```bash
npm run check   # syntax validation across JavaScript files
npm test        # Node.js unit/integration tests
npm run verify  # check + test
npm start       # production-style server start
npm run start:env # load .env using Node's --env-file
```

The package scripts are defined in `package.json`. The lockfile is `package-lock.json`; use `npm ci`, do not regenerate dependency state casually.

## Product and access model on main

The current main-branch README describes:
- Public portfolio pages in Persian and English.
- Admin CMS at `/admin.html`.
- Member account page at `/account.html`.
- Roles `admin`, `editor`, and `member`, with capability-based authorization.
- Public registration controlled by `ALLOW_REGISTRATION`.
- Public search, paginated journal/search results, notifications and image uploads.
- Content and message backups with integrity checks and guarded restore.
- SSR for public page bodies, bilingual metadata, sitemap/robots handling and a PWA service worker.

Do not assume this access model is the final product decision. The `design/modern-editorial-overhaul` branch contains a major single-owner migration that removes public account/auth and user-management routes/tests. It is a separate branch delta and has not been merged into `main` in the branch inventory performed for this handoff. Before implementing authentication changes, explicitly inspect that branch's migration and dated specs, then preserve only the product direction confirmed by the project owner. Never combine incompatible multi-user and single-owner assumptions implicitly.

## Architecture at a glance

```text
server.js                 HTTP composition root / dependency wiring
src/
  config/                 environment and default content
  domain/                 validation, identity and role rules
  application/            use cases and application services
  http/                   HTTP utilities, security headers, routes, lifecycle
  infrastructure/
    persistence/          file repositories, backups, migrations
    security/             password/session primitives and stores
    logging/              application and audit logs
    storage/              uploaded media
  i18n/                   Persian/English message catalog
  views/                  shared server-side rendering
public/
  *.html                  public pages and admin UI
  *.js                    browser interactions and CMS
  styles/                 shared and editorial style layers
  sw.js                   PWA service worker
data/                     runtime data; do not commit or overwrite
scripts/                  maintenance and validation scripts
test/                     Node test suite
docs/                     architecture, audit, operations and handoff
```

This is a conceptual map, not a complete file inventory. Follow imports and route wiring in the checked-out revision before moving modules.

## Important implementation contracts

- Keep domain logic independent of HTTP, filesystem and browser APIs.
- Application services own use cases; HTTP routes validate/translate requests and delegate.
- Persistence adapters own filesystem operations. Preserve atomic writes and serialized mutations.
- Content writes use revisions/optimistic concurrency. Do not bypass revision checks or silently overwrite concurrent edits.
- Session tokens are opaque and persisted as hashes; do not expose tokens/hashes in logs or list APIs.
- Preserve Origin/content-type checks, security headers, bounded request bodies, rate limiting and safe upload validation.
- Public content must be escaped/sanitized at rendering boundaries. Do not introduce unsafe HTML interpolation.
- Keep admin/session/API surfaces out of service-worker caches.
- Use isolated temporary data directories in tests. Never run destructive tests against a developer's real `data/` directory.
- Runtime data and secrets belong outside Git. Never commit `.env`, real user content, session stores, logs, uploads or backups.

## Configuration

See `.env.example` and `docs/DEPLOYMENT.md`. Key settings include:
- `NODE_ENV`, `PORT`, `HOST`, `SITE_URL`, `DATA_DIR`
- `ADMIN_EMAIL`, `ADMIN_NAME`, `ADMIN_PASSWORD` (production secret; never commit)
- `ALLOW_REGISTRATION`
- `LOG_LEVEL`
- `TRUST_PROXY`, `TRUST_PROXY_ADDRESSES`, `TRUST_PROXY_HOPS`
- `MESSAGE_RETENTION_DAYS`

Production requires HTTPS, a strong injected admin secret and a persistent writable `DATA_DIR`. The supported topology is a single server process/replica: file-backed sessions and in-memory rate limits are not a safe multi-replica coordination layer.

## Branches and integration policy

At the time of this repository review, four branches were returned:
- `main`
- `content/sample-portfolio-profile`
- `codex/stabilize-deploy-defaults-20261110`
- `design/modern-editorial-overhaul`

The compare endpoint reported `content/sample-portfolio-profile` identical to `main` (0 ahead / 0 behind). It reported the design branch as 469 commits ahead and 0 behind, with 104 changed paths, and the deployment branch as 168 commits ahead and 0 behind, with 61 changed paths. These are branch comparison metadata, not a recommendation to merge automatically. The two non-identical branches contain substantial code, tests, configuration and documentation changes. In particular:
- The design branch includes a single-owner migration, removal of member/account routes and tests, substantial admin/UI changes, editorial CSS layers, a browser smoke script, and dated specs/plans.
- The deployment branch includes CMS page-builder/schema work, deployment/configuration changes, email-service code, security-header changes and associated tests.

Before merging or cherry-picking:
1. Refresh branch heads and compare against the current `main`.
2. Read the relevant dated specs/plans and inspect actual diffs for behavior and data migration.
3. Identify incompatible product decisions (especially single-owner vs multi-user).
4. Check for secrets or real personal/sample data in data-file diffs.
5. Merge in coherent slices, preserve tests, and run the full verification suite after each slice.
6. Do not infer that a branch is already integrated merely because it shares ancestry with main.

## Known limitations / unfinished work

See `docs/PROJECT-STATUS.md` and the live backlog in `docs/AUTONOMOUS-DEV.md`. The current documentation identifies, among other items:
- Browser E2E, accessibility automation and Lighthouse are not part of the standard test suite.
- No machine-readable OpenAPI contract is documented.
- Structured CMS editing is still a follow-up to JSON-oriented editing in the current baseline.
- Email verification/password recovery and transactional email require additional implementation/configuration.
- Multi-replica operation requires shared persistence/session/rate-limit infrastructure.
- Some design/system cleanup and product decisions are represented as plans rather than verified shipped behavior.

## Safe change workflow

1. Confirm the checked-out branch and inspect `git status`; do not overwrite uncommitted work.
2. Read the target module, its callers, tests and relevant docs.
3. Make the smallest coherent change and add regression tests.
4. Run `npm run check`, `npm test` and, where relevant, the browser smoke/manual QA.
5. Review the diff for accidental data, secrets, API compatibility and accessibility regressions.
6. Update the relevant docs when behavior or configuration changes.
7. Report exact files changed, commands actually run, test outcomes and any checks not run. Never claim a test/CI run without evidence.

## Handoff discipline

- Treat this document as an orientation map, not a substitute for reading source.
- Distinguish implemented behavior, tests, plans and assumptions.
- Do not invent a production deployment or claim the site is release-ready.
- Do not replace sample profile content with invented personal facts.
- When branch/product direction is ambiguous, preserve existing behavior and document the decision needed instead of making an irreversible assumption.
- Autonomous hourly runs must maximize useful work, never ask questions, keep the tree shippable, and always update `docs/AUTONOMOUS-DEV.md` at the end of the run.
