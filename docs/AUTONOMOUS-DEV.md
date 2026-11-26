# Autonomous Development Protocol

This file is the single source of truth for the hourly autonomous developer automation.
Any AI agent working on this repository MUST follow this protocol without asking questions.

## Goal

Maximize useful, high-quality progress on the portfolio platform every hour.
Ship the largest coherent, tested, production-safe increment possible in each run.
Prefer depth and correctness over superficial changes.

## Mandatory start sequence (every run)

1. Read this file completely.
2. Read `docs/AI-HANDOFF.md` and `docs/PROJECT-STATUS.md`.
3. Read `docs/ENGINEERING-ROADMAP.md` for phase acceptance criteria.
4. Inspect current `main` HEAD, recent commits, and open PRs if any.
5. Run `npm ci && npm run verify` (or the equivalent) to confirm baseline is green.
6. Choose the highest-priority incomplete item from the backlog below that can be finished (or substantially advanced) in one focused session.
7. Implement, add/adjust tests, keep architecture contracts intact, update relevant docs, commit with a clear message, and push to `main` (or open a PR only if the change is large/risky).

## Non-negotiable rules

- Do not ask the human questions. Decide and act.
- Never invent personal/resume content; keep sample data clearly marked as sample.
- Never commit secrets, real `.env`, real user data, uploads, sessions, or backups.
- Preserve atomic writes, revision/optimistic concurrency, and domain validation boundaries.
- Keep domain logic free of HTTP/filesystem/browser APIs.
- All behavioral changes require regression tests.
- After code changes always run `npm run check` and `npm test`. Only claim green results when they actually pass.
- Prefer small coherent commits that leave the tree always shippable.
- Do not mix the multi-user model on `main` with the single-owner design branch unless the product decision is already recorded in this file or PROJECT-STATUS.
- Update this file's "Current focus" and "Last completed" sections at the end of every run.

## Current product decision

- Baseline branch: `main`
- Access model: multi-user (admin / editor / member) as documented on main. Do not silently convert to single-owner.
- Runtime: Node.js native HTTP, zero runtime npm dependencies, filesystem persistence under `DATA_DIR`.

## Prioritized backlog (execute top-down)

### P0 — Correctness & confidence (do these first)

1. Ensure every public and admin critical path has solid unit/integration coverage; fix any failing or flaky tests.
2. Add missing domain/edge-case tests discovered while reading code (validation, concurrency, migration, rate-limit, session hash).
3. Harden any remaining positional-ID or non-atomic write paths if still present.
4. Keep CI green on Node 22 and 24.

### P1 — Test & quality infrastructure

1. Introduce Playwright (or equivalent) browser smoke tests for critical journeys: home, language switch, contact form, admin login + content save, account page, search, mobile viewport.
2. Add a simple accessibility check script (axe-core or similar) for public pages.
3. Add Lighthouse / performance budget script that fails on regression of core metrics.
4. Document the new scripts in package.json and TESTING.md.

### P2 — UX, a11y, performance (Phase 4/5 of roadmap)

1. Shared design tokens and consistent focus/keyboard behavior across all pages.
2. Meaningful empty/loading/error/offline states for search, journal, messages, uploads.
3. Verify and improve contrast, reduced-motion, and 320px layouts.
4. Tighten cache headers, ETag behavior, and service-worker versioning if gaps remain.
5. Structured logging improvements and redaction review.

### P3 — Product & CMS

1. Replace raw JSON editing in admin with validated structured forms for the most-used entities (projects, experience, posts) while keeping the revision API.
2. Complete transactional email scaffolding (verification / recovery) behind feature flags if configuration is present.
3. OpenAPI or route-contract tests that lock the public and admin API surface.

### P4 — Operations & release readiness

1. Improve backup/restore test coverage with realistic fixtures.
2. Document and test graceful shutdown + readiness under failure modes.
3. Keep RELEASE-CHECKLIST.md and DEPLOYMENT.md accurate.

## Current focus

- Next target: P0 item 1–2 — audit test suite for gaps around concurrency, migrations, and edge validation; close the highest-impact missing tests.

## Last completed

- (automation will update this section)

## Run log (append-only, keep last 20 entries)

| UTC time | Summary of work | Tests result | Commit |
| --- | --- | --- | --- |
| (start) | Protocol and tracker created | n/a | this commit |

## How the automation should report

At the end of every successful run, update:
- "Current focus"
- "Last completed"
- one new row in the Run log

and push the documentation update together with the code changes.
