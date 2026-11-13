import { randomUUID } from "node:crypto";

/** Owner-scoped notification delivery for the single-owner CMS. */
export function createNotificationService({
  repository,
  getOwnerId = () => null,
  now = () => new Date().toISOString(),
  createId = () => randomUUID(),
  log = () => {}
}) {
  if (!repository || typeof repository.create !== "function" || typeof repository.listForUser !== "function") {
    throw new TypeError("Notification service requires a notification repository");
  }

  async function notify(userId, { type, title, body = "", link = null }) {
    if (typeof userId !== "string" || !userId) return null;
    const notification = {
      id: createId(),
      userId,
      type,
      title: String(title || "").slice(0, 200),
      body: String(body || "").slice(0, 1_000),
      link: typeof link === "string" && link.startsWith("/") ? link.slice(0, 300) : null,
      read: false,
      createdAt: now()
    };
    try {
      return await repository.create(notification);
    } catch (error) {
      log("error", "notification.create_failed", { userId, type, error: error.message });
      return null;
    }
  }

  return Object.freeze({
    /** Deliver one event to the sole configured owner; unconfigured installs no-op. */
    notifyOwner(payload) {
      const ownerId = getOwnerId();
      return typeof ownerId === "string" && ownerId ? notify(ownerId, payload) : Promise.resolve(null);
    },

    list(userId, limit = 20) {
      return { items: repository.listForUser(userId, limit), unread: repository.unreadCount(userId) };
    },

    unreadCount(userId) {
      return repository.unreadCount(userId);
    },

    markRead(userId, id) {
      return repository.markRead(userId, id);
    },

    markAllRead(userId) {
      return repository.markAllRead(userId);
    },

    remove(userId, id) {
      return repository.remove(userId, id);
    }
  });
}
