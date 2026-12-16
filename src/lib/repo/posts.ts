import 'server-only';
import { db, now } from '@/db';
import type { Locale, Post, PostListItem, PostStatus, PostType, Revision, Term } from '../types';
import { normalize, pageNumber } from '../utils';

const LIVE = `p.status = 'published' AND p.published_at <= strftime('%Y-%m-%dT%H:%M:%fZ','now')`;

const listSelect = `
  SELECT p.*, u.name AS author_name, m.filename AS featured_filename, m.alt AS featured_alt,
    m.width AS featured_width, m.height AS featured_height,
    (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id AND c.status = 'approved') AS comment_count
  FROM posts p
  LEFT JOIN users u ON u.id = p.author_id
  LEFT JOIN media m ON m.id = p.featured_media_id`;

export interface AdminPostQuery {
  type: PostType;
  locale?: Locale | 'all';
  status?: PostStatus | 'all' | 'scheduled';
  q?: string;
  termId?: number;
  authorId?: number;
  page?: number;
  perPage?: number;
  sort?: 'date' | 'title' | 'views' | 'updated';
}

export function adminListPosts(query: AdminPostQuery) {
  const where: string[] = ['p.type = ?'];
  const args: unknown[] = [query.type];
  if (query.locale && query.locale !== 'all') {
    where.push('p.locale = ?');
    args.push(query.locale);
  }
  const status = query.status ?? 'all';
  if (status === 'all') where.push("p.status != 'trash'");
  else if (status === 'scheduled')
    where.push("p.status = 'published' AND p.published_at > strftime('%Y-%m-%dT%H:%M:%fZ','now')");
  else {
    where.push('p.status = ?');
    args.push(status);
  }
  if (query.q) {
    where.push('(p.title LIKE ? OR p.content_text LIKE ?)');
    args.push(`%${query.q}%`, `%${query.q}%`);
  }
  if (query.termId) {
    where.push('p.id IN (SELECT post_id FROM post_terms WHERE term_id = ?)');
    args.push(query.termId);
  }
  if (query.authorId) {
    where.push('p.author_id = ?');
    args.push(query.authorId);
  }
  const order =
    query.sort === 'title'
      ? 'p.title COLLATE NOCASE ASC'
      : query.sort === 'views'
        ? 'p.views DESC'
        : query.sort === 'updated'
          ? 'p.updated_at DESC'
          : query.type === 'page'
            ? 'p.menu_order ASC, p.title ASC'
            : 'COALESCE(p.published_at, p.created_at) DESC';
  const perPage = Math.min(100, Math.max(1, Math.floor(query.perPage ?? 20) || 20));
  const page = pageNumber(query.page);
  const w = where.join(' AND ');
  const rows = db()
    .prepare(`${listSelect} WHERE ${w} ORDER BY ${order} LIMIT ? OFFSET ?`)
    .all(...args, perPage, (page - 1) * perPage) as PostListItem[];
  const total = (db().prepare(`SELECT COUNT(*) n FROM posts p WHERE ${w}`).get(...args) as { n: number }).n;
  return { rows, total, page, pages: Math.max(1, Math.ceil(total / perPage)) };
}

export function statusCounts(type: PostType, locale?: Locale | 'all') {
  const loc = locale && locale !== 'all' ? 'AND locale = ?' : '';
  const args = locale && locale !== 'all' ? [type, locale] : [type];
  const rows = db()
    .prepare(`SELECT status, COUNT(*) n FROM posts WHERE type = ? ${loc} GROUP BY status`)
    .all(...args) as { status: PostStatus; n: number }[];
  const scheduled = (
    db()
      .prepare(
        `SELECT COUNT(*) n FROM posts WHERE type = ? ${loc} AND status='published' AND published_at > strftime('%Y-%m-%dT%H:%M:%fZ','now')`,
      )
      .get(...args) as { n: number }
  ).n;
  const by = Object.fromEntries(rows.map((r) => [r.status, r.n])) as Partial<Record<PostStatus, number>>;
  return {
    all: (by.draft ?? 0) + (by.pending ?? 0) + (by.published ?? 0),
    published: by.published ?? 0,
    draft: by.draft ?? 0,
    pending: by.pending ?? 0,
    trash: by.trash ?? 0,
    scheduled,
  };
}

/* ------------------------------------------------------------------ public */

export function publicListPosts(locale: Locale, opts: { page?: number; perPage?: number; termId?: number } = {}) {
  const perPage = Math.min(100, Math.max(1, Math.floor(opts.perPage ?? 6) || 6));
  const page = pageNumber(opts.page);
  const where = [`p.type = 'post'`, 'p.locale = ?', LIVE];
  const args: unknown[] = [locale];
  if (opts.termId) {
    where.push('p.id IN (SELECT post_id FROM post_terms WHERE term_id = ?)');
    args.push(opts.termId);
  }
  const w = where.join(' AND ');
  const rows = db()
    .prepare(`${listSelect} WHERE ${w} ORDER BY p.pinned DESC, p.published_at DESC LIMIT ? OFFSET ?`)
    .all(...args, perPage, (page - 1) * perPage) as PostListItem[];
  const total = (db().prepare(`SELECT COUNT(*) n FROM posts p WHERE ${w}`).get(...args) as { n: number }).n;
  return { rows, total, page, pages: Math.max(1, Math.ceil(total / perPage)) };
}

