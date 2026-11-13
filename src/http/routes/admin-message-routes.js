// Admin message, export, statistics, and message-backup HTTP routes.
// Dependencies are injected so this module can be tested without starting the server.
function respond(sendJson, res, status, body) {
  sendJson(res, status, body);
  return true;
}

export async function handleAdminMessageRoutes(req, res, url, dependencies) {
  const {
    sendJson, readBody, jsonRequestAllowed, originAllowed, authorize,
    messageService, audit, log, readAuditEvents, getProfile, getSite,
    onMessageUpdated = async () => {}
  } = dependencies;
  const forbidden = () => respond(sendJson, res, 403, { error: "دسترسی به این بخش برای حساب شما مجاز نیست." });

  if (url.pathname === "/api/admin/message-backups" && req.method === "GET") {
    if (!authorize(req, "backups:manage")) return forbidden();
    try { return respond(sendJson, res, 200, { items: await messageService.listBackups() }); }
    catch { return respond(sendJson, res, 500, { error: "خواندن فهرست پشتیبان پیام‌ها ممکن نشد." }); }
  }
  if (url.pathname === "/api/admin/message-backups" && req.method === "POST") {
    if (!originAllowed(req)) return respond(sendJson, res, 403, { error: "مبدأ درخواست معتبر نیست." });
    if (!authorize(req, "backups:manage")) return forbidden();
    try {
      const backup = await messageService.createBackup();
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
    if (!authorize(req, "backups:manage")) return forbidden();
    try {
      const body = await readBody(req);
      if (!body || typeof body !== "object" || Array.isArray(body)
        || typeof body.dryRun !== "boolean"
        || (body.expectedChecksum !== undefined && typeof body.expectedChecksum !== "string")) {
        return respond(sendJson, res, 400, { error: "پیش‌نمایش یا شناسهٔ یکپارچگی برای بازیابی معتبر نیست." });
      }
      let backupId;
      try {
        backupId = decodeURIComponent(url.pathname.slice("/api/admin/message-backups/".length, -"/restore".length));
      } catch {
        return respond(sendJson, res, 404, { error: "پشتیبان پیام‌ها پیدا نشد." });
      }
      const result = await messageService.restoreBackup(backupId, { dryRun: body.dryRun, expectedChecksum: body.expectedChecksum });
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
    if (!authorize(req, "messages:read")) return forbidden();
    try {
      const limit = Number(url.searchParams.get("limit") || 20);
      const offset = Number(url.searchParams.get("offset") || 0);
      const status = url.searchParams.get("status") || "all";
      if (!Number.isInteger(limit) || limit < 1 || limit > 100 || !Number.isInteger(offset) || offset < 0 || !["all", "unread", "read", "archived"].includes(status)) {
        return respond(sendJson, res, 400, { error: "فیلتر یا صفحه‌بندی پیام‌ها معتبر نیست." });
      }
      return respond(sendJson, res, 200, await messageService.list({ limit, offset, status }));
    } catch { return respond(sendJson, res, 500, { error: "خواندن پیام‌ها ممکن نشد." }); }
  }
  if (url.pathname === "/api/admin/stats" && req.method === "GET") {
    if (!authorize(req, "stats:read")) return forbidden();
    try {
      const messages = await messageService.getAll();
      const auditEvents = await readAuditEvents();
      return respond(sendJson, res, 200, { messages: { total: messages.length, unread: messages.filter((item) => (item.status || "unread") === "unread").length }, audit: auditEvents.slice(0, 20), uptimeSeconds: Math.round(process.uptime()) });
    } catch (error) { log("error", "admin.stats_failed", { requestId: req.requestId, error: error.message }); return respond(sendJson, res, 500, { error: "خواندن آمار ممکن نشد." }); }
  }
  if (url.pathname === "/api/admin/export" && req.method === "GET") {
    if (!authorize(req, "messages:read")) return forbidden();
    try {
      audit(req, "backup.exported");
      return respond(sendJson, res, 200, { exportedAt: new Date().toISOString(), profile: getProfile(), site: getSite(), messages: await messageService.getAll() });
    } catch { return respond(sendJson, res, 500, { error: "خروجی‌گیری ممکن نشد." }); }
  }
  if (url.pathname.startsWith("/api/admin/messages/") && req.method === "PATCH") {
    if (!jsonRequestAllowed(req)) return respond(sendJson, res, 415, { error: "نوع محتوای درخواست باید JSON باشد." });
    if (!originAllowed(req)) return respond(sendJson, res, 403, { error: "مبدأ درخواست معتبر نیست." });
    if (!authorize(req, "messages:write")) return forbidden();
    let messageId;
    try { messageId = decodeURIComponent(url.pathname.slice("/api/admin/messages/".length)); } catch { return respond(sendJson, res, 400, { error: "شناسه پیام معتبر نیست." }); }
    try {
      const body = await readBody(req);
      if (!["read", "archived", "unread"].includes(body.status)) return respond(sendJson, res, 400, { error: "وضعیت پیام معتبر نیست." });
      const updatedMessage = await messageService.updateStatus(messageId, body.status);
      if (!updatedMessage) return respond(sendJson, res, 404, { error: "پیام پیدا نشد." });
      try {
        await onMessageUpdated(updatedMessage);
      } catch (error) {
        log("error", "messages.notification_failed", { requestId: req.requestId, error: error.message });
      }
      audit(req, "message.status_updated", { messageId, status: body.status });
      return respond(sendJson, res, 200, { message: "وضعیت پیام به‌روزرسانی شد.", item: updatedMessage });
    } catch (error) { return respond(sendJson, res, error.message === "body_too_large" ? 413 : 400, { error: "به‌روزرسانی پیام ممکن نشد." }); }
  }
  if (url.pathname.startsWith("/api/admin/messages/") && req.method === "DELETE") {
    if (!originAllowed(req)) return respond(sendJson, res, 403, { error: "مبدأ درخواست معتبر نیست." });
    if (!authorize(req, "messages:write")) return forbidden();
    let messageId;
    try {
      messageId = decodeURIComponent(url.pathname.slice("/api/admin/messages/".length));
    } catch {
      return respond(sendJson, res, 400, { error: "شناسه پیام معتبر نیست." });
    }
    try {
      const removed = await messageService.remove(messageId);
      if (!removed) return respond(sendJson, res, 404, { error: "پیام پیدا نشد." });
      audit(req, "message.deleted", { messageId });
      return respond(sendJson, res, 200, { message: "پیام حذف شد." });
    } catch (error) {
      log("error", "message.delete_failed", { requestId: req.requestId, error: error.message });
      return respond(sendJson, res, 500, { error: "حذف پیام ممکن نشد." });
    }
  }
  return false;
}
