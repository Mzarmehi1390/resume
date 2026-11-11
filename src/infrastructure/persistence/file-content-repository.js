import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";
import { validProfile, validSite } from "../../domain/validation.js";

const HISTORY_LIMIT = 50;

export function createFileContentRepository({ stateFile, profileFile, siteFile, defaultProfile, defaultSite }) {
  for (const [key, value] of Object.entries({ stateFile, profileFile, siteFile })) {
    if (typeof value !== "string" || !value) throw new TypeError(`${key} is required`);
  }
  if (!validProfile(defaultProfile) || !validSite(defaultSite)) {
    throw new TypeError("Default content does not satisfy the domain schema");
  }

  const defaultSnapshot = { profile: structuredClone(defaultProfile), site: structuredClone(defaultSite) };
  let state = {
    schemaVersion: 2, revision: 1, draftRevision: 1, publishedRevision: 1,
    draft: structuredClone(defaultSnapshot), published: structuredClone(defaultSnapshot),
    history: []
  };
  let queue = Promise.resolve();

  function serialize(operation) {
    const result = queue.then(operation, operation);
    queue = result.catch(() => {});
    return result;
  }

  async function readJson(filePath) {
    try {
      return JSON.parse(await readFile(filePath, "utf8"));
    } catch (error) {
      if (error.code === "ENOENT") return null;
      throw error;
    }
  }

  async function persist(nextState) {
    await mkdir(dirname(stateFile), { recursive: true });
    const temporaryPath = `${stateFile}.${process.pid}.${randomUUID()}.tmp`;
    try {
      await writeFile(temporaryPath, JSON.stringify(nextState, null, 2) + "\n", { encoding: "utf8", mode: 0o600 });
      await rename(temporaryPath, stateFile);
    } catch (error) {
      await rm(temporaryPath, { force: true }).catch(() => {});
      throw error;
    }
  }

  function validSnapshot(snapshot) {
    return Boolean(snapshot && typeof snapshot === "object" && !Array.isArray(snapshot)
      && validProfile(snapshot.profile) && validSite(snapshot.site));
  }

  function historyEntry(snapshot, revision, actorId = null, createdAt = new Date().toISOString()) {
    return { id: randomUUID(), revision, actorId, createdAt, snapshot: structuredClone(snapshot) };
  }

  function view(nextState = state) {
    return {
      ...structuredClone(nextState),
      profile: structuredClone(nextState.draft.profile),
      site: structuredClone(nextState.draft.site)
    };
  }

  function conflict(currentRevision) {
    return Object.assign(new Error("Content revision conflict"), {
      code: "REVISION_CONFLICT",
      currentRevision
    });
  }

  function ensureDraftRevision(expectedRevision) {
    if (expectedRevision !== state.draftRevision) throw conflict(state.draftRevision);
  }

  function normalizeSite(nextSite) {
    if (!nextSite || typeof nextSite !== "object" || Array.isArray(nextSite)) throw new TypeError("Invalid site content");
    const { profile: nextProfile, revision: _revision, schemaVersion: _schemaVersion,
      draftRevision: _draftRevision, publishedRevision: _publishedRevision,
      draft: _draft, published: _published, history: _history, ...site } = nextSite;
    if (!validSite(site) || (nextProfile !== undefined && !validProfile(nextProfile))) throw new TypeError("Invalid site content");
    return { profile: nextProfile === undefined ? state.draft.profile : structuredClone(nextProfile), site: structuredClone(site) };
  }

  function saveDraftState(snapshot) {
    const nextState = {
      ...state,
      schemaVersion: 2,
      revision: state.revision + 1,
      draftRevision: state.revision + 1,
      draft: structuredClone(snapshot)
    };
    return nextState;
  }

  return Object.freeze({
    load: () => serialize(async () => {
      const saved = await readJson(stateFile);
      if (saved !== null) {
        if (!saved || !Number.isSafeInteger(saved.revision ?? 1) || (saved.revision ?? 1) < 1) {
          throw new Error("Persisted content state is invalid; refusing to overwrite it");
        }
        if (saved.schemaVersion === 2) {
          const validHistory = Array.isArray(saved.history)
            && saved.history.length <= HISTORY_LIMIT
            && saved.history.every((entry) => entry && typeof entry.id === "string"
              && Number.isSafeInteger(entry.revision) && entry.revision >= 1
              && typeof entry.createdAt === "string" && validSnapshot(entry.snapshot));
          if (!validSnapshot(saved.draft) || !validSnapshot(saved.published)
            || !Number.isSafeInteger(saved.draftRevision) || saved.draftRevision < 1
            || !Number.isSafeInteger(saved.publishedRevision) || saved.publishedRevision < 1
            || !validHistory || saved.revision < saved.draftRevision || saved.revision < saved.publishedRevision) {
            throw new Error("Persisted content state is invalid; refusing to overwrite it");
          }
          state = structuredClone(saved);
          return view();
        }
        if ((saved.schemaVersion !== undefined && saved.schemaVersion !== 1)
          || !validProfile(saved.profile) || !validSite(saved.site)) {
          throw new Error("Persisted content state is invalid; refusing to overwrite it");
        }
        const snapshot = { profile: structuredClone(saved.profile), site: structuredClone(saved.site) };
        const revision = saved.revision || 1;
        state = {
          schemaVersion: 2,
          revision,
          draftRevision: revision,
          publishedRevision: revision,
          draft: structuredClone(snapshot),
          published: structuredClone(snapshot),
          history: [historyEntry(snapshot, revision, null)]
        };
        await persist(state);
        return view();
      }

      const [legacyProfile, legacySite] = await Promise.all([readJson(profileFile), readJson(siteFile)]);
      if ((legacyProfile !== null && !validProfile(legacyProfile))
        || (legacySite !== null && !validSite(legacySite))) {
        throw new Error("Legacy content is invalid; refusing to replace it with defaults");
      }
      const snapshot = {
        profile: legacyProfile === null ? structuredClone(defaultProfile) : legacyProfile,
        site: legacySite === null ? structuredClone(defaultSite) : legacySite
      };
      state = {
        schemaVersion: 2,
        revision: 1,
        draftRevision: 1,
        publishedRevision: 1,
        draft: structuredClone(snapshot),
        published: structuredClone(snapshot),
        history: [historyEntry(snapshot, 1, null)]
      };
      await persist(state);
      return view();
    }),
    get: () => view(),
    getDraft: () => ({ revision: state.revision, draftRevision: state.draftRevision, ...structuredClone(state.draft) }),
    getPublished: () => ({ revision: state.publishedRevision, ...structuredClone(state.published) }),
    listRevisions: () => state.history.map(({ snapshot: _snapshot, ...metadata }) => structuredClone(metadata)),
    saveDraft: (snapshot, expectedRevision) => serialize(async () => {
      ensureDraftRevision(expectedRevision);
      if (!validSnapshot(snapshot)) throw new TypeError("Invalid draft content");
      const nextState = saveDraftState(snapshot);
      await persist(nextState);
      state = nextState;
      return view();
    }),
    publish: (expectedDraftRevision, actorId = null) => serialize(async () => {
      ensureDraftRevision(expectedDraftRevision);
      const snapshot = structuredClone(state.draft);
      if (!validSnapshot(snapshot)) throw new TypeError("Invalid draft content");
      const publishedRevision = state.revision + 1;
      const nextState = {
        ...state,
        revision: publishedRevision,
        publishedRevision,
        published: snapshot,
        history: [...state.history, historyEntry(snapshot, publishedRevision, actorId)].slice(-HISTORY_LIMIT)
      };
      await persist(nextState);
      state = nextState;
      return view();
    }),
    restoreRevision: (revisionId, expectedDraftRevision) => serialize(async () => {
      ensureDraftRevision(expectedDraftRevision);
      const entry = state.history.find((item) => item.id === revisionId || String(item.revision) === String(revisionId));
      if (!entry || !validSnapshot(entry.snapshot)) throw Object.assign(new Error("Unknown content revision"), { code: "REVISION_NOT_FOUND" });
      const nextState = saveDraftState(entry.snapshot);
      await persist(nextState);
      state = nextState;
      return view();
    }),
    saveProfile: (nextProfile, expectedRevision) => serialize(async () => {
      ensureDraftRevision(expectedRevision);
      if (!validProfile(nextProfile)) throw new TypeError("Invalid profile content");
      const nextState = saveDraftState({ ...state.draft, profile: structuredClone(nextProfile) });
      await persist(nextState);
      state = nextState;
      return structuredClone(state.draft.profile);
    }),
    saveSite: (nextSite, expectedRevision) => serialize(async () => {
      ensureDraftRevision(expectedRevision);
      const snapshot = normalizeSite(nextSite);
      const nextState = saveDraftState(snapshot);
      await persist(nextState);
      state = nextState;
      return view();
    })
  });
}
