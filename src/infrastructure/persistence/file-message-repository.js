import { appendFile, chmod, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { createHash, randomUUID } from "node:crypto";

export function createFileMessageRepository({ filePath }) {
  if (typeof filePath !== "string" || !filePath) throw new TypeError("filePath is required");

  let queue = Promise.resolve();

  function serialize(operation) {
    const result = queue.then(operation, operation);
    queue = result.catch(() => {});
    return result;
  }

  async function readAllUnsafe() {
    try {
      const content = await readFile(filePath, "utf8");
      // Existing stores may predate private creation modes; enforce privacy on every read.
      await chmod(filePath, 0o600);
      const lines = content.split("\n");
      const hasTrailingNewline = content.endsWith("\n");
      const incompleteTail = hasTrailingNewline ? null : lines.pop();
      const messages = lines.filter(Boolean).map((line) => JSON.parse(line));

      let recoveredTail = false;
      if (incompleteTail) {
        try {
          messages.push(JSON.parse(incompleteTail));
        } catch {
          // Preserve the complete original snapshot before discarding a possibly partial tail.
          // If preservation fails, recovery fails closed and the source file remains untouched.
          await preserveDamagedSnapshot(content);
          recoveredTail = true;
        }
      }

      let migrated = false;
      const seenIds = new Set();
      const normalized = messages.map((message) => {
        if (!message || typeof message !== "object" || Array.isArray(message)) {
          throw new Error("Persisted message record is invalid; refusing to continue");
        }
        if (message.id !== undefined && (typeof message.id !== "string" || !message.id || message.id.length > 100)) {
          throw new Error("Persisted message ID is invalid; refusing to continue");
        }
        if (message.status !== undefined && !["unread", "read", "archived"].includes(message.status)) {
          throw new Error("Persisted message status is invalid; refusing to continue");
        }
        if (message.email !== undefined && (typeof message.email !== "string" || message.email.length > 254)) {
          throw new Error("Persisted message email is invalid; refusing to continue");
        }
        if (message.message !== undefined && (typeof message.message !== "string" || message.message.length > 4_000)) {
          throw new Error("Persisted message body is invalid; refusing to continue");
        }
        if (message.createdAt !== undefined && (typeof message.createdAt !== "string" || !Number.isFinite(Date.parse(message.createdAt)))) {
          throw new Error("Persisted message timestamp is invalid; refusing to continue");
        }
        let normalizedMessage = message;
        if (!message.id) {
          migrated = true;
          normalizedMessage = { ...message, id: randomUUID(), status: message.status || "unread" };
        }
        if (seenIds.has(normalizedMessage.id)) {
          throw new Error("Persisted message IDs are duplicated; refusing to continue");
        }
        seenIds.add(normalizedMessage.id);
        return normalizedMessage;
      });
      if (migrated || recoveredTail || (!hasTrailingNewline && incompleteTail !== null)) {
        await writeAllUnsafe(normalized);
      }
      return normalized;
    } catch (error) {
      if (error.code === "ENOENT") return [];
      throw error;
    }
  }

  async function preserveDamagedSnapshot(content) {
    await mkdir(dirname(filePath), { recursive: true });
    const recoveryPath = `${filePath}.recovery-${Date.now()}-${randomUUID()}.ndjson`;
    await writeFile(recoveryPath, content, { encoding: "utf8", mode: 0o600, flag: "wx" });
    return recoveryPath;
  }

  async function writeAllUnsafe(messages) {
    await mkdir(dirname(filePath), { recursive: true });
    const temporaryPath = `${filePath}.${process.pid}.${randomUUID()}.tmp`;
    const content = messages.map((message) => JSON.stringify(message)).join("\n");
    try {
      await writeFile(temporaryPath, content ? content + "\n" : "", { encoding: "utf8", mode: 0o600, flag: "wx" });
      await rename(temporaryPath, filePath);
    } catch (error) {
      await rm(temporaryPath, { force: true }).catch(() => {});
      throw error;
    }
  }

  return Object.freeze({
    readAll: () => serialize(readAllUnsafe),
    listRecent: (limit = 100) => {
      if (!Number.isInteger(limit) || limit < 1 || limit > 1_000) throw new RangeError("limit must be between 1 and 1000");
      return serialize(async () => (await readAllUnsafe()).reverse().slice(0, limit));
    },
    listPage: ({ limit = 20, offset = 0, status = "all" } = {}) => {
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new RangeError("limit must be between 1 and 100");
      if (!Number.isInteger(offset) || offset < 0) throw new RangeError("offset must be a non-negative integer");
      if (!["all", "unread", "read", "archived"].includes(status)) throw new TypeError("Invalid message filter");
      return serialize(async () => {
        const messages = (await readAllUnsafe()).reverse();
        const filtered = status === "all" ? messages : messages.filter((message) => (message.status || "unread") === status);
        return { items: filtered.slice(offset, offset + limit), total: filtered.length, limit, offset };
      });
    },
    updateStatus: (id, status) => serialize(async () => {
      if (typeof id !== "string" || !id || !["read", "archived", "unread"].includes(status)) {
        throw new TypeError("Invalid message update");
      }
      const messages = await readAllUnsafe();
      const index = messages.findIndex((message) => message.id === id);
      if (index < 0) return null;
      messages[index] = { ...messages[index], status };
      await writeAllUnsafe(messages);
      return messages[index];
    }),
    append: (message) => {
      if (!message || typeof message !== "object" || Array.isArray(message)
        || typeof message.id !== "string" || !message.id || message.id.length > 100) {
        throw new TypeError("Message must be an object with a valid stable ID");
      }
      let snapshot;
      let serialized;
      try {
        snapshot = structuredClone(message);
        serialized = JSON.stringify(snapshot);
      } catch {
        throw new TypeError("Message must contain only serializable data");
      }
      if (typeof serialized !== "string") throw new TypeError("Message must contain only serializable data");
      if ((snapshot.name !== undefined && (typeof snapshot.name !== "string" || snapshot.name.length > 120))
        || (snapshot.email !== undefined && (typeof snapshot.email !== "string" || snapshot.email.length > 254))
        || (snapshot.message !== undefined && (typeof snapshot.message !== "string" || snapshot.message.length > 4_000))
        || (snapshot.createdAt !== undefined && (typeof snapshot.createdAt !== "string" || !Number.isFinite(Date.parse(snapshot.createdAt))))
        || (snapshot.status !== undefined && !["unread", "read", "archived"].includes(snapshot.status))) {
        throw new TypeError("Message fields do not satisfy the persistence schema");
      }
      return serialize(async () => {
        const messages = await readAllUnsafe();
        if (messages.some((entry) => entry.id === snapshot.id)) {
          const error = new Error("Message ID already exists");
          error.code = "MESSAGE_ID_CONFLICT";
          throw error;
        }
        await mkdir(dirname(filePath), { recursive: true });
        await appendFile(filePath, serialized + "\n", { encoding: "utf8", mode: 0o600 });
        return structuredClone(snapshot);
      });
    },
    replaceAll: (nextMessages, expectedChecksum) => serialize(async () => {
      if (!Array.isArray(nextMessages) || nextMessages.length > 50_000) throw new TypeError("Invalid message snapshot");
      const ids = new Set();
      for (const message of nextMessages) {
        if (!message || typeof message !== "object" || Array.isArray(message)
          || typeof message.id !== "string" || !message.id || message.id.length > 100
          || ids.has(message.id)
          || typeof message.name !== "string" || !message.name.trim() || message.name.length > 120
          || typeof message.email !== "string" || message.email.length > 254
          || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(message.email)
          || typeof message.message !== "string" || !message.message.trim() || message.message.length > 4_000
          || typeof message.createdAt !== "string" || !Number.isFinite(Date.parse(message.createdAt))
          || !["unread", "read", "archived"].includes(message.status || "unread")) {
          throw new TypeError("Invalid message snapshot");
        }
        ids.add(message.id);
      }
      const current = await readAllUnsafe();
      const currentChecksum = createHash("sha256").update(JSON.stringify(current)).digest("hex");
      if (typeof expectedChecksum !== "string" || currentChecksum !== expectedChecksum) {
        const error = new Error("Message snapshot conflict");
        error.code = "MESSAGE_CONFLICT";
        error.currentChecksum = currentChecksum;
        throw error;
      }
      await writeAllUnsafe(nextMessages);
      return structuredClone(nextMessages);
    }),
    updateStatusAtRecentIndex: (index, status, limit = 100) => serialize(async () => {
      if (!Number.isInteger(index) || index < 0 || !["read", "archived"].includes(status)
        || !Number.isInteger(limit) || limit < 1 || limit > 1_000) {
        throw new TypeError("Invalid message update");
      }
      const messages = await readAllUnsafe();
      const visibleCount = Math.min(messages.length, limit);
      if (index >= visibleCount) return null;
      const chronologicalIndex = messages.length - 1 - index;
      messages[chronologicalIndex] = { ...messages[chronologicalIndex], status };
      await writeAllUnsafe(messages);
      return messages[chronologicalIndex];
    }),

    /** Permanently delete one message by its stable ID. */
    remove: (id) => serialize(async () => {
      if (typeof id !== "string" || !id) throw new TypeError("A message ID is required");
      const messages = await readAllUnsafe();
      const remaining = messages.filter((message) => message.id !== id);
      if (remaining.length === messages.length) return false;
      await writeAllUnsafe(remaining);
      return true;
    }),

    /** Delete every message older than the cutoff timestamp; returns the count. */
    removeOlderThan: (cutoff) => serialize(async () => {
      const cutoffMs = Date.parse(cutoff);
      if (!Number.isFinite(cutoffMs)) throw new TypeError("A valid cutoff timestamp is required");
      const messages = await readAllUnsafe();
      const remaining = messages.filter((message) => {
        const createdAt = Date.parse(message.createdAt);
        return !Number.isFinite(createdAt) || createdAt >= cutoffMs;
      });
      if (remaining.length === messages.length) return 0;
      await writeAllUnsafe(remaining);
      return messages.length - remaining.length;
    })
  });
}
