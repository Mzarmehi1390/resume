// Admin message, export, statistics, and message-backup HTTP routes.
// Dependencies are injected so this module can be tested without starting the server.
function respond(sendJson, res, status, body) {
  sendJson(res, status, body);
  return true;
}

export async function handleAdminMessageRoutes(req, res, url, dependencies) {
  const {
    sendJson, readBody, jsonRequestAllowed, originAllowed, isAdmin,
    messageRepository, messageBackupManager, audit, log, readNdjson, getProfile, getSite
  } = dependencies;
  if (url.pathname === "/api/admin/message-backups" && req.method === "GET") {
    if (!isAdmin(req)) return respond(sendJson, res, 401, { error: "نیاز به ورود ادمین است." });
    try { return respond(sendJson, res, 200, { items: await messageBackupManager.list() }); }
    catch { return respond(sendJson, res, 500, { error: "خواندن فهرست پشتیبان پیام‌ها ممکن نشد." }); }
  }
  if (url.pathname === "/api/admin/message-backups" && req.method === "POST") {
    if (!originAllowed(req)) return respond(sendJson, res, 403, { error: "مبدأ درخواست معتبر نیست." });
    if (!isAdmin(req)) return respond(sendJson, res, 401, { error: "نیاز به ورود ادمین است." });
    try {
      const backup = await messageBackupManager.create();
      audit(req, "messages.backup.created", { backupId: backup.id, count: backup.count });
      return respond(sendJson, res, 201, { message: "پشتیبان پیام‌ها ساخته شد.", backup });
    } catch (error) {
      log("error", "messages.backup_failed", { requestId: req.requestId, error: error.message });
      return respond(sendJson, res, 500, { error: "ساخت پشتیبان پیام‌ها ممکن نشد." });
    }
  }
  if (url.pathname.startsWith("/api/admin/message-backups/") && url.pathname.endsWith("/restore") && req.method === "POST") {
    if (!jsonRequestAllowed(req)) return respond(sendJson, res, 415, { error: "نوع محتوای درخواست باید JSON باشد." });
    if (!originAllowed(req)) return respond(sendJson, res, 403, { error: "مبدأ درخواست معتبر نیست." });
    if (!isAdmin(req)) return respond(sendJson, res, 401, { error: "نیاز به ورود ادمین است." });
    try {
      const body = await readBody(req);
      if (typeof body.dryRun !== "boolean" || (body.expectedChecksum !== undefined && typeof body.expectedChecksum !== "string")) {
        return respond(sendJson, res, 400, { error: "پیش‌نمایش یا شناسهٔ یکپارچگی برای بازیابی معتبر نیست." });
      }
      const backupId = decodeURIComponent(url.pathname.slice("/api/admin/message-backups/".length, -"/restore".length));
      const result = await messageBackupManager.restore(backupId, { dryRun: body.dryRun, expectedChecksum: body.expectedChecksum });
      if (!body.dryRun) audit(req, "messages.backup.restored", { backupId, count: result.currentCount });
      return respond(sendJson, res, 200, result);
    } catch (error) {
      if (error.code === "BACKUP_NOT_FOUND") return respond(sendJson, res, 404, { error: "پشتیبان پیام‌ها پیدا نشد." });
      if (error.code === "BACKUP_INVALID") return respond(sendJson, res, 422, { error: "پشتیبان پیام‌ها خراب یا ناسازگار است." });
      if (error.code === "MESSAGE_CONFLICT") return respond(sendJson, res, 409, { error: "پیام‌ها در این فاصله تغییر کرده‌اند؛ دوباره پیش‌نمایش بگیرید.", currentChecksum: error.currentChecksum });
      log("error", "messages.restore_failed", { requestId: req.requestId, error: error.message });
      return respond(sendJson, res, 500, { error: "بازیابی پیام‌ها انجام نشد." });
    }
  }
  if (url.pathname === "/api/admin/messages" && req.method === "GET") {
    if (!isAdmin(req)) return respond(sendJson, res, 401, { error: "نیاز به ورود ادمین است." });
    try {
      const limit = Number(url.searchParams.get("limit") || 20);
      const offset = Number(url.searchParams.get("offset") || 0);
      const status = url.searchParams.get("status") || "all";
      if (!Number.isInteger(limit) || limit < 1 || limit > 100 || !Number.isInteger(offset) || offset < 0 || !["all", "unread", "read", "archived"].includes(status)) {
        return respond(sendJson, res, 400, { error: "فیلتر یا صفحه‌بندی پیام‌ها معتبر نیست." });
      }
      return respond(sendJson, res, 200, await messageRepository.listPage({ limit, offset, status }));
    } catch { return respond(sendJson, res, 500, { error: "خواندن پیام‌ها ممکن نشد." }); }
  }
  if (url.pathname === "/api/admin/stats" && req.method === "GET") {
    if (!isAdmin(req)) return respond(sendJson, res, 401, { error: "نیاز به ورود ادمین است." });
    try {
      const messages = await messageRepository.readAll();
      const auditEvents = await readNdjson(auditFile, 200);
      return respond(sendJson, res, 200, { messages: { total: messages.length, unread: messages.filter((item) => (item.status || "unread") === "unread").length }, audit: auditEvents.slice(0, 20), uptimeSeconds: Math.round(process.uptime()) });
    } catch (error) { log("error", "admin.stats_failed", { requestId: req.requestId, error: error.message }); return respond(sendJson, res, 500, { error: "خواندن آمار ممکن نشد." }); }
  }
  if (url.pathname === "/api/admin/export" && req.method === "GET") {
    if (!isAdmin(req)) return respond(sendJson, res, 401, { error: "نیاز به ورود ادمین است." });
    try {
      audit(req, "backup.exported");
      return respond(sendJson, res, 200, { exportedAt: new Date().toISOString(), profile: getProfile(), site: getSite(), messages: await messageRepository.readAll() });
    } catch { return respond(sendJson, res, 500, { error: "خروجی‌گیری ممکن نشد." }); }
  }
  if (url.pathname.startsWith("/api/admin/messages/") && req.method === "PATCH") {
    if (!jsonRequestAllowed(req)) return respond(sendJson, res, 415, { error: "نوع محتوای درخواست باید JSON باشد." });
    if (!originAllowed(req)) return respond(sendJson, res, 403, { error: "مبدأ درخواست معتبر نیست." });
    if (!isAdmin(req)) return respond(sendJson, res, 401, { error: "نیاز به ورود ادمین است." });
    let messageId;
    try { messageId = decodeURIComponent(url.pathname.slice("/api/admin/messages/".length)); } catch { return respond(sendJson, res, 400, { error: "شناسه پیام معتبر نیست." }); }
    try {
      const body = await readBody(req);
      if (!["read", "archived", "unread"].includes(body.status)) return respond(sendJson, res, 400, { error: "وضعیت پیام معتبر نیست." });
      const updatedMessage = await messageRepository.updateStatus(messageId, body.status);
      if (!updatedMessage) return respond(sendJson, res, 404, { error: "پیام پیدا نشد." });
      audit(req, "message.status_updated", { messageId, status: body.status });
      return respond(sendJson, res, 200, { message: "وضعیت پیام به‌روزرسانی شد.", item: updatedMessage });
    } catch (error) { return respond(sendJson, res, error.message === "body_too_large" ? 413 : 400, { error: "به‌روزرسانی پیام ممکن نشد." }); }
  }
  return false;
}
