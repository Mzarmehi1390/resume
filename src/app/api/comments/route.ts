import { NextResponse } from 'next/server';
import { submitComment } from '@/lib/actions/public';

/** Plain POST target for the public comment form (works without client JS). */
export async function POST(req: Request) {
  const form = await req.formData();
  const raw = String(form.get('returnPath') || '/');
  const path = raw.startsWith('/') && !raw.startsWith('//') && !raw.includes('\\') && !raw.includes('\n') ? raw.split(/[?#]/)[0] : '/';
  const res = await submitComment({ status: 'idle' }, form);
  let status: string;
  if (res.status === 'success') status = res.message === 'published' ? 'published' : 'pending';
  else if (res.status === 'rate') status = 'rate';
  else status = 'invalid';
  const url = new URL(path, req.url);
  url.searchParams.set('comment', status);
  url.hash = 'comments';
  return NextResponse.redirect(url, 303);
}

export function GET() {
  return new NextResponse('Method Not Allowed', { status: 405, headers: { Allow: 'POST' } });
}
