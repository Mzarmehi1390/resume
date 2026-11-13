# Branch Integration Status

Last reviewed: 2026-11-13 (refreshed after message recovery hardening)

## Canonical development line

- Repository: `Mzarmehi1390/resume`
- **Only approved implementation baseline:** `design/modern-editorial-overhaul`
- Intended integration/release target: `main`
- Other historical work branches are not approved sources for implementation or feature cherry-picks.
- Do not merge, cherry-pick, or port code from those branches unless the project owner explicitly reverses this decision.
- Historical branches are retained as references; this decision does not authorize deleting them.

## Current branch snapshot

| Branch | Head |
| --- | --- |
| `main` | `4637e7cb93c15a340a65ef5c38bb145bcf8ee186` |
| `design/modern-editorial-overhaul` | `5827b317841e060c415f28be03cc5fd52087ca55` |
| `codex/stabilize-deploy-defaults-20261110` | `d50a7dceafbdea9a276dedf30d29c46d4740fe9f` |
| `content/sample-portfolio-profile` | `cd48fd450365560ecdd64a57a84edc71ae2c7f80` |

These are repository snapshots, not a recommendation to combine branches.

## Product and architecture decisions

The canonical editorial branch defines the product direction:

- Single-owner administration: only the site owner can access the CMS.
- No public registration, member accounts, editor/member roles, or general user-management surface.
- Bilingual public experience and server-rendered page shell.
- Preserve existing domain, application, HTTP, persistence, and presentation boundaries while improving them incrementally.
- Implement and test future architectural changes directly on the canonical branch.

## Pull request tracking

- PR #3: `design/modern-editorial-overhaul` → `main`. This is the only promotion path for the canonical implementation. It remains draft until the candidate is validated and conflicts with `main` are resolved.
- PR #4 (historical branch → canonical branch) is closed and was not merged.
- PR #2 (historical branch → main) is closed.
- PR #1 concerns the sample-profile branch and is closed.

## Development and release sequence

1. Continue all implementation directly on `design/modern-editorial-overhaul`.
2. Audit the complete site against intended behavior: public pages, responsive navigation, localization, search, contact, owner authentication, CMS, uploads, notifications, persistence, backup/restore, and operational endpoints.
3. Fix defects in the canonical codebase and add regression tests in the same branch.
4. Run `npm ci`, `npm run check`, `npm test`, `npm run verify`, and browser smoke tests on the exact candidate commit. Inspect CI results.
5. Validate deployment configuration, persistent storage, backup/restore, and owner-only authorization.
6. Resolve PR #3 conflicts, verify the final diff, and promote this branch to `main` through PR #3 only after all exact-HEAD quality gates pass. The project owner has authorized this promotion objective.
7. After verifying the successful merge and the resulting `main` HEAD, remove obsolete historical branches only; preserve `main` and `design/modern-editorial-overhaul`. Do not claim production readiness until automated and operational release gates have passed.

## Verification caveat

The branch references and project source/documentation were inspected. This document update does not claim that the app, npm tests, browser tests, deployment, or data migrations have been executed in this environment.
