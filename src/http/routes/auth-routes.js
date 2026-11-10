import { can } from "../../domain/roles.js";
import { buildExpiredSessionCookie, buildSessionCookie } from "../session-cookie.js";
import { SESSION_COOKIE_MAX_AGE_SECONDS } from "../../infrastructure/security/session-policy.js";

function respond(sendJson, res, status, body) {
  sendJson(res, status, body);
  return true;
}

const CAPABILITY_LIST = ["content:read", "content:write", "messages:read", "messages:write",
  "uploads:write", "stats:read", "backups:manage", "users:manage", "settings:write",
  "notifications:self", "profile:self"];

function capabilitiesFor(role) {
  return CAPABILITY_LIST.filter((capability) => can(role, capability));
}

/**
 * Public account endpoints (register, sign in, profile, sessions).
 *
 * These routes are intentionally separate from `/api/admin/*`: a member account
 * can never reach staff-only handlers even if a future capability is added,
 * because authorization is checked against an explicit capability name.
 */
export async function handleAuthRoutes(req, res, url, {
  sendJson,
  readBody,
  jsonRequestAllowed,
  originAllowed,
  clientAddress,
  cookies,
  authService,
  userService,
  sessionCookieName = "admin_session",
  isProduction = false,
  allowRegistration = true,
  loginRateLimiter,
  registerRateLimiter,
  maxLoginAttempts = 10,
  maxRegistrations = 3,
  audit = () => {},
  log = () => {}
}) {
  const tokenOf = (request) => cookies(request)[sessionCookieName];
  const sessionOf = (request) => {
    const token = tokenOf(request);
    return token ? authService.getSession(token) : null;
  };
  const secureCookie = isProduction;

  if (url.pathname === "/api/auth/config" && req.method === "GET") {
    return respond(sendJson, res, 200, { allowRegistration: Boolean(allowRegistration) });
  }

  async function startSession(sessionUser) {
    const token = await authService.createSession({ userId: sessionUser.id, role: sessionUser.role });
    return token;
  }

  if (url.pathname === "/api/auth/register" && req.method === "POST") {
    if (!allowRegistration) return respond(sendJson, res, 403, { error: "ثبت‌نام در حال حاضر غیرفعال است." });
    if (!jsonRequestAllowed(req)) return respond(sendJson, res, 415, { error: "نوع محتوای درخواست باید JSON باشد." });
    if (!originAllowed(req)) return respond(sendJson, res, 403, { error: "مبدأ درخواست معتبر نیست." });

    const client = clientAddress(req);
    if (registerRateLimiter.isLimited(client, maxRegistrations)) {
      return respond(sendJson, res, 429, { error: "تعداد ثبت‌نام‌ها از این دستگاه زیاد است. کمی بعد تلاش کنید." });
    }
    registerRateLimiter.record(client);

    try {
      const body = await readBody(req);
      if (String(body.website || "").trim()) return respond(sendJson, res, 400, { error: "درخواست معتبر نیست." });
      const user = await userService.register({
        name: body.name,
        email: body.email,
        password: body.password
      });
      const token = await startSession(user);
      audit(req, "auth.register.succeeded", { userId: user.id });
      res.setHeader("Set-Cookie", buildSessionCookie(sessionCookieName, token, {
        secure: secureCookie,
        maxAgeSeconds: SESSION_COOKIE_MAX_AGE_SECONDS
      }));
      return respond(sendJson, res, 201, {
        message: "حساب شما ساخته شد.",
        user,
        role: user.role,
        capabilities: capabilitiesFor(user.role)
      });
    } catch (error) {
      if (error.code === "EMAIL_TAKEN") return respond(sendJson, res, 409, { error: "این ایمیل قبلاً ثبت شده است." });
      if (error.code === "WEAK_PASSWORD") return respond(sendJson, res, 400, { error: "رمز عبور باید حداقل ۱۰ نویسه باشد." });
      if (error.code === "INVALID_INPUT") return respond(sendJson, res, 400, { error: "نام و ایمیل معتبر وارد کنید." });
      log("error", "auth.register_failed", { requestId: req.requestId, error: error.message });
      return respond(sendJson, res, error.message === "body_too_large" ? 413 : 400, { error: "ساخت حساب ممکن نشد." });
    }
  }

  if (url.pathname === "/api/auth/login" && req.method === "POST") {
    if (!jsonRequestAllowed(req)) return respond(sendJson, res, 415, { error: "نوع محتوای درخواست باید JSON باشد." });
    if (!originAllowed(req)) return respond(sendJson, res, 403, { error: "مبدأ درخواست معتبر نیست." });

    const client = clientAddress(req);
    if (loginRateLimiter.isLimited(client, maxLoginAttempts)) {
      return respond(sendJson, res, 429, { error: "تلاش‌های ورود بیش از حد مجاز است. کمی بعد دوباره تلاش کنید." });
    }
    loginRateLimiter.record(client);

    try {
      const body = await readBody(req);
      const email = typeof body.email === "string" ? body.email : "";
      const password = typeof body.password === "string" ? body.password : "";
      if (!email || !password) return respond(sendJson, res, 401, { error: "ایمیل یا رمز عبور نادرست است." });

      const result = await userService.authenticate({ email, password });
      if (!result.ok) {
        audit(req, "auth.member_login.failed");
        if (result.reason === "ACCOUNT_DISABLED") {
          return respond(sendJson, res, 403, { error: "این حساب غیرفعال شده است." });
        }
        return respond(sendJson, res, 401, { error: "ایمیل یا رمز عبور نادرست است." });
      }
      const token = await startSession(result.user);
      loginRateLimiter.clear(client);
      audit(req, "auth.member_login.succeeded", { userId: result.user.id });
      res.setHeader("Set-Cookie", buildSessionCookie(sessionCookieName, token, {
        secure: secureCookie,
        maxAgeSeconds: SESSION_COOKIE_MAX_AGE_SECONDS
      }));
      return respond(sendJson, res, 200, {
        message: "ورود موفق بود.",
        user: result.user,
        role: result.role,
        capabilities: capabilitiesFor(result.role)
      });
    } catch (error) {
      log("error", "auth.member_login_failed", { requestId: req.requestId, error: error.message });
      return respond(sendJson, res, error.message === "body_too_large" ? 413 : 400, { error: "اطلاعات ورود معتبر نیست." });
    }
  }

  if (url.pathname === "/api/auth/logout" && req.method === "POST") {
    if (!originAllowed(req)) return respond(sendJson, res, 403, { error: "مبدأ درخواست معتبر نیست." });
    const token = tokenOf(req);
    if (token) await authService.revokeSession(token).catch((error) => {
      log("error", "session.logout_persist_failed", { requestId: req.requestId, error: error.message });
    });
    res.setHeader("Set-Cookie", buildExpiredSessionCookie(sessionCookieName, { secure: secureCookie }));
    return respond(sendJson, res, 200, { message: "خروج انجام شد." });
  }

  if (url.pathname === "/api/auth/me" && req.method === "GET") {
    const session = sessionOf(req);
    if (!session || !session.userId) return respond(sendJson, res, 401, { error: "برای مشاهده حساب وارد شوید." });
    const user = userService.getById(session.userId);
    if (!user || user.status !== "active") return respond(sendJson, res, 401, { error: "این حساب در دسترس نیست." });
    return respond(sendJson, res, 200, { user, role: session.role, capabilities: capabilitiesFor(session.role) });
  }

  if (url.pathname === "/api/auth/me" && req.method === "PATCH") {
    if (!jsonRequestAllowed(req)) return respond(sendJson, res, 415, { error: "نوع محتوای درخواست باید JSON باشد." });
    if (!originAllowed(req)) return respond(sendJson, res, 403, { error: "مبدأ درخواست معتبر نیست." });
    const session = sessionOf(req);
    if (!session || !session.userId) return respond(sendJson, res, 401, { error: "برای ویرایش حساب وارد شوید." });
    try {
      const body = await readBody(req);
      const user = await userService.updateSelf(session.userId, { name: body.name, email: body.email });
      audit(req, "auth.profile.updated", { userId: session.userId });
      return respond(sendJson, res, 200, { message: "اطلاعات حساب ذخیره شد.", user });
    } catch (error) {
      if (error.code === "EMAIL_TAKEN") return respond(sendJson, res, 409, { error: "این ایمیل قبلاً ثبت شده است." });
      return respond(sendJson, res, 400, { error: "اطلاعات حساب معتبر نیست." });
    }
  }

  if (url.pathname === "/api/auth/password" && req.method === "POST") {
    if (!jsonRequestAllowed(req)) return respond(sendJson, res, 415, { error: "نوع محتوای درخواست باید JSON باشد." });
    if (!originAllowed(req)) return respond(sendJson, res, 403, { error: "مبدأ درخواست معتبر نیست." });
    const session = sessionOf(req);
    if (!session || !session.userId) return respond(sendJson, res, 401, { error: "برای تغییر رمز وارد شوید." });
    try {
      const body = await readBody(req);
      await userService.changePassword(session.userId, {
        currentPassword: body.currentPassword,
        newPassword: body.newPassword
      });
      // A password change invalidates every session, including this one.
      await authService.revokeSessionsForUser(session.userId);
      audit(req, "auth.password.changed", { userId: session.userId });
      res.setHeader("Set-Cookie", buildExpiredSessionCookie(sessionCookieName, { secure: secureCookie }));
      return respond(sendJson, res, 200, { message: "رمز عبور تغییر کرد. دوباره وارد شوید.", reauthenticate: true });
    } catch (error) {
      if (error.code === "INVALID_CREDENTIALS") return respond(sendJson, res, 400, { error: "رمز فعلی نادرست است." });
      if (error.code === "WEAK_PASSWORD") return respond(sendJson, res, 400, { error: "رمز جدید باید حداقل ۱۰ نویسه باشد." });
      return respond(sendJson, res, 400, { error: "تغییر رمز ممکن نشد." });
    }
  }

  if (url.pathname === "/api/auth/sessions" && req.method === "GET") {
    const session = sessionOf(req);
    if (!session || !session.userId) return respond(sendJson, res, 401, { error: "برای مشاهده نشست‌ها وارد شوید." });
    const items = authService.listSessions(tokenOf(req))
      .filter((item) => item.userId === session.userId);
    return respond(sendJson, res, 200, { items });
  }

  const sessionMatch = url.pathname.match(/^\/api\/auth\/sessions\/([0-9a-f-]{36})$/i);
  if (sessionMatch && req.method === "DELETE") {
    if (!originAllowed(req)) return respond(sendJson, res, 403, { error: "مبدأ درخواست معتبر نیست." });
    const session = sessionOf(req);
    if (!session || !session.userId) return respond(sendJson, res, 401, { error: "برای مدیریت نشست‌ها وارد شوید." });
    const listed = authService.listSessions(tokenOf(req)).find((item) => item.id === sessionMatch[1]);
    if (!listed) return respond(sendJson, res, 404, { error: "نشست پیدا نشد." });
    if (listed.userId !== session.userId) return respond(sendJson, res, 403, { error: "این نشست به حساب دیگری تعلق دارد." });
    try {
      await authService.revokeSessionById(sessionMatch[1]);
      if (!sessionOf(req)) res.setHeader("Set-Cookie", buildExpiredSessionCookie(sessionCookieName, { secure: secureCookie }));
      return respond(sendJson, res, 200, { message: "نشست باطل شد." });
    } catch (error) {
      log("error", "session.revoke_persist_failed", { requestId: req.requestId, error: error.message });
      return respond(sendJson, res, 503, { error: "ابطال نشست موقتاً ممکن نیست." });
    }
  }

  return false;
}
