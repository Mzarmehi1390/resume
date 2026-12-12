import { NextResponse } from 'next/server';
import { can, currentUser } from '@/lib/auth';
import { listMedia } from '@/lib/repo/media';
import { mediaUrl } from '@/lib/utils';

export async function GET(req: Request) {
  const user = await currentUser();
  if (!user || !can(user, 'media')) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const sp = new URL(req.url).searchParams;
  const type = sp.get('type') === 'document' ? 'document' : sp.get('type') === 'all' ? 'all' : 'image';
  const res = listMedia({ q: sp.get('q') ?? '', type, page: Number(sp.get('page')) || 1, perPage: 24 });
  return NextResponse.json({ ...res, rows: res.rows.map((m) => ({ ...m, url: mediaUrl(m.filename) })) });
}
