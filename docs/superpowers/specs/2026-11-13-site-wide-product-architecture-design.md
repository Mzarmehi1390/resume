# Site-wide Product and Architecture Redesign

**Status:** Proposed for owner review  
**Date:** 2026-11-13  
**Target branch:** `design/modern-editorial-overhaul`  
**Pull request:** #3 (Draft; must remain unmerged until explicit approval)

## Intent

Turn the existing bilingual portfolio and CMS into one coherent product. Public visitors should be able to understand the owner's work, navigate and search published content, and contact the owner. The owner should have one private, dependable control panel for maintaining the site. Public accounts and collaborator management are out of scope.

This is a deep, incremental redesign of the existing Node.js SSR application, not a cosmetic patch and not a rewrite for its own sake.

## Goals

1. Establish a single-owner administration model with no public registration, member login, public profile/account area, or collaborator accounts.
2. Preserve secure owner authentication, session inspection/revocation, logout, content editing, messages, uploads, backups, and site settings where they remain useful.
3. Make all public pages share a coherent visual system, navigation, search, language/theme behavior, responsive layout, feedback states, and semantic/accessibility conventions.
4. Make each CMS area a complete vertical slice: UI, route, application service, domain validation, persistence, permissions, errors, audit behavior, and tests agree.
5. Clarify and enforce boundaries between HTTP routing, application use-cases, domain rules, and infrastructure adapters.
6. Preserve existing content and safely handle migration from legacy multi-user records without silently deleting data.
7. Improve diagnostics and admin-login recovery without adding password bypasses, insecure default credentials, or hidden recovery endpoints.
8. Keep the runtime dependency-free unless a separately reviewed technical need justifies a dependency.

## Non-goals

- Replacing Node.js, SSR, or the current persistence strategy merely to follow a trend.
- Rewriting all modules at once.
- Adding public user accounts, teams, roles, or social/community features.
- Changing canonical content formats or deleting stored content without an explicit migration and backup.
- Claiming zero defects or treating CI as a substitute for browser, assistive-technology, or deployment verification.

## User-approved decisions

- Use the existing architecture as the base and improve it in controlled, testable stages.
- Single-owner CMS: exactly one owner identity is authorized for administrative actions; no private collaborator/editor account creation.
- Remove public account registration/login and the visitor account area.
- Replace header navigation to a dedicated search page with an accessible inline search panel/dropdown.
- Make hero and page spacing content-driven and consistent across ordinary browser and fullscreen viewport states.
- Audit the whole site, including areas beyond the currently reported defects.
- Work only on the existing feature branch and keep PR #3 Draft; do not merge or deploy without explicit owner approval.

## Approaches considered

1. **Incremental vertical-slice redesign (selected):** retain SSR, native browser APIs, current Node.js runtime, domain/application/infrastructure layering, and file-backed persistence; define and test each module boundary while improving one complete feature area at a time. This minimizes migration risk and preserves working behavior.
2. **Full rewrite:** rejected because it would multiply data migration and regression risk without evidence that the current architecture is beyond repair.
3. **Framework/platform migration:** rejected for now because no demonstrated requirement outweighs the added dependencies, operational complexity, and migration cost.

## Current architecture observations

- The repository already separates `src/domain`, `src/application`, `src/http/routes`, `src/infrastructure`, and `src/views`, and uses Node native modules with no declared runtime dependencies.
- `server.js` currently composes most repositories, services, security, routing, scheduled retention, and runtime concerns in one composition root. This needs a boundary review; extraction should be incremental and only where it reduces coupling.
- Public account routes in `src/http/routes/auth-routes.js` cover registration, member login, profile, password, and self-session behavior. A separate admin auth route already exists at `src/http/routes/admin-auth-routes.js`.
- `src/http/routes/admin-user-routes.js`, user repository/service, role/capability checks, user management UI, and notification recipient logic support multi-user staff behavior and need a deliberate single-owner simplification.
- Bootstrap currently creates an admin only when the user repository is empty. An existing non-admin user can therefore block first-admin bootstrap. The environment password is a bootstrap input, not an automatic reset of an existing password hash. Production data state is unavailable from this repository review, so the deployed login failure cause is not yet established.
- `ALLOW_REGISTRATION` currently defaults to enabled in `src/config/server-config.js` and the example environment file documents public registration.
- Public header rendering in `src/views/render.js` currently links search to `/search.html`; search service scans projects, posts, services, experience, and stats and requires all query terms to match.
- Prior work on this branch has already improved shared SSR header/footer, navigation, themes, responsive behavior, structured CMS repeaters, tab semantics, and top-edge layout. Existing tests and the prior audit plan should be retained and expanded rather than discarded.

