import 'server-only';
import { cache } from 'react';
import type { Metadata } from 'next';
import { getGeneral, getGlobal, getProfile } from './repo/settings';
import { listMenu } from './repo/menus';
import { getMedia } from './repo/media';
import type { Locale } from './types';
import { href } from './i18n';
import { mediaUrl, OG_IMAGE_PATH, ogImageUrl, siteUrl } from './utils';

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

export interface PageMetaOptions {
  title?: string;
  description?: string;
  /** Path or absolute URL of the page's own image; the generated card is used when empty. */
  image?: string | null;
  imageWidth?: number | null;
  imageHeight?: number | null;
  type?: 'website' | 'article';
  noindex?: boolean;
  /** False when the page has no translation in the other language. */
  hasAlternate?: boolean;
  keywords?: string[];
  publishedTime?: string | null;
  modifiedTime?: string | null;
  section?: string;
  tags?: string[];
  /** Locale-less paths of the previous / next page of a paginated list. */
  previous?: string;
  next?: string;
}

/** Shared metadata builder: canonical URL, hreflang alternates, social cards and robots. */
export function pageMeta(locale: Locale, path: string, opts: PageMetaOptions = {}): Metadata {
  const site = getSite(locale);
  const base = siteUrl();
  const title = opts.title ? `${opts.title} — ${site.general.siteName}` : `${site.general.siteName} — ${site.profile.role}`;
  const description = opts.description || site.general.description;
  const url = `${base}${href(locale, path)}`;
  const hasAlternate = opts.hasAlternate !== false;
  const currentUrl = url;

  const faUrl = `${base}${href('fa', path)}`;
  const enUrl = `${base}${href('en', path)}`;
  const languages: Record<string, string> = hasAlternate
    ? { fa: faUrl, en: enUrl, 'x-default': faUrl }
    : { [locale]: currentUrl, 'x-default': currentUrl };

  const imageUrl = ogImageUrl(locale, opts.image);
  const generated = !opts.image;
  const imageWidth = opts.imageWidth ?? (generated ? 1200 : undefined);
  const imageHeight = opts.imageHeight ?? (generated ? 630 : undefined);

  const ogBase = {
    title,
    description,
    url,
    siteName: site.general.siteName,
    locale: locale === 'fa' ? 'fa_IR' : 'en_US',
    alternateLocale: hasAlternate ? [locale === 'fa' ? 'en_US' : 'fa_IR'] : undefined,
    images: [{ url: imageUrl, alt: title, width: imageWidth, height: imageHeight }],
  };
  const openGraph: Metadata['openGraph'] =
    opts.type === 'article'
      ? {
          ...ogBase,
          type: 'article',
          publishedTime: opts.publishedTime ?? undefined,
          modifiedTime: opts.modifiedTime ?? undefined,
          section: opts.section || undefined,
          tags: opts.tags?.length ? opts.tags : undefined,
        }
      : { ...ogBase, type: 'website' };

  const pagination =
    opts.previous || opts.next
      ? {
          previous: opts.previous ? `${base}${href(locale, opts.previous)}` : undefined,
          next: opts.next ? `${base}${href(locale, opts.next)}` : undefined,
        }
      : undefined;

  return {
    title,
    description,
    keywords: opts.keywords?.length ? opts.keywords : undefined,
    alternates: {
      canonical: url,
      languages,
      types: {
        'application/rss+xml': [{ url: `${base}${href(locale, '/feed.xml')}`, title: `${site.general.siteName} — RSS` }],
      },
    },
    openGraph,
    twitter: { card: 'summary_large_image', title, description, images: [imageUrl] },
    pagination,
    robots: opts.noindex
      ? { index: false, follow: false }
      : {
          index: true,
          follow: true,
          googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1, 'max-video-preview': -1 },
        },
  };
}

export { OG_IMAGE_PATH };
