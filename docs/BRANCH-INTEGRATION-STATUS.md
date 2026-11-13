# Branch Integration Status

Last reviewed: 2026-11-13 (refreshed after latest persistence hardening and PR comparison)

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
| `design/modern-editorial-overhaul` | `e50021934ffe2f9c8425793d62ca98e4413495ac` (snapshot before the latest handoff refresh) |
| `codex/stabilize-deploy-defaults-20261110` | historical; not selected for integration |
| `content/sample-portfolio-profile` | historical; not selected for integration |

These are repository snapshots, not a recommendation to combine branches.

## Product and architecture decisions

The canonical editorial branch defines the product direction:

- Single-owner administration: only the site owner can access the CMS.
- No public registration, member accounts, editor/member roles, or general user-management surface.
- Bilingual public experience and server-rendered page shell.
- Preserve existing domain, application, HTTP, persistence, and presentation boundaries while improving them incrementally.
- Implement and test future architectural changes directly on the canonical branch.

## Current comparison (2026-11-13)

- `main...design/modern-editorial-overhaul`: `diverged`, 534 commits ahead and 4 commits behind.
- PR #3 currently reports `mergeable=false`; do not merge or force-update either branch until the four commits added to `main` have been reviewed and the conflict resolution is validated.
- The four post-branch-point commits on `main` are documentation-only: they add `docs/AI-HANDOFF.md` and `docs/PROJECT-STATUS.md`, then update `README.md` and `docs/DEVELOPMENT-HANDOFF.md`. These overlap with the canonical branch's `docs/AI_HANDOFF.md`, README, and development handoff. Prefer the canonical single-owner/product decisions and current branch documentation; do not copy stale multi-user assumptions from `main`.
- Exact-HEAD workflow lookup returned no runs and the commit status API returned no status contexts. Tests and browser checks have not been executed in this environment.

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
6. Review the four commits that landed on `main` after the branch point, integrate them without importing any historical feature branch, resolve conflicts in the canonical branch, and inspect the complete resulting PR diff.
7. Run all quality gates on the exact final HEAD, then merge PR #3 only when GitHub reports it mergeable and required checks pass.
8. Verify `main` points to the intended merge result and the site/repository documentation is present. Only then delete obsolete historical branches; preserve `main` and the canonical branch until cleanup is verified. Do not claim production readiness until automated and operational release gates have passed.

## Verification caveat

The branch references and project source/documentation were inspected. This document update does not claim that the app, npm tests, browser tests, deployment, or data migrations have been executed in this environment.
