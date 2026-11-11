# CMS Synchronization Contract Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prove that one authenticated CMS edit propagates to every public surface that consumes that content.

**Architecture:** Preserve the existing `content-state.json` and `content-service` as the canonical source. Extend the live-server integration suite to edit one Persian/English article and assert that the public API, SSR, search, article route, and sitemap all observe the same revision without a second copy.

**Tech Stack:** Node.js built-in test runner, existing HTTP server, file-backed content repository, no additional dependencies.

**Spec:** `docs/superpowers/specs/2026-11-11-cms-platform-design.md`

## Global Constraints

- The CMS persists typed JSON content; it does not write executable source files.
- Public page rendering, APIs, search, and sitemap continue reading through the content service.
- Writes retain origin checks, schema validation, revision checks, and atomic repository persistence.
- Test on Node.js 22 and 24 using the existing GitHub Actions workflow.

## Review Focus

- A valid new post is visible immediately to anonymous visitors at the post route and journal.
- English overrides remain coherent with the canonical Persian post and do not overwrite Persian source content.
- Search and sitemap do not retain stale content after an admin write.
- Unsafe post content is escaped in rendered HTML.
- A stale editor still receives a conflict and cannot roll back the synchronization update.

---

### Task 1: Cross-surface CMS synchronization integration test

**Files:**
- Modify: `test/server.test.js`

**Interfaces:**
- Consumes: `PUT /api/admin/site` with the current revision, `GET /api/site`, `GET /api/search`, public SSR routes, and the dynamic sitemap.
- Produces: a regression contract proving all public consumers read the newly committed content snapshot.

- [ ] **Step 1: Extend the existing live-server CMS update test** to append a uniquely named Persian article and matching English override while updating the tagline.
- [ ] **Step 2: Assert propagation** through `GET /api/site`, Persian and English article pages, journal SSR, and both sitemap URLs.
- [ ] **Step 3: Add a failing search contract** proving English queries find the English override and Persian queries find only the canonical Persian text.
- [ ] **Step 4: Implement locale-aware search** by localizing the current content snapshot in the search service and forwarding `lang` from both the API route and search page.
- [ ] **Step 5: Assert safe rendering** by including HTML-like input in the article body and verifying it appears escaped in the rendered page.
- [ ] **Step 6: Run repository CI**; expect syntax checks, all tests on Node.js 22 and 24, dependency audit, and Docker build to pass.
- [ ] **Step 7: Commit** the regression contract on the current feature branch.

