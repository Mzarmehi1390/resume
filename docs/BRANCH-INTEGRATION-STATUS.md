# Branch Integration Status

Last reviewed: 2026-11-13 (live refs and exact-HEAD workflow rechecked)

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
| `design/modern-editorial-overhaul` | `341b85e94462d342ac06bf0b873bee67143d2f8d` (live HEAD at review time) |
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

- `main...design/modern-editorial-overhaul`: `ahead`, 565 commits ahead and zero behind; merge-base is the current `main` HEAD `4637e7cb93c15a340a65ef5c38bb145bcf8ee186` (live snapshot, 2026-11-13).
- A two-parent merge commit `2b3f919fd432c5c7422c290bea7a36f7bd88196c` reconciles the four documentation-only commits on `main` into the canonical branch history. Its tree intentionally retains the canonical editorial branch's files; the main-only README/handoff docs described the superseded multi-user model and were not allowed to overwrite the approved single-owner documentation.
- PR #3 now reports `mergeable=true` (`mergeable_state=unstable`) and remains Draft. This is conflict resolution, not promotion into `main`.
- Exact-head workflow run #43481125452 targeted `cebf18cb5ed06ac2095a71d08187ff0ab63950f8`. All four jobs (Node 22, Node 24, Docker, browser/accessibility) failed with `steps=null` and `logs_url=null`. Earlier run #43479627796 and documentation run #43480911699 showed the same no-step/no-log failure; retrying failed jobs did not change the result. The current candidate HEAD `a63258c89d14c69dbd82c5050d9a15d2374bc278` has no associated run in the available lookup; no exact-head test result is verified. New backup-permission regression tests have not been executed locally.

## Pull request tracking

- PR #3: `design/modern-editorial-overhaul` → `main`. This is the only promotion path for the canonical implementation. It remains draft until the candidate is validated and conflicts with `main` are resolved.
- PR #4 (historical branch → canonical branch) is closed and was not merged.
- PR #2 (historical branch → main) is closed.
- PR #1 concerns the sample-profile branch and is closed.

## Development and release sequence

1. Continue all implementation directly on `design/modern-editorial-overhaul`.
2. Audit the complete site against intended behavior: public pages, responsive navigation, localization, search, contact, owner authentication, CMS, uploads, notifications, persistence, backup/restore, and operational endpoints.
3. Fix defects in the canonical codebase and add regression tests in the same branch.
4. Run `npm ci`, `npm run check`, `npm test`, `npm run verify`, browser smoke/accessibility tests, and Docker build on the exact candidate commit. The latest exact-head CI attempt exposed no executed steps/logs; diagnose this before promotion.
5. Validate deployment configuration, persistent storage, backup/restore, and owner-only authorization.
6. **Completed:** reviewed the four documentation-only commits that landed on `main` after the branch point and reconciled their history through merge commit `2b3f919fd432c5c7422c290bea7a36f7bd88196c`. The merge tree preserves the canonical single-owner documentation and implementation; no historical feature branch was imported. The branch is now zero commits behind `main`.
7. Run all quality gates on the exact final HEAD, then merge PR #3 only when GitHub reports it mergeable and required checks pass.
8. Verify `main` points to the intended merge result and the site/repository documentation is present. Only then delete obsolete historical branches; preserve `main` and the canonical branch until cleanup is verified. Do not claim production readiness until automated and operational release gates have passed.

## Verification caveat

The branch references and project source/documentation were inspected. This document update does not claim that the app, npm tests, browser tests, deployment, or data migrations have been executed in this environment.
