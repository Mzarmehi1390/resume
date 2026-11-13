import { can } from "../../domain/roles.js";
import { isValidEmail } from "../../domain/identity.js";
import { SESSION_COOKIE_MAX_AGE_SECONDS } from "../../infrastructure/security/session-policy.js";
import { buildExpiredSessionCookie, buildSessionCookie } from "../session-cookie.js";

function respond(sendJson, res, status, body) {
  sendJson(res, status, body);
  return true;
}

function capabilitiesForSession(session) {
  return ["content:read", "content:write", "messages:read", "messages:write", "uploads:write",
    "stats:read", "backups:manage", "users:manage", "settings:write", "notifications:self", "profile:self"]
    .filter((capability) => can(session.role, capability));
}

/**
 * Staff authentication and session management.
 *
 * Login accepts an e-mail plus password. A bare password is still accepted for
 * the bootstrap administrator so an existing deployment/CI integration keeps
 * working until the first named account is created.
 */
export async function handleAdminAuthRoute(req, res, url, {
  sendJson,
  readBody,
  jsonRequestAllowed,
  originAllowed,
  clientAddress,
  secureStringEqual = () => false,
  cookies,
  authService,
  userService,
  defaultAdminEmail = "admin@example.com",
  audit = () => {},
  loginRateLimiter,
  maxLoginAttempts,
  isProduction,
  sessionCookieName = "admin_session",
  log
}) {
  const secureCookie = isProduction;
  const tokenOf = (request) => cookies(request)[sessionCookieName];
  const sessionOf = (request) => {
    const token = tokenOf(request);
    const session = token ? authService.getSession(token) : null;
    if (!session || session.role !== "admin" || !session.userId || !userService) return null;
    const owner = userService.getById(session.userId);
    return owner?.role === "admin" && owner.status === "active" ? session : null;
  };

  if (url.pathname === "/api/admin/login" && req.method === "POST") {
    if (!jsonRequestAllowed(req)) return respond(sendJson, res, 415, { error: "نوع محتوای درخواست باید JSON باشد." });
    if (!originAllowed(req)) return respond(sendJson, res, 403, { error: "مبدأ درخواست معتبر نیست." });

    const client = clientAddress(req);
    if (loginRateLimiter.isLimited(client, maxLoginAttempts)) {
      audit(req, "auth.login.rate_limited");
      return respond(sendJson, res, 429, { error: "تلاش‌های ورود بیش از حد مجاز است. لطفاً کمی بعد دوباره تلاش کنید." });
    }
    // Reserve the attempt synchronously before awaiting request-body I/O so
    // concurrent requests from the same client cannot all pass the limit.
    loginRateLimiter.record(client);

    try {
      const body = await readBody(req);
      const email = typeof body.email === "string" && body.email.trim()
        ? body.email.trim()
        : defaultAdminEmail;
      const password = typeof body.password === "string" ? body.password : "";
      if (!isValidEmail(email) || !password) {
        audit(req, "auth.login.failed");
        return respond(sendJson, res, 401, { error: "ایمیل یا رمز عبور نادرست است." });
      }
      if (!userService) {
        return respond(sendJson, res, 503, { error: "ورود ادمین هنوز در این محیط تنظیم نشده است." });
      }
      if (loginRateLimiter.isLimited(`email:${email.toLowerCase()}`, maxLoginAttempts)) {
        audit(req, "auth.login.rate_limited", { reason: "email" });
        return respond(sendJson, res, 429, { error: "تلاش‌های ورود برای این حساب بیش از حد مجاز است." });
      }

      const result = await userService.authenticate({ email, password });
      if (!result.ok) {
        audit(req, "auth.login.failed");
        return respond(sendJson, res, 401, { error: "ایمیل یا رمز عبور نادرست است." });
      }
      if (result.role !== "admin") {
        audit(req, "auth.login.denied_role", { userId: result.user.id, role: result.role });
        return respond(sendJson, res, 403, { error: "این حساب دسترسی به پنل مدیریت ندارد." });
      }

      let token;
      try {
        token = await authService.createSession({ userId: result.user.id, role: result.role });
      } catch (error) {
        log("error", "session.persist_failed", { requestId: req.requestId, error: error.message });
        return respond(sendJson, res, 503, { error: "ورود موقتاً ممکن نیست. دوباره تلاش کنید." });
      }

      loginRateLimiter.clear(client);
      loginRateLimiter.clear(`email:${email.toLowerCase()}`);
      audit(req, "auth.login.succeeded", { userId: result.user.id, role: result.role });
      res.setHeader("Set-Cookie", buildSessionCookie(sessionCookieName, token, {
        secure: secureCookie,
        maxAgeSeconds: SESSION_COOKIE_MAX_AGE_SECONDS
      }));
      return respond(sendJson, res, 200, {
        message: "ورود موفق بود.",
        user: result.user,
        role: result.role,
        capabilities: capabilitiesForSession({ role: result.role })
      });
    } catch (error) {
      return respond(sendJson, res, error.message === "body_too_large" ? 413 : 400, { error: "اطلاعات ورود معتبر نیست." });
    }
  }

  if (url.pathname === "/api/admin/me" && req.method === "GET") {
    const session = sessionOf(req);
    if (!session) return respond(sendJson, res, 401, { error: "برای مشاهده اطلاعات حساب باید وارد شوید." });
    const user = session.userId && userService ? userService.getById(session.userId) : null;
    return respond(sendJson, res, 200, {
      user,
      role: session.role,
      capabilities: capabilitiesForSession(session),
      legacy: Boolean(session.legacy)
    });
  }

  if (url.pathname === "/api/admin/sessions" && req.method === "GET") {
    const session = sessionOf(req);
    if (!session) return respond(sendJson, res, 401, { error: "برای مشاهده نشست‌ها باید وارد پنل شده باشید." });
    const managesUsers = can(session.role, "users:manage");
    const items = authService.listSessions(tokenOf(req))
      .filter((item) => managesUsers || item.userId === session.userId);
    return respond(sendJson, res, 200, { items });
  }

  const sessionMatch = url.pathname.match(/^\/api\/admin\/sessions\/([0-9a-f-]{36})$/i);
  if (sessionMatch && req.method === "DELETE") {
    if (!originAllowed(req)) return respond(sendJson, res, 403, { error: "مبدأ درخواست معتبر نیست." });
    const session = sessionOf(req);
    if (!session) return respond(sendJson, res, 401, { error: "برای مدیریت نشست‌ها باید وارد پنل شده باشید." });
    try {
      const listed = authService.listSessions(tokenOf(req)).find((item) => item.id === sessionMatch[1]);
      if (!listed) return respond(sendJson, res, 404, { error: "نشست پیدا نشد یا قبلاً باطل شده است." });
      if (!can(session.role, "users:manage") && listed.userId !== session.userId) {
        return respond(sendJson, res, 403, { error: "این نشست به حساب دیگری تعلق دارد." });
      }
      const revoked = await authService.revokeSessionById(sessionMatch[1]);
      if (!revoked) return respond(sendJson, res, 404, { error: "نشست پیدا نشد یا قبلاً باطل شده است." });
      audit(req, "auth.session_revoked");
      if (!sessionOf(req)) {
        res.setHeader("Set-Cookie", buildExpiredSessionCookie(sessionCookieName, { secure: secureCookie }));
      }
      return respond(sendJson, res, 200, { message: "نشست انتخاب‌شده باطل شد." });
    } catch (error) {
      log("error", "session.revoke_persist_failed", { requestId: req.requestId, error: error.message });
      return respond(sendJson, res, 503, { error: "ابطال نشست موقتاً ممکن نیست. دوباره تلاش کنید." });
    }
  }

  if (url.pathname === "/api/admin/logout-all" && req.method === "POST") {
    if (!originAllowed(req)) return respond(sendJson, res, 403, { error: "مبدأ درخواست معتبر نیست." });
    const session = sessionOf(req);
    if (!session) return respond(sendJson, res, 401, { error: "برای خروج از همه نشست‌ها باید وارد پنل شده باشید." });

    try {
      // Only the current account is signed out; a shared browser on a staff
      // workstation must not terminate unrelated administrators.
      const revoked = session.userId
        ? await authService.revokeSessionsForUser(session.userId)
        : await authService.revokeAllSessions();
      audit(req, "auth.logout_all.succeeded", { revokedSessions: revoked });
      res.setHeader("Set-Cookie", buildExpiredSessionCookie(sessionCookieName, { secure: secureCookie }));
      return respond(sendJson, res, 200, { message: "خروج از همه نشست‌های این حساب انجام شد.", revokedSessions: revoked });
    } catch (error) {
      log("error", "session.logout_all_persist_failed", { requestId: req.requestId, error: error.message });
      return respond(sendJson, res, 503, { error: "خروج از همه نشست‌ها موقتاً ممکن نیست. دوباره تلاش کنید." });
    }
  }

  if (url.pathname === "/api/admin/logout" && req.method === "POST") {
    if (!originAllowed(req)) return respond(sendJson, res, 403, { error: "مبدأ درخواست معتبر نیست." });
    const token = tokenOf(req);
    if (token) {
      try {
        await authService.revokeSession(token);
      } catch (error) {
        log("error", "session.logout_persist_failed", { requestId: req.requestId, error: error.message });
        return respond(sendJson, res, 503, { error: "خروج موقتاً ممکن نیست. دوباره تلاش کنید." });
      }
    }
    audit(req, "auth.logout.succeeded");
    res.setHeader("Set-Cookie", buildExpiredSessionCookie(sessionCookieName, { secure: secureCookie }));
    return respond(sendJson, res, 200, { message: "خروج انجام شد." });
  }

  return false;
}
