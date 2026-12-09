import type { MetadataRoute } from 'next';

import { getContent } from '@/lib/content';
import { localePath } from '@/lib/i18n';
import { siteUrl } from '@/lib/site';

/** Every public page, in both languages, with hreflang alternates. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [fa, en] = await Promise.all([getContent('fa'), getContent('en')]);
  const now = new Date();
  const base = siteUrl();

  const alternates = (path: string) => ({
    languages: {
      fa: `${base}${localePath('fa', path)}`,
      en: `${base}${localePath('en', path)}`,
    },
  });

  const pages: MetadataRoute.Sitemap = [
    {
      url: `${base}/`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 1,
      alternates: alternates('/'),
    },
    {
      url: `${base}/en`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.9,
      alternates: alternates('/'),
    },
    {
      url: `${base}/journal`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.8,
      alternates: alternates('/journal'),
    },
    {
      url: `${base}/search`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.5,
      alternates: alternates('/search'),
    },
  ];

  const posts: MetadataRoute.Sitemap = fa.site.posts.map((post) => ({
    url: `${base}/journal/${post.slug}`,
    lastModified: now,
    changeFrequency: 'yearly',
    priority: 0.7,
    alternates: alternates(`/journal/${post.slug}`),
  }));

  // English posts share the Persian slugs, so only add the ones that exist.
  const englishPosts: MetadataRoute.Sitemap = en.site.posts
    .filter((post) => !fa.site.posts.some((candidate) => candidate.slug === post.slug))
    .map((post) => ({
      url: `${base}/en/journal/${post.slug}`,
      lastModified: now,
      changeFrequency: 'yearly',
      priority: 0.6,
    }));

  return [...pages, ...posts, ...englishPosts];
}
