import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { cookies } from 'next/headers';
import { randomUUID } from 'node:crypto';

import {
  readSessions,
  readUsers,
  withLock,
  writeSessions,
  writeUsers,
  type StoredSession,
  type StoredUser,
} from '@/lib/server/store';
import { can, type Capability, type Role, type SessionUser } from '@/types/content';

/**
 * Authentication: scrypt password hashes, opaque 256-bit session tokens stored
 * as SHA-256 digests, and an eight-hour `HttpOnly` cookie.
 *
 * Nothing here trusts the client: the role comes from the user record, every
 * admin mutation re-checks the capability it needs.
 */

const scrypt = promisify(scryptCallback) as (
  password: string,
  salt: Buffer,
  keyLength: number,
) => Promise<Buffer>;

export const SESSION_COOKIE = 'portfolio_session';
export const SESSION_LIFETIME_MS = 8 * 60 * 60 * 1000;
const MAX_SESSIONS_PER_USER = 10;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password.normalize('NFKC'), salt, 64);
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, saltValue, keyValue] = stored.split('$');
  if (scheme !== 'scrypt' || !saltValue || !keyValue) return false;

  const salt = Buffer.from(saltValue, 'base64');
  const expected = Buffer.from(keyValue, 'base64');
  const actual = await scrypt(password.normalize('NFKC'), salt, expected.length);

  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export async function authenticate(
  email: string,
  password: string,
): Promise<StoredUser | null> {
  const users = await readUsers();
  const user = users.find((candidate) => candidate.email === email.trim().toLowerCase());
  if (!user) return null;

  const valid = await verifyPassword(password, user.passwordHash);
  return valid ? user : null;
}

export async function createSession(user: StoredUser): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(32).toString('base64url');
  const now = Date.now();
  const expiresAt = new Date(now + SESSION_LIFETIME_MS);

  await withLock('sessions', async () => {
    const sessions = await readSessions();
    const live = sessions.filter((session) => Date.parse(session.expiresAt) > now);
    const others = live.filter((session) => session.userId !== user.id);
    const mine = live
      .filter((session) => session.userId === user.id)
      .slice(-(MAX_SESSIONS_PER_USER - 1));

    const session: StoredSession = {
      id: randomUUID(),
      tokenHash: hashToken(token),
      userId: user.id,
      role: user.role,
      createdAt: new Date(now).toISOString(),
      expiresAt: expiresAt.toISOString(),
    };

    await writeSessions([...others, ...mine, session]);
  });

  return { token, expiresAt };
}

export async function destroySession(token: string): Promise<void> {
  const tokenHash = hashToken(token);
  await withLock('sessions', async () => {
    const sessions = await readSessions();
    await writeSessions(sessions.filter((session) => session.tokenHash !== tokenHash));
  });
}

export async function currentUser(): Promise<SessionUser | null> {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const tokenHash = hashToken(token);
  const sessions = await readSessions();
  const session = sessions.find((candidate) => candidate.tokenHash === tokenHash);
  if (!session) return null;
  if (Date.parse(session.expiresAt) <= Date.now()) return null;

  const users = await readUsers();
  const user = users.find((candidate) => candidate.id === session.userId);
  if (!user) return null;

  return { id: user.id, email: user.email, name: user.name, role: user.role };
}

export async function requireCapability(capability: Capability): Promise<SessionUser | null> {
  const user = await currentUser();
  if (!user || !can(user.role, capability)) return null;
  return user;
}

export async function listAccounts(): Promise<readonly SessionUser[]> {
  const users = await readUsers();
  return users.map(({ id, email, name, role }) => ({ id, email, name, role }));
}

export async function createManagedAccount(input: {
  readonly email: string;
  readonly name: string;
  readonly password: string;
  readonly role: Role;
}): Promise<'created' | 'exists'> {
  return withLock('users', async () => {
    const users = await readUsers();
    const email = input.email.trim().toLowerCase();
    if (users.some((user) => user.email === email)) return 'exists';

    const user: StoredUser = {
      id: randomUUID(),
      email,
      name: input.name.trim(),
      role: input.role,
      passwordHash: await hashPassword(input.password),
      createdAt: new Date().toISOString(),
    };
    await writeUsers([...users, user]);
    return 'created';
  });
}

export async function changeManagedAccountRole(
  userId: string,
  role: Role,
  actorId: string,
): Promise<'updated' | 'missing' | 'last-admin' | 'self'> {
  if (userId === actorId) return 'self';

  return withLock('users', async () => {
    const users = await readUsers();
    const target = users.find((user) => user.id === userId);
    if (!target) return 'missing';
    if (target.role === 'admin' && role !== 'admin' && users.filter((user) => user.role === 'admin').length <= 1) {
      return 'last-admin';
    }

    await writeUsers(users.map((user) => user.id === userId ? { ...user, role } : user));
    await withLock('sessions', async () => {
      const sessions = await readSessions();
      await writeSessions(sessions.filter((session) => session.userId !== userId));
    });
    return 'updated';
  });
}

/**
 * The first run creates one administrator. Credentials come from the
 * environment; the defaults exist so the panel is reachable on a fresh clone,
 * and the README tells the owner to change them before the site goes public.
 */
export async function bootstrapAdmin(): Promise<void> {
  await withLock('users', async () => {
    const users = await readUsers();
    if (users.length > 0) return;

    const email = (process.env.ADMIN_EMAIL ?? 'admin@portfolio.local').trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD ?? 'portfolio-admin';

    const admin: StoredUser = {
      id: randomUUID(),
      email,
      name: 'مدیر سایت',
      role: 'admin',
      passwordHash: await hashPassword(password),
      createdAt: new Date().toISOString(),
    };

    await writeUsers([admin]);
    console.info(`[auth] created the first administrator: ${email}`);
  });
}
