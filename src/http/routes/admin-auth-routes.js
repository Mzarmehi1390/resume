import { hashSessionToken } from "../../infrastructure/security/session-tokens.js";

export async function handleAdminAuthRoute(req, res, url, {
  sendJson,
  readBody,
  jsonRequestAllowed,
  originAllowed,
  clientAddress,
  secureStringEqual,
  cookies,
  sessions,
  loginAttempts,
  requestWindowMs,
  maxLoginAttempts,
  adminPassword,
  persistSessions,
  createToken,
  isProduction,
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
      const now = Date.now();
      const attempts = (loginAttempts.get(client) || []).filter((time) => now - time < requestWindowMs);
      if (attempts.length >= maxLoginAttempts) {
        sendJson(res, 429, { error: "تلاش‌های ورود بیش از حد مجاز است. لطفاً کمی بعد دوباره تلاش کنید." });
        return true;
      }

      const body = await readBody(req);
      if (!adminPassword) {
        sendJson(res, 503, { error: "ورود ادمین هنوز در محیط production تنظیم نشده است." });
        return true;
      }
      if (!secureStringEqual(body.password || "", adminPassword)) {
        loginAttempts.set(client, [...attempts, now]);
        sendJson(res, 401, { error: "رمز عبور نادرست است." });
        return true;
      }

      loginAttempts.delete(client);
      const token = createToken();
      sessions.set(hashSessionToken(token), Date.now());
      try {
        await persistSessions();
      } catch (error) {
        sessions.delete(hashSessionToken(token));
        log("error", "session.persist_failed", { requestId: req.requestId, error: error.message });
        sendJson(res, 503, { error: "ورود موقتاً ممکن نیست. دوباره تلاش کنید." });
        return true;
      }

      res.setHeader("Set-Cookie", `admin_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${isProduction ? "; Secure" : ""}`);
      sendJson(res, 200, { message: "ورود موفق بود." });
      return true;
    } catch (error) {
      sendJson(res, error.message === "body_too_large" ? 413 : 400, { error: "اطلاعات ورود معتبر نیست." });
      return true;
    }
  }

  if (url.pathname === "/api/admin/logout" && req.method === "POST") {
    if (!originAllowed(req)) {
      sendJson(res, 403, { error: "مبدأ درخواست معتبر نیست." });
      return true;
    }

    const token = cookies(req).admin_session;
    if (token) sessions.delete(hashSessionToken(token));
    if (token) {
      try {
        await persistSessions();
      } catch (error) {
        log("error", "session.logout_persist_failed", { requestId: req.requestId, error: error.message });
        sendJson(res, 503, { error: "خروج موقتاً ممکن نیست. دوباره تلاش کنید." });
        return true;
      }
    }

    res.setHeader("Set-Cookie", `admin_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${isProduction ? "; Secure" : ""}`);
    sendJson(res, 200, { message: "خروج انجام شد." });
    return true;
  }

  return false;
}
