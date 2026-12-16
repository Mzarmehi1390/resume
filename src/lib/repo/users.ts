import 'server-only';
import { db } from '@/db';
import type { Role, User } from '../types';

const cols = 'id, email, name, role, bio, avatar_id, created_at, last_login_at';

export const countUsers = () => (db().prepare('SELECT COUNT(*) n FROM users').get() as { n: number }).n;
export const listUsers = () =>
  db()
    .prepare(
      `SELECT ${cols}, (SELECT COUNT(*) FROM posts p WHERE p.author_id = users.id AND p.status != 'trash') AS post_count
       FROM users ORDER BY id`,
    )
    .all() as (User & { post_count: number })[];
export const getUser = (id: number) => db().prepare(`SELECT ${cols} FROM users WHERE id = ?`).get(id) as User | undefined;
export const getUserWithHash = (email: string) =>
  db().prepare(`SELECT ${cols}, password_hash FROM users WHERE email = ?`).get(email) as
    | (User & { password_hash: string })
    | undefined;
export const getHash = (id: number) =>
  (db().prepare('SELECT password_hash FROM users WHERE id = ?').get(id) as { password_hash: string } | undefined)?.password_hash;

/** Content seeded before the first account existed gets attributed to the first admin. */
export const adoptOrphans = (userId: number) => {
  db().prepare('UPDATE posts SET author_id = ? WHERE author_id IS NULL').run(userId);
  db().prepare('UPDATE revisions SET author_id = ? WHERE author_id IS NULL').run(userId);
};

/** Create the very first account as admin, atomically, or return null if any user exists. */
export function createFirstAdmin(u: { email: string; name: string; passwordHash: string }): number | null {
  const d = db();
  return d.transaction(() => {
    if ((d.prepare('SELECT COUNT(*) n FROM users').get() as { n: number }).n > 0) return null;
    return createUser({ ...u, role: 'admin' });
  })();
}

export function createUser(u: { email: string; name: string; role: Role; passwordHash: string; bio?: string }) {
  return Number(
    db()
      .prepare('INSERT INTO users (email, name, role, password_hash, bio) VALUES (?, ?, ?, ?, ?)')
      .run(u.email.trim().toLowerCase(), u.name.trim(), u.role, u.passwordHash, u.bio ?? '').lastInsertRowid,
  );
}

export function updateUser(id: number, u: { name: string; email: string; role?: Role; bio: string; avatar_id: number | null }) {
  if (u.role)
    db()
      .prepare('UPDATE users SET name = ?, email = ?, role = ?, bio = ?, avatar_id = ? WHERE id = ?')
      .run(u.name, u.email.toLowerCase(), u.role, u.bio, u.avatar_id, id);
  else
    db()
      .prepare('UPDATE users SET name = ?, email = ?, bio = ?, avatar_id = ? WHERE id = ?')
      .run(u.name, u.email.toLowerCase(), u.bio, u.avatar_id, id);
}

export const setPassword = (id: number, hash: string) =>
  db().prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, id);
export const touchLogin = (id: number) =>
  db().prepare("UPDATE users SET last_login_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?").run(id);
/** Delete a user, handing their posts over to another account (like WordPress "attribute all content to"). */
export function deleteUser(id: number, reassignTo: number) {
  const d = db();
  d.transaction(() => {
    d.prepare('UPDATE posts SET author_id = ? WHERE author_id = ?').run(reassignTo, id);
    d.prepare('DELETE FROM users WHERE id = ?').run(id);
  })();
}
export const countAdmins = () =>
  (db().prepare("SELECT COUNT(*) n FROM users WHERE role = 'admin'").get() as { n: number }).n;
