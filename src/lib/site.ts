import 'server-only';
import { cache } from 'react';
import type { Metadata } from 'next';
import { getGeneral, getGlobal, getProfile } from './repo/settings';
import { listMenu } from './repo/menus';
import { getMedia } from './repo/media';
import type { Locale } from './types';
import { href } from './i18n';
import { mediaUrl, siteUrl } from './utils';

export const getSite = cache((locale: Locale) => {
  const global = getGlobal();
  const avatar = global.avatarId ? getMedia(global.avatarId) : undefined;
  const resume = global.resumeMediaId ? getMedia(global.resumeMediaId) : undefined;
  return {
    locale,
    general: getGeneral(locale),
    profile: getProfile(locale),
    global,
    header: listMenu(locale, 'header'),
    footer: listMenu(locale, 'footer'),
    avatarUrl: mediaUrl(avatar?.filename),
    resumeUrl: mediaUrl(resume?.filename),
  };
});

export type SiteContext = ReturnType<typeof getSite>;

/** Shared metadata builder: canonical URL, hreflang alternates and social cards. */
export function pageMeta(
  locale: Locale,
  path: string,
  opts: { title?: string; description?: string; image?: string | null; type?: 'website' | 'article'; noindex?: boolean } = {},
): Metadata {
  const site = getSite(locale);
  const title = opts.title ? `${opts.title} — ${site.general.siteName}` : `${site.general.siteName} — ${site.profile.role}`;
  const description = opts.description || site.general.description;
  const url = `${siteUrl()}${href(locale, path)}`;
  return {
    title,
    description,
    alternates: {
      canonical: url,
      languages: { fa: `${siteUrl()}${href('fa', path)}`, en: `${siteUrl()}${href('en', path)}` },
      types: { 'application/rss+xml': `${siteUrl()}${href(locale, '/feed.xml')}` },
    },
    openGraph: {
      title,
      description,
      url,
      siteName: site.general.siteName,
      locale: locale === 'fa' ? 'fa_IR' : 'en_US',
      type: opts.type ?? 'website',
      images: opts.image ? [{ url: `${siteUrl()}${opts.image}` }] : undefined,
    },
    twitter: { card: opts.image ? 'summary_large_image' : 'summary', title, description },
    robots: opts.noindex ? { index: false, follow: false } : undefined,
  };
}
