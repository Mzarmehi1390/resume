import test from "node:test";
import assert from "node:assert/strict";
import { createContentService } from "../src/application/content-service.js";

function fixture() {
  let persisted = { revision: 1, profile: { name: "Initial" }, site: { title: "Portfolio" } };
  const repository = {
    get: () => structuredClone(persisted),
    async saveProfile(profile, expectedRevision) {
      if (expectedRevision !== persisted.revision) throw Object.assign(new Error("conflict"), { code: "REVISION_CONFLICT" });
      persisted = { ...persisted, profile: structuredClone(profile), revision: persisted.revision + 1 };
      return structuredClone(profile);
    },
    async saveSite(site, expectedRevision) {
      if (expectedRevision !== persisted.revision) throw Object.assign(new Error("conflict"), { code: "REVISION_CONFLICT" });
      const { profile, ...siteContent } = site;
      persisted = {
        revision: persisted.revision + 1,
        profile: profile ? structuredClone(profile) : persisted.profile,
        site: structuredClone(siteContent)
      };
      return structuredClone(persisted);
    }
  };
  const service = createContentService({ repository, initialContent: persisted });
  return { service, repository };
}

test("returns defensive copies of current profile and site", () => {
  const { service } = fixture();
  const profile = service.getProfile();
  profile.name = "mutated";
  assert.equal(service.getProfile().name, "Initial");
  assert.equal(service.getSite().title, "Portfolio");
});

test("updates profile state only after repository persistence succeeds", async () => {
  const { service } = fixture();
  await service.saveProfile({ name: "Updated" }, 1);
  assert.equal(service.getProfile().name, "Updated");
  assert.equal(service.getSnapshot().revision, 2);
});

test("updates profile and site together from a site snapshot", async () => {
  const { service } = fixture();
  const saved = await service.saveSite({ title: "New title", profile: { name: "New name" } }, 1);
  assert.equal(saved.site.title, "New title");
  assert.equal(saved.profile.name, "New name");
  assert.equal(saved.revision, 2);
});

test("preserves cached state when optimistic concurrency rejects a write", async () => {
  const { service } = fixture();
  await assert.rejects(service.saveProfile({ name: "Stale" }, 0), (error) => error.code === "REVISION_CONFLICT");
  assert.equal(service.getProfile().name, "Initial");
  assert.equal(service.getSnapshot().revision, 1);
});

test("validates service dependencies", () => {
  assert.throws(() => createContentService({}), /repository/);
  assert.throws(() => createContentService({ repository: {}, initialContent: {} }), /repository/);
});
