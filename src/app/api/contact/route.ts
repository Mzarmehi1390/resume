import { NextResponse } from 'next/server';
import { submitContact } from '@/lib/actions/public';

/** Plain POST target for the public contact form (works without client JS). */
export async function POST(req: Request) {
  const form = await req.formData();
  const locale = form.get('locale') === 'en' ? 'en' : 'fa';
  const res = await submitContact({ status: 'idle' }, form);
  const status = res.status === 'success' ? 'sent' : res.status === 'rate' ? 'rate' : 'invalid';
  const url = new URL(locale === 'en' ? '/en' : '/', req.url);
  url.searchParams.set('contact', status);
  url.hash = 'contact';
  return NextResponse.redirect(url, 303);
}

export function GET() {
  return new NextResponse('Method Not Allowed', { status: 405, headers: { Allow: 'POST' } });
}
