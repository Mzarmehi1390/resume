import 'server-only';
import { href } from './i18n';
import { ogImageUrl, siteUrl } from './utils';
import type { Locale } from './types';
import type { SiteContext } from './site';

/** BCP 47 tag used in hreflang, feeds and structured data. */
export const langTag = (locale: Locale) => (locale === 'fa' ? 'fa-IR' : 'en-US');

/** Absolute URL for a locale-prefixed path. */
export function abs(locale: Locale, path = '/'): string {
  return `${siteUrl()}${href(locale, path)}`;
}

/** Absolute URL for a shared file path such as /uploads/… */
export function absFile(path: string): string {
  return /^https?:\/\//i.test(path) ? path : `${siteUrl()}${path.startsWith('/') ? path : `/${path}`}`;
}

export const websiteId = () => `${siteUrl()}/#website`;
export const personId = () => `${siteUrl()}/#person`;

/** One JSON-LD document holding several linked schema.org nodes. */
export function graph(...nodes: unknown[]) {
  return { '@context': 'https://schema.org', '@graph': nodes };
}

export function personNode(site: SiteContext, skills: string[] = []) {
  const socials = site.global.socials.map((s) => s.href).filter((h) => /^https?:\/\//i.test(h));
  return {
    '@type': 'Person',
    '@id': personId(),
    name: site.profile.name,
    jobTitle: site.profile.role,
    description: site.profile.headline || site.profile.bio,
    url: abs(site.locale, '/'),
    image: site.avatarUrl ? absFile(site.avatarUrl) : undefined,
    email: site.global.email || undefined,
    sameAs: socials.length ? socials : undefined,
    knowsAbout: skills.length ? skills : undefined,
  };
}

export function websiteNode(site: SiteContext) {
  return {
    '@type': 'WebSite',
    '@id': websiteId(),
    name: site.general.siteName,
    description: site.general.description,
    url: abs(site.locale, '/'),
    inLanguage: langTag(site.locale),
    publisher: { '@id': personId() },
    potentialAction: {
      '@type': 'SearchAction',
      target: { '@type': 'EntryPoint', urlTemplate: `${abs(site.locale, '/search')}?q={search_term_string}` },
      'query-input': 'required name=search_term_string',
    },
  };
}

export function webPageNode(
  site: SiteContext,
  o: {
    path: string;
    name: string;
    description?: string;
    type?: 'WebPage' | 'ProfilePage' | 'CollectionPage' | 'AboutPage' | 'ContactPage' | 'SearchResultsPage';
    image?: string | null;
    dateModified?: string | null;
    mainEntity?: string;
    hasBreadcrumb?: boolean;
  },
) {
  const url = abs(site.locale, o.path);
  return {
    '@type': o.type ?? 'WebPage',
    '@id': `${url}#webpage`,
    url,
    name: o.name,
    description: o.description || site.general.description,
    inLanguage: langTag(site.locale),
    isPartOf: { '@id': websiteId() },
    about: { '@id': personId() },
    primaryImageOfPage: o.image ? { '@type': 'ImageObject', url: ogImageUrl(site.locale, o.image) } : undefined,
    dateModified: o.dateModified ?? undefined,
    mainEntity: o.mainEntity ? { '@id': o.mainEntity } : undefined,
    breadcrumb: o.hasBreadcrumb ? { '@id': `${url}#breadcrumb` } : undefined,
  };
}

/** `pagePath` is the current page URL path (it may carry ?page=N); the trail itself stays clean. */
export function breadcrumbNode(locale: Locale, trail: { name: string; path: string }[], pagePath?: string) {
  const last = pagePath ?? trail[trail.length - 1]?.path ?? '/';
  return {
    '@type': 'BreadcrumbList',
    '@id': `${abs(locale, last)}#breadcrumb`,
    itemListElement: trail.map((it, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: it.name,
      item: abs(locale, it.path),
    })),
  };
}

export function itemListNode(locale: Locale, items: { name: string; path: string }[]) {
  return {
    '@type': 'ItemList',
    numberOfItems: items.length,
    itemListElement: items.map((it, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: it.name,
      url: abs(locale, it.path),
    })),
  };
}
