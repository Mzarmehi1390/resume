import { NextResponse } from 'next/server';
import { can, currentUser } from '@/lib/auth';
import { audit } from '@/lib/repo/audit';
import { storeUpload } from '@/lib/repo/media';
import { mediaUrl } from '@/lib/utils';

export async function POST(req: Request) {
  const user = await currentUser();
  if (!user || !can(user, 'media')) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  // Refuse oversized bodies before buffering the whole form in memory.
  if (Number(req.headers.get('content-length') || 0) > 12 * 1024 * 1024) return NextResponse.json({ error: 'too_large' }, { status: 413 });
  const form = await req.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File)) return NextResponse.json({ error: 'missing' }, { status: 400 });
  try {
    const m = await storeUpload(file, user.id);
    audit(user.id, 'media.upload', `media:${m.id}`, { name: m.original_name });
    return NextResponse.json({ ...m, url: mediaUrl(m.filename) });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