export function getLiveBySlug(type: PostType, locale: Locale, slug: string): PostListItem | undefined {
  return db()
    .prepare(`${listSelect} WHERE p.type = ? AND p.locale = ? AND p.slug = ? AND ${LIVE}`)
    .get(type, locale, slug) as PostListItem | undefined;
}

export function getAnyBySlug(type: PostType, locale: Locale, slug: string): PostListItem | undefined {
  return db()
    .prepare(`${listSelect} WHERE p.type = ? AND p.locale = ? AND p.slug = ? AND p.status != 'trash'`)
    .get(type, locale, slug) as PostListItem | undefined;
}

export function livePages(locale: Locale) {
  return db()
    .prepare(`SELECT p.slug, p.title, p.updated_at FROM posts p WHERE p.type='page' AND p.locale = ? AND ${LIVE} ORDER BY p.menu_order`)
    .all(locale) as Pick<Post, 'slug' | 'title' | 'updated_at'>[];
}

export function allLivePosts(locale: Locale) {
  return db()
    .prepare(`${listSelect} WHERE p.type='post' AND p.locale = ? AND ${LIVE} ORDER BY p.published_at DESC`)
    .all(locale) as PostListItem[];
}

export function adjacentPosts(post: Post) {
  const prev = db()
    .prepare(
      `SELECT slug, title FROM posts p WHERE type='post' AND locale = ? AND ${LIVE} AND published_at < ? ORDER BY published_at DESC LIMIT 1`,
    )
    .get(post.locale, post.published_at) as { slug: string; title: string } | undefined;
  const next = db()
    .prepare(
      `SELECT slug, title FROM posts p WHERE type='post' AND locale = ? AND ${LIVE} AND published_at > ? ORDER BY published_at ASC LIMIT 1`,
    )
    .get(post.locale, post.published_at) as { slug: string; title: string } | undefined;
  return { prev, next };
}

export function relatedPosts(post: Post, limit = 3) {
  return db()
    .prepare(
      `${listSelect} WHERE p.type='post' AND p.locale = ? AND ${LIVE} AND p.id != ?
       ORDER BY (SELECT COUNT(*) FROM post_terms a JOIN post_terms b ON a.term_id = b.term_id
                 WHERE a.post_id = p.id AND b.post_id = ?) DESC, p.published_at DESC LIMIT ?`,
    )
    .all(post.locale, post.id, post.id, limit) as PostListItem[];
}

export function bumpViews(id: number) {
  db().prepare('UPDATE posts SET views = views + 1 WHERE id = ?').run(id);
}

export function searchLive(locale: Locale, q: string, limit = 30) {
  const needle = normalize(q);
  const rows = db()
    .prepare(
      `SELECT p.id, p.type, p.slug, p.title, p.excerpt, p.content_text, p.published_at FROM posts p
       WHERE p.locale = ? AND ${LIVE} ORDER BY p.published_at DESC`,
    )
    .all(locale) as Pick<Post, 'id' | 'type' | 'slug' | 'title' | 'excerpt' | 'content_text' | 'published_at'>[];
  return rows
    .filter((r) => normalize(`${r.title} ${r.excerpt} ${r.content_text}`).includes(needle))
    .slice(0, limit);
}

/* ------------------------------------------------------------------- admin */

export const getPost = (id: number) => db().prepare('SELECT * FROM posts WHERE id = ?').get(id) as Post | undefined;

export function slugTaken(type: PostType, locale: Locale, slug: string, exceptId?: number) {
  return !!db()
    .prepare('SELECT 1 FROM posts WHERE type = ? AND locale = ? AND slug = ? AND id != ?')
    .get(type, locale, slug, exceptId ?? 0);
}

export function uniqueSlug(type: PostType, locale: Locale, base: string, exceptId?: number) {
  let slug = base || 'untitled';
  let i = 2;
  while (slugTaken(type, locale, slug, exceptId)) slug = `${base}-${i++}`;
  return slug;
}

export interface PostInput {
  type: PostType;
  locale: Locale;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  content_text: string;
  status: PostStatus;
  author_id: number | null;
  featured_media_id: number | null;
  template: string;
  menu_order: number;
  comments_open: boolean;
  pinned: boolean;
  meta_title: string;
  meta_description: string;
  published_at: string | null;
  termIds: number[];
}

