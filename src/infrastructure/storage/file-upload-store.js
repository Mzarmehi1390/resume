import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { randomUUID } from "node:crypto";

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
export const UPLOAD_TYPES = Object.freeze({
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif"
});
export const UPLOAD_FILE_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(png|jpg|webp|gif)$/i;
export const MAX_FILES = 500;
export const MAX_TOTAL_UPLOAD_BYTES = 512 * 1024 * 1024;

/**
 * Detect the real image type from magic bytes.
 * The declared `Content-Type` is never trusted on its own: an HTML or SVG payload
 * disguised as a PNG would otherwise become a stored-XSS vector.
 */
export function sniffImageType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47 &&
      buffer[4] === 0x0d && buffer[5] === 0x0a && buffer[6] === 0x1a && buffer[7] === 0x0a) return "image/png";
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg";
  if (buffer.toString("ascii", 0, 6) === "GIF87a" || buffer.toString("ascii", 0, 6) === "GIF89a") return "image/gif";
  if (buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  return null;
}

function validRecord(record) {
  return Boolean(record) && typeof record === "object"
    && typeof record.id === "string" && UPLOAD_FILE_PATTERN.test(`${record.id}.${record.extension}`)
    && typeof record.extension === "string" && ["png", "jpg", "webp", "gif"].includes(record.extension)
    && typeof record.mimeType === "string" && UPLOAD_TYPES[record.mimeType] === record.extension
    && Number.isSafeInteger(record.size) && record.size > 0 && record.size <= MAX_UPLOAD_BYTES
    && typeof record.ownerId === "string" && record.ownerId.length > 0 && record.ownerId.length <= 100
    && typeof record.createdAt === "string" && Number.isFinite(Date.parse(record.createdAt));
}

export function createFileUploadStore({
  directory,
  metadataFile = join(directory, "uploads.json"),
  now = () => new Date().toISOString(),
  createId = () => randomUUID(),
  maxTotalBytes = MAX_TOTAL_UPLOAD_BYTES
}) {
  if (typeof directory !== "string" || !directory) throw new TypeError("directory is required");
  if (!Number.isSafeInteger(maxTotalBytes) || maxTotalBytes < 1) throw new TypeError("maxTotalBytes must be a positive safe integer");
  let state = { schemaVersion: 1, files: [] };
  let queue = Promise.resolve();
  let directoryReady = false;

  function serialize(operation) {
    const result = queue.then(operation, operation);
    queue = result.catch(() => {});
    return result;
  }

  async function persist(next) {
    await mkdir(dirname(metadataFile), { recursive: true });
    const temporaryPath = `${metadataFile}.${process.pid}.${randomUUID()}.tmp`;
    try {
      await writeFile(temporaryPath, `${JSON.stringify(next, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });
      await rename(temporaryPath, metadataFile);
    } catch (error) {
      await rm(temporaryPath, { force: true }).catch(() => {});
      throw error;
    }
  }

  return Object.freeze({
    load: () => serialize(async () => {
      let saved;
      try {
        saved = JSON.parse(await readFile(metadataFile, "utf8"));
      } catch (error) {
        if (error.code === "ENOENT") return { schemaVersion: 1, files: [] };
        throw error;
      }
      if (!saved || saved.schemaVersion !== 1 || !Array.isArray(saved.files) || saved.files.length > MAX_FILES) {
        throw new Error("Persisted upload metadata is invalid; refusing to overwrite it");
      }
      const ids = new Set();
      for (const record of saved.files) {
        if (!validRecord(record) || ids.has(record.id)) {
          throw new Error("Persisted upload metadata contains an invalid or duplicate record");
        }
        ids.add(record.id);
      }
      state = { schemaVersion: 1, files: saved.files };
      return { schemaVersion: 1, files: state.files.map((item) => ({ ...item })) };
    }),

    list: (ownerId = null) => state.files
      .filter((record) => !ownerId || record.ownerId === ownerId)
      .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt))
      .map((record) => ({ ...record, url: `/uploads/${record.id}.${record.extension}` })),

    find: (name) => {
      if (typeof name !== "string" || !UPLOAD_FILE_PATTERN.test(name)) return null;
      const [id, extension] = name.split(".");
      const record = state.files.find((item) => item.id === id && item.extension === extension);
      return record ? { ...record, url: `/uploads/${name}` } : null;
    },

    save: ({ buffer, mimeType, ownerId }) => serialize(async () => {
      const detected = sniffImageType(buffer);
      if (!detected || detected !== mimeType || !UPLOAD_TYPES[mimeType]) {
        throw Object.assign(new Error("Unsupported image payload"), { code: "UPLOAD_TYPE_UNSUPPORTED" });
      }
      if (!Buffer.isBuffer(buffer) || buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
        throw Object.assign(new Error("Image size is out of range"), { code: "UPLOAD_SIZE_INVALID" });
      }
      if (state.files.length >= MAX_FILES) {
        throw Object.assign(new Error("Upload limit reached"), { code: "UPLOAD_LIMIT_REACHED" });
      }
      const usedBytes = state.files.reduce((total, record) => total + record.size, 0);
      if (usedBytes + buffer.length > maxTotalBytes) {
        throw Object.assign(new Error("Upload storage limit reached"), { code: "UPLOAD_STORAGE_LIMIT_REACHED" });
      }
      if (typeof ownerId !== "string" || !ownerId) throw new TypeError("ownerId is required");
      if (!directoryReady) {
        await mkdir(directory, { recursive: true });
        directoryReady = true;
      }
      const id = createId();
      const extension = UPLOAD_TYPES[mimeType];
      const record = {
        id,
        extension,
        mimeType,
        size: buffer.length,
        ownerId,
        createdAt: now()
      };
      if (!validRecord(record)) throw new TypeError("Invalid upload record");
      const filePath = join(directory, `${id}.${extension}`);
      await writeFile(filePath, buffer, { mode: 0o644 });
      const next = { schemaVersion: 1, files: [...state.files, record] };
      try {
        await persist(next);
      } catch (error) {
        await rm(filePath, { force: true }).catch(() => {});
        throw error;
      }
      state = next;
      return { ...record, url: `/uploads/${id}.${extension}` };
    }),

    read: (name) => {
      if (typeof name !== "string" || !UPLOAD_FILE_PATTERN.test(name)) return null;
      const [id, extension] = name.split(".");
      const record = state.files.find((item) => item.id === id && item.extension === extension);
      if (!record) return null;
      return { record: { ...record }, filePath: join(directory, name) };
    },

    remove: (id, { ownerId, isAdmin = false } = {}) => serialize(async () => {
      const record = state.files.find((item) => item.id === id);
      if (!record) return false;
      if (!isAdmin && record.ownerId !== ownerId) return false;
      const filePath = join(directory, `${record.id}.${record.extension}`);
      const next = { schemaVersion: 1, files: state.files.filter((item) => item.id !== id) };
      await persist(next);
      state = next;
      await rm(filePath, { force: true }).catch(() => {});
      return true;
    })
  });
}

/** Validate a public image URL used by profile content. */
export function isUploadFileUrl(value) {
  return typeof value === "string" && /^\/uploads\/[0-9a-f-]{36}\.(png|jpg|webp|gif)$/i.test(value);
}
