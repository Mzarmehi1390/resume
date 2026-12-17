import fs from 'node:fs/promises';
import path from 'node:path';
import { UPLOAD_DIR } from '@/db';

const TYPES: Record<string, string> = {
  jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif', pdf: 'application/pdf',
};

export async function GET(_: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const parts = (await params).path;
  const file = path.resolve(UPLOAD_DIR, ...parts);
  if (!file.startsWith(UPLOAD_DIR + path.sep)) return new Response('Not found', { status: 404 });
  const ext = path.extname(file).slice(1).toLowerCase();
  if (!TYPES[ext]) return new Response('Not found', { status: 404 });
  try {
    const data = await fs.readFile(file);
    return new Response(new Uint8Array(data), {
      headers: {
        'Content-Type': TYPES[ext]!,
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
        ...(ext === 'pdf' ? { 'Content-Disposition': 'attachment' } : {}),
      },
    });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}
