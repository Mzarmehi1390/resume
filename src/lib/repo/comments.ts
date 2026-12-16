import 'server-only';
import { db } from '@/db';
import type { Comment, CommentStatus } from '../types';
import { pageNumber } from '../utils';

export function approvedComments(postId: number) {
  return db()
    .prepare("SELECT * FROM comments WHERE post_id = ? AND status = 'approved' ORDER BY created_at ASC")
    .all(postId) as Comment[];
}

export function addComment(c: {
  post_id: number;
  parent_id: number | null;
  user_id: number | null;
  author_name: string;
  author_email: string;
  content: string;
  status: CommentStatus;
  ip_hash: string;
}) {
  return Number(
    db()
      .prepare(
        'INSERT INTO comments (post_id, parent_id, user_id, author_name, author_email, content, status, ip_hash) VALUES (?,?,?,?,?,?,?,?)',
      )
      .run(c.post_id, c.parent_id, c.user_id, c.author_name, c.author_email, c.content, c.status, c.ip_hash).lastInsertRowid,
  );
}

export function adminListComments(status: CommentStatus | 'all', q = '', page = 1, perPage = 20) {
  const where: string[] = [status === 'all' ? "c.status IN ('pending','approved')" : 'c.status = ?'];
  const args: unknown[] = status === 'all' ? [] : [status];
  if (q) {
    where.push('(c.content LIKE ? OR c.author_name LIKE ? OR c.author_email LIKE ?)');
    args.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  const w = where.join(' AND ');
  const per = Math.min(100, Math.max(1, Math.floor(perPage) || 20));
  const p = pageNumber(page);
  const rows = db()
    .prepare(
      `SELECT c.*, p.title AS post_title, p.slug AS post_slug, p.locale AS post_locale FROM comments c
       JOIN posts p ON p.id = c.post_id WHERE ${w} ORDER BY c.id DESC LIMIT ? OFFSET ?`,
    )
    .all(...args, per, (p - 1) * per) as Comment[];
  const total = (db().prepare(`SELECT COUNT(*) n FROM comments c WHERE ${w}`).get(...args) as { n: number }).n;
  return { rows, total, page: p, pages: Math.max(1, Math.ceil(total / per)) };
}

export function commentCounts() {
  const rows = db().prepare('SELECT status, COUNT(*) n FROM comments GROUP BY status').all() as { status: CommentStatus; n: number }[];
  const by = Object.fromEntries(rows.map((r) => [r.status, r.n])) as Partial<Record<CommentStatus, number>>;
  return {
    all: (by.pending ?? 0) + (by.approved ?? 0),
    pending: by.pending ?? 0,
    approved: by.approved ?? 0,
    spam: by.spam ?? 0,
    trash: by.trash ?? 0,
  };
}

export function setCommentStatus(ids: number[], status: CommentStatus) {
  const s = db().prepare('UPDATE comments SET status = ? WHERE id = ?');
  db().transaction(() => ids.forEach((id) => s.run(status, id)))();
}

export function deleteComments(ids: number[]) {
  const s = db().prepare('DELETE FROM comments WHERE id = ?');
  db().transaction(() => ids.forEach((id) => s.run(id)))();
}

export const getComment = (id: number) => db().prepare('SELECT * FROM comments WHERE id = ?').get(id) as Comment | undefined;
export const updateCommentContent = (id: number, content: string) =>
  db().prepare('UPDATE comments SET content = ? WHERE id = ?').run(content, id);

export function recentComments(limit = 5) {
  return db()
    .prepare(
      `SELECT c.*, p.title AS post_title, p.slug AS post_slug, p.locale AS post_locale FROM comments c
       JOIN posts p ON p.id = c.post_id WHERE c.status IN ('pending','approved') ORDER BY c.id DESC LIMIT ?`,
    )
    .all(limit) as Comment[];
}

/** Has this IP posted in the last N seconds? (cheap flood control) */
export function recentFrom(ipHash: string, seconds: number) {
  return (
    db()
      .prepare(`SELECT COUNT(*) n FROM comments WHERE ip_hash = ? AND created_at > strftime('%Y-%m-%dT%H:%M:%fZ','now', ?)`)
      .get(ipHash, `-${seconds} seconds`) as { n: number }
  ).n;
}
