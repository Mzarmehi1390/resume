import { trackView } from '@/lib/repo/analytics';
import { getGlobal } from '@/lib/repo/settings';

export async function POST(req: Request) {
  try {
    const ua = req.headers.get('user-agent') || '';
    if (/bot|crawl|spider|slurp|preview/i.test(ua)) return new Response(null, { status: 204 });
    if (!getGlobal().analytics) return new Response(null, { status: 204 });
    const { path } = (await req.json()) as { path?: string };
    if (typeof path === 'string' && path.startsWith('/') && !path.startsWith('/admin')) trackView(path);
  } catch {}
  return new Response(null, { status: 204 });
}
