import { SESSION_COOKIE_MAX_AGE_SECONDS } from "../../infrastructure/security/session-policy.js";

export async function handleAdminAuthRoute(req, res, url, {
  sendJson,
  readBody,
  jsonRequestAllowed,
  originAllowed,
  clientAddress,
  secureStringEqual,
  cookies,
  authService,
  audit = () => {},
  loginRateLimiter,
  maxLoginAttempts,
  adminPassword,
  isProduction,
  sessionCookieName = "admin_session",
  log
}) {
  if (url.pathname === "/api/admin/login" && req.method === "POST") {
    if (!jsonRequestAllowed(req)) {
      sendJson(res, 415, { error: "نوع محتوای درخواست باید JSON باشد." });
      return true;
    }
    if (!originAllowed(req)) {
      sendJson(res, 403, { error: "مبدأ درخواست معتبر نیست." });
      return true;
    }

    try {
      const client = clientAddress(req);
      if (loginRateLimiter.isLimited(client, maxLoginAttempts)) {
        audit(req, "auth.login.rate_limited");
        sendJson(res, 429, { error: "تلاش‌های ورود بیش از حد مجاز است. لطفاً کمی بعد دوباره تلاش کنید." });
        return true;
      }

      if (!adminPassword) {
        sendJson(res, 503, { error: "ورود ادمین هنوز در محیط production تنظیم نشده است." });
        return true;
      }

      // Reserve the attempt synchronously before awaiting request-body I/O so
      // concurrent requests from the same client cannot all pass the limit.
      loginRateLimiter.record(client);
      const body = await readBody(req);
      if (!secureStringEqual(body.password || "", adminPassword)) {
        audit(req, "auth.login.failed");
        sendJson(res, 401, { error: "رمز عبور نادرست است." });
        return true;
      }

      let token;
      try {
        token = await authService.createSession();
      } catch (error) {
        log("error", "session.persist_failed", { requestId: req.requestId, error: error.message });
        sendJson(res, 503, { error: "ورود موقتاً ممکن نیست. دوباره تلاش کنید." });
        return true;
      }

      loginRateLimiter.clear(client);
      audit(req, "auth.login.succeeded");
      res.setHeader("Set-Cookie", `${sessionCookieName}=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_COOKIE_MAX_AGE_SECONDS}${isProduction ? "; Secure" : ""}`);
      sendJson(res, 200, { message: "ورود موفق بود." });
      return true;
    } catch (error) {
      sendJson(res, error.message === "body_too_large" ? 413 : 400, { error: "اطلاعات ورود معتبر نیست." });
      return true;
    }
  }

  if (url.pathname === "/api/admin/sessions" && req.method === "GET") {
    const token = cookies(req)[sessionCookieName];
    if (!token || !authService.isAuthenticated(token)) {
      sendJson(res, 401, { error: "برای مشاهده نشست‌ها باید وارد پنل شده باشید." });
      return true;
    }
    sendJson(res, 200, { items: authService.listSessions(token) });
    return true;
  }

  const sessionMatch = url.pathname.match(/^\/api\/admin\/sessions\/([0-9a-f-]{36})$/i);
  if (sessionMatch && req.method === "DELETE") {
    if (!originAllowed(req)) {
      sendJson(res, 403, { error: "مبدأ درخواست معتبر نیست." });
      return true;
    }
    const token = cookies(req)[sessionCookieName];
    if (!token || !authService.isAuthenticated(token)) {
      sendJson(res, 401, { error: "برای مدیریت نشست‌ها باید وارد پنل شده باشید." });
      return true;
    }
    try {
      const revoked = await authService.revokeSessionById(sessionMatch[1]);
      if (!revoked) {
        sendJson(res, 404, { error: "نشست پیدا نشد یا قبلاً باطل شده است." });
        return true;
      }
      audit(req, "auth.session_revoked");
      if (!authService.isAuthenticated(token)) {
        res.setHeader("Set-Cookie", `${sessionCookieName}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${isProduction ? "; Secure" : ""}`);
      }
      sendJson(res, 200, { message: "نشست انتخاب‌شده باطل شد." });
    } catch (error) {
      log("error", "session.revoke_persist_failed", { requestId: req.requestId, error: error.message });
      sendJson(res, 503, { error: "ابطال نشست موقتاً ممکن نیست. دوباره تلاش کنید." });
    }
    return true;
  }

  if (url.pathname === "/api/admin/logout-all" && req.method === "POST") {
    if (!originAllowed(req)) {
      sendJson(res, 403, { error: "مبدأ درخواست معتبر نیست." });
      return true;
    }

    const token = cookies(req)[sessionCookieName];
    if (!token || !authService.isAuthenticated(token)) {
      sendJson(res, 401, { error: "برای خروج از همه نشست‌ها باید وارد پنل شده باشید." });
      return true;
    }

    try {
      const revoked = await authService.revokeAllSessions();
      audit(req, "auth.logout_all.succeeded", { revokedSessions: revoked });
      res.setHeader("Set-Cookie", `${sessionCookieName}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${isProduction ? "; Secure" : ""}`);
      sendJson(res, 200, { message: "خروج از همه نشست‌ها انجام شد.", revokedSessions: revoked });
    } catch (error) {
      log("error", "session.logout_all_persist_failed", { requestId: req.requestId, error: error.message });
      sendJson(res, 503, { error: "خروج از همه نشست‌ها موقتاً ممکن نیست. دوباره تلاش کنید." });
    }
    return true;
  }

  if (url.pathname === "/api/admin/logout" && req.method === "POST") {
    if (!originAllowed(req)) {
      sendJson(res, 403, { error: "مبدأ درخواست معتبر نیست." });
      return true;
    }

    const token = cookies(req)[sessionCookieName];
    if (token) {
      try {
        await authService.revokeSession(token);
      } catch (error) {
        log("error", "session.logout_persist_failed", { requestId: req.requestId, error: error.message });
        sendJson(res, 503, { error: "خروج موقتاً ممکن نیست. دوباره تلاش کنید." });
        return true;
      }
    }

    audit(req, "auth.logout.succeeded");
    res.setHeader("Set-Cookie", `${sessionCookieName}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${isProduction ? "; Secure" : ""}`);
    sendJson(res, 200, { message: "خروج انجام شد." });
    return true;
  }

  return false;
}