## Target architecture and product behavior

### 1. Owner identity and authentication

- Model one owner principal, not a general-purpose user directory.
- Only that principal may access owner-only routes and CMS operations.
- Remove public registration/member authentication endpoints and public account page/assets after confirming no remaining consumer depends on them.
- Remove collaborator CRUD and staff-role concepts from CMS UI and APIs. Keep explicit authorization at every private route; do not rely on hiding controls in the browser.
- Preserve secure password hashing, rate limits, Origin/CSRF protections, secure cookie policy, session persistence, session expiry, logout, session revocation, audit logging, and safe error messages.
- Replace the empty-user-repository bootstrap coupling with an explicit, safe owner provisioning/recovery flow. It must never create a known default password or permit unauthenticated password reset. The exact recovery mechanism must be designed against current storage and deployment constraints before implementation.
- Provide an owner-only password change flow and ensure changing credentials revokes stale sessions.
- Do not log credentials, session tokens, or sensitive form bodies.

### 2. Public site experience

- Use shared design tokens and shared page primitives for typography, spacing, content width, surfaces, borders, focus states, buttons, cards, form controls, and status messages.
- Preserve correct Persian RTL and English LTR behavior, including directional icons and keyboard navigation.
- Keep a consistent full-width header with content-aligned inner layout; responsive navigation must work with keyboard and touch.
- Header search opens a compact inline panel, supports keyboard navigation, Escape dismissal, sensible focus behavior, loading/empty/error states, and results limited to published content. It must not navigate to a dedicated search route on activation.
- Search matching should be tolerant and ranked; tests must define behavior for partial terms, Persian/Arabic character normalization, ZWNJ, mixed language, empty queries, and no results. Search result links must be locale-aware and safe.
- Hero and page top spacing must be driven by content and shared layout tokens, not fullscreen-dependent minimum heights.
- All public pages (home, about, work/projects, journal/listing, post detail, contact, legal/privacy, 404, and any other registered page) must use consistent shells, metadata, navigation, footer, theme, language, responsive, loading, empty, and error conventions.
- Do not render fictional portfolio facts as real content. Preserve intentional setup/empty states.

### 3. CMS vertical slices

Review every existing CMS area and keep only owner-relevant capabilities:
- Overview/metrics
- Profile and biography
- Projects/work
- Experience and education (if present in the schema)
- Posts/journal
- Testimonials, statistics, services, and social links where supported by the domain schema
- Navigation and site settings
- Media uploads and storage usage
- Contact inbox/messages
- Content/message backups and restore workflows
- Owner sessions and logout

For each area, document its data contract and implement the full path from UI to route to application use-case to validation/persistence, with consistent success/error/empty/loading feedback and tests. Remove a panel only after proving its data is unused or intentionally out of scope.

### 4. Backend boundaries and reliability

- Keep route handlers thin: parse transport input, enforce request-level protections, invoke an application use-case, and map typed outcomes to HTTP responses.
- Application services own orchestration and business use-cases; domain modules own invariants and validation; infrastructure owns file I/O, hashing, sessions, backups, and logging.
- Avoid a broad rewrite of `server.js`; extract composition modules only when tests demonstrate clearer ownership and no behavior regression.
- Define consistent API response/error conventions and validate all untrusted inputs server-side.
- Review atomic writes, concurrent updates, backup/restore integrity, startup failures, file permissions, retention, and readiness checks.
- Preserve published-content filtering and prevent private CMS data from leaking through public APIs, search, SSR, logs, or caches.

