import { absoluteUrl, siteUrl } from '@/lib/site';
import type { ContentBundle } from '@/lib/content';
import type { Post } from '@/types/content';

/**
 * Structured data, built from the content the page actually renders — so the
 * markup and the JSON-LD can never disagree.
 */
type JsonLd = Record<string, unknown>;

export function personJsonLd({ profile }: ContentBundle): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    '@id': absoluteUrl('/#person'),
    name: profile.name,
    jobTitle: profile.role,
    description: profile.bio.slice(0, 300),
    url: siteUrl(),
    address: { '@type': 'PostalAddress', addressLocality: profile.location },
    knowsAbout: [...profile.skills],
    sameAs: profile.socials
      .filter((social) => social.href.startsWith('http'))
      .map((social) => social.href),
  };
}

export function websiteJsonLd({ site, locale }: ContentBundle): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': absoluteUrl('/#website'),
    url: locale === 'fa' ? siteUrl() : absoluteUrl('/en'),
    name: site.settings.siteName,
    description: site.settings.description,
    inLanguage: locale === 'fa' ? 'fa-IR' : 'en',
    publisher: { '@id': absoluteUrl('/#person') },
  };
}

export function profilePageJsonLd(): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    '@id': absoluteUrl('/#profilepage'),
    isPartOf: { '@id': absoluteUrl('/#website') },
    about: { '@id': absoluteUrl('/#person') },
    mainEntity: { '@id': absoluteUrl('/#person') },
  };
}

export function articleJsonLd(post: Post, bundle: ContentBundle, path: string): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.excerpt,
    datePublished: post.date,
    inLanguage: bundle.locale === 'fa' ? 'fa-IR' : 'en',
    author: { '@id': absoluteUrl('/#person') },
    mainEntityOfPage: absoluteUrl(path),
  };
}

export function jsonLdGraph(bundle: ContentBundle): string {
  return JSON.stringify([personJsonLd(bundle), websiteJsonLd(bundle), profilePageJsonLd()]);
}
