import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defaultProfile, defaultSite } from "../src/config/default-content.js";
import { createFileContentRepository } from "../src/infrastructure/persistence/file-content-repository.js";

function createRepository(directory) {
  return createFileContentRepository({
    stateFile: join(directory, "content-state.json"),
    profileFile: join(directory, "profile.json"),
    siteFile: join(directory, "site.json"),
    defaultProfile,
    defaultSite
  });
}

test("migrates the live v1 document into isolated draft and published snapshots", async () => {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-content-lifecycle-"));
  try {
    const repository = createRepository(directory);
    const migrated = await repository.load();
    assert.equal(migrated.schemaVersion, 2);
    assert.deepEqual(migrated.draft, { profile: defaultProfile, site: defaultSite });
    assert.deepEqual(migrated.published, { profile: defaultProfile, site: defaultSite });
    const stored = JSON.parse(await readFile(join(directory, "content-state.json"), "utf8"));
    assert.equal(stored.schemaVersion, 2);
    assert.deepEqual(stored.draft, stored.published);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("draft edits stay private until an expected-revision publish", async () => {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-content-publish-"));
  try {
    const repository = createRepository(directory);
    const initial = await repository.load();
    const nextDraft = {
      profile: initial.draft.profile,
      site: { ...initial.draft.site, settings: { ...initial.draft.site.settings, tagline: "Draft only" } }
    };
    const saved = await repository.saveDraft(nextDraft, initial.draftRevision);
    assert.equal(saved.draft.site.settings.tagline, "Draft only");
    assert.equal(repository.getPublished().site.settings.tagline, initial.published.site.settings.tagline);
    assert.equal(repository.getDraft().site.settings.tagline, "Draft only");

    const published = await repository.publish(saved.draftRevision, "admin-1");
    assert.equal(published.published.site.settings.tagline, "Draft only");
    assert.equal(published.publishedRevision, published.revision);

    const restarted = await createRepository(directory).load();
    assert.equal(restarted.published.site.settings.tagline, "Draft only");
    assert.equal(restarted.draft.site.settings.tagline, "Draft only");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("restores a published revision to draft without changing the live snapshot", async () => {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-content-history-"));
  try {
    const repository = createRepository(directory);
    const initial = await repository.load();
    const changed = await repository.saveDraft({
      profile: initial.draft.profile,
      site: { ...initial.draft.site, settings: { ...initial.draft.site.settings, tagline: "Version two" } }
    }, initial.draftRevision);
    const published = await repository.publish(changed.draftRevision, "admin-1");
    const revisions = repository.listRevisions();
    assert.equal(revisions.length, 2);
    const restored = await repository.restoreRevision(revisions[0].id, published.draftRevision);
    assert.equal(restored.draft.site.settings.tagline, initial.published.site.settings.tagline);
    assert.equal(restored.published.site.settings.tagline, "Version two");
    await assert.rejects(
      repository.publish(changed.draftRevision, "admin-1"),
      (error) => error.code === "REVISION_CONFLICT"
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
