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
    const saved = await repository.saveSite(nextSite);
    assert.equal(saved.profile.name, "Updated profile");
    assert.equal(saved.site.settings.tagline, "Updated tagline");
    assert.equal(Object.hasOwn(saved.site, "profile"), false);

    const restarted = createRepository(directory);
    const afterRestart = await restarted.load();
    assert.equal(afterRestart.profile.name, "Updated profile");
    assert.equal(afterRestart.site.settings.tagline, "Updated tagline");
    const persisted = JSON.parse(await readFile(join(directory, "content-state.json"), "utf8"));
    assert.equal(persisted.profile.name, "Updated profile");
    assert.equal(persisted.site.settings.tagline, "Updated tagline");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("rejects invalid updates without changing the persisted content", async () => {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-content-invalid-"));
  try {
    const repository = createRepository(directory);
    const initial = await repository.load();
    await assert.rejects(repository.saveProfile({ name: "incomplete" }), /Invalid profile/);
    await assert.rejects(repository.saveSite({ settings: {} }), /Invalid site/);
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
