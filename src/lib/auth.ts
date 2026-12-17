import 'server-only';
import crypto from 'node:crypto';
import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { db } from '@/db';
import type { Role, User } from './types';
import { getUser } from './repo/users';

export const SESSION_COOKIE = 'sid';
const SESSION_HOURS = 12;
const REMEMBER_DAYS = 30;

/* --------------------------------------------------------------- passwords */

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, saltB64, keyB64] = stored.split('$');
  if (scheme !== 'scrypt' || !saltB64 || !keyB64) return false;
  const expected = Buffer.from(keyB64, 'base64');
  if (expected.length < 16) return false;
  const actual = crypto.scryptSync(password, Buffer.from(saltB64, 'base64'), expected.length, { N: 16384, r: 8, p: 1 });
  return crypto.timingSafeEqual(actual, expected);
}

/** A hash that never matches, used to equalise timing for unknown e-mails. */
export const DUMMY_HASH = hashPassword(crypto.randomBytes(12).toString('hex'));

/* ----------------------------------------------------------------- secrets */

function secret(): string {
  if (process.env.APP_SECRET) return process.env.APP_SECRET;
  const row = db().prepare("SELECT value FROM settings WHERE key = 'secret' AND locale = ''").get() as { value: string } | undefined;
  if (row) return row.value;
  const s = crypto.randomBytes(32).toString('hex');
  db().prepare("INSERT OR IGNORE INTO settings (key, locale, value) VALUES ('secret', '', ?)").run(s);
  return s;
}

/** Trust the hop the proxy added, never the first entry a client can forge. */
const ipLike = (v: string) => /^[0-9a-fA-F:.]{2,45}$/.test(v);

// A single proxy header may be trusted explicitly (for example cf-connecting-ip
// behind Cloudflare). Other vendor headers stay ignored so clients cannot spoof them.
const trustedHeader = process.env.TRUSTED_IP_HEADER?.trim().toLowerCase() || '';

export async function clientIp(): Promise<string> {
  const h = await headers();
  if (trustedHeader) {
    const v = h.get(trustedHeader)?.trim();
    if (v && ipLike(v)) return v;
  }
  const chain = (h.get('x-forwarded-for') || '').split(',').map((s) => s.trim()).filter(Boolean);
  for (let i = chain.length - 1; i >= 0; i--) if (ipLike(chain[i]!)) return chain[i]!;
  return 'local';
}

export async function ipHash(): Promise<string> {
  return crypto.createHmac('sha256', secret()).update(await clientIp()).digest('hex').slice(0, 32);
}

const sha = (s: string) => crypto.createHash('sha256').update(s).digest('hex');

/* ---------------------------------------------------------------- sessions */

export async function createSession(userId: number, remember: boolean) {
  const token = crypto.randomBytes(32).toString('base64url');
  const ms = remember ? REMEMBER_DAYS * 86400000 : SESSION_HOURS * 3600000;
  const expires = new Date(Date.now() + ms);
  const h = await headers();
  db()
    .prepare('INSERT INTO sessions (token_hash, user_id, expires_at, ip_hash, user_agent) VALUES (?, ?, ?, ?, ?)')
    .run(sha(token), userId, expires.toISOString(), await ipHash(), (h.get('user-agent') || '').slice(0, 200));
  db().prepare("DELETE FROM sessions WHERE expires_at < strftime('%Y-%m-%dT%H:%M:%fZ','now')").run();
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && process.env.INSECURE_COOKIES !== '1',
    path: '/',
    expires: remember ? expires : undefined,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) db().prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha(token));
  jar.delete(SESSION_COOKIE);
}

export const destroyUserSessions = (userId: number, exceptCurrent?: string) => {
  if (exceptCurrent) db().prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?').run(userId, sha(exceptCurrent));
  else db().prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
};

export async function currentToken() {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}

export const currentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const row = db()
    .prepare("SELECT user_id FROM sessions WHERE token_hash = ? AND expires_at > strftime('%Y-%m-%dT%H:%M:%fZ','now')")
    .get(sha(token)) as { user_id: number } | undefined;
  if (!row) return null;
  return getUser(row.user_id) ?? null;
});

export function listSessions(userId: number) {
  return db()
    .prepare('SELECT token_hash, created_at, expires_at, user_agent FROM sessions WHERE user_id = ? ORDER BY created_at DESC')
    .all(userId) as { token_hash: string; created_at: string; expires_at: string; user_agent: string }[];
}

/* ------------------------------------------------------------ capabilities */

export type Capability =
  | 'posts:own'
  | 'posts:all'
  | 'pages'
  | 'media'
  | 'comments'
  | 'portfolio'
  | 'appearance'
  | 'messages'
  | 'users'
  | 'settings'
  | 'tools';

export const roleCaps: Record<Role, readonly Capability[]> = {
  admin: ['posts:own', 'posts:all', 'pages', 'media', 'comments', 'portfolio', 'appearance', 'messages', 'users', 'settings', 'tools'],
  editor: ['posts:own', 'posts:all', 'pages', 'media', 'comments', 'portfolio', 'messages'],
  author: ['posts:own', 'media'],
};

export const can = (user: Pick<User, 'role'> | null, cap: Capability) => !!user && roleCaps[user.role].includes(cap);

/** For pages and actions: signed in, and allowed. */
export async function requireUser(cap?: Capability): Promise<User> {
  const user = await currentUser();
  if (!user) redirect('/admin/login');
  if (cap && !can(user, cap)) redirect('/admin?error=forbidden');
  return user;
}
