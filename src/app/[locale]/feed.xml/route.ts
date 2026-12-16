import { allLivePosts } from '@/lib/repo/posts';
import { getGeneral } from '@/lib/repo/settings';
import { href, isLocale } from '@/lib/i18n';
import { siteUrl } from '@/lib/utils';

export const dynamic = 'force-dynamic';

const esc = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]!);

const rfc822 = (iso: string | null | undefined) => {
  const d = iso ? new Date(iso) : new Date();
  return (Number.isNaN(d.getTime()) ? new Date() : d).toUTCString();
};

export async function GET(_: Request, { params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return new Response('Not found', { status: 404 });
  const g = getGeneral(locale);
  const base = siteUrl();
  const posts = allLivePosts(locale);
  const newest = posts.reduce((max, p) => (p.updated_at > max ? p.updated_at : max), '');
  const items = posts
    .slice(0, 30)
    .map((p) => {
      const url = esc(encodeURI(`${base}${href(locale, `/blog/${p.slug}`)}`));
      return `<item><title>${esc(p.title)}</title><link>${url}</link><guid isPermaLink="true">${url}</guid><pubDate>${rfc822(p.published_at)}</pubDate><description>${esc(p.excerpt)}</description></item>`;
    })
    .join('');
  const home = esc(encodeURI(`${base}${href(locale, '/')}`));
  const self = esc(encodeURI(`${base}${href(locale, '/feed.xml')}`));
  const language = locale === 'fa' ? 'fa-IR' : 'en-US';
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${esc(g.siteName)}</title><link>${home}</link><description>${esc(g.description)}</description><language>${language}</language><lastBuildDate>${rfc822(newest || null)}</lastBuildDate><atom:link href="${self}" rel="self" type="application/rss+xml"/>${items}</channel></rss>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': 'public, max-age=600' } });
}
