import type { MetadataRoute } from 'next';
import { allLivePosts, livePages } from '@/lib/repo/posts';
import { listProjects } from '@/lib/repo/portfolio';
import { href } from '@/lib/i18n';
import { siteUrl } from '@/lib/utils';
import type { Locale } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  const out: MetadataRoute.Sitemap = [];
  for (const l of ['fa', 'en'] as Locale[]) {
    const u = (p: string) => `${base}${href(l, p)}`;
    out.push({ url: u('/'), changeFrequency: 'weekly', priority: 1 });
    for (const p of ['/blog', '/projects', '/resume']) out.push({ url: u(p), changeFrequency: 'weekly', priority: 0.8 });
    for (const p of allLivePosts(l)) out.push({ url: u(`/blog/${p.slug}`), lastModified: p.updated_at, priority: 0.7 });
    for (const p of livePages(l)) out.push({ url: u(`/${p.slug}`), lastModified: p.updated_at, priority: 0.6 });
    for (const p of listProjects(l, true)) out.push({ url: u(`/projects/${p.slug}`), lastModified: p.updated_at, priority: 0.7 });
  }
  return out;
}
