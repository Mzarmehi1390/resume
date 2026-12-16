import 'server-only';
import { db } from '@/db';
import type { Locale, Message, MessageStatus } from '../types';
import { pageNumber } from '../utils';

export function addMessage(m: { name: string; email: string; subject: string; body: string; locale: Locale; ip_hash: string }) {
  return Number(
    db()
      .prepare('INSERT INTO messages (name, email, subject, body, locale, ip_hash) VALUES (?,?,?,?,?,?)')
      .run(m.name, m.email, m.subject, m.body, m.locale, m.ip_hash).lastInsertRowid,
  );
}

export function listMessages(filter: MessageStatus | 'all' | 'starred', q = '', page = 1, perPage = 25) {
  const where: string[] = [];
  const args: unknown[] = [];
  if (filter === 'starred') where.push('starred = 1');
  else if (filter === 'all') where.push("status != 'archived'");
  else {
    where.push('status = ?');
    args.push(filter);
  }
  if (q) {
    where.push('(name LIKE ? OR email LIKE ? OR subject LIKE ? OR body LIKE ?)');
    args.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
  }
  const w = where.join(' AND ');
  const per = Math.min(100, Math.max(1, Math.floor(perPage) || 25));
  const p = pageNumber(page);
  const rows = db()
    .prepare(`SELECT * FROM messages WHERE ${w} ORDER BY id DESC LIMIT ? OFFSET ?`)
    .all(...args, per, (p - 1) * per) as Message[];
  const total = (db().prepare(`SELECT COUNT(*) n FROM messages WHERE ${w}`).get(...args) as { n: number }).n;
  return { rows, total, page: p, pages: Math.max(1, Math.ceil(total / per)) };
}

export const getMessage = (id: number) => db().prepare('SELECT * FROM messages WHERE id = ?').get(id) as Message | undefined;
export const setMessageStatus = (ids: number[], status: MessageStatus) => {
  const s = db().prepare('UPDATE messages SET status = ? WHERE id = ?');
  db().transaction(() => ids.forEach((id) => s.run(status, id)))();
};
export const toggleStar = (id: number) => db().prepare('UPDATE messages SET starred = 1 - starred WHERE id = ?').run(id);
export const deleteMessages = (ids: number[]) => {
  const s = db().prepare('DELETE FROM messages WHERE id = ?');
  db().transaction(() => ids.forEach((id) => s.run(id)))();
};
export function messageCounts() {
  const r = db()
    .prepare(
      `SELECT SUM(status='new') AS new, SUM(status='read') AS read, SUM(status='archived') AS archived,
        SUM(starred) AS starred, SUM(status != 'archived') AS all_ FROM messages`,
    )
    .get() as { new: number | null; read: number | null; archived: number | null; starred: number | null; all_: number | null };
  return { new: r.new ?? 0, read: r.read ?? 0, archived: r.archived ?? 0, starred: r.starred ?? 0, all: r.all_ ?? 0 };
}
export const allMessages = () => db().prepare('SELECT * FROM messages ORDER BY id DESC').all() as Message[];
export const recentMessageFrom = (ipHash: string, seconds: number) =>
  (
    db()
      .prepare(`SELECT COUNT(*) n FROM messages WHERE ip_hash = ? AND created_at > strftime('%Y-%m-%dT%H:%M:%fZ','now', ?)`)
      .get(ipHash, `-${seconds} seconds`) as { n: number }
  ).n;
