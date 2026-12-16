'use server';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createSession, destroySession, DUMMY_HASH, hashPassword, ipHash, verifyPassword, currentUser } from '../auth';
import { adoptOrphans, countUsers, createFirstAdmin, getUserWithHash, touchLogin } from '../repo/users';
import { audit } from '../repo/audit';
import { rateLimit } from '../rate-limit';

export interface AuthState {
  error?: string;
}

function safeNext(next: unknown) {
  return typeof next === 'string' && /^\/admin(?:\/|$|\?|#)/.test(next) && !next.includes('\\') && !/[\u0000-\u001f]/.test(next)
    ? next
    : '/admin';
}

export async function login(_: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get('email') || '').trim().toLowerCase().slice(0, 160);
  const password = String(form.get('password') || '').slice(0, 500);
  const ip = await ipHash();
  if (!rateLimit(`login:${ip}`, 8, 15 * 60_000) || !rateLimit(`login:${email}`, 8, 15 * 60_000)) {
    audit(null, 'auth.rate_limited', email, '', ip);
    return { error: 'تلاش‌های ناموفق زیاد بود. ۱۵ دقیقه دیگر دوباره امتحان کنید.' };
  }
  const user = email ? getUserWithHash(email) : undefined;
  const ok = verifyPassword(password, user?.password_hash ?? DUMMY_HASH) && !!user;
  if (!ok || !user) {
    audit(null, 'auth.failed', email, '', ip);
    return { error: 'ایمیل یا گذرواژه درست نیست.' };
  }
  await createSession(user.id, form.get('remember') === 'on');
  touchLogin(user.id);
  audit(user.id, 'auth.login', `user:${user.id}`, '', ip);
  redirect(safeNext(form.get('next')));
}

export async function logout() {
  const u = await currentUser();
  if (u) audit(u.id, 'auth.logout', `user:${u.id}`);
  await destroySession();
  redirect('/admin/login');
}

const setupSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(160),
  password: z.string().min(8).max(200),
});

export async function setup(_: AuthState, form: FormData): Promise<AuthState> {
  if (countUsers() > 0) redirect('/admin/login');
  const parsed = setupSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: 'نام، ایمیل معتبر و گذرواژه حداقل ۸ نویسه‌ای لازم است.' };
  // The count check runs inside the insert transaction, so two parallel installs cannot both win.
  const id = createFirstAdmin({
    email: parsed.data.email.toLowerCase(),
    name: parsed.data.name,
    passwordHash: hashPassword(parsed.data.password),
  });
  if (id === null) redirect('/admin/login');
  adoptOrphans(id);
  audit(id, 'auth.setup', `user:${id}`);
  await createSession(id, false);
  redirect('/admin?notice=created');
}
