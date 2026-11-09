export async function handleContactRoute(req, res, url, {
  sendJson,
  readBody,
  jsonRequestAllowed,
  originAllowed,
  clientAddress,
  messageService,
  contactRateLimiter,
  maxMessagesPerWindow,
  createId,
  resolveUserId = () => null,
  onMessageCreated = async () => {},
  log
}) {
  if (url.pathname !== "/api/contact" || req.method !== "POST") return false;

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
    if (contactRateLimiter.isLimited(client, maxMessagesPerWindow)) {
      sendJson(res, 429, { error: "تعداد درخواست‌ها زیاد است. لطفاً کمی بعد دوباره تلاش کنید." });
      return true;
    }
    contactRateLimiter.record(client);

    const body = await readBody(req);
    if (String(body.website || "").trim()) {
      sendJson(res, 400, { error: "درخواست معتبر نیست." });
      return true;
    }

    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim();
    const message = String(body.message || "").trim();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!name || !emailPattern.test(email) || !message || name.length > 120 || email.length > 254 || message.length > 4_000) {
      sendJson(res, 400, { error: "لطفاً نام، ایمیل معتبر و پیام خود را وارد کنید." });
      return true;
    }

    const record = {
      id: createId(),
      name,
      email,
      message,
      createdAt: new Date().toISOString(),
      status: "unread"
    };
    // Attaching the account (when signed in) lets the member follow the message
    // from their own panel and receive status notifications.
    const userId = resolveUserId(req);
    if (typeof userId === "string" && userId) record.userId = userId;

    await messageService.append(record);
    try {
      await onMessageCreated(record);
    } catch (error) {
      log("error", "contact.notification_failed", { requestId: req.requestId, error: error.message });
    }
    log("info", "contact.created", { requestId: req.requestId });
    sendJson(res, 201, { message: "پیام شما با موفقیت ارسال شد." });
    return true;
  } catch (error) {
    if (error.message === "body_too_large") {
      sendJson(res, 413, { error: "حجم اطلاعات ارسالی زیاد است." });
      return true;
    }
    if (error.message === "invalid_json") {
      sendJson(res, 400, { error: "اطلاعات ارسالی معتبر نیست." });
      return true;
    }
    log("error", "contact.persist_failed", { requestId: req.requestId, error: error.message });
    sendJson(res, 500, { error: "ارسال پیام ممکن نشد. دوباره تلاش کنید." });
    return true;
  }
}
