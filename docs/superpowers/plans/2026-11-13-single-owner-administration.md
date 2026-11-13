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

- [x] Add tests proving editor and member credentials cannot log in to CMS, while an active admin can.
- [x] Run the targeted tests and confirm the new assertions fail for the expected reason.
- [x] Change admin login and server authorization to require the owner role explicitly; do not rely solely on the general capability matrix.
- [x] Ensure admin identity/status is revalidated on each protected request, not trusted only from a stale session role.
- [x] Run targeted tests and the complete suite.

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

- [x] Add integration tests for unauthenticated registration/login/profile/session endpoints and account page/assets.
- [x] Run targeted tests and confirm the new assertions fail against current behavior.
- [x] Remove public auth route wiring, registration configuration, and obsolete account assets after searching all references.
- [x] Confirm no public account endpoints can create or mutate identities.
- [x] Run targeted tests and full suite.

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

- [x] Add tests for each store state above, including a configured owner email colliding with a legacy non-admin record and corrupt/concurrently changed stores.
- [x] Run tests and verify expected failures.
- [x] Implement deterministic owner provisioning/migration with atomic, backup-first semantics.
- [x] Ensure startup failure is explicit for ambiguous state and does not overwrite the source store.
- [x] Run focused tests and full suite.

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

- [x] Add tests proving collaborator endpoints are unavailable and owner-only features remain accessible, including owner password change.
- [x] Run targeted tests and confirm failures.
- [x] Remove collaborator UI/API and unused role/user-management branches; retain only owner-required identity/session functions.
- [x] Run complete tests, syntax checks, and Docker build.

## Completion

- [x] Confirm no public account routes, UI, or registration configuration remains.
- [x] Confirm exactly one active owner identity is accepted for CMS access.
- [x] Confirm existing owner credentials and unrelated site data are preserved.
- [x] Run CI equivalent (`npm run check` + `npm test`), Docker build, and supported Node versions.
- [ ] Keep browser/staging verification explicitly outstanding until actually performed.
- [x] Keep PR #3 Draft and unmerged.

## Execution log
- 2026-11-13: Removed the obsolete staff-role alias and member association from new public contact messages; owner-only media deletion no longer depends on the retired `users:manage` capability. Admin session capabilities now come directly from the domain policy.
- 2026-11-13: Fixed the login form/API mismatch: when the optional email field is blank, authentication uses the persisted owner email while still requiring the owner password and applying the same rate limit.

- 2026-11-13: Removed the remaining generic staff-notification fan-out. Contact-message notifications now resolve one configured owner, and the notification route independently rejects legacy non-admin sessions.


- 2026-11-13: Added regression coverage requiring editor login denial and rejection of owner sessions when the persisted principal has been demoted or disabled.
- 2026-11-13: Updated the admin authentication route to admit only the `admin` role and to revalidate the persisted owner record (role and active status) for admin-authenticated session endpoints.
- 2026-11-13: Updated the server authorization gate to require an active persisted admin principal for every capability-protected route.
- 2026-11-13: Removed public auth and admin-user route modules, account page/assets, collaborator tab/client code, and multi-account user-service lifecycle methods. Runtime capabilities and newly created sessions now accept only the owner role; legacy role records remain parseable only so they can be archived and revoked safely.
- 2026-11-13: Added deterministic backup-first identity migration. A sole active admin is preserved byte-for-byte at the password-hash level; multiple admins require an explicit unique `ADMIN_EMAIL`; non-admin-only stores can provision a separate owner only after backup; disabled-admin, e-mail collision, corrupt store, and revision-conflict cases fail closed.
- 2026-11-13: Removed all default owner passwords and required an explicit e-mail at login. Added owner password change in CMS settings, requiring the current password and revoking all sessions before persisting the new hash.
- 2026-11-13: Latest CI run for commit `d3797fbdf672f2b8ffaed27f1bda6abb7b87ff63` passed on Node.js 22 and 24: 299/299 tests, `npm run check`, and Docker image build all succeeded.
- Browser visual QA, keyboard/screen-reader review, axe, Lighthouse, and production-like migration rehearsal remain outstanding; do not treat them as completed.
