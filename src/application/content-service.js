export function createContentService({ repository, initialContent }) {
  if (!repository || typeof repository.get !== "function" ||
      typeof repository.saveProfile !== "function" || typeof repository.saveSite !== "function") {
    throw new TypeError("A content repository is required");
  }
  if (!initialContent || !initialContent.profile || !initialContent.site) {
    throw new TypeError("Initial profile and site content are required");
  }

  let content = structuredClone(initialContent);

  return Object.freeze({
    getProfile: () => structuredClone(content.profile),
    getSite: () => structuredClone(content.site),
    getSnapshot: () => structuredClone(content),
    saveProfile: async (nextProfile, expectedRevision) => {
      const profile = await repository.saveProfile(nextProfile, expectedRevision);
      content = { ...content, profile, revision: content.revision + 1 };
      return structuredClone(profile);
    },
    saveSite: async (nextSite, expectedRevision) => {
      const saved = await repository.saveSite(nextSite, expectedRevision);
      content = structuredClone(saved);
      return structuredClone(content);
    }
  });
}
