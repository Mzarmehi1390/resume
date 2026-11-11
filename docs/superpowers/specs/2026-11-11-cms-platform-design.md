# Visual CMS and Publishing Platform Design

## Intent
Build a site-specific first-party CMS for editing content, pages, layout, design tokens, localization, revisions, previews, and releases. A publish must synchronize server-rendered pages, APIs, search, SEO metadata, and sitemap from one source.

## Current state
The dependency-light Node.js application already has validated canonical profile/site data, optimistic revisions, admin roles, SSR, APIs, search, and sitemap. Collections now have structured repeater controls. Changes still publish immediately, pages use hard-coded templates, and there is no visual canvas, draft boundary, preview, layout editor, or custom extension runtime.

## Goals
- Visual block editor with pointer and keyboard reorder, add/edit/duplicate/delete, responsive preview, and reusable sections.
- Editable site layout, navigation/footer, semantic design tokens, SEO, and Persian/English fields.
- Autosaved drafts, preview, revision history, publish, schedule metadata, rollback, and optimistic concurrency.
- Public consumers read only published content. Draft preview is authorized, no-store, and noindex.
- Support versioned front-end custom elements written in code, isolated from the server and host page.
- Prove draft isolation and post-publish propagation across all public surfaces.
- Preserve atomic persistence, validation, role capabilities, accessibility, and safe rendering.

## Scope boundary
This is a site-specific visual CMS, not the WordPress plugin marketplace, PHP runtime, e-commerce platform, or arbitrary server plugin system. Custom code can define front-end elements using a constrained contract; backend server capabilities remain reviewed application code.

## Architecture
- Migrate the current canonical document to schema version 2 with draft and published snapshots. On migration, both start as the existing live content.
- Admin writes only draft. Publish validates the full snapshot, checks expected revision, atomically promotes it, stores an immutable revision, and audits the actor. Public APIs, SSR, search, metadata, and sitemap read only published.
- Preview is session-authenticated and no-store; no token is embedded in the URL. It is excluded from robots, canonical, sitemap, caches, and analytics.
- Pages use versioned JSON block trees and an allowlisted render registry. Existing templates remain fallback until page composition is explicitly published. Rich text is structured data, never raw HTML.
- Theme and layout use validated semantic CSS variables, never arbitrary CSS selectors or URL-bearing values.
- Custom element records contain name, version, input schema, code, and scoped CSS. Execute only inside an opaque-origin iframe with sandbox allow-scripts (without allow-same-origin), restrictive CSP, no network/connect/storage/forms/top navigation, bounded worker execution and output, and a validated JSON messaging protocol. Never execute CMS code in Node. Unknown versions fail closed.
- Keep Node.js 20.11+ and avoid runtime dependencies unless a measured requirement justifies them.

## Acceptance criteria
1. Existing v1 content migrates without loss and remains publicly unchanged.
2. Draft saves never alter anonymous pages, APIs, search, SEO, or sitemap.
3. Authorized preview sees the draft; anonymous and expired sessions cannot.
4. Publish is revision-checked, atomic, audited, and synchronizes all public surfaces.
5. History preview and confirmed rollback work.
6. Visual editor supports create/edit/reorder/duplicate/delete and keyboard access.
7. Global style/layout and bilingual content edits are validated and reflected consistently.
8. Custom code is versioned, sandboxed, bounded, and has no server, network, storage, or host DOM capability.
9. Stale changes conflict; invalid URLs, blocks, schemas, code sizes, messages, and oversized input never publish.
10. Automated acceptance tests cover migration, draft isolation, preview auth, publish propagation, history, rollback, and sandbox contracts.

## Release gates
Owner-approved truthful content, production secrets, persistent storage/backups, configured domain/email, and staging visual/security/mobile smoke tests are required before claiming public readiness.
