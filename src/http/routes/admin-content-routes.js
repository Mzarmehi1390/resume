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
    contentBackupManager, audit, log, getProfile, getSite, getDraftProfile = getProfile, getDraftSite = getSite, publishContent, listRevisions, restoreRevision, actorOf = () => null, refreshContent = () => {}
  } = dependencies;
  const canRead = (request) => authorize(request, "content:read");
  const canWrite = (request) => authorize(request, "content:write");
  const forbidden = () => respond(sendJson, res, 403, { error: "دسترسی به این بخش برای حساب شما مجاز نیست." });

  if (url.pathname === "/api/admin/profile" && req.method === "GET") {
    if (!canRead(req)) return forbidden();
    res.setHeader("ETag", `"${contentRepository.get().draftRevision ?? contentRepository.get().revision}"`);
    return respond(sendJson, res, 200, getDraftProfile());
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
      const revision = contentRepository.get().draftRevision ?? contentRepository.get().revision;
      res.setHeader("ETag", `"${revision}"`);
      return respond(sendJson, res, 200, { message: "پیش‌نویس پروفایل ذخیره شد.", profile: getDraftProfile(), revision, draftRevision: revision });
    } catch (error) {
      if (error.code === "REVISION_CONFLICT") return respond(sendJson, res, 409, { error: "پروفایل در نشست دیگری تغییر کرده است. دوباره دریافت و سپس ویرایش کنید.", currentRevision: error.currentRevision });
      return respond(sendJson, res, error.message === "body_too_large" ? 413 : 400, { error: "اطلاعات پروفایل معتبر نیست." });
    }
  }
  if (url.pathname === "/api/admin/site" && req.method === "GET") {
    if (!canRead(req)) return forbidden();
    return respond(sendJson, res, 200, { ...getDraftSite(), profile: getDraftProfile(), revision: contentRepository.get().draftRevision ?? contentRepository.get().revision, draftRevision: contentRepository.get().draftRevision ?? contentRepository.get().revision, publishedRevision: contentRepository.get().publishedRevision ?? contentRepository.get().revision });
  }
  if (url.pathname === "/api/admin/site" && req.method === "PUT") {
    if (!jsonRequestAllowed(req)) return respond(sendJson, res, 415, { error: "نوع محتوای درخواست باید JSON باشد." });
    if (!originAllowed(req)) return respond(sendJson, res, 403, { error: "مبدأ درخواست معتبر نیست." });
    if (!canWrite(req)) return forbidden();
    try {
      const nextSite = await readBody(req, CONTENT_BODY_LIMIT_BYTES);
      if (!validSite(nextSite) || (nextSite.profile && !validProfile(nextSite.profile))) return respond(sendJson, res, 400, { error: "ساختار محتوای سایت معتبر نیست." });
      if (!Number.isSafeInteger(nextSite.revision) || nextSite.revision < 1) return respond(sendJson, res, 428, { error: "نسخهٔ محتوا ارسال نشده است. صفحه را تازه‌سازی کنید." });
      // Branding and navigation are administrator-only settings; editors may
      // change content but must not silently alter the site identity.
      if (!authorize(req, "settings:write") && JSON.stringify(nextSite.settings) !== JSON.stringify(getDraftSite().settings)) {
        return respond(sendJson, res, 403, { error: "تغییر تنظیمات سایت فقط برای مدیر مجاز است." });
      }
      const expectedRevision = Number.isSafeInteger(nextSite.draftRevision) ? nextSite.draftRevision : nextSite.revision;
      if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 1) return respond(sendJson, res, 428, { error: "نسخهٔ پیش‌نویس ارسال نشده است. صفحه را تازه‌سازی کنید." });
      await saveSite(nextSite, expectedRevision);
      audit(req, "site.updated", { sections: Object.keys(nextSite) });
      const revision = contentRepository.get().draftRevision ?? contentRepository.get().revision;
      return respond(sendJson, res, 200, { message: "پیش‌نویس محتوا ذخیره شد.", site: { ...getDraftSite(), profile: getDraftProfile() }, revision, draftRevision: revision, publishedRevision: contentRepository.get().publishedRevision ?? revision });
    } catch (error) {
      if (error.code === "REVISION_CONFLICT") return respond(sendJson, res, 409, { error: "این محتوا در نشست دیگری تغییر کرده است. تغییرات خود را کپی کنید، صفحه را تازه‌سازی و سپس دوباره اعمال کنید.", currentRevision: error.currentRevision });
      return respond(sendJson, res, error.message === "body_too_large" ? 413 : 400, { error: "اطلاعات سایت معتبر نیست." });
    }
  }

  if (url.pathname === "/api/admin/publish" && req.method === "POST") {
    if (!jsonRequestAllowed(req)) return respond(sendJson, res, 415, { error: "نوع محتوای درخواست باید JSON باشد." });
    if (!originAllowed(req)) return respond(sendJson, res, 403, { error: "مبدأ درخواست معتبر نیست." });
    if (!authorize(req, "content:publish")) return forbidden();
    try {
      const body = await readBody(req);
      if (!Number.isSafeInteger(body.expectedRevision) || body.expectedRevision < 1) {
        return respond(sendJson, res, 428, { error: "نسخهٔ پیش‌نویس برای انتشار معتبر نیست." });
      }
      const actor = actorOf(req);
      const result = await publishContent(body.expectedRevision, actor?.userId || null);
      refreshContent();
      audit(req, "content.published", { draftRevision: body.expectedRevision, publishedRevision: result.publishedRevision });
      res.setHeader("Cache-Control", "no-store");
      return respond(sendJson, res, 200, {
        message: "نسخهٔ پیش‌نویس منتشر شد.",
        revision: result.revision,
        draftRevision: result.draftRevision,
        publishedRevision: result.publishedRevision
      });
    } catch (error) {
      if (error.code === "REVISION_CONFLICT") return respond(sendJson, res, 409, { error: "پیش‌نویس در نشست دیگری تغییر کرده است. دوباره بارگذاری کنید.", currentRevision: error.currentRevision });
      return respond(sendJson, res, 400, { error: "انتشار این نسخه انجام نشد." });
    }
  }
  if (url.pathname === "/api/admin/revisions" && req.method === "GET") {
    if (!canRead(req)) return forbidden();
    res.setHeader("Cache-Control", "no-store");
    return respond(sendJson, res, 200, { items: listRevisions() });
  }
  if (url.pathname.startsWith("/api/admin/revisions/") && url.pathname.endsWith("/restore") && req.method === "POST") {
    if (!jsonRequestAllowed(req)) return respond(sendJson, res, 415, { error: "نوع محتوای درخواست باید JSON باشد." });
    if (!originAllowed(req)) return respond(sendJson, res, 403, { error: "مبدأ درخواست معتبر نیست." });
    if (!canWrite(req)) return forbidden();
    try {
      const body = await readBody(req);
      if (!Number.isSafeInteger(body.expectedRevision) || body.expectedRevision < 1) return respond(sendJson, res, 428, { error: "نسخهٔ پیش‌نویس ارسال نشده است." });
      const revisionId = decodeURIComponent(url.pathname.slice("/api/admin/revisions/".length, -"/restore".length));
      const restored = await restoreRevision(revisionId, body.expectedRevision);
      refreshContent();
      audit(req, "content.revision.restored", { revisionId, draftRevision: restored.draftRevision });
      return respond(sendJson, res, 200, { message: "نسخه به پیش‌نویس بازگردانده شد؛ برای عمومی‌شدن آن را منتشر کنید.", revision: restored.revision, draftRevision: restored.draftRevision });
    } catch (error) {
      if (error.code === "REVISION_CONFLICT") return respond(sendJson, res, 409, { error: "پیش‌نویس در نشست دیگری تغییر کرده است.", currentRevision: error.currentRevision });
      if (error.code === "REVISION_NOT_FOUND") return respond(sendJson, res, 404, { error: "نسخهٔ موردنظر پیدا نشد." });
      return respond(sendJson, res, 400, { error: "بازگردانی نسخه انجام نشد." });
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
      if (typeof body.dryRun !== "boolean" || !Number.isSafeInteger(body.expectedRevision) || body.expectedRevision < 1) {
        return respond(sendJson, res, 400, { error: "پیش‌نمایش یا شمارهٔ نسخه برای بازیابی معتبر نیست." });
      }
      const backupId = decodeURIComponent(url.pathname.slice("/api/admin/backups/".length, -"/restore".length));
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
