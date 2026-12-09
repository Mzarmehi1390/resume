'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { clientFingerprint, audit } from '@/lib/server/audit';
import {
  SESSION_COOKIE,
  SESSION_LIFETIME_MS,
  authenticate,
  bootstrapAdmin,
  createSession,
  currentUser,
  destroySession,
} from '@/lib/server/auth';
import { loginLimit, rateLimit, resetRateLimit } from '@/lib/server/rate-limit';

/**
 * Sign in and out.
 *
 * Plain server actions driven by a form, so signing in needs no client
 * JavaScript at all. Failures redirect back with a short reason; the page turns
 * that into a sentence in the visitor's language.
 */
export async function loginAction(formData: FormData): Promise<void> {
  await bootstrapAdmin();

  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const password = String(formData.get('password') ?? '');
  const locale = String(formData.get('locale') ?? 'fa') === 'en' ? 'en' : 'fa';
  const loginPath = locale === 'en' ? '/en/login' : '/login';
  const fingerprint = clientFingerprint(headers());

  const limit = rateLimit('login', fingerprint, loginLimit);
  if (!limit.allowed) {
    await audit('auth.login.rate-limited', fingerprint);
    redirect(`${loginPath}?error=rate`);
  }

  if (!email || !password) {
    redirect(`${loginPath}?error=credentials`);
  }

  const user = await authenticate(email, password);
  if (!user) {
    await audit('auth.login.failed', fingerprint, email);
    redirect(`${loginPath}?error=credentials`);
  }

  const { token, expiresAt } = await createSession(user);
  resetRateLimit('login', fingerprint);
  await audit('auth.login', user.email, user.role);

  cookies().set({
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
    maxAge: Math.floor(SESSION_LIFETIME_MS / 1000),
  });

  redirect('/admin');
}

export async function logoutAction(): Promise<void> {
  const user = await currentUser();
  const token = cookies().get(SESSION_COOKIE)?.value;

  if (token) await destroySession(token);
  if (user) await audit('auth.logout', user.email);

  cookies().delete(SESSION_COOKIE);
  redirect('/login');
}
