import { trackView } from '@/lib/repo/analytics';
import { ipHash } from '@/lib/auth';
import { rateLimit } from '@/lib/rate-limit';
import { getGlobal } from '@/lib/repo/settings';
import { getLiveBySlug } from '@/lib/repo/posts';
import { getProjectBySlug } from '@/lib/repo/portfolio';
import { getTermBySlug } from '@/lib/repo/terms';
import { decodeSlug } from '@/lib/utils';
import type { Locale } from '@/lib/types';

/** A plausible, harmless site path; keeps junk and control characters out of the views table. */
const validPath = (p: string) =>
  p.length <= 200 && p.startsWith('/') && !p.startsWith('/admin') && !p.startsWith('//') && !p.includes('..') && !/[\s<>"'`\\]/.test(p);

const STATIC = new Set(['/', '/blog', '/projects', '/resume', '/search']);

/** Only count paths that resolve to a real, live public page. */
function knownPath(raw: string): string | null {
  if (!validPath(raw)) return null;
  const path = raw.length > 1 && raw.endsWith('/') ? raw.slice(0, -1) : raw;
  let locale: Locale = 'fa';
  let rest = path;
  if (rest === '/en') {
    locale = 'en';
    rest = '/';
  } else if (rest.startsWith('/en/')) {
    locale = 'en';
    rest = rest.slice(3) || '/';
  }
  if (STATIC.has(rest)) return path;
  const section = rest.match(/^\/(blog|projects|category|tag)\/([^/]+)$/);
  if (section) {
    const slug = decodeSlug(section[2]!);
    if (!slug) return null;
    if (section[1] === 'blog' && getLiveBySlug('post', locale, slug)) return path;
    if (section[1] === 'projects' && getProjectBySlug(locale, slug, true)) return path;
    if (section[1] === 'category' && getTermBySlug('category', locale, slug)) return path;
    if (section[1] === 'tag' && getTermBySlug('tag', locale, slug)) return path;
    return null;
  }
  const page = rest.match(/^\/([^/]+)$/);
  if (page && getLiveBySlug('page', locale, decodeSlug(page[1]!))) return path;
  return null;
}

export async function POST(req: Request) {
  try {
    const ua = req.headers.get('user-agent') || '';
    if (/bot|crawl|spider|slurp|preview/i.test(ua)) return new Response(null, { status: 204 });
    if (!getGlobal().analytics) return new Response(null, { status: 204 });
    if (!rateLimit(`track:${await ipHash()}`, 120, 10 * 60_000)) return new Response(null, { status: 204 });
    const raw = await req.text();
    if (raw.length > 1024) return new Response(null, { status: 204 });
    const { path } = JSON.parse(raw) as { path?: string };
    if (typeof path === 'string') {
      const known = knownPath(path);
      if (known) trackView(known);
    }
  } catch {}
  return new Response(null, { status: 204 });
}
