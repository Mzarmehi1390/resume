# Single-owner CMS vertical-slice audit and completion plan

**Goal:** Ensure every retained CMS capability has a coherent owner-only path from UI to HTTP route, application service, domain validation, and persistence. Keep the current Node.js/SSR architecture and zero runtime dependencies.

**Scope:** Overview, profile and biography, projects, experience, services, statistics, social links, testimonials, journal posts, site settings/navigation, media, contact inbox, notifications, backups/restores, owner password and sessions. Public account and collaborator functionality remains out of scope.

## Current capability map

| Capability | UI | HTTP/API | Application/domain | Persistence | Audit result |
| --- | --- | --- | --- | --- | --- |
| Owner identity/login | Login form, password change, sessions | `/api/admin/login`, `me`, `sessions`, `password` | Owner-only user service, role policy, session service | `users.json`, `sessions.json` | Implemented; optional-email contract aligned |
| Overview | Metrics panel | `/api/admin/stats`, `/metrics` | Message service + audit reader | Messages and audit NDJSON | Implemented; intentionally lightweight |
| Profile/content collections | Structured Persian repeaters | `GET/PUT /api/admin/profile` | Profile validation + content service | Versioned content snapshot | Persian structured editor plus validated English JSON override editor |
| Site settings/navigation | Persian settings form and navigation repeater | `GET/PUT /api/admin/site` | Site validation; settings write guard | Versioned content snapshot | Persian settings form plus validated English JSON override editor |
| Contact inbox | Filter, paging, status, delete, export, backup | `/api/admin/messages`, message backups | Message service | Messages NDJSON + backup snapshots | Implemented |
| Notifications | Owner inbox, mark read | `/api/notifications` | Owner notification service | Notification repository | Implemented |
| Media library | Thumbnail library, select avatar, usage, incremental list, safe delete | Upload list/create/delete endpoints + capacity metadata | Owner upload route/store with full-content reference guard | Upload files + metadata | Implemented; referenced-file deletion is rejected by server and integration-tested |
| Content backup/restore | Create, list, preview, restore | `/api/admin/backups` | Content backup manager | Private checksummed snapshots | Implemented |
| Owner sessions | List, revoke one/all | `/api/admin/sessions`, logout routes | Auth service | Private session store | Implemented |

## Task 1: Complete the owner media library

**Acceptance criteria**
- Owner can view every stored image with a thumbnail, file type, byte size, and creation date.
- Owner can select an existing image as the profile avatar without uploading a duplicate.
- UI reports file count and total stored image bytes against the configured file-count and per-file limits.
- Owner can delete an unused image. Deletion is blocked if the URL is referenced by the persisted content or current unsaved profile form.
- All actions use existing owner-authorized upload endpoints; no public upload or new dependency is introduced.
- Upload and delete failures have clear status feedback; the list can be refreshed and has an explicit empty state.
- Tests cover API metadata, owner permission, safe referenced-file deletion guard, and UI hooks.

## Task 2: Expose existing English override contracts in the owner CMS

**Gap:** The domain already validates and localizes `profile.i18n.en` and `site.i18n.en`, and the public renderer/search consume them. The current CMS only edits canonical Persian fields, so the owner cannot maintain English profile/project/post content through the panel.

**Acceptance criteria**
- Add a dedicated English-content tab with clearly separated profile and site override JSON editors.
- Load existing overrides without losing unknown supported fields; blank/missing overrides remain explicit fallback-to-canonical behavior.
- Parse JSON client-side for helpful errors and rely on `validProfile`/`validSite` server validation for the authoritative schema/security check.
- Save both override documents in one revision-guarded `PUT /api/admin/site` operation so profile and site translations cannot partially commit.
- Keep the current Persian repeaters unchanged and preserve overrides when the Persian editor saves.
- Integration tests prove an English override survives save/reload and appears in the corresponding `/en` SSR page and search results.

## Task 3: Contract and feedback audit across retained CMS panels

- Verify every panel has a loading, empty, success, and error state appropriate to the operation.
- Verify all writes are revision/checksum guarded where concurrent edits or restore can overwrite data.
- Verify owner authorization at each private route, not only through hidden UI controls.
- Verify no panel refers to member, editor, staff, or public-account behavior.
- Keep schema changes additive and versioned; do not introduce draft/publish state or new CMS fields without a separate domain/data-contract plan.

## Task 4: Final CMS regression and manual acceptance

- Run targeted CMS, upload, notification, backup, auth, and server integration tests.
- Run the full CI matrix on Node.js 22 and 24 and Docker build.
- Browser QA remains a release gate for thumbnail rendering, file selection/deletion feedback, keyboard use, responsive layout, and real persisted data.

## Safety constraints

