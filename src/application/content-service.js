export function createContentService({ repository, initialContent }) {
  if (!repository || typeof repository.get !== "function"
      || typeof repository.saveProfile !== "function" || typeof repository.saveSite !== "function") {
    throw new TypeError("A content repository is required");
  }
  if (!initialContent || !initialContent.profile || !initialContent.site) {
    throw new TypeError("Initial profile and site content are required");
  }

  let state = structuredClone(initialContent);
  const published = () => repository.getPublished?.() || state.published || state;
  const draft = () => repository.getDraft?.() || state.draft || state;
  const snapshot = (source) => ({
    schemaVersion: state.schemaVersion || 1,
    revision: source.revision ?? state.revision ?? 1,
    profile: structuredClone(source.profile),
    site: structuredClone(source.site)
  });

  return Object.freeze({
    getProfile: () => structuredClone(published().profile),
    getSite: () => structuredClone(published().site),
    getDraftProfile: () => structuredClone(draft().profile),
    getDraftSite: () => structuredClone(draft().site),
    getDraftSnapshot: () => snapshot(draft()),
    getPublishedSnapshot: () => snapshot(published()),
    getSnapshot: () => snapshot(published()),
    refresh: () => {
      state = structuredClone(repository.get());
      return structuredClone(state);
    },
    saveProfile: async (nextProfile, expectedRevision) => {
      await repository.saveProfile(nextProfile, expectedRevision);
      state = structuredClone(repository.get());
      return structuredClone(draft().profile);
    },
    saveSite: async (nextSite, expectedRevision) => {
      const saved = await repository.saveSite(nextSite, expectedRevision);
      state = structuredClone(saved || repository.get());
      return structuredClone(state);
    },
    publish: async (expectedDraftRevision, actorId) => {
      const saved = await repository.publish(expectedDraftRevision, actorId);
      state = structuredClone(saved || repository.get());
      return structuredClone(state);
    },
    listRevisions: () => repository.listRevisions(),
    restoreRevision: async (revisionId, expectedDraftRevision) => {
      const saved = await repository.restoreRevision(revisionId, expectedDraftRevision);
      state = structuredClone(saved || repository.get());
      return structuredClone(state);
    }
  });
}
