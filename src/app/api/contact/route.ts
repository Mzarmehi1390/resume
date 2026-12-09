import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';

import { audit, clientFingerprint } from '@/lib/server/audit';
import { contactLimit, rateLimit } from '@/lib/server/rate-limit';
import { appendMessage } from '@/lib/server/store';
import { siteUrl } from '@/lib/site';
import { contactSchema, type ContactResponse } from '@/lib/validations/contact';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function json(body: ContactResponse, status = 200) {
  return NextResponse.json(body, { status });
}

/**
 * Public contact endpoint.
 *
 * Validate → rate limit → persist → notify. The message is stored even when no
 * mail provider is configured, so nothing a visitor sends is ever lost, and the
 * admin panel is the inbox that matters.
 */
export async function POST(request: Request) {
  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return json({ ok: false, message: 'invalid-body' }, 400);
  }

  const parsed = contactSchema.safeParse(payload);

  if (!parsed.success) {
    return json(
      {
        ok: false,
        message: 'invalid-fields',
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      422,
    );
  }

  const { name, email, subject, message, company, locale } = parsed.data;

  // Honeypot: accept silently, store nothing.
  if (company && company.trim().length > 0) {
    return json({ ok: true, message: 'received' });
  }

  const fingerprint = clientFingerprint(request.headers);
  const limit = rateLimit('contact', fingerprint, contactLimit);

  if (!limit.allowed) {
    return json({ ok: false, message: `rate-limited:${limit.retryAfterSeconds}` }, 429);
  }

  const id = randomUUID();
  const createdAt = new Date().toISOString();

  await appendMessage({
    id,
    name: name.trim(),
    email: email.trim().toLowerCase(),
    subject: (subject ?? '').trim(),
    message: message.trim(),
    status: 'new',
    createdAt,
    locale,
    ipHash: fingerprint,
  });

  await audit('contact.received', email, id);
  revalidatePath('/admin');

  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    console.info(`[contact] stored message ${id}; RESEND_API_KEY is not set, so no mail was sent.`);
    return json({ ok: true, message: 'received' });
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: process.env.CONTACT_FROM_EMAIL ?? 'Portfolio <onboarding@resend.dev>',
        to: [process.env.CONTACT_TO_EMAIL ?? process.env.ADMIN_EMAIL ?? 'admin@portfolio.local'],
        reply_to: email,
        subject: subject ? `Portfolio — ${subject}` : `Portfolio — ${name}`,
        text: [
          `From: ${name} <${email}>`,
          `Subject: ${subject || '(none)'}`,
          `Received: ${createdAt}`,
          `Site: ${siteUrl()}`,
          '',
          message,
        ].join('\n'),
      }),
    });

    if (!response.ok) {
      console.error('[contact] mail provider rejected the message:', await response.text());
      return json({ ok: true, message: 'received' });
    }
  } catch (error) {
    console.error('[contact] mail delivery failed:', error);
    // The message is already stored — a mail failure is not a lost message.
  }

  return json({ ok: true, message: 'received' });
}
