import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";
import { validProfile, validSite } from "../../domain/validation.js";

export function createFileContentRepository({ stateFile, profileFile, siteFile, defaultProfile, defaultSite }) {
  for (const [key, value] of Object.entries({ stateFile, profileFile, siteFile })) {
    if (typeof value !== "string" || !value) throw new TypeError(`${key} is required`);
  }
  if (!validProfile(defaultProfile) || !validSite(defaultSite)) {
    throw new TypeError("Default content does not satisfy the domain schema");
  }

  let state = { schemaVersion: 1, revision: 1, profile: structuredClone(defaultProfile), site: structuredClone(defaultSite) };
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

  return Object.freeze({
    load: () => serialize(async () => {
      const savedState = await readJson(stateFile);
      if (savedState !== null) {
        if (!savedState || (savedState.schemaVersion !== undefined && savedState.schemaVersion !== 1) || (savedState.revision !== undefined && (!Number.isSafeInteger(savedState.revision) || savedState.revision < 1)) || !validProfile(savedState.profile) || !validSite(savedState.site)) {
          throw new Error("Persisted content state is invalid; refusing to overwrite it");
        }
        state = { schemaVersion: 1, revision: savedState.revision || 1, profile: savedState.profile, site: savedState.site };
        if (savedState.revision === undefined || savedState.schemaVersion === undefined) await persist(state);
        return structuredClone(state);
      }

      const [legacyProfile, legacySite] = await Promise.all([readJson(profileFile), readJson(siteFile)]);
      if ((legacyProfile !== null && !validProfile(legacyProfile))
        || (legacySite !== null && !validSite(legacySite))) {
        throw new Error("Legacy content is invalid; refusing to replace it with defaults");
      }
      state = {
        schemaVersion: 1,
        revision: 1,
        profile: legacyProfile === null ? structuredClone(defaultProfile) : legacyProfile,
        site: legacySite === null ? structuredClone(defaultSite) : legacySite
      };
      await persist(state);
      return structuredClone(state);
    }),
    get: () => structuredClone(state),
    saveProfile: (nextProfile, expectedRevision) => serialize(async () => {
      if (expectedRevision !== state.revision) throw Object.assign(new Error("Content revision conflict"), { code: "REVISION_CONFLICT", currentRevision: state.revision });
      if (!validProfile(nextProfile)) throw new TypeError("Invalid profile content");
      const nextState = { ...state, revision: state.revision + 1, profile: structuredClone(nextProfile) };
      await persist(nextState);
      state = nextState;
      return structuredClone(state.profile);
    }),
    saveSite: (nextSite, expectedRevision) => serialize(async () => {
      if (expectedRevision !== state.revision) throw Object.assign(new Error("Content revision conflict"), { code: "REVISION_CONFLICT", currentRevision: state.revision });
      if (!nextSite || typeof nextSite !== "object" || Array.isArray(nextSite)) throw new TypeError("Invalid site content");
      const { profile: nextProfile, revision: _revision, schemaVersion: _schemaVersion, ...siteContent } = nextSite;
      if (!validSite(siteContent) || (nextProfile !== undefined && !validProfile(nextProfile))) {
        throw new TypeError("Invalid site content");
      }
      const nextState = {
        schemaVersion: 1,
        revision: state.revision + 1,
        profile: nextProfile === undefined ? state.profile : structuredClone(nextProfile),
        site: structuredClone(siteContent)
      };
      await persist(nextState);
      state = nextState;
      return structuredClone(state);
    })
  });
}
