import { createHash, randomUUID } from "node:crypto";
import { chmod, mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";

const SCHEMA_VERSION = 1;
const BACKUP_PATTERN = /^messages-backup-[a-f0-9-]+\.json$/;
const checksum = (value) => createHash("sha256").update(JSON.stringify(value)).digest("hex");

function validMessages(messages) {
  if (!Array.isArray(messages) || messages.length > 50_000) return false;
  const ids = new Set();
  return messages.every((message) => {
    if (!message || typeof message !== "object" || Array.isArray(message)
      || typeof message.id !== "string" || !message.id || message.id.length > 100 || ids.has(message.id)
      || typeof message.name !== "string" || !message.name.trim() || message.name.length > 120
      || typeof message.email !== "string" || message.email.length > 254
      || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(message.email)
      || typeof message.message !== "string" || !message.message.trim() || message.message.length > 4_000
      || typeof message.createdAt !== "string" || !Number.isFinite(Date.parse(message.createdAt))
      || !["unread", "read", "archived"].includes(message.status || "unread")) return false;
    ids.add(message.id);
    return true;
  });
}

function validEnvelope(backup) {
  if (!backup || typeof backup !== "object" || Array.isArray(backup)) return false;
  const { checksum: supplied, ...payload } = backup;
  return payload.schemaVersion === SCHEMA_VERSION
    && typeof payload.createdAt === "string" && Number.isFinite(Date.parse(payload.createdAt))
    && Number.isSafeInteger(payload.count) && payload.count === payload.messages?.length
    && validMessages(payload.messages)
    && typeof supplied === "string" && /^[a-f0-9]{64}$/.test(supplied)
    && checksum(payload) === supplied;
}

export function createFileMessageBackupManager({ directory, messageRepository }) {
  if (typeof directory !== "string" || !directory) throw new TypeError("directory is required");
  if (!messageRepository || typeof messageRepository.readAll !== "function" || typeof messageRepository.replaceAll !== "function") {
    throw new TypeError("messageRepository is required");
  }

  async function readBackup(id) {
    if (typeof id !== "string" || basename(id) !== id || !BACKUP_PATTERN.test(id)) {
      const error = new Error("Backup not found"); error.code = "BACKUP_NOT_FOUND"; throw error;
    }
    let backup;
    try {
      // Secure legacy backups before reading private contact data.
      await chmod(directory, 0o700);
      await chmod(join(directory, id), 0o600);
      backup = JSON.parse(await readFile(join(directory, id), "utf8"));
    } catch (error) {
      if (error.code === "ENOENT") { const missing = new Error("Backup not found"); missing.code = "BACKUP_NOT_FOUND"; throw missing; }
      if (error instanceof SyntaxError) { const invalid = new Error("Backup is invalid JSON"); invalid.code = "BACKUP_INVALID"; throw invalid; }
      throw error;
    }
    if (!validEnvelope(backup)) { const invalid = new Error("Backup is corrupt or incompatible"); invalid.code = "BACKUP_INVALID"; throw invalid; }
    return backup;
  }

  return Object.freeze({
    create: async () => {
      const messages = await messageRepository.readAll();
      if (!validMessages(messages)) { const error = new Error("Current message data is invalid"); error.code = "MESSAGE_DATA_INVALID"; throw error; }
      const payload = { schemaVersion: SCHEMA_VERSION, createdAt: new Date().toISOString(), count: messages.length, messages };
      const backup = { ...payload, checksum: checksum(payload) };
      await mkdir(directory, { recursive: true, mode: 0o700 });
      // Contact backups contain personal data; fail closed if directory permissions cannot be secured.
      await chmod(directory, 0o700);
      const id = `messages-backup-${Date.now()}-${randomUUID()}.json`;
      const target = join(directory, id), temporary = `${target}.tmp`;
      try {
        await writeFile(temporary, JSON.stringify(backup, null, 2) + "\n", { encoding: "utf8", mode: 0o600, flag: "wx" });
        await rename(temporary, target);
      } catch (error) { await rm(temporary, { force: true }).catch(() => {}); throw error; }
      return { id, createdAt: payload.createdAt, count: payload.count, checksum: backup.checksum };
    },
    list: async () => {
      let names;
      try { names = await readdir(directory); } catch (error) { if (error.code === "ENOENT") return []; throw error; }
      const items = await Promise.all(names.filter((name) => BACKUP_PATTERN.test(name)).map(async (id) => {
        try { const backup = await readBackup(id); return { id, createdAt: backup.createdAt, count: backup.count, valid: true }; }
        catch { return { id, valid: false }; }
      }));
      return items.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
    },
    restore: async (id, { dryRun = true, expectedChecksum } = {}) => {
      const backup = await readBackup(id);
      const current = await messageRepository.readAll();
      const currentChecksum = checksum(current);
      const preview = {
        valid: true, dryRun, backup: { id, createdAt: backup.createdAt, count: backup.count },
        currentCount: current.length, nextCount: backup.count, currentChecksum,
        changes: currentChecksum !== checksum(backup.messages)
      };
      if (dryRun) return preview;
      if (typeof expectedChecksum !== "string" || expectedChecksum !== currentChecksum) {
        const error = new Error("Message snapshot conflict"); error.code = "MESSAGE_CONFLICT"; error.currentChecksum = currentChecksum; throw error;
      }
      await messageRepository.replaceAll(backup.messages, expectedChecksum);
      return { ...preview, dryRun: false, restored: true, currentCount: backup.count };
    }
  });
}
