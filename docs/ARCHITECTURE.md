# Current architecture and target boundaries

## Current runtime

The application currently runs as a Node.js HTTP server with no runtime package dependencies. The server serves static files from `public/`, exposes public profile/site APIs, and provides authenticated admin APIs. Browser code is split across the public homepage, secondary pages, and the CMS.

Persistent data is file-backed under `data/`:
- `content-state.json`: canonical versioned snapshot for editable public content; `profile.json` and `site.json` are imported only as legacy bootstrap files when no snapshot exists.
- `messages.ndjson`: contact submissions.
- `sessions.json`: admin sessions.
- `application.ndjson` and `audit.ndjson`: operational and audit events.

The container expects `/app/data` to be mounted as a persistent writable volume. A single server process is the supported topology today; in-memory rate limits and session state are not a multi-replica solution.

## Current source boundaries

- `server.js`: dependency wiring, route dispatch, and static serving. Environment values are parsed once at startup through `src/config/server-config.js`.
- `src/http/server-lifecycle.js`: bounded HTTP server timeout configuration and idempotent graceful shutdown with cleanup, pending audit flush, and exit status handling.
- `src/http/static-file-handler.js`: isolated public-file delivery with traversal checks, branded 404 fallback, HEAD support, content types, and cache policies.
- `src/http/security-headers.js`: immutable shared response security policy, including production-only HSTS.
- `src/http/request-context.js`: request ID assignment, baseline header application, request metrics, and completion logging.
- `src/application/content-service.js`: owns the in-memory profile/site snapshot, coordinates repository writes with optimistic revisions, and refreshes after backup restoration.
- `src/application/rate-limit-service.js`: reusable in-memory sliding-window limiter with validated timestamps and keys, bounded client/event capacity, least-recently-used eviction, and explicit record, clear, prune, and query operations; login and contact traffic use separate instances. Login attempts are reserved synchronously before asynchronous body parsing, preventing concurrent requests from racing past the per-client threshold; malformed attempts count, and the history is cleared only after session persistence succeeds.
- `src/application/auth-service.js`: application boundary for session creation, opaque active-session listing, selective session revocation, single-session and all-session revocation, authentication checks, and expiry cleanup; serializes all session mutations and cleanup, accepts only URL-safe 32–256 character session tokens, rejects duplicate generated tokens, caps active admin sessions at 10 by evicting the oldest session, prunes expired records during login, and restores the complete prior session set when persistence fails.
- `src/application/message-service.js`: application boundary for message listing, status updates, contact submissions, and message-backup workflows; HTTP routes depend on this service rather than persistence adapters.
- `src/http/create-http-handler.js`: composition root for request context, ordered route dispatch, and static-file fallback; route and infrastructure dependencies are injected.
- `src/http/request-error-handler.js`: isolated unhandled-request error boundary; logs internal details, returns a generic JSON 500 before headers are sent, and safely destroys an already-started response.
- `src/http/routes/public-metadata-routes.js`: dynamic sitemap and crawler access policy generated from published content.
- `src/http/routes/system-routes.js`: health, storage/configuration readiness, and authenticated operational metrics endpoints.
- `src/http/routes/public-content-routes.js`: read-only public profile and site-content API endpoints.
- `src/http/routes/admin-auth-routes.js`: admin login/logout and active-session management endpoints with injected request validation, rate-limit service, cookie, and auth-service dependencies; successful logins, failed credentials, and rate-limited login attempts emit audit events without recording passwords or session tokens; production uses a `__Host-` prefixed secure session cookie with `HttpOnly`, `SameSite=Strict`, and root path attributes.
- `src/http/routes/admin-content-routes.js`: authenticated profile/site editing and content-backup endpoints with injected dependencies.
- `src/http/routes/admin-message-routes.js`: authenticated admin message listing/status, message backups, export, and statistics endpoints; dependencies are injected by the server.
- `src/http/routes/contact-routes.js`: public contact submission endpoint with injected validation, a dedicated rate-limit service, persistence, and logging dependencies.
- `src/http/http-utils.js`: reusable HTTP boundary helpers for JSON responses, bounded body parsing, request IDs, origin/content-type checks, cookies, client address resolution, XML escaping, and constant-time string comparison. Forwarded client addresses are trusted only when explicitly enabled; the configured trusted-hop count selects from the right side of a validated `X-Forwarded-For` chain.
- Request-body parsing enforces a UTF-8 byte limit (not a character-count limit), rejects malformed declared lengths and invalid UTF-8, and Origin checks reject credential-bearing or path/query-bearing URLs.
- `src/config/server-config.js`: immutable startup configuration, environment parsing, and validation for the listening port and public site URL.
- `src/domain/validation.js`: content invariants and safe-link validation.
- `src/infrastructure/logging/file-audit-log.js`: serialized NDJSON audit events with validated actions, timestamps and bounded metadata; configurable byte-size rotation and backup retention; isolated write-failure reporting; and a flush operation for graceful shutdown.
- `src/infrastructure/security/session-tokens.js`: SHA-256 session-token key derivation.
- `src/infrastructure/security/session-policy.js`: shared eight-hour session lifetime, used by both server-side expiry checks and the browser cookie's `Max-Age`.
- `src/infrastructure/security/file-session-store.js`: file-backed session loading, transactional validation before mutating the in-memory store, legacy plaintext-token migration, duplicate-hash and oversized-store rejection, fail-closed handling of corrupt files, hashed-token persistence with restrictive permissions, strict configuration and timestamp validation, a 10,000-session write limit, persisted-record validation, expiry pruning, and token-lifetime validation. The HTTP server supplies filesystem operations and schedules periodic cleanup.
- `src/infrastructure/persistence/file-content-repository.js`: validated profile/site state with one atomic, schema-versioned canonical snapshot and monotonically increasing revisions; admin writes require the revision they read, serialized concurrent writes reject stale revisions, and legacy JSON files are imported on first startup; invalid existing legacy files fail closed rather than being silently replaced with defaults.
- `src/infrastructure/persistence/file-content-backup.js`: immutable, SHA-256-checksummed content snapshots, integrity listing, dry-run restore previews, and revision-guarded restore.
- `src/infrastructure/persistence/file-message-repository.js`: serialized NDJSON message storage, legacy-ID migration, stable message IDs, immutable append snapshots, append-time field validation, duplicate-ID rejection, bounded filtered pagination and recent-index updates, atomic status updates, and checksum-guarded full replacement; concurrent restores re-check the checksum inside the serialized write queue.
- `src/infrastructure/persistence/file-message-backup.js`: checksummed message-only snapshots, integrity listing, dry-run previews, and conflict-safe restore guarded by a fingerprint of the current message set.
- `src/views/render.js`: shared server-rendered public header, navigation, footer, homepage previews, dedicated content pages, and inline SVG icon primitives.
- `src/http/routes/public-page-routes.js`: injects the shared shell, page content, metadata, saved theme, and pre-paint bootstrap across public routes.
- `public/site-ui.js`: single client module for theme persistence, accessible responsive navigation, and keyboard-operable inline header search, reused by homepage and secondary pages.
- `public/theme-init.js`: synchronous head bootstrap that applies cookie/localStorage theme before stylesheets and updates browser theme color.
- `public/app.js`: homepage-only contact/search enhancements; `public/page.js`: secondary-page enhancements.
- `public/admin.js`: CMS interactions.
- `test/`: server integration and domain validation tests.

