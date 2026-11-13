import { chmod, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";

export const NOTIFICATIONS_SCHEMA_VERSION = 1;
export const MAX_NOTIFICATIONS = 5_000;
const TYPES = /^[a-z][a-z0-9._-]{0,60}$/i;

function validNotification(item) {
  return Boolean(item) && typeof item === "object" && !Array.isArray(item)
    && typeof item.id === "string" && item.id.length > 0 && item.id.length <= 100
    && typeof item.userId === "string" && item.userId.length > 0 && item.userId.length <= 100
    && typeof item.type === "string" && TYPES.test(item.type)
    && typeof item.title === "string" && item.title.trim().length > 0 && item.title.length <= 200
    && typeof item.body === "string" && item.body.length <= 1_000
    && (item.link === null || (typeof item.link === "string" && item.link.startsWith("/") && !item.link.startsWith("//") && item.link.length <= 300))
    && typeof item.read === "boolean"
    && typeof item.createdAt === "string" && Number.isFinite(Date.parse(item.createdAt));
}

/**
 * File-backed per-user notification inbox.
 * Newest events are kept; when the global cap is exceeded the oldest records are
 * dropped so an actor cannot grow the store without bound.
 */
export function createFileNotificationRepository({ filePath, now = () => new Date().toISOString() }) {
  if (typeof filePath !== "string" || !filePath) throw new TypeError("filePath is required");
  if (typeof now !== "function") throw new TypeError("now must be a function");

  let state = { schemaVersion: NOTIFICATIONS_SCHEMA_VERSION, notifications: [] };
  let queue = Promise.resolve();

  function serialize(operation) {
    const result = queue.then(operation, operation);
    queue = result.catch(() => {});
    return result;
  }

  async function persist(next) {
    await mkdir(dirname(filePath), { recursive: true });
    const temporaryPath = `${filePath}.${process.pid}.${randomUUID()}.tmp`;
    try {
      await writeFile(temporaryPath, `${JSON.stringify(next, null, 2)}\n`, { encoding: "utf8", mode: 0o600, flag: "wx" });
      await rename(temporaryPath, filePath);
    } catch (error) {
      await rm(temporaryPath, { force: true }).catch(() => {});
      throw error;
    }
  }

  function sorted(notifications) {
    return [...notifications].sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt));
  }

  return Object.freeze({
    load: () => serialize(async () => {
      let saved;
      try {
        await chmod(filePath, 0o600);
        saved = JSON.parse(await readFile(filePath, "utf8"));
      } catch (error) {
        if (error.code === "ENOENT") return { schemaVersion: NOTIFICATIONS_SCHEMA_VERSION, notifications: [] };
        throw error;
      }
      if (!saved || saved.schemaVersion !== NOTIFICATIONS_SCHEMA_VERSION || !Array.isArray(saved.notifications)) {
        throw new Error("Persisted notification store is invalid; refusing to overwrite it");
      }
      if (saved.notifications.length > MAX_NOTIFICATIONS) {
        throw new Error("Persisted notification store exceeds the limit; refusing to load it");
      }
      const ids = new Set();
      for (const item of saved.notifications) {
        if (!validNotification(item)) throw new Error("Persisted notification record is invalid; refusing to overwrite it");
        if (ids.has(item.id)) throw new Error("Persisted notification IDs are duplicated; refusing to load them");
        ids.add(item.id);
      }
      state = { schemaVersion: NOTIFICATIONS_SCHEMA_VERSION, notifications: saved.notifications };
      return { schemaVersion: state.schemaVersion, notifications: state.notifications.map((item) => ({ ...item })) };
    }),

    create: (notification) => serialize(async () => {
      if (!validNotification(notification)) throw new TypeError("Invalid notification record");
      if (state.notifications.some((item) => item.id === notification.id)) {
        throw Object.assign(new Error("Notification ID already exists"), { code: "NOTIFICATION_ID_CONFLICT" });
      }
      let notifications = [...state.notifications, { ...notification }];
      if (notifications.length > MAX_NOTIFICATIONS) {
        notifications = sorted(notifications)
          .slice(0, MAX_NOTIFICATIONS);
      }
      const next = { schemaVersion: NOTIFICATIONS_SCHEMA_VERSION, notifications };
      await persist(next);
      state = next;
      return { ...notification };
    }),

    listForUser: (userId, limit = 20) => {
      if (typeof userId !== "string" || !userId) throw new TypeError("userId is required");
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new RangeError("limit must be between 1 and 100");
      return sorted(state.notifications.filter((item) => item.userId === userId)).slice(0, limit).map((item) => ({ ...item }));
    },

    unreadCount: (userId) => state.notifications.filter((item) => item.userId === userId && !item.read).length,

    markRead: (userId, id) => serialize(async () => {
      const index = state.notifications.findIndex((item) => item.id === id && item.userId === userId);
      if (index < 0) return null;
      if (state.notifications[index].read) return { ...state.notifications[index] };
      const notifications = state.notifications.map((item, position) => position === index ? { ...item, read: true } : item);
      const next = { schemaVersion: NOTIFICATIONS_SCHEMA_VERSION, notifications };
      await persist(next);
      state = next;
      return { ...notifications[index] };
    }),

    markAllRead: (userId) => serialize(async () => {
      let changed = 0;
      const notifications = state.notifications.map((item) => {
        if (item.userId !== userId || item.read) return item;
        changed += 1;
        return { ...item, read: true };
      });
      if (!changed) return 0;
      const next = { schemaVersion: NOTIFICATIONS_SCHEMA_VERSION, notifications };
      await persist(next);
      state = next;
      return changed;
    }),

    remove: (userId, id) => serialize(async () => {
      const notifications = state.notifications.filter((item) => !(item.id === id && item.userId === userId));
      if (notifications.length === state.notifications.length) return false;
      const next = { schemaVersion: NOTIFICATIONS_SCHEMA_VERSION, notifications };
      await persist(next);
      state = next;
      return true;
    })
  });
}
