function respond(sendJson, res, status, body) {
  sendJson(res, status, body);
  return true;
}

/**
 * Per-account notification inbox.
 * Every query is scoped to the authenticated `userId`; there is no endpoint that
 * can read another account's inbox.
 */
export async function handleNotificationRoutes(req, res, url, {
  sendJson,
  readBody,
  jsonRequestAllowed,
  originAllowed,
  sessionOf,
  notificationService
}) {
  if (!url.pathname.startsWith("/api/notifications")) return false;
  const session = typeof sessionOf === "function" ? sessionOf(req) : null;
  const userId = session?.role === "admin" ? session.userId : null;
  if (!userId) return respond(sendJson, res, 401, { error: "برای دیدن اعلان‌ها وارد پنل مالک شوید." });

  if (url.pathname === "/api/notifications" && req.method === "GET") {
    const limit = Number(url.searchParams.get("limit") || "20");
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      return respond(sendJson, res, 400, { error: "محدودهٔ اعلان‌ها معتبر نیست." });
    }
    return respond(sendJson, res, 200, notificationService.list(userId, limit));
  }

  if (url.pathname === "/api/notifications/read-all" && req.method === "POST") {
    if (!originAllowed(req)) return respond(sendJson, res, 403, { error: "مبدأ درخواست معتبر نیست." });
    const updated = await notificationService.markAllRead(userId);
    return respond(sendJson, res, 200, { message: "همه اعلان‌ها خوانده شدند.", updated });
  }

  const match = url.pathname.match(/^\/api\/notifications\/([A-Za-z0-9._-]{1,100})$/);
  if (match && req.method === "PATCH") {
    if (!jsonRequestAllowed(req)) return respond(sendJson, res, 415, { error: "نوع محتوای درخواست باید JSON باشد." });
    if (!originAllowed(req)) return respond(sendJson, res, 403, { error: "مبدأ درخواست معتبر نیست." });
    try {
      const body = await readBody(req);
      if (body.read !== true) return respond(sendJson, res, 400, { error: "تنها علامت‌گذاری به‌عنوان خوانده‌شده پشتیبانی می‌شود." });
      const item = await notificationService.markRead(userId, match[1]);
      if (!item) return respond(sendJson, res, 404, { error: "اعلان پیدا نشد." });
      return respond(sendJson, res, 200, { item });
    } catch (error) {
      return respond(sendJson, res, error.message === "body_too_large" ? 413 : 400, { error: "درخواست معتبر نیست." });
    }
  }

  if (match && req.method === "DELETE") {
    if (!originAllowed(req)) return respond(sendJson, res, 403, { error: "مبدأ درخواست معتبر نیست." });
    const removed = await notificationService.remove(userId, match[1]);
    if (!removed) return respond(sendJson, res, 404, { error: "اعلان پیدا نشد." });
    return respond(sendJson, res, 200, { message: "اعلان حذف شد." });
  }

  return false;
}