## Target structure

```text
src/
  domain/
    validation.js
    entities/
    policies/
  application/
    profile-service.js
    content-service.js
    message-service.js
  infrastructure/
    config/
    persistence/
    logging/
    security/
  http/
    routes/
    middleware/
    server.js
public/
  assets/
  scripts/
  styles/
test/
  unit/
  integration/
  browser/
docs/
```

The target structure is a direction, not a claim that every module already exists. Migration should happen one boundary at a time, keeping public API contracts stable until replacement behavior is covered by tests.

## Design constraints

1. Domain modules must not import HTTP, filesystem, or browser APIs.
2. Application services coordinate use cases and depend on repository interfaces.
3. Infrastructure owns filesystem/database, environment, logging, and security adapters.
4. HTTP handlers translate requests/responses and delegate business rules.
5. Browser modules must not duplicate server-side validation as the source of truth.
6. Persistent writes need atomicity and explicit concurrency semantics.
7. Tests must use isolated data stores and must never depend on a developer's real content.

## v1.2 additions

- `src/domain/roles.js`: legacy role parsing remains for safe import, while runtime CMS authorization accepts only an active `admin` owner.
- `src/domain/identity.js`: e-mail normalization/validation shared by config, persistence, and services.
- `src/infrastructure/security/passwords.js`: scrypt hashing, verification, password policy, and rehash detection.
- `src/infrastructure/persistence/file-user-repository.js`: atomic, revisioned identity store with unique e-mails and fail-closed loading.\n- `src/infrastructure/persistence/single-owner-migration.js`: deterministic owner selection, verified private backup, atomic pruning of legacy identities, and fail-closed ambiguity handling.
- `src/application/user-service.js`: owner credential verification, safe identity projection, and current-password-verified password change with session revocation before hash persistence.
- `src/application/auth-service.js` (v2): owner-aware sessions, role snapshots, per-user revocation, and legacy numeric-session compatibility.
- `src/application/notification-service.js` + `file-notification-repository.js`: owner-only inbox and contact-message delivery to the configured owner with bounded retention.
- `src/application/search-service.js`: locale-aware normalized in-memory search with partial multi-term relevance, stable content anchors, type filters, and pagination. The owner CMS edits `profile.i18n.en` and `site.i18n.en` through one revision-guarded, domain-validated save.
- `src/infrastructure/storage/file-upload-store.js`: owner-tagged image storage, metadata, bounded capacity, and safe deletion behind a content-reference guard.
- `src/i18n/messages.js`: FA/EN UI catalogue, locale metadata, `/en` path helpers, and translators; `src/application/content-localization.js` merges `site.i18n`/`profile.i18n` over canonical content.
- `src/http/routes/`: owner-only `admin-auth-routes`, `notification-routes`, `upload-routes`, `public-search-routes`, `public-page-routes` (server-rendered metadata + hreflang), `public-module-routes` (shared browser i18n module).
- `src/http/content-encoding.js`: ETag, conditional GET, and gzip policy used by the page and static handlers.
- Auth/session data flows through `session-cookie.js`; authorization is capability-based via injected `authorize(req, capability)` rather than a boolean admin flag.
