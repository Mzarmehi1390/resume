// Admin profile, site content, and content-backup HTTP routes.
// Dependencies are injected so the handlers can be tested independently.

// The domain permits ~100 posts of up to 10k characters each, so the default
// 10 KB request-body limit used for login is far too small for content saves.
export const CONTENT_BODY_LIMIT_BYTES = 2 * 1024 * 1024;

function respond(sendJson, res, status, body) {
  sendJson(res, status, body);
  return true;
}

export async function handleAdminContentRoutes(req, res, url, dependencies) {
  const {
    sendJson, readBody, jsonRequestAllowed, originAllowed, authorize,
    validProfile, validSite, contentRepository, saveProfile, saveSite,
    contentBackupManager, audit, log, getProfile, getSite, refreshContent = () => {}
  } = dependencies;
  const canRead = (request) => authorize(request, "content:read");
  const canWrite = (request) => authorize(request, "content:write");
  const forbidden = () => respond(sendJson, res, 403, { error: "دسترسی به این بخش برای حساب شما مجاز نیست." });

  if (url.pathname === "/api/admin/profile" && req.method === "GET") {
    if (!canRead(req)) return forbidden();
    res.setHeader("ETag", `"${contentRepository.get().revision}"`);
    return respond(sendJson, res, 200, getProfile());
  }
  if (url.pathname === "/api/admin/profile" && req.method === "PUT") {
    if (!jsonRequestAllowed(req)) return respond(sendJson, res, 415, { error: "نوع محتوای درخواست باید JSON باشد." });
    if (!originAllowed(req)) return respond(sendJson, res, 403, { error: "مبدأ درخواست معتبر نیست." });
    if (!canWrite(req)) return forbidden();
    try {
      const nextProfile = await readBody(req, CONTENT_BODY_LIMIT_BYTES);
      if (!validProfile(nextProfile)) return respond(sendJson, res, 400, { error: "ساختار پروفایل معتبر نیست." });
      const expectedRevision = Number(String(req.headers["if-match"] || "").replace(/"/g, ""));
      if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 1) return respond(sendJson, res, 428, { error: "نسخهٔ محتوا ارسال نشده است. ابتدا پروفایل را دوباره دریافت کنید." });
      await saveProfile(nextProfile, expectedRevision);
      audit(req, "profile.updated");
      res.setHeader("ETag", `"${contentRepository.get().revision}"`);
      return respond(sendJson, res, 200, { message: "پروفایل ذخیره شد.", profile: getProfile(), revision: contentRepository.get().revision });
    } catch (error) {
      if (error.code === "REVISION_CONFLICT") return respond(sendJson, res, 409, { error: "پروفایل در نشست دیگری تغییر کرده است. دوباره دریافت و سپس ویرایش کنید.", currentRevision: error.currentRevision });
      return respond(sendJson, res, error.message === "body_too_large" ? 413 : 400, { error: "اطلاعات پروفایل معتبر نیست." });
    }
  }
  if (url.pathname === "/api/admin/site" && req.method === "GET") {
    if (!canRead(req)) return forbidden();
    return respond(sendJson, res, 200, { ...getSite(), profile: getProfile(), revision: contentRepository.get().revision });
  }
  if (url.pathname === "/api/admin/site" && req.method === "PUT") {
    if (!jsonRequestAllowed(req)) return respond(sendJson, res, 415, { error: "نوع محتوای درخواست باید JSON باشد." });
    if (!originAllowed(req)) return respond(sendJson, res, 403, { error: "مبدأ درخواست معتبر نیست." });
    if (!canWrite(req)) return forbidden();
    try {
      const nextSite = await readBody(req, CONTENT_BODY_LIMIT_BYTES);
      if (!validSite(nextSite) || (nextSite.profile && !validProfile(nextSite.profile))) return respond(sendJson, res, 400, { error: "ساختار محتوای سایت معتبر نیست." });
      if (!Number.isSafeInteger(nextSite.revision) || nextSite.revision < 1) return respond(sendJson, res, 428, { error: "نسخهٔ محتوا ارسال نشده است. صفحه را تازه‌سازی کنید." });
      // Keep branding/navigation behind the explicit settings capability; the
      // current single-owner policy grants it only to the active site owner.
      const currentSite = getSite();
      if (!authorize(req, "settings:write") && (
        JSON.stringify(nextSite.settings) !== JSON.stringify(currentSite.settings) ||
        JSON.stringify(nextSite.navigation) !== JSON.stringify(currentSite.navigation)
      )) {
        return respond(sendJson, res, 403, { error: "تغییر تنظیمات و منوی سایت فقط برای مدیر مجاز است." });
      }
      await saveSite(nextSite, nextSite.revision);
      audit(req, "site.updated", { sections: Object.keys(nextSite) });
      return respond(sendJson, res, 200, { message: "محتوای کامل سایت ذخیره شد.", site: { ...getSite(), profile: getProfile() }, revision: contentRepository.get().revision });
    } catch (error) {
      if (error.code === "REVISION_CONFLICT") return respond(sendJson, res, 409, { error: "این محتوا در نشست دیگری تغییر کرده است. تغییرات خود را کپی کنید، صفحه را تازه‌سازی و سپس دوباره اعمال کنید.", currentRevision: error.currentRevision });
      return respond(sendJson, res, error.message === "body_too_large" ? 413 : 400, { error: "اطلاعات سایت معتبر نیست." });
    }
  }
  if (url.pathname === "/api/admin/backups" && req.method === "GET") {
    if (!authorize(req, "backups:manage")) return forbidden();
    try { return respond(sendJson, res, 200, { items: await contentBackupManager.list() }); }
    catch { return respond(sendJson, res, 500, { error: "خواندن فهرست نسخه‌های پشتیبان ممکن نشد." }); }
  }
  if (url.pathname === "/api/admin/backups" && req.method === "POST") {
    if (!originAllowed(req)) return respond(sendJson, res, 403, { error: "مبدأ درخواست معتبر نیست." });
    if (!authorize(req, "backups:manage")) return forbidden();
    try {
      const backup = await contentBackupManager.create();
      audit(req, "content.backup.created", { backupId: backup.id, revision: backup.revision });
      return respond(sendJson, res, 201, { message: "نسخهٔ پشتیبان ایجاد شد.", backup });
    } catch (error) {
      log("error", "content.backup_failed", { requestId: req.requestId, error: error.message });
      return respond(sendJson, res, 500, { error: "ساخت نسخهٔ پشتیبان ممکن نشد." });
    }
  }
  if (url.pathname.startsWith("/api/admin/backups/") && url.pathname.endsWith("/restore") && req.method === "POST") {
    if (!jsonRequestAllowed(req)) return respond(sendJson, res, 415, { error: "نوع محتوای درخواست باید JSON باشد." });
    if (!originAllowed(req)) return respond(sendJson, res, 403, { error: "مبدأ درخواست معتبر نیست." });
    if (!authorize(req, "backups:manage")) return forbidden();
    try {
      const body = await readBody(req);
      if (!body || typeof body !== "object" || Array.isArray(body)
        || typeof body.dryRun !== "boolean" || !Number.isSafeInteger(body.expectedRevision) || body.expectedRevision < 1) {
        return respond(sendJson, res, 400, { error: "پیش‌نمایش یا شمارهٔ نسخه برای بازیابی معتبر نیست." });
      }
      let backupId;
      try {
        backupId = decodeURIComponent(url.pathname.slice("/api/admin/backups/".length, -"/restore".length));
      } catch {
        return respond(sendJson, res, 404, { error: "نسخهٔ پشتیبان پیدا نشد." });
      }
      const result = await contentBackupManager.restore(backupId, { dryRun: body.dryRun, expectedRevision: body.expectedRevision });
      if (!body.dryRun) {
        refreshContent();
        audit(req, "content.backup.restored", { backupId, revision: result.currentRevision });
      }
      return respond(sendJson, res, 200, result);
    } catch (error) {
      if (error.code === "BACKUP_NOT_FOUND") return respond(sendJson, res, 404, { error: "نسخهٔ پشتیبان پیدا نشد." });
      if (error.code === "BACKUP_INVALID") return respond(sendJson, res, 422, { error: "نسخهٔ پشتیبان خراب یا ناسازگار است." });
      if (error.code === "REVISION_CONFLICT") return respond(sendJson, res, 409, { error: "محتوا در نشست دیگری تغییر کرده است؛ دوباره دریافت و پیش‌نمایش کنید.", currentRevision: error.currentRevision });
      log("error", "content.restore_failed", { requestId: req.requestId, error: error.message });
      return respond(sendJson, res, 500, { error: "بازیابی نسخهٔ پشتیبان انجام نشد." });
    }
  }
  return false;
}
