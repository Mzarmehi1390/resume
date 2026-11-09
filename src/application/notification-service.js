import { randomUUID } from "node:crypto";

/**
 * Notification delivery for accounts.
 *
 * Recipients are resolved at delivery time (for example every active admin and
 * editor when a contact message arrives), so staff membership changes do not
 * require rebuilding an index.
 */
export function createNotificationService({
  repository,
  listStaff = () => [],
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
    notify,

    /** Fan out one event to every active staff account. Failures are non-fatal. */
    async notifyStaff(payload) {
      const staff = listStaff().filter((user) => user && typeof user.id === "string");
      const results = await Promise.allSettled(staff.map((user) => notify(user.id, payload)));
      return results.filter((result) => result.status === "fulfilled" && result.value).length;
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
