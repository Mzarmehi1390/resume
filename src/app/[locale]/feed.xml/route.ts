import { allLivePosts } from '@/lib/repo/posts';
import { getGeneral } from '@/lib/repo/settings';
import { href, isLocale } from '@/lib/i18n';
import { siteUrl } from '@/lib/utils';

export const dynamic = 'force-dynamic';

const esc = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]!);

export async function GET(_: Request, { params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return new Response('Not found', { status: 404 });
  const g = getGeneral(locale);
  const base = siteUrl();
  const items = allLivePosts(locale)
    .slice(0, 30)
    .map((p) => {
      const url = `${base}${href(locale, `/blog/${p.slug}`)}`;
      return `<item><title>${esc(p.title)}</title><link>${url}</link><guid isPermaLink="true">${url}</guid><pubDate>${new Date(p.published_at!).toUTCString()}</pubDate><description>${esc(p.excerpt)}</description></item>`;
    })
    .join('');
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${esc(g.siteName)}</title><link>${base}${href(locale, '/')}</link><description>${esc(g.description)}</description><language>${locale}</language><atom:link href="${base}${href(locale, '/feed.xml')}" rel="self" type="application/rss+xml"/>${items}</channel></rss>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': 'public, max-age=600' } });
}
