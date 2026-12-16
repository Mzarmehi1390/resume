import { trackView } from '@/lib/repo/analytics';
import { ipHash } from '@/lib/auth';
import { rateLimit } from '@/lib/rate-limit';
import { getGlobal } from '@/lib/repo/settings';

/** A plausible, harmless site path; keeps junk and control characters out of the views table. */
const validPath = (p: string) =>
  p.length <= 200 && p.startsWith('/') && !p.startsWith('/admin') && !p.startsWith('//') && !p.includes('..') && !/[\s<>"'`\\]/.test(p);

export async function POST(req: Request) {
  try {
    const ua = req.headers.get('user-agent') || '';
    if (/bot|crawl|spider|slurp|preview/i.test(ua)) return new Response(null, { status: 204 });
    if (!getGlobal().analytics) return new Response(null, { status: 204 });
    if (!rateLimit(`track:${await ipHash()}`, 120, 10 * 60_000)) return new Response(null, { status: 204 });
    const raw = await req.text();
    if (raw.length > 1024) return new Response(null, { status: 204 });
    const { path } = JSON.parse(raw) as { path?: string };
    if (typeof path === 'string' && validPath(path)) trackView(path);
  } catch {}
  return new Response(null, { status: 204 });
}
