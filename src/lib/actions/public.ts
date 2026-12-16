'use server';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { addMessage, recentMessageFrom } from '../repo/messages';
import { addComment, getComment, recentFrom } from '../repo/comments';
import { getPost } from '../repo/posts';
import { getGlobal } from '../repo/settings';
import { currentUser, ipHash } from '../auth';
import { rateLimit } from '../rate-limit';
import { sanitizePlain } from '../sanitize';
import { audit } from '../repo/audit';
import type { Locale } from '../types';

export interface FormState {
  status: 'idle' | 'success' | 'error' | 'rate';
  message?: 'pending' | 'published';
  errors?: Record<string, string>;
}

const contactSchema = z.object({
  name: z.string().trim().min(2, 'tooShort').max(80),
  email: z.string().trim().email('invalidEmail').max(160),
  subject: z.string().trim().max(140).optional().default(''),
  message: z.string().trim().min(10, 'tooShort').max(5000),
  locale: z.enum(['fa', 'en']).default('fa'),
});

function fieldErrors(err: z.ZodError) {
  const out: Record<string, string> = {};
  for (const i of err.issues) {
    const k = String(i.path[0]);
    if (!out[k]) out[k] = i.code === 'too_small' && i.minimum === 1 ? 'required' : i.message.match(/^[a-zA-Z]+$/) ? i.message : 'required';
  }
  return out;
}

async function deliver(m: { name: string; email: string; subject: string; message: string }) {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_TO_EMAIL;
  if (!key || !to) return;
  try {
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.CONTACT_FROM_EMAIL || 'Portfolio <onboarding@resend.dev>',
        to: [to],
        reply_to: m.email,
        subject: `[Portfolio] ${m.subject || m.name}`,
        text: `${m.name} <${m.email}>\n\n${m.message}`,
      }),
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    /* the message is already stored; delivery is best-effort */
  }
}

export async function submitContact(_: FormState, form: FormData): Promise<FormState> {
  if (form.get('website')) return { status: 'success' }; // honeypot
  const ip = await ipHash();
  if (!rateLimit(`contact:${ip}`, 5, 10 * 60_000) || recentMessageFrom(ip, 30) > 0) return { status: 'rate' };
  const parsed = contactSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { status: 'error', errors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const clean = {
    name: sanitizePlain(d.name),
    email: d.email.toLowerCase(),
    subject: sanitizePlain(d.subject),
    message: sanitizePlain(d.message),
  };
  const id = addMessage({ ...clean, body: clean.message, locale: d.locale as Locale, ip_hash: ip });
  audit(null, 'message.received', `message:${id}`, { from: clean.email }, ip);
  await deliver(clean);
  return { status: 'success' };
}

const commentSchema = z.object({
  postId: z.coerce.number().int().positive(),
  parentId: z.coerce.number().int().positive().optional().or(z.literal('').transform(() => undefined)),
  name: z.string().trim().min(2, 'tooShort').max(60),
  email: z.string().trim().email('invalidEmail').max(160),
  content: z.string().trim().min(3, 'tooShort').max(3000),
});

export async function submitComment(_: FormState, form: FormData): Promise<FormState> {
  if (form.get('website')) return { status: 'success', message: 'pending' };
  const user = await currentUser();
  const raw = Object.fromEntries(form);
  if (user) {
    raw.name = user.name;
    raw.email = user.email;
  }
  const parsed = commentSchema.safeParse(raw);
  if (!parsed.success) return { status: 'error', errors: fieldErrors(parsed.error) };
  const ip = await ipHash();
  if (!user && (!rateLimit(`comment:${ip}`, 6, 10 * 60_000) || recentFrom(ip, 20) > 0)) return { status: 'rate' };
  const post = getPost(parsed.data.postId);
  const g = getGlobal();
  if (!post || post.status !== 'published' || !post.comments_open || !g.commentsEnabled) return { status: 'error' };
  // A reply may only point at a live comment on the same post.
  let parentId: number | null = null;
  if (parsed.data.parentId) {
    const parent = getComment(parsed.data.parentId);
    if (parent && parent.post_id === post.id && parent.status !== 'trash' && parent.status !== 'spam') parentId = parent.id;
  }
  const content = sanitizePlain(parsed.data.content);
  const links = (content.match(/https?:\/\//g) || []).length;
  const status = user ? 'approved' : links > 2 ? 'spam' : g.commentModeration ? 'pending' : 'approved';
  addComment({
    post_id: post.id,
    parent_id: parentId,
    user_id: user?.id ?? null,
    author_name: sanitizePlain(parsed.data.name),
    author_email: parsed.data.email.toLowerCase(),
    content,
    status,
    ip_hash: ip,
  });
  if (status === 'approved') revalidatePath('/', 'layout');
  return { status: 'success', message: status === 'approved' ? 'published' : 'pending' };
}
