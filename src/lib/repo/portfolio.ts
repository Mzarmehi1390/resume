import 'server-only';
import { db, json, now } from '@/db';
import type { Experience, Locale, Project, Service, Skill, Testimonial } from '../types';

/* ---------------------------------------------------------------- projects */

type ProjectRow = Omit<Project, 'stack'> & { stack: string };
const hydrate = (r: ProjectRow): Project => ({ ...r, stack: json<string[]>(r.stack, []) });
const projectSelect = 'SELECT p.*, m.filename AS cover_filename, m.width AS cover_width, m.height AS cover_height FROM projects p LEFT JOIN media m ON m.id = p.cover_media_id';

export function listProjects(locale: Locale | 'all', publishedOnly = false) {
  const where: string[] = [];
  const args: unknown[] = [];
  if (locale !== 'all') {
    where.push('p.locale = ?');
    args.push(locale);
  }
  if (publishedOnly) where.push("p.status = 'published'");
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  return (db().prepare(`${projectSelect} ${w} ORDER BY p.sort, p.id`).all(...args) as ProjectRow[]).map(hydrate);
}

export function getProject(id: number) {
  const r = db().prepare(`${projectSelect} WHERE p.id = ?`).get(id) as ProjectRow | undefined;
  return r ? hydrate(r) : undefined;
}

export function getProjectBySlug(locale: Locale, slug: string, publishedOnly = true) {
  const r = db()
    .prepare(`${projectSelect} WHERE p.locale = ? AND p.slug = ? ${publishedOnly ? "AND p.status='published'" : ''}`)
    .get(locale, slug) as ProjectRow | undefined;
  return r ? hydrate(r) : undefined;
}

export type ProjectInput = Omit<Project, 'id' | 'created_at' | 'updated_at' | 'cover_filename'>;

