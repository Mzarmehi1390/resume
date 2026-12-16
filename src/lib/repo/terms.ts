import 'server-only';
import { db } from '@/db';
import type { Locale, Term } from '../types';
import { slugify } from '../utils';

export function listTerms(taxonomy: Term['taxonomy'], locale?: Locale | 'all', liveOnly = false) {
  const loc = locale && locale !== 'all' ? 'AND t.locale = ?' : '';
  const live = liveOnly
    ? `AND p.status='published' AND p.published_at <= strftime('%Y-%m-%dT%H:%M:%fZ','now')`
    : `AND p.status != 'trash'`;
  const args: unknown[] = [taxonomy];
  if (loc) args.push(locale);
  return db()
    .prepare(
      `SELECT t.*, (SELECT COUNT(*) FROM post_terms pt JOIN posts p ON p.id = pt.post_id
        WHERE pt.term_id = t.id ${live}) AS count,
        (SELECT MAX(p.updated_at) FROM post_terms pt JOIN posts p ON p.id = pt.post_id
        WHERE pt.term_id = t.id ${live}) AS last_updated
       FROM terms t WHERE t.taxonomy = ? ${loc} ORDER BY t.name COLLATE NOCASE`,
    )
    .all(...args) as Term[];
}

export const getTerm = (id: number) => db().prepare('SELECT * FROM terms WHERE id = ?').get(id) as Term | undefined;
export const getTermBySlug = (taxonomy: Term['taxonomy'], locale: Locale, slug: string) =>
  db().prepare('SELECT * FROM terms WHERE taxonomy = ? AND locale = ? AND slug = ?').get(taxonomy, locale, slug) as
    | Term
    | undefined;

export function saveTerm(id: number | null, t: { taxonomy: Term['taxonomy']; locale: Locale; name: string; slug: string; description: string }) {
  const slug = slugify(t.slug || t.name) || 'term';
  if (id) {
    db().prepare('UPDATE terms SET name = ?, slug = ?, description = ?, locale = ? WHERE id = ?').run(t.name, slug, t.description, t.locale, id);
    return id;
  }
  return Number(
    db()
      .prepare('INSERT INTO terms (taxonomy, locale, name, slug, description) VALUES (?, ?, ?, ?, ?)')
      .run(t.taxonomy, t.locale, t.name, slug, t.description).lastInsertRowid,
  );
}

/** Tags typed as free text in the editor: find or create each one. */
export function ensureTags(locale: Locale, names: string[]): number[] {
  const ids: number[] = [];
  for (const raw of names) {
    const name = raw.trim();
    if (!name) continue;
    const slug = slugify(name);
    const found = getTermBySlug('tag', locale, slug);
    ids.push(found ? found.id : saveTerm(null, { taxonomy: 'tag', locale, name, slug, description: '' }));
  }
  return ids;
}

export const deleteTerm = (id: number) => db().prepare('DELETE FROM terms WHERE id = ?').run(id);
