import { ROLES } from "../../domain/roles.js";

function respond(sendJson, res, status, body) {
  sendJson(res, status, body);
  return true;
}

function mapUserError(sendJson, res, error) {
  switch (error.code) {
    case "EMAIL_TAKEN":
      return respond(sendJson, res, 409, { error: "این ایمیل قبلاً ثبت شده است." });
    case "WEAK_PASSWORD":
      return respond(sendJson, res, 400, { error: "رمز عبور باید حداقل ۱۰ نویسه باشد." });
    case "INVALID_INPUT":
      return respond(sendJson, res, 400, { error: "اطلاعات کاربر معتبر نیست." });
    case "USER_NOT_FOUND":
      return respond(sendJson, res, 404, { error: "کاربر پیدا نشد." });
    case "LAST_ADMIN":
      return respond(sendJson, res, 409, { error: "باید حداقل یک مدیر فعال باقی بماند." });
    case "FORBIDDEN":
      return respond(sendJson, res, 403, { error: "این عملیات برای حساب شما مجاز نیست." });
    default:
      return respond(sendJson, res, 400, { error: "عملیات کاربر انجام نشد." });
  }
}

/**
 * Administrator-only user management.
 * Every mutation that changes authority (role, status, password) also revokes
 * that user's active sessions so an old session cannot keep a stale role.
 */
export async function handleAdminUserRoutes(req, res, url, {
  sendJson,
  readBody,
  jsonRequestAllowed,
  originAllowed,
  authorize,
  userService,
  authService,
  actorOf,
  audit = () => {},
  log = () => {}
}) {
  const forbidden = () => respond(sendJson, res, 403, { error: "دسترسی به مدیریت کاربران ندارید." });
  const actor = () => (typeof actorOf === "function" ? actorOf(req) : null);

  if (url.pathname === "/api/admin/users" && req.method === "GET") {
    if (!authorize(req, "users:manage")) return forbidden();
    try {
      const limit = Number(url.searchParams.get("limit") || 50);
      const offset = Number(url.searchParams.get("offset") || 0);
      const q = String(url.searchParams.get("q") || "").slice(0, 254);
      const role = url.searchParams.get("role") || "all";
      const status = url.searchParams.get("status") || "all";
      if (!Number.isInteger(limit) || limit < 1 || limit > 100 || !Number.isInteger(offset) || offset < 0) {
        return respond(sendJson, res, 400, { error: "صفحه‌بندی کاربران معتبر نیست." });
      }
      const page = userService.list({ limit, offset, q, role, status });
      return respond(sendJson, res, 200, { ...page, roles: ROLES });
    } catch {
      return respond(sendJson, res, 400, { error: "فیلتر کاربران معتبر نیست." });
    }
  }

  if (url.pathname === "/api/admin/users" && req.method === "POST") {
    if (!jsonRequestAllowed(req)) return respond(sendJson, res, 415, { error: "نوع محتوای درخواست باید JSON باشد." });
    if (!originAllowed(req)) return respond(sendJson, res, 403, { error: "مبدأ درخواست معتبر نیست." });
    if (!authorize(req, "users:manage")) return forbidden();
    try {
      const body = await readBody(req);
      const user = await userService.createAccount({
        name: body.name,
        email: body.email,
        password: body.password,
        role: body.role
      });
      audit(req, "user.created", { userId: user.id, role: user.role });
      return respond(sendJson, res, 201, { message: "کاربر ساخته شد.", user });
    } catch (error) {
      if (!["EMAIL_TAKEN", "WEAK_PASSWORD", "INVALID_INPUT"].includes(error.code)) {
        log("error", "user.create_failed", { requestId: req.requestId, error: error.message });
      }
      return mapUserError(sendJson, res, error);
    }
  }

  const userMatch = url.pathname.match(/^\/api\/admin\/users\/([A-Za-z0-9._-]{1,100})$/);
  const passwordMatch = url.pathname.match(/^\/api\/admin\/users\/([A-Za-z0-9._-]{1,100})\/password$/);

  if (passwordMatch && req.method === "POST") {
    if (!jsonRequestAllowed(req)) return respond(sendJson, res, 415, { error: "نوع محتوای درخواست باید JSON باشد." });
    if (!originAllowed(req)) return respond(sendJson, res, 403, { error: "مبدأ درخواست معتبر نیست." });
    if (!authorize(req, "users:manage")) return forbidden();
    const target = userService.getById(passwordMatch[1]);
    if (!target) return respond(sendJson, res, 404, { error: "کاربر پیدا نشد." });
    try {
      const body = await readBody(req);
      await userService.changePassword(target.id, { newPassword: body.newPassword, requireCurrent: false });
      await authService.revokeSessionsForUser(target.id);
      audit(req, "user.password_reset", { userId: target.id });
      return respond(sendJson, res, 200, { message: "رمز عبور بازنشانی شد و نشست‌های کاربر باطل شدند." });
    } catch (error) {
      return mapUserError(sendJson, res, error);
    }
  }

  if (userMatch && req.method === "PATCH") {
    if (!jsonRequestAllowed(req)) return respond(sendJson, res, 415, { error: "نوع محتوای درخواست باید JSON باشد." });
    if (!originAllowed(req)) return respond(sendJson, res, 403, { error: "مبدأ درخواست معتبر نیست." });
    if (!authorize(req, "users:manage")) return forbidden();
    const current = actor();
    try {
      const body = await readBody(req);
      const user = await userService.adminUpdate(userMatch[1], {
        name: body.name,
        email: body.email,
        role: body.role,
        status: body.status
      }, { actorId: current?.userId });
      const authorityChanged = body.role !== undefined || body.status !== undefined || body.newPassword !== undefined;
      if (authorityChanged) await authService.revokeSessionsForUser(user.id);
      audit(req, "user.updated", { userId: user.id, role: user.role, status: user.status });
      return respond(sendJson, res, 200, { message: "کاربر به‌روزرسانی شد.", user });
    } catch (error) {
      return mapUserError(sendJson, res, error);
    }
  }

  if (userMatch && req.method === "DELETE") {
    if (!originAllowed(req)) return respond(sendJson, res, 403, { error: "مبدأ درخواست معتبر نیست." });
    if (!authorize(req, "users:manage")) return forbidden();
    const current = actor();
    try {
      const removed = await userService.deleteUser(userMatch[1], { actorId: current?.userId });
      if (!removed) return respond(sendJson, res, 404, { error: "کاربر پیدا نشد." });
      await authService.revokeSessionsForUser(userMatch[1]);
      audit(req, "user.deleted", { userId: userMatch[1] });
      return respond(sendJson, res, 200, { message: "کاربر حذف شد." });
    } catch (error) {
      return mapUserError(sendJson, res, error);
    }
  }

  return false;
}