export function saveProject(id: number | null, p: ProjectInput) {
  const v = [
    p.locale, p.slug, p.title, p.category, p.year, p.role, p.summary, p.content, JSON.stringify(p.stack),
    p.cover_media_id, p.live_url, p.source_url, p.featured, p.status, p.sort,
  ];
  if (id) {
    db()
      .prepare(
        `UPDATE projects SET locale=?, slug=?, title=?, category=?, year=?, role=?, summary=?, content=?, stack=?,
         cover_media_id=?, live_url=?, source_url=?, featured=?, status=?, sort=?, updated_at=? WHERE id = ?`,
      )
      .run(...v, now(), id);
    return id;
  }
  return Number(
    db()
      .prepare(
        `INSERT INTO projects (locale, slug, title, category, year, role, summary, content, stack, cover_media_id,
         live_url, source_url, featured, status, sort) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .run(...v).lastInsertRowid,
  );
}

export const deleteProject = (id: number) => db().prepare('DELETE FROM projects WHERE id = ?').run(id);
export const projectSlugTaken = (locale: Locale, slug: string, exceptId = 0) =>
  !!db().prepare('SELECT 1 FROM projects WHERE locale = ? AND slug = ? AND id != ?').get(locale, slug, exceptId);

/* -------------------------------------------------------------- experience */

type ExpRow = Omit<Experience, 'stack'> & { stack: string };
export function listExperience(locale: Locale | 'all') {
  const rows = (
    locale === 'all'
      ? db().prepare('SELECT * FROM experiences ORDER BY locale, kind, sort, id').all()
      : db().prepare('SELECT * FROM experiences WHERE locale = ? ORDER BY kind DESC, sort, id').all(locale)
  ) as ExpRow[];
  return rows.map((r) => ({ ...r, stack: json<string[]>(r.stack, []) })) as Experience[];
}
export function getExperience(id: number) {
  const r = db().prepare('SELECT * FROM experiences WHERE id = ?').get(id) as ExpRow | undefined;
  return r ? ({ ...r, stack: json<string[]>(r.stack, []) } as Experience) : undefined;
}
export function saveExperience(id: number | null, e: Omit<Experience, 'id'>) {
  const v = [e.locale, e.kind, e.organization, e.title, e.period, e.location, e.description, JSON.stringify(e.stack), e.current, e.sort];
  if (id) {
    db()
      .prepare(
        'UPDATE experiences SET locale=?, kind=?, organization=?, title=?, period=?, location=?, description=?, stack=?, current=?, sort=? WHERE id=?',
      )
      .run(...v, id);
    return id;
  }
  return Number(
    db()
      .prepare(
        'INSERT INTO experiences (locale, kind, organization, title, period, location, description, stack, current, sort) VALUES (?,?,?,?,?,?,?,?,?,?)',
      )
      .run(...v).lastInsertRowid,
  );
}
export const deleteExperience = (id: number) => db().prepare('DELETE FROM experiences WHERE id = ?').run(id);

/* ------------------------------------------------------------------ skills */

export const listSkills = () => db().prepare('SELECT * FROM skills ORDER BY group_key, sort, id').all() as Skill[];
export function saveSkill(id: number | null, s: Omit<Skill, 'id'>) {
  if (id) {
    db().prepare('UPDATE skills SET name=?, group_key=?, level=?, sort=? WHERE id=?').run(s.name, s.group_key, s.level, s.sort, id);
    return id;
  }
  return Number(
    db().prepare('INSERT INTO skills (name, group_key, level, sort) VALUES (?,?,?,?)').run(s.name, s.group_key, s.level, s.sort)
      .lastInsertRowid,
  );
}
export const deleteSkill = (id: number) => db().prepare('DELETE FROM skills WHERE id = ?').run(id);

/* ---------------------------------------------------------------- services */

export const listServices = (locale: Locale | 'all') =>
  (locale === 'all'
    ? db().prepare('SELECT * FROM services ORDER BY locale, sort, id').all()
    : db().prepare('SELECT * FROM services WHERE locale = ? ORDER BY sort, id').all(locale)) as Service[];
export function saveService(id: number | null, s: Omit<Service, 'id'>) {
  if (id) {
    db().prepare('UPDATE services SET locale=?, title=?, description=?, icon=?, sort=? WHERE id=?').run(s.locale, s.title, s.description, s.icon, s.sort, id);
    return id;
  }
  return Number(
    db()
      .prepare('INSERT INTO services (locale, title, description, icon, sort) VALUES (?,?,?,?,?)')
      .run(s.locale, s.title, s.description, s.icon, s.sort).lastInsertRowid,
  );
}
export const deleteService = (id: number) => db().prepare('DELETE FROM services WHERE id = ?').run(id);

/* ------------------------------------------------------------ testimonials */

export const listTestimonials = (locale: Locale | 'all', publishedOnly = false) =>
  (locale === 'all'
    ? db().prepare('SELECT * FROM testimonials ORDER BY locale, sort, id').all()
    : db()
        .prepare(`SELECT * FROM testimonials WHERE locale = ? ${publishedOnly ? 'AND published = 1' : ''} ORDER BY sort, id`)
        .all(locale)) as Testimonial[];
export function saveTestimonial(id: number | null, t: Omit<Testimonial, 'id'>) {
  if (id) {
    db()
      .prepare('UPDATE testimonials SET locale=?, quote=?, author=?, role=?, published=?, sort=? WHERE id=?')
      .run(t.locale, t.quote, t.author, t.role, t.published, t.sort, id);
    return id;
  }
  return Number(
    db()
      .prepare('INSERT INTO testimonials (locale, quote, author, role, published, sort) VALUES (?,?,?,?,?,?)')
      .run(t.locale, t.quote, t.author, t.role, t.published, t.sort).lastInsertRowid,
  );
}
export const deleteTestimonial = (id: number) => db().prepare('DELETE FROM testimonials WHERE id = ?').run(id);

export function searchProjects(locale: Locale, needle: string) {
  return listProjects(locale, true).filter((p) =>
    `${p.title} ${p.summary} ${p.category} ${p.stack.join(' ')}`.toLowerCase().includes(needle),
  );
}