export function savePost(id: number | null, input: PostInput, editorId: number): number {
  const d = db();
  const tx = d.transaction(() => {
    const values = [
      input.locale,
      input.slug,
      input.title,
      input.excerpt,
      input.content,
      input.content_text,
      input.status,
      input.author_id,
      input.featured_media_id,
      input.template,
      input.menu_order,
      input.comments_open ? 1 : 0,
      input.pinned ? 1 : 0,
      input.meta_title,
      input.meta_description,
      input.published_at,
    ];
    let postId: number;
    if (id) {
      const before = getPost(id);
      if (before && (before.content !== input.content || before.title !== input.title || before.excerpt !== input.excerpt)) {
        d.prepare('INSERT INTO revisions (post_id, title, excerpt, content, author_id) VALUES (?, ?, ?, ?, ?)').run(
          id,
          before.title,
          before.excerpt,
          before.content,
          editorId,
        );
        d.prepare(
          'DELETE FROM revisions WHERE post_id = ? AND id NOT IN (SELECT id FROM revisions WHERE post_id = ? ORDER BY id DESC LIMIT 25)',
        ).run(id, id);
      }
      d.prepare(
        `UPDATE posts SET locale=?, slug=?, title=?, excerpt=?, content=?, content_text=?, status=?, author_id=?,
          featured_media_id=?, template=?, menu_order=?, comments_open=?, pinned=?, meta_title=?, meta_description=?,
          published_at=?, updated_at=? WHERE id = ?`,
      ).run(...values, now(), id);
      postId = id;
    } else {
      postId = Number(
        d
          .prepare(
            `INSERT INTO posts (locale, slug, title, excerpt, content, content_text, status, author_id, featured_media_id,
              template, menu_order, comments_open, pinned, meta_title, meta_description, published_at, type)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          )
          .run(...values, input.type).lastInsertRowid,
      );
    }
    d.prepare('DELETE FROM post_terms WHERE post_id = ?').run(postId);
    const link = d.prepare('INSERT OR IGNORE INTO post_terms (post_id, term_id) VALUES (?, ?)');
    for (const t of input.termIds) link.run(postId, t);
    return postId;
  });
  return tx();
}

export function setStatus(ids: number[], status: PostStatus) {
  const d = db();
  const stamp = now();
  // Publishing always needs a publish date, otherwise the post never shows on the site.
  const s = d.prepare(
    status === 'published'
      ? 'UPDATE posts SET status = ?, updated_at = ?, published_at = COALESCE(published_at, ?) WHERE id = ?'
      : 'UPDATE posts SET status = ?, updated_at = ? WHERE id = ?',
  );
  const tx = d.transaction(() =>
    ids.forEach((id) => (status === 'published' ? s.run(status, stamp, stamp, id) : s.run(status, stamp, id))),
  );
  tx();
}

export function trashPosts(ids: number[]) {
  const s = db().prepare("UPDATE posts SET trashed_from = status, status = 'trash', updated_at = ? WHERE id = ? AND status != 'trash'");
  db().transaction(() => ids.forEach((id) => s.run(now(), id)))();
}

/** Back to the status it had before the trash (draft if unknown). */
export function restorePosts(ids: number[]) {
  const s = db().prepare(
    "UPDATE posts SET status = COALESCE(NULLIF(trashed_from, 'trash'), 'draft'), trashed_from = NULL, updated_at = ? WHERE id = ? AND status = 'trash'",
  );
  db().transaction(() => ids.forEach((id) => s.run(now(), id)))();
}

export function deletePosts(ids: number[]) {
  const s = db().prepare("DELETE FROM posts WHERE id = ? AND status = 'trash'");
  const tx = db().transaction(() => ids.forEach((id) => s.run(id)));
  tx();
}

export function duplicatePost(id: number, userId: number): number | null {
  const p = getPost(id);
  if (!p) return null;
  const slug = uniqueSlug(p.type, p.locale, `${p.slug}-copy`);
  return savePost(
    null,
    {
      ...p,
      slug,
      title: `${p.title} (copy)`,
      status: 'draft',
      author_id: userId,
      comments_open: !!p.comments_open,
      pinned: false,
      published_at: null,
      termIds: postTermIds(id),
    },
    userId,
  );
}

export const postTermIds = (postId: number) =>
  (db().prepare('SELECT term_id FROM post_terms WHERE post_id = ?').all(postId) as { term_id: number }[]).map((r) => r.term_id);

export const postTerms = (postId: number) =>
  db()
    .prepare('SELECT t.* FROM terms t JOIN post_terms pt ON pt.term_id = t.id WHERE pt.post_id = ? ORDER BY t.taxonomy, t.name')
    .all(postId) as Term[];

export const listRevisions = (postId: number) =>
  db()
    .prepare(
      'SELECT r.*, u.name AS author_name FROM revisions r LEFT JOIN users u ON u.id = r.author_id WHERE post_id = ? ORDER BY r.id DESC',
    )
    .all(postId) as Revision[];

export const getRevision = (id: number) => db().prepare('SELECT * FROM revisions WHERE id = ?').get(id) as Revision | undefined;

export function recentPosts(limit = 5) {
  return db()
    .prepare(`${listSelect} WHERE p.type = 'post' AND p.status != 'trash' ORDER BY p.updated_at DESC LIMIT ?`)
    .all(limit) as PostListItem[];
}

export function topPosts(limit = 5) {
  return db()
    .prepare(`${listSelect} WHERE p.status = 'published' ORDER BY p.views DESC LIMIT ?`)
    .all(limit) as PostListItem[];
}
