# Modular CMS Platform Design

## Intent
Turn the existing portfolio CMS into a reliable, structured publishing system. A content edit must be made once and then appear consistently in server-rendered pages, public APIs, search, localized pages, metadata, and sitemap.

## Current state
The application already stores a canonical profile/site snapshot in `content-state.json`, validates writes, increments a revision, rejects stale edits, and exposes the same content service to server rendering and public APIs. Search and sitemap also read the current service. The admin UI still asks editors to modify JSON textareas for projects, experience, posts, and navigation; it does not provide a complete locale editor or a draft/preview/publish workflow.

## Goals
- Keep one canonical, versioned content store. Do not duplicate content in templates or generate executable source code when an editor changes content.
- Provide structured, accessible CMS controls for the content already supported by the domain model.
- Make Persian/English overrides editable and keep fallback behavior explicit.
- Add draft preview and publish boundaries so unfinished content is not exposed publicly.
- Support reusable page sections through a finite, validated block catalog; render only known block types and escaped data.
- Preserve optimistic concurrency, authorization capabilities, atomic persistence, and rollback.
- Prove cross-surface synchronization through integration tests.

## Non-goals
- Arbitrary JavaScript, raw HTML, PHP, plugins, or editor-authored executable code.
- A multi-tenant SaaS or multi-replica deployment in the file-store architecture.
- Publishing personal biography, credentials, images, or testimonials that have not been supplied and approved by the owner.
- Claiming production readiness without staging, real secrets, domain, and owner content.

## Architecture decisions
- `content-state.json` remains the canonical persistence boundary until a separate database migration is justified.
- The CMS submits typed JSON documents to the existing admin API; domain validation is the server-side authority.
- Public consumers read a published read model from the content service. Preview uses an authenticated, no-store path and never changes public APIs or cache state.
- Page composition uses an allowlisted block schema (for example: hero, project grid, rich text, timeline, testimonials, contact CTA). Rich text is a constrained document model, not raw HTML.
- Each content change is revisioned and auditable. Publish is atomic; failed validation or stale revisions leave the published snapshot unchanged.
- The implementation remains dependency-free and supports Node.js 20.11 or newer.

## Acceptance criteria
1. One successful edit updates the public API, server-rendered page, search result, canonical metadata, and sitemap consistently.
2. Invalid URLs, unknown block types, oversized fields, and malformed translations are rejected before publication.
3. Draft edits are visible to authorized preview only; anonymous visitors continue seeing the last published revision.
4. A stale editor receives a conflict and cannot overwrite a newer revision.
5. Every published revision can be restored through an authenticated, preview-first rollback flow.
6. Collection editing supports add, edit, remove, reorder, and clear validation feedback without requiring raw JSON.
7. English overrides can be edited without erasing Persian canonical content; missing fields follow the documented fallback rules.
8. No CMS operation writes source files or executes editor-provided content.

## Release gates outside code
- Replace sample portfolio content with owner-approved material.
- Configure hosting secrets, a verified email sender if desired, and persistent private storage.
- Run staging smoke, browser accessibility, and performance checks on the real deployment configuration.
