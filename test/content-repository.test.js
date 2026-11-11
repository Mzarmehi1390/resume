import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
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

test("imports legacy content and atomically persists the combined content state", async () => {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-content-"));
  try {
    const legacyProfile = { ...defaultProfile, name: "Legacy profile" };
    const legacySite = { ...defaultSite, settings: { ...defaultSite.settings, tagline: "Legacy tagline" } };
    await writeFile(join(directory, "profile.json"), JSON.stringify(legacyProfile));
    await writeFile(join(directory, "site.json"), JSON.stringify(legacySite));

    const repository = createRepository(directory);
    const loaded = await repository.load();
    assert.equal(loaded.profile.name, "Legacy profile");
    assert.equal(loaded.site.settings.tagline, "Legacy tagline");

    const nextProfile = { ...loaded.profile, name: "Updated profile" };
    const nextSite = {
      ...loaded.site,
      profile: nextProfile,
      settings: { ...loaded.site.settings, tagline: "Updated tagline" }
    };
    const saved = await repository.saveSite(nextSite, loaded.revision);
    assert.equal(saved.profile.name, "Updated profile");
    assert.equal(saved.revision, loaded.revision + 1);
    assert.equal(saved.site.settings.tagline, "Updated tagline");
    assert.equal(Object.hasOwn(saved.site, "profile"), false);

    const restarted = createRepository(directory);
    const afterRestart = await restarted.load();
    assert.equal(afterRestart.revision, saved.revision);
    assert.equal(afterRestart.profile.name, "Updated profile");
    assert.equal(afterRestart.site.settings.tagline, "Updated tagline");
    const persisted = JSON.parse(await readFile(join(directory, "content-state.json"), "utf8"));
    assert.equal(persisted.draft.profile.name, "Updated profile");
    assert.equal(persisted.draft.site.settings.tagline, "Updated tagline");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("rejects invalid updates without changing the persisted content", async () => {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-content-invalid-"));
  try {
    const repository = createRepository(directory);
    const initial = await repository.load();
    await assert.rejects(repository.saveProfile({ name: "incomplete" }, initial.revision), /Invalid profile/);
    await assert.rejects(repository.saveSite({ settings: {} }, initial.revision), /Invalid site/);
    assert.deepEqual(repository.get(), initial);
    const afterRestart = await createRepository(directory).load();
    assert.deepEqual(afterRestart, initial);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("fails closed when the canonical content state is malformed", async () => {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-content-corrupt-"));
  try {
    await writeFile(join(directory, "content-state.json"), JSON.stringify({ profile: { name: "broken" }, site: {} }));
    await assert.rejects(createRepository(directory).load(), /Persisted content state is invalid/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("rejects stale content writes and preserves the latest revision", async () => {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-content-revision-"));
  try {
    const repository = createRepository(directory);
    const initial = await repository.load();
    const firstUpdate = { ...initial.site, settings: { ...initial.site.settings, tagline: "First update" } };
    const secondUpdate = { ...initial.site, settings: { ...initial.site.settings, tagline: "Stale update" } };
    const saved = await repository.saveSite(firstUpdate, initial.revision);
    assert.equal(saved.revision, initial.revision + 1);
    await assert.rejects(
      repository.saveSite(secondUpdate, initial.revision),
      (error) => error.code === "REVISION_CONFLICT" && error.currentRevision === saved.revision
    );
    assert.equal(repository.get().site.settings.tagline, "First update");
    assert.equal(repository.get().revision, saved.revision);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("fails closed for unsupported future content schema versions", async () => {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-content-future-state-"));
  try {
    await writeFile(join(directory, "content-state.json"), JSON.stringify({ schemaVersion: 999, revision: 1, profile: defaultProfile, site: defaultSite }));
    const repository = createRepository(directory);
    await assert.rejects(repository.load(), /Persisted content state is invalid/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
test("migrates canonical snapshots created before revision tracking", async () => {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-content-old-state-"));
  try {
    await writeFile(join(directory, "content-state.json"), JSON.stringify({ profile: defaultProfile, site: defaultSite }));
    const repository = createRepository(directory);
    const loaded = await repository.load();
    assert.equal(loaded.revision, 1);
    const persisted = JSON.parse(await readFile(join(directory, "content-state.json"), "utf8"));
    assert.equal(persisted.revision, 1);
    assert.equal(persisted.schemaVersion, 2);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("keeps the canonical schema version during updates and serializes concurrent writes", async () => {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-content-concurrent-"));
  try {
    const repository = createRepository(directory);
    const initial = await repository.load();
    const first = { ...initial.site, settings: { ...initial.site.settings, tagline: "Concurrent winner A" } };
    const second = { ...initial.site, settings: { ...initial.site.settings, tagline: "Concurrent winner B" } };
    const results = await Promise.allSettled([
      repository.saveSite(first, initial.revision),
      repository.saveSite(second, initial.revision)
    ]);
    assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
    assert.equal(results.filter((result) => result.status === "rejected" && result.reason.code === "REVISION_CONFLICT").length, 1);

    const persisted = JSON.parse(await readFile(join(directory, "content-state.json"), "utf8"));
    assert.equal(persisted.schemaVersion, 2);
    assert.equal(persisted.revision, initial.revision + 1);
    const restarted = await createRepository(directory).load();
    assert.equal(restarted.schemaVersion, 2);
    assert.equal(restarted.revision, initial.revision + 1);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});


test("fails closed when legacy content exists but does not satisfy the schema", async () => {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-legacy-content-corrupt-"));
  try {
    await writeFile(join(directory, "profile.json"), JSON.stringify({ name: "Damaged legacy profile" }));
    await writeFile(join(directory, "site.json"), JSON.stringify(defaultSite));
    const repository = createRepository(directory);

    await assert.rejects(repository.load(), /Legacy content is invalid/);
    await assert.rejects(readFile(join(directory, "content-state.json"), "utf8"), { code: "ENOENT" });
    assert.equal(repository.get().profile.name, defaultProfile.name);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("uses defaults only when legacy files are absent", async () => {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-legacy-content-absent-"));
  try {
    const repository = createRepository(directory);
    const loaded = await repository.load();
    assert.deepEqual(loaded.profile, defaultProfile);
    assert.deepEqual(loaded.site, defaultSite);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
