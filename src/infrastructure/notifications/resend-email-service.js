const RESEND_ENDPOINT = "https://api.resend.com/emails";
const REQUEST_TIMEOUT_MS = 8_000;

export function createResendEmailService({
  apiKey = "",
  from = "",
  to = "",
  fetchImpl = globalThis.fetch
} = {}) {
  const values = [apiKey, from, to].map((value) => String(value || "").trim());
  const configuredCount = values.filter(Boolean).length;
  if (configuredCount !== 0 && configuredCount !== values.length) {
    throw new TypeError("EMAIL_API_KEY, EMAIL_FROM, and CONTACT_NOTIFICATION_EMAIL must be set together.");
  }
  const enabled = configuredCount === values.length;

  return Object.freeze({
    enabled,
    async sendContactMessage(message) {
      if (!enabled) return { sent: false, reason: "disabled" };
      if (typeof fetchImpl !== "function") throw new TypeError("A fetch implementation is required to send email.");

      const safeName = String(message.name || "").replace(/[\r\n\t]+/g, " ").trim();
      const response = await fetchImpl(RESEND_ENDPOINT, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${values[0]}`,
          "Content-Type": "application/json",
          "Idempotency-Key": `contact-${message.id}`
        },
        body: JSON.stringify({
          from: values[1],
          to: [values[2]],
          reply_to: message.email,
          subject: `پیام جدید از سایت — ${safeName}`,
          text: `نام: ${message.name}\nایمیل: ${message.email}\n\n${message.message}`
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      }).catch(() => {
        const error = new Error("The email provider could not be reached.");
        error.code = "EMAIL_PROVIDER_UNAVAILABLE";
        throw error;
      });

      if (!response.ok) {
        const error = new Error("The email provider rejected the notification.");
        error.code = "EMAIL_PROVIDER_REJECTED";
        error.status = response.status;
        throw error;
      }
      return { sent: true };
    }
  });
}
