# Changelog

## 1.1.0 — 2026-11-09

### Security and administration
- Added active admin-session listing with opaque, temporary public identifiers.
- Added selective session revocation and retained global logout.
- Added automatic cleanup of public identifiers when sessions expire, are revoked, or are evicted.
- Added audit events for successful login, failed credentials, and rate-limited login attempts without recording passwords or session tokens.
- Preserved session rollback when persistence fails.

### Reliability
- Expanded authentication and session-management integration tests.
- Documented deployment, session lifecycle, and audit behavior.
- Verified the project on Node.js 22 and Node.js 24 using the repository CI workflow.

### Release note
This version is prepared on the feature branch. It is not deployed and has not been merged into `main`.
