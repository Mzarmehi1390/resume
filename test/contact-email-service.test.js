import test from "node:test";
import assert from "node:assert/strict";
import { createResendEmailService } from "../src/infrastructure/notifications/resend-email-service.js";

const message = {
  id: "message-1",
  name: "A <User>",
  email: "user@example.com",
  message: "Line one\nLine two & <three>"
};

test("does not send when the email provider is not configured", async () => {
  let requested = false;
  const service = createResendEmailService({ fetchImpl: async () => { requested = true; } });
  assert.deepEqual(await service.sendContactMessage(message), { sent: false, reason: "disabled" });
  assert.equal(requested, false);
});

test("sends a text-only, idempotent contact notification with reply-to", async () => {
  let request;
  const service = createResendEmailService({
    apiKey: "re_test_secret",
    from: "Portfolio <site@example.com>",
    to: "owner@example.com",
    fetchImpl: async (url, options) => {
      request = { url, options };
      return { ok: true, status: 200 };
    }
  });

  assert.deepEqual(await service.sendContactMessage(message), { sent: true });
  assert.equal(request.url, "https://api.resend.com/emails");
  assert.equal(request.options.method, "POST");
  assert.equal(request.options.headers.Authorization, "Bearer re_test_secret");
  assert.equal(request.options.headers["Idempotency-Key"], "contact-message-1");
  assert.deepEqual(JSON.parse(request.options.body), {
    from: "Portfolio <site@example.com>",
    to: ["owner@example.com"],
    reply_to: "user@example.com",
    subject: "پیام جدید از سایت — A <User>",
    text: "نام: A <User>\nایمیل: user@example.com\n\nLine one\nLine two & <three>"
  });
  assert.equal(request.options.signal instanceof AbortSignal, true);
});

test("reports provider failures without exposing response bodies or secrets", async () => {
  const service = createResendEmailService({
    apiKey: "re_test_secret",
    from: "site@example.com",
    to: "owner@example.com",
    fetchImpl: async () => ({ ok: false, status: 422, text: async () => "private provider detail" })
  });

  await assert.rejects(service.sendContactMessage(message), (error) => {
    assert.equal(error.code, "EMAIL_PROVIDER_REJECTED");
    assert.equal(error.message.includes("private provider detail"), false);
    assert.equal(error.message.includes("re_test_secret"), false);
    return true;
  });
});

test("rejects incomplete provider configuration", () => {
  assert.throws(() => createResendEmailService({
    apiKey: "re_test_secret",
    from: "site@example.com"
  }), /EMAIL_API_KEY, EMAIL_FROM, and CONTACT_NOTIFICATION_EMAIL must be set together/);
});
