# Engineering roadmap

This document defines the quality gates for evolving the portfolio from a single-process starter into a maintainable production application. It is intentionally incremental: each phase must preserve existing user-visible behavior and ship with tests.

## Product quality principles

- A control is not complete until its success, failure, loading, empty, and disabled states work.
- Public content and private operational data must have separate access and retention rules.
- Every API input is validated at the boundary; output is encoded for its rendering context.
- Changes to persistent data must be atomic, recoverable, and covered by regression tests.
- Accessibility, responsive behavior, and performance are release criteria, not polish tasks.
- Production readiness must be demonstrated by automated checks and deployment evidence.

## Phases and acceptance criteria

### Phase 0 — Baseline and correctness (current)

- Extract domain validation from the HTTP server into a separately tested module.
- Fix known data-integrity defects before adding features.
- Establish repeatable syntax and unit/integration checks in CI.
- Document current runtime boundaries and operational assumptions.

**Exit criteria:** validation tests and existing server tests pass on supported Node.js LTS versions; no known data-loss regression remains in the message workflow.

### Phase 1 — Modular application boundaries

- Separate HTTP routing, domain rules, persistence adapters, and infrastructure concerns.
- Persist profile and site edits as one validated, atomic content snapshot rather than two independently written files.
- Use stable message IDs rather than positional indexes; provide filtered pagination and preserve legacy records during migration.
- Introduce dependency injection for storage and configuration so tests use isolated temporary data directories.
- Replace positional message identifiers with stable opaque IDs.
- Add repository-level concurrency control for message writes and content updates.

**Exit criteria:** domain and persistence modules can be tested without starting the HTTP server; integration tests do not share mutable repository data; admin message actions target stable IDs and pagination/filtering behavior is covered; combined profile/site updates survive restart as one consistent snapshot.

### Phase 2 — Persistence and content management

- Define versioned schemas and migrations for profile, site content, and messages.
- Add explicit content and message backup/restore flows with checksums, complete snapshot validation, dry-run previews, and concurrency guards.
- Add pagination, filtering, archive, and deletion policies for contact messages.
- Add optimistic concurrency/version checks to prevent silent overwrites in simultaneous admin sessions. (Initial revision preconditions are implemented for the admin CMS.)

**Exit criteria:** content and message backup/restore round-trips are tested; corrupt or unsupported snapshots are rejected; concurrent content or message updates cannot be silently overwritten during restore.

### Phase 3 — Authentication and security

- Store session token hashes instead of bearer tokens in the session file, with a startup migration for legacy plaintext entries.
- Move from a single shared password to configurable admin identity and password hashing.
- Hash session tokens at rest, rotate sessions after authentication, and add revocation.
- Add a persistent rate-limit strategy suitable for the selected deployment topology.
- Review CSRF, cookie, origin, proxy, security-header, and secret-management behavior.
- Add dependency, container, and static security checks.

**Exit criteria:** documented threat model and passing security regression tests; production refuses insecure defaults.

### Phase 4 — User experience and accessibility

- Establish reusable design tokens and shared page components.
- Add semantic navigation, keyboard interaction, focus management, reduced-motion support, and contrast checks.
- Validate all breakpoints and form states with browser-level tests.
- Add meaningful empty, loading, offline, and error experiences.

**Exit criteria:** critical journeys pass automated browser tests at mobile and desktop sizes and meet WCAG 2.2 AA targets where applicable.

### Phase 5 — Performance, SEO, and operations

- Add real-user performance budgets and automated Lighthouse checks.
- Add canonical metadata, structured data validation, sitemap and robots verification.
- Add structured logs with redaction, request correlation, and operational dashboards.
- Verify health/readiness behavior, graceful shutdown, backup procedures, and deployment rollback.

**Exit criteria:** documented performance budgets, reproducible deployment, and verified restore/rollback procedures.

## Release gates

A phase is not considered complete until its acceptance criteria are met, CI is green, the change has been reviewed, and its operational or user-facing behavior is documented. A successful build alone is not proof of production readiness.
