import type { MetadataRoute } from 'next';
import { allLivePosts, getLiveBySlug, livePages } from '@/lib/repo/posts';
import { getProjectBySlug, listProjects } from '@/lib/repo/portfolio';
import { getTermBySlug, listTerms } from '@/lib/repo/terms';
import { href } from '@/lib/i18n';
import { siteUrl } from '@/lib/utils';
import type { Locale } from '@/lib/types';

export const dynamic = 'force-dynamic';

const otherLocale = (l: Locale): Locale => (l === 'fa' ? 'en' : 'fa');
const abs = (l: Locale, path: string) => encodeURI(`${siteUrl()}${href(l, path)}`);

export default function sitemap(): MetadataRoute.Sitemap {
  const out: MetadataRoute.Sitemap = [];
  const alternate = (l: Locale, path: string, translated: boolean) =>
    translated ? { languages: { fa: abs('fa', path), en: abs('en', path), 'x-default': abs('fa', path) } } : undefined;

  for (const l of ['fa', 'en'] as Locale[]) {
    const other = otherLocale(l);
    const posts = allLivePosts(l);
    const pages = livePages(l);
    const projects = listProjects(l, true);
    const stamps = [...posts, ...pages, ...projects].map((p) => p.updated_at).filter(Boolean).sort();
    const latest = stamps.length ? stamps[stamps.length - 1] : undefined;

    out.push({ url: abs(l, '/'), lastModified: latest, changeFrequency: 'weekly', priority: 1, alternates: alternate(l, '/', true) });
    for (const p of ['/blog', '/projects', '/resume']) {
      out.push({ url: abs(l, p), lastModified: latest, changeFrequency: 'weekly', priority: 0.8, alternates: alternate(l, p, true) });
    }
    for (const p of posts) {
      const path = `/blog/${p.slug}`;
      out.push({ url: abs(l, path), lastModified: p.updated_at, changeFrequency: 'monthly', priority: 0.7, alternates: alternate(l, path, !!getLiveBySlug('post', other, p.slug)) });
    }
    for (const p of pages) {
      const path = `/${p.slug}`;
      out.push({ url: abs(l, path), lastModified: p.updated_at, changeFrequency: 'monthly', priority: 0.6, alternates: alternate(l, path, !!getLiveBySlug('page', other, p.slug)) });
    }
    for (const p of projects) {
      const path = `/projects/${p.slug}`;
      out.push({ url: abs(l, path), lastModified: p.updated_at, changeFrequency: 'monthly', priority: 0.8, alternates: alternate(l, path, !!getProjectBySlug(other, p.slug, true)) });
    }
    for (const tax of ['category', 'tag'] as const) {
      for (const term of listTerms(tax, l, true)) {
        if (!(term.count ?? 0)) continue;
        const path = `/${tax}/${term.slug}`;
        out.push({
          url: abs(l, path),
          lastModified: term.last_updated ?? latest,
          changeFrequency: 'weekly',
          priority: 0.5,
          alternates: alternate(l, path, !!getTermBySlug(tax, other, term.slug)),
        });
      }
    }
  }
  return out;
}
