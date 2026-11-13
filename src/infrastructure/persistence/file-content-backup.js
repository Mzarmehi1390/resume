import { createHash, randomUUID } from "node:crypto";
import { chmod, mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { validProfile, validSite } from "../../domain/validation.js";

const BACKUP_SCHEMA_VERSION = 1;
const BACKUP_PATTERN = /^content-backup-[a-f0-9-]+\.json$/;

function checksum(payload) {
  return createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

function validateEnvelope(backup) {
  if (!backup || typeof backup !== "object" || Array.isArray(backup)) return false;
  const { checksum: suppliedChecksum, ...payload } = backup;
  return payload.schemaVersion === BACKUP_SCHEMA_VERSION
    && typeof payload.createdAt === "string"
    && Number.isFinite(Date.parse(payload.createdAt))
    && Number.isSafeInteger(payload.revision) && payload.revision >= 1
    && validProfile(payload.profile)
    && validSite(payload.site)
    && typeof suppliedChecksum === "string"
    && /^[a-f0-9]{64}$/.test(suppliedChecksum)
    && checksum(payload) === suppliedChecksum;
}

export function createFileContentBackupManager({ directory, contentRepository }) {
  if (typeof directory !== "string" || !directory) throw new TypeError("directory is required");
  if (!contentRepository || typeof contentRepository.get !== "function" || typeof contentRepository.saveSite !== "function") {
    throw new TypeError("contentRepository is required");
  }

  async function readBackup(id) {
    if (typeof id !== "string" || !BACKUP_PATTERN.test(basename(id)) || basename(id) !== id) {
      const error = new Error("Backup not found");
      error.code = "BACKUP_NOT_FOUND";
      throw error;
    }
    let backup;
    try {
      // Secure legacy backups before reading private profile data.
      await chmod(directory, 0o700);
      await chmod(join(directory, id), 0o600);
      backup = JSON.parse(await readFile(join(directory, id), "utf8"));
    } catch (error) {
      if (error.code === "ENOENT") {
        const missing = new Error("Backup not found");
        missing.code = "BACKUP_NOT_FOUND";
        throw missing;
      }
      if (error instanceof SyntaxError) {
        const invalid = new Error("Backup is not valid JSON");
        invalid.code = "BACKUP_INVALID";
        throw invalid;
      }
      throw error;
    }
    if (!validateEnvelope(backup)) {
      const error = new Error("Backup is corrupt or incompatible");
      error.code = "BACKUP_INVALID";
      throw error;
    }
    return backup;
  }

  return Object.freeze({
    create: async () => {
      const current = contentRepository.get();
      const payload = {
        schemaVersion: BACKUP_SCHEMA_VERSION,
        createdAt: new Date().toISOString(),
        revision: current.revision,
        profile: current.profile,
        site: current.site
      };
      const backup = { ...payload, checksum: checksum(payload) };
      await mkdir(directory, { recursive: true, mode: 0o700 });
      // Backups contain private profile data; do not create them with uncertain directory permissions.
      await chmod(directory, 0o700);
      const id = `content-backup-${Date.now()}-${randomUUID()}.json`;
      const target = join(directory, id);
      const temporary = `${target}.tmp`;
      try {
        await writeFile(temporary, JSON.stringify(backup, null, 2) + "\n", { encoding: "utf8", mode: 0o600, flag: "wx" });
        await rename(temporary, target);
      } catch (error) {
        await rm(temporary, { force: true }).catch(() => {});
        throw error;
      }
      return { id, createdAt: payload.createdAt, revision: payload.revision, checksum: backup.checksum };
    },
    list: async () => {
      let names;
      try { names = await readdir(directory); }
      catch (error) { if (error.code === "ENOENT") return []; throw error; }
      const entries = await Promise.all(names.filter((name) => BACKUP_PATTERN.test(name)).map(async (id) => {
        try {
          const backup = await readBackup(id);
          return { id, createdAt: backup.createdAt, revision: backup.revision, valid: true };
        } catch {
          return { id, valid: false };
        }
      }));
      return entries.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
    },
    restore: async (id, { dryRun = true, expectedRevision } = {}) => {
      const backup = await readBackup(id);
      const current = contentRepository.get();
      const preview = {
        valid: true,
        dryRun,
        backup: { id, createdAt: backup.createdAt, revision: backup.revision },
        currentRevision: current.revision,
        nextRevision: current.revision + 1,
        changes: {
          profile: JSON.stringify(current.profile) !== JSON.stringify(backup.profile),
          site: JSON.stringify(current.site) !== JSON.stringify(backup.site)
        }
      };
      if (dryRun) return preview;
      if (expectedRevision !== current.revision) {
        const error = new Error("Content revision conflict");
        error.code = "REVISION_CONFLICT";
        error.currentRevision = current.revision;
        throw error;
      }
      await contentRepository.saveSite({ ...backup.site, profile: backup.profile }, expectedRevision);
      return { ...preview, dryRun: false, restored: true, currentRevision: contentRepository.get().revision };
    }
  });
}
