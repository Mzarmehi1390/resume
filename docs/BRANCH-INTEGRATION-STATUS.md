# Branch Integration Status

Last reviewed: 2026-11-13

## Canonical development line

- Repository: `Mzarmehi1390/resume`
- Primary development branch: `design/modern-editorial-overhaul`
- Intended integration/release target: `main`
- Do not treat `main` as the newest product implementation until the editorial overhaul has been integrated.
- Do not delete source branches until all unique changes are integrated, tests pass, data migration is verified, and the target branch is confirmed healthy.

## Branch snapshot

The following refs were inspected during this review:

| Branch | Head | Relationship |
| --- | --- | --- |
| `main` | `4637e7cb93c15a340a65ef5c38bb145bcf8ee186` | 4 commits behind the common base relative to the two work branches |
| `design/modern-editorial-overhaul` | `cdfd8b46a572dfaf93e85f3dff48dc5d48705851` | 471 commits ahead of the common base |
| `codex/stabilize-deploy-defaults-20261110` | `d50a7dceafbdea9a276dedf30d29c46d4740fe9f` | 168 commits ahead of the common base |
| `content/sample-portfolio-profile` | previously compared equal to `main` | No unique implementation changes identified in the earlier comparison |

The two work branches diverged from common base `cd48fd450365560ecdd64a57a84edc71ae2c7f80`. Neither contains the other's complete changes.

## Architectural decision to preserve

The editorial branch implements a **single-owner** product:
- one site owner can access the CMS;
- public registration, member accounts, editor/member roles, and user-management routes are removed;
- the public site remains bilingual and server-rendered.

The codex branch contains useful independent work, including:
- visual page-builder UI and block schema/renderers;
- draft/publish revisions and revision history;
- CMS lifecycle and synchronization tests;
- optional Resend contact-email delivery;
- readiness/storage checks, upload quota, deployment and CI hardening.

However, codex also retains multi-user assumptions and edits authentication, role, account, and admin files that conflict with the single-owner product decision. **Do not merge codex wholesale.** Port compatible CMS/deployment capabilities selectively and adapt their authorization to the owner-only policy.

## Pull request tracking

- PR #3: `design/modern-editorial-overhaul` → `main`. This is the intended promotion path. It remains draft and GitHub currently reports merge conflicts.
- PR #4: `codex/stabilize-deploy-defaults-20261110` → `design/modern-editorial-overhaul`. It is a draft integration review and GitHub reports merge conflicts. Resolve the code and architectural conflicts before merging.
- PR #2 (codex → main) was closed as a superseded route. Its source branch was not deleted.
- PR #1 concerns the sample-profile branch and is closed.

## Required integration sequence

1. Keep `design/modern-editorial-overhaul` as the working baseline.
2. Review codex-only files and each shared-file change. Preserve single-owner auth and authorization.
3. Port the page schema, block renderer, builder, draft/publish lifecycle, email, storage, and deployment work only where compatible; do not restore member/editor features.
4. Add or adapt tests for the owner-only CMS, preview authorization, publish/revision concurrency, custom blocks, XSS/CSP boundaries, email failure handling, readiness, and storage quotas.
5. Run `npm run check`, `npm test`, `npm run verify`, and browser smoke tests on the exact candidate commit. Inspect GitHub Actions results.
6. Verify migration and backup/restore behavior against a copy of representative data before production use.
7. Promote the tested integration to `main`.
8. Only after verifying `main` contains the intended tree and all unique commits are represented, close obsolete PRs and delete redundant branches.

## Verification caveat

This review compared Git refs and inspected source/documentation diffs. It did **not** run the application, npm tests, browser tests, deployment, or data migrations. No source-code merge has been completed.