- Never delete a media file that is referenced by saved or unsaved content.
- Do not expose filesystem paths or upload metadata that is not needed by the owner UI.
- Preserve existing upload IDs and URLs.
- Do not change existing content/message schemas in this workstream.
- Keep the draft PR unmerged and do not deploy.


## Implementation progress (2026-11-13)

- Added an owner-only media library panel to the CMS with thumbnail previews, file type/size/date metadata, total byte usage, configured file-count/per-file limits, and incremental rendering of 24 items at a time.
- Existing media can be selected as the profile avatar without a duplicate upload.
- Deletion is guarded in the UI against both persisted and unsaved content references; the server independently checks the full profile+site snapshot and returns 409 for referenced media.
- Upload and deletion now fail closed without an active owner identity. New upload records always carry the persisted owner ID; the legacy `staff` fallback is removed.
- The upload API exposes `maxFiles` additively. Tests cover API capacity metadata, owner identity, referenced-file deletion, UI controls, pagination, and responsive styles.
- Full CI including an end-to-end test that saves an avatar reference, verifies deletion is rejected, clears the reference, and then deletes the file passed on commit `3d7fcc26b49e997bcc93c65aeeb2687099f687ce` (Node.js 22/24 and Docker). Browser QA for real image previews, keyboard interaction, and responsive rendering remains a manual release gate.


### English override editor progress

- Added a dedicated owner-only CMS tab for `profile.i18n.en` and `site.i18n.en` with separate JSON editors, schema examples, client-side object parsing, and server-side domain validation.
- Saving both documents uses one revision-guarded `PUT /api/admin/site`, preserving the Persian editor and preventing partial profile/site translation updates.
- Integration coverage verifies English overrides are persisted, rendered on `/en/`, and returned by locale-aware project search.
- Full CI passed on commit `d3edada0b10dc6e036880d73c646e4cf878d32bc`: Node.js 22, Node.js 24, and Docker image build.
- Task 2 implementation is complete. Task 3 contract/feedback audit is complete: private CMS endpoints revalidate the persisted owner, panel loading/empty/error states were reviewed, content and backup writes retain revision/checksum guards, notification links are restricted to same-origin destinations, and logout failures now surface feedback. Legacy staff/member/account UI and contact-message account associations are absent.
- Full CI for the combined media + bilingual CMS implementation passed on code commit `3d7fcc26b49e997bcc93c65aeeb2687099f687ce`: 306 tests on Node.js 22/24, `npm run check`, and Docker image build. The complete CI matrix also passed on branch head `9c8ccdd666eab4aaa582278c17afe2b674a44987`; this plan update is documentation-only. The remaining Task 4 release gate is manual browser QA with real data; no merge or deployment has occurred.


### Browser and accessibility regression coverage

- Added a Chromium/Playwright CI job with isolated temporary data and a one-time owner account; the test process cleans up its temporary data and temporary axe asset.
- The browser suite renders 10 public routes at 320px, 768px, and 1440px; exercises mobile header search/menu; checks owner login, responsive CMS layout, keyboard tab navigation, English override save/SSR/search, and media upload/selection/reference deletion protection.
- axe identified a serious WCAG label-in-name mismatch on the language switch. The fix now composes the visible locale code with a localized visually-hidden explanation, allowing the generic client i18n translator to update the hidden text without overwriting the accessible name.
- Bumped the service-worker shell cache to v12 for the public i18n asset change.
- Last fully green standard CI before adding the browser job: commit `9b754c70983c1d042028dc46d684579d11e3e461`, 307 tests, Node.js 22/24, syntax checks, and Docker build.
- Current head `a5cff8bb60558d8653e0b02eb9b8d947fce9ec24` has no valid CI result yet: recent Actions runs created jobs with `runner_id=0`, zero steps, and no logs. Treat as infrastructure/runner unavailability, not a passing run or a verified code failure. Re-run when a runner is available.
- Still required: Lighthouse, manual screen-reader/visual review, real-content review, and a complete green CI run on the final PR head.

- Removed the shadowed static `public/sitemap.xml`; the dynamic locale-aware metadata route is the single sitemap source. Kept `sw-register.js` because it is still referenced by the legal and 404 shell documents.

### Owner login throttling audit

- A focused security review found that the per-account login limiter was checked but its email bucket was never incremented. The per-client limiter was active, but rotating source addresses could avoid the intended account-level threshold.
- Login now records a normalized account-key attempt before password verification, while retaining the existing synchronous per-client reservation and successful-login reset behavior.
- Added a regression test that rotates client addresses and confirms the third failed attempt for the same account is rejected.
- Verification is pending on the current branch head; the previous Actions attempts failed before runner assignment (runner_id=0) and therefore provide no test result.
