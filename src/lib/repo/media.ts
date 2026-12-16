import 'server-only';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { imageSize } from 'image-size';
import { db, UPLOAD_DIR } from '@/db';
import { pageNumber } from '../utils';
import type { Media } from '../types';

export const ALLOWED_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
  'application/pdf': 'pdf',
};
export const MAX_UPLOAD = 10 * 1024 * 1024;

/** Magic-byte check so a renamed file cannot pass as an image. */
function sniff(buf: Buffer): string | null {
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
  if (buf.subarray(0, 3).toString() === 'GIF') return 'image/gif';
  if (buf.subarray(4, 12).toString().startsWith('ftypavi')) return 'image/avif';
  if (buf.subarray(0, 5).toString() === '%PDF-') return 'application/pdf';
  return null;
}

export async function storeUpload(file: File, userId: number): Promise<Media> {
  if (file.size === 0) throw new Error('empty');
  if (file.size > MAX_UPLOAD) throw new Error('too_large');
  const buf = Buffer.from(await file.arrayBuffer());
  const mime = sniff(buf);
  if (!mime || !ALLOWED_MIME[mime]) throw new Error('type');
  const ym = new Date().toISOString().slice(0, 7).replace('-', '/');
  const dir = path.join(UPLOAD_DIR, ym);
  await fs.mkdir(dir, { recursive: true });
  const base =
    path
      .parse(file.name)
      .name.toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40) || 'file';
  const filename = `${ym}/${base}-${crypto.randomBytes(4).toString('hex')}.${ALLOWED_MIME[mime]}`;
  await fs.writeFile(path.join(UPLOAD_DIR, filename), buf);
  let width: number | null = null;
  let height: number | null = null;
  if (mime.startsWith('image/')) {
    try {
      const dim = imageSize(buf);
      width = dim.width ?? null;
      height = dim.height ?? null;
    } catch {
      /* dimensions are optional */
    }
  }
  const title = path.parse(file.name).name.slice(0, 120);
  const id = Number(
    db()
      .prepare(
        'INSERT INTO media (filename, original_name, mime, size, width, height, title, uploaded_by) VALUES (?,?,?,?,?,?,?,?)',
      )
      .run(filename, file.name.slice(0, 200), mime, buf.length, width, height, title, userId).lastInsertRowid,
  );
  return getMedia(id)!;
}

export const getMedia = (id: number) => db().prepare('SELECT * FROM media WHERE id = ?').get(id) as Media | undefined;

export function listMedia(opts: { q?: string; type?: 'image' | 'document' | 'all'; page?: number; perPage?: number } = {}) {
  const where: string[] = ['1=1'];
  const args: unknown[] = [];
  if (opts.q) {
    where.push('(title LIKE ? OR original_name LIKE ? OR alt LIKE ?)');
    args.push(`%${opts.q}%`, `%${opts.q}%`, `%${opts.q}%`);
  }
  if (opts.type === 'image') where.push("mime LIKE 'image/%'");
  if (opts.type === 'document') where.push("mime NOT LIKE 'image/%'");
  const perPage = Math.min(100, Math.max(1, Math.floor(opts.perPage ?? 40) || 40));
  const page = pageNumber(opts.page);
  const w = where.join(' AND ');
  const rows = db()
    .prepare(`SELECT * FROM media WHERE ${w} ORDER BY id DESC LIMIT ? OFFSET ?`)
    .all(...args, perPage, (page - 1) * perPage) as Media[];
  const total = (db().prepare(`SELECT COUNT(*) n FROM media WHERE ${w}`).get(...args) as { n: number }).n;
  return { rows, total, page, pages: Math.max(1, Math.ceil(total / perPage)) };
}

export const updateMedia = (id: number, alt: string, title: string) =>
  db().prepare('UPDATE media SET alt = ?, title = ? WHERE id = ?').run(alt, title, id);

export async function deleteMedia(id: number) {
  const m = getMedia(id);
  if (!m) return;
  db().prepare('DELETE FROM media WHERE id = ?').run(id);
  const file = path.join(UPLOAD_DIR, m.filename);
  if (file.startsWith(UPLOAD_DIR + path.sep)) await fs.rm(file, { force: true });
}

export const mediaStats = () =>
  db().prepare('SELECT COUNT(*) n, COALESCE(SUM(size),0) bytes FROM media').get() as { n: number; bytes: number };
