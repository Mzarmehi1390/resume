# Single-Owner Administration Implementation Plan

> **For agentic workers:** Execute task-by-task with test-first changes. Keep the feature branch isolated and PR #3 Draft.

**Goal:** Replace the multi-user/member model with one private owner account while preserving secure administration, existing owner credentials, and site data.

**Architecture:** Keep the existing Node.js SSR composition and file-backed user/session adapters for this migration. Introduce an explicit owner-only authorization invariant, remove member/staff account routes and UI, and make bootstrap/recovery fail closed rather than silently granting or losing access. Avoid changing stored content formats.

**Tech Stack:** Node.js native modules, built-in `node:test`, existing file-backed repositories and session service.

**Spec:** `docs/superpowers/specs/2026-11-13-site-wide-product-architecture-design.md`

## Global Constraints

- Work only on `design/modern-editorial-overhaul`; do not merge or deploy.
- No public registration, member login, collaborator accounts, or public account dashboard.
- Never introduce a default password, unauthenticated reset, or authentication bypass.
- Preserve existing valid owner password hashes and all content/message/upload/backup data.
- Fail closed on ambiguous or corrupt identity state; do not silently overwrite user data.
- No new runtime dependencies.
- Every behavior change begins with a failing automated test and ends with the full test suite.

## Review Focus

- A legacy store containing an editor/member but no admin must not grant that account CMS access or silently block a clearly configured owner.
- A store containing multiple admin records is ambiguous and must not select one arbitrarily.
- Legacy sessions belonging to non-owner roles must not continue to authorize owner routes after the model changes.
- Existing owner credentials must remain usable when migration is unambiguous.
- Public account endpoints and direct requests to removed account assets must not expose account functionality.

---

### Task 1: Inventory and lock the single-owner authorization invariant

**Files:**
- Modify: `src/domain/roles.js`
- Modify: `src/http/routes/admin-auth-routes.js`
- Modify: `server.js`
- Test: existing role and admin-auth route test files (confirm exact paths before editing)

**Interfaces:**
- Owner role is the existing `admin` role for compatibility with persisted records.
- CMS authorization must require an active authenticated principal whose role is exactly `admin`; editor/member capability grants are no longer sufficient.

- [ ] Add tests proving editor and member credentials cannot log in to CMS, while an active admin can.
- [ ] Run the targeted tests and confirm the new assertions fail for the expected reason.
- [ ] Change admin login and server authorization to require the owner role explicitly; do not rely solely on the general capability matrix.
- [ ] Ensure admin identity/status is revalidated on each protected request, not trusted only from a stale session role.
- [ ] Run targeted tests and the complete suite.

### Task 2: Remove public member authentication and account UI

**Files:**
- Modify: `server.js`
- Remove from public static surface: `public/account.html`, `public/account.js`, `public/account.css` (only after route and asset references are checked)
- Modify: `src/config/server-config.js`, `.env.example`, `package.json`
- Modify tests covering auth routes, static routes, configuration, and package metadata

**Interfaces:**
- Public `/api/auth/*` endpoints must return the standard not-found response and must not create sessions.
- `/account.html` and account-specific assets must no longer be served.
- Admin authentication remains under `/api/admin/*`.

- [ ] Add integration tests for unauthenticated registration/login/profile/session endpoints and account page/assets.
- [ ] Run targeted tests and confirm the new assertions fail against current behavior.
- [ ] Remove public auth route wiring, registration configuration, and obsolete account assets after searching all references.
- [ ] Confirm no public account endpoints can create or mutate identities.
- [ ] Run targeted tests and full suite.

### Task 3: Make owner provisioning deterministic and safe

**Files:**
- Modify: `src/application/user-service.js`
- Modify: `src/infrastructure/persistence/file-user-repository.js` only if required by tests
- Modify: `server.js`
- Modify: `src/config/server-config.js`, `.env.example`
- Add focused tests under existing user-service/repository/startup test conventions

**Interfaces:**
- Provisioning must distinguish: no identity store, one valid admin, non-admin-only legacy store, multiple admins, and corrupt store.
- Existing single admin record and password hash are preserved.
- Ambiguous identity state fails closed with a clear operator-facing error; never select an account arbitrarily.
- Any migration that changes persisted identity data must create and verify a backup before mutation.

- [ ] Add tests for each store state above, including a configured owner email colliding with a legacy non-admin record.
- [ ] Run tests and verify expected failures.
- [ ] Implement deterministic owner provisioning/migration with atomic, backup-first semantics.
- [ ] Ensure startup failure is explicit for ambiguous state and does not overwrite the source store.
- [ ] Run focused tests and full suite.

### Task 4: Remove collaborator management and member-oriented admin behavior

**Files:**
- Modify: `server.js`
- Remove: `src/http/routes/admin-user-routes.js` if no remaining owner-relevant use exists
- Modify: `public/admin.html`, `public/admin.js`, admin styles if needed
- Modify notification service/repository only after auditing its remaining owner use
- Modify corresponding tests

**Interfaces:**
- No `users:manage` capability, user directory, collaborator CRUD, role editor, or member notification path remains.
- Owner session management, password change, content, messages, backups, uploads, and settings remain available.
- Admin APIs deny any legacy non-owner session.

- [ ] Add tests proving collaborator endpoints are unavailable and owner-only features remain accessible.
- [ ] Run targeted tests and confirm failures.
- [ ] Remove collaborator UI/API and unused role/user-management branches; retain only owner-required identity/session functions.
- [ ] Run complete tests, syntax checks, and Docker build.

## Completion

- [ ] Confirm no public account routes, UI, or registration configuration remains.
- [ ] Confirm exactly one active owner identity is accepted for CMS access.
- [ ] Confirm existing owner credentials and unrelated site data are preserved.
- [ ] Run `npm run verify`, Docker build, and CI on supported Node versions.
- [ ] Keep browser/staging verification explicitly outstanding until actually performed.
- [ ] Keep PR #3 Draft and unmerged.

## Execution log

- 2026-11-13: Added regression coverage requiring editor login denial and rejection of owner sessions when the persisted principal has been demoted or disabled.
- 2026-11-13: Updated the admin authentication route to admit only the `admin` role and to revalidate the persisted owner record (role and active status) for admin-authenticated session endpoints.
- 2026-11-13: Updated the server authorization gate to require an active persisted admin principal for every capability-protected route.
- Verification limitation: The available GitHub connector did not return a workflow run for the new commits, and this session has no local checkout/command runner. These changes are therefore **not yet verified by executing the Node test suite**. Do not mark Task 1 complete until CI or a local `npm run verify` run reports success. Review existing session tests for legacy sessions before proceeding.
