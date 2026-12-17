import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import { BACKUP_DIR, db } from '@/db';

/** Tables that make up "content". Users, sessions, media files and logs are intentionally excluded. */
const TABLES = ['settings', 'terms', 'posts', 'post_terms', 'projects', 'experiences', 'skills', 'services', 'testimonials', 'menu_items'] as const;

export function exportContent() {
  const d = db();
  const data: Record<string, unknown[]> = {};
  for (const t of TABLES) {
    const rows = d.prepare(`SELECT * FROM ${t}`).all();
    // Never export the internal HMAC secret that signs IP hashes.
    data[t] = t === 'settings' ? rows.filter((r) => (r as { key?: string }).key !== 'secret') : rows;
  }
  return { format: 'portfolio-cms', version: 1, exported_at: new Date().toISOString(), data };
}

export function importContent(payload: unknown, fallbackAuthor: number) {
  const p = payload as { format?: string; data?: Record<string, Record<string, unknown>[]> };
  if (p?.format !== 'portfolio-cms' || !p.data) throw new Error('format');
  const d = db();
  const userIds = new Set((d.prepare('SELECT id FROM users').all() as { id: number }[]).map((u) => u.id));
  const mediaIds = new Set((d.prepare('SELECT id FROM media').all() as { id: number }[]).map((m) => m.id));
  d.transaction(() => {
    d.pragma('defer_foreign_keys = ON');
    for (const t of [...TABLES].reverse()) if (p.data![t]) d.prepare(`DELETE FROM ${t}`).run();
    for (const t of TABLES) {
      const rows = p.data![t];
      if (!Array.isArray(rows)) continue;
      const cols = new Set((d.prepare(`PRAGMA table_info(${t})`).all() as { name: string }[]).map((c) => c.name));
      for (const raw of rows) {
        if (t === 'settings' && (raw as { key?: string }).key === 'secret') continue;
        const row = { ...raw };
        if ('author_id' in row && !userIds.has(Number(row.author_id))) row.author_id = fallbackAuthor;
        for (const k of ['featured_media_id', 'cover_media_id']) if (k in row && !mediaIds.has(Number(row[k]))) row[k] = null;
        const keys = Object.keys(row).filter((k) => cols.has(k));
        if (!keys.length) continue;
        d.prepare(`INSERT INTO ${t} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`).run(
          ...keys.map((k) => (row[k] !== null && typeof row[k] === 'object' ? JSON.stringify(row[k]) : row[k])),
        );
      }
    }
  })();
  // revisions/comments may now point to missing posts
  d.prepare('DELETE FROM revisions WHERE post_id NOT IN (SELECT id FROM posts)').run();
  d.prepare('DELETE FROM comments WHERE post_id NOT IN (SELECT id FROM posts)').run();
}

export async function createBackup() {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const name = `site-${new Date().toISOString().replace(/[:.]/g, '-')}.db`;
  await db().backup(path.join(BACKUP_DIR, name));
  // keep the 10 most recent
  listBackups()
    .slice(10)
    .forEach((b) => fs.rmSync(path.join(BACKUP_DIR, b.name), { force: true }));
  return name;
}

export function listBackups() {
  if (!fs.existsSync(BACKUP_DIR)) return [];
  return fs
    .readdirSync(BACKUP_DIR)
    .filter((f) => /^site-[\w-]+\.db$/.test(f))
    .map((name) => ({ name, size: fs.statSync(path.join(BACKUP_DIR, name)).size, mtime: fs.statSync(path.join(BACKUP_DIR, name)).mtime }))
    .sort((a, b) => b.mtime.getTime() - a.mtime.getTime());
}

export function backupPath(name: string) {
  if (!/^site-[\w-]+\.db$/.test(name)) return null;
  const p = path.join(BACKUP_DIR, name);
  return fs.existsSync(p) ? p : null;
}

export function deleteBackup(name: string) {
  const p = backupPath(name);
  if (p) fs.rmSync(p, { force: true });
}