### 5. Security

- Threat-model owner authentication, session fixation/theft, CSRF/Origin, brute-force attempts, privilege escalation, path traversal, XSS, unsafe external URLs, upload type/size/storage exhaustion, backup disclosure, and sensitive logging.
- Keep secure cookie flags, CSP/security headers, rate limits, request-size limits, upload validation, path containment, and private cache controls.
- Validate permission boundaries on the server for every private route, including direct requests that bypass the UI.
- Keep dependency/audit and static checks in CI; add regression tests for every security-sensitive change.
- Do not expose deployment secrets or request them in chat. Never add a password bypass or publicly accessible recovery secret.

## Workstream decomposition

This is a multi-subsystem program and must be delivered as separately reviewable vertical-slice plans, in this order:

1. **Single-owner identity and login reliability:** map all auth/user/role/session dependencies; define migration from existing `users.json`; design bootstrap and owner recovery; add tests first; then remove public auth and collaborator features safely.
2. **Public shell, design system, and navigation/search:** shared tokens and components, all public routes, inline search, viewport/layout, localization, theme, responsive and accessibility behavior.
3. **CMS vertical-slice audit:** review every panel and complete UI/API/service/domain/storage behavior for each retained capability.
4. **Backend architecture and data reliability:** reduce composition-root responsibility, standardize API contracts, audit persistence/backup/restore/retention and failure behavior.
5. **Cross-cutting security and quality:** threat model, route matrix, regression/security tests, observability, CI, dependency checks, and release readiness.
6. **Real-world verification:** browser QA at 320/375/768/1024/1440 CSS px and relevant intermediate widths; Persian/English; light/dark; keyboard-only; screen-reader; axe; Lighthouse; staging login/session, upload, backup/restore, and persistence checks.

Each workstream gets its own implementation plan and acceptance criteria. Do not attempt to implement all workstreams in a single large commit.

## Data migration and compatibility

- Before changing user persistence, inspect the actual schema and migration behavior in code and tests. Do not assume production data matches fixtures.
- Provide a deterministic migration that preserves the existing administrator account and its password hash where safe, rejects ambiguous or unsafe states, and creates a backup before mutation.
- If legacy records contain multiple staff/member accounts, do not silently delete them. Preserve a backup, migrate only the verified owner record, and report the disposition of other records without exposing private data.
- If owner identity cannot be identified unambiguously, stop startup with a clear operator-facing remediation message rather than granting access to an arbitrary account.
- Keep content JSON/snapshot formats stable unless a separately versioned migration is necessary.

## Acceptance criteria

- No public registration, member login, account/profile/password/session page, or member auth API remains reachable.
- Exactly one owner principal can authenticate and access all CMS routes; all unauthenticated and invalid sessions are denied.
- Existing owner credentials can be preserved or securely reset through the approved recovery path; a stale or ambiguous user store never causes an insecure fallback.
- All retained CMS areas pass UI-to-storage integration tests and permission tests.
- All public pages share consistent layout, localization, theme, navigation, responsive, and feedback behavior.
- Inline search is functional, ranked, accessible, locale-aware, and does not navigate to a search page.
- Public search and content routes expose published data only.
- Existing content, messages, uploads, backups, and canonical snapshots survive migration.
- `npm run check`, full tests, security checks, and Docker build pass on supported Node versions.
- Browser/accessibility/performance/staging checks are reported individually with evidence; unrun checks remain explicitly outstanding.
- PR #3 remains Draft and unmerged until the owner explicitly authorizes merge.

## Open implementation decisions owned by the builder

- The exact owner credential storage model and recovery procedure, selected only after inspecting user/session repositories, deployment assumptions, and existing migration tests.
- Which current CMS panels are genuinely used and therefore retained, based on complete route/UI/schema inventory.
- Whether any route/API compatibility shims are needed during migration; default is to remove obsolete public account endpoints rather than leave dead endpoints enabled.
- The smallest safe module extractions from `server.js`, based on dependency direction and tests rather than aesthetic preference.
