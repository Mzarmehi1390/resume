import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { Locale } from './types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Persian-aware normalisation used by search and slugs. */
export function normalize(input: string): string {
  return input
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/\u200c/g, ' ')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .toLowerCase()
    .trim();
}

/** URL slug; keeps Persian letters so Persian titles produce readable slugs. */
export function slugify(input: string): string {
  return normalize(input)
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function stripHtml(html: string): string {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function readingMinutes(text: string): number {
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

export function toDigits(value: number | string, locale: Locale): string {
  const s = String(value);
  return locale === 'fa' ? s.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]!) : s;
}

export function formatDate(iso: string | null | undefined, locale: Locale, opts?: Intl.DateTimeFormatOptions): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat(locale === 'fa' ? 'fa-IR-u-ca-persian' : 'en-GB', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    ...opts,
  }).format(d);
}

export function formatDateTime(iso: string | null | undefined, locale: Locale = 'fa'): string {
  return formatDate(iso, locale, { month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function timeAgo(iso: string, locale: Locale = 'fa'): string {
  const diff = (new Date(iso).getTime() - Date.now()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(locale === 'fa' ? 'fa-IR' : 'en', { numeric: 'auto' });
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 31536000],
    ['month', 2592000],
    ['week', 604800],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ];
  for (const [unit, sec] of units) if (Math.abs(diff) >= sec) return rtf.format(Math.round(diff / sec), unit);
  return rtf.format(Math.round(diff), 'second');
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function mediaUrl(filename: string | null | undefined): string | null {
  return filename ? `/uploads/${filename}` : null;
}

/** Canonical origin for metadata, sitemap, RSS and structured data. SITE_URL works at runtime too. */
export function siteUrl(): string {
  const raw = (process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || '').trim() || 'http://localhost:3000';
  try {
    const u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return `${u.origin}${u.pathname.replace(/\/+$/, '')}`;
  } catch {
    return 'http://localhost:3000';
  }
}

/** Generated default social card route. */
export const OG_IMAGE_PATH = '/api/og';

/** Absolute Open Graph image URL: the item's own image, or the generated default card. */
export function ogImageUrl(locale: Locale, image?: string | null): string {
  if (image) return /^https?:\/\//i.test(image) ? image : `${siteUrl()}${image.startsWith('/') ? image : `/${image}`}`;
  return `${siteUrl()}${OG_IMAGE_PATH}?locale=${locale}`;
}

/** Only same-site paths, http(s) links, mailto and tel are allowed in menus and socials. */
export function isSafeHref(href: string): boolean {
  const h = href.trim();
  if (/^(https?:|mailto:|tel:)/i.test(h)) return true;
  if (h.startsWith('//') || h.includes('\\')) return false;
  return h.startsWith('/') || h.startsWith('#');
}

export function safeHref(href: string): string {
  return isSafeHref(href) ? href.trim() : '#';
}

/** Route params are already decoded by Next; decode again without ever throwing on malformed input. */
export function decodeSlug(slug: string): string {
  try {
    return decodeURIComponent(slug);
  } catch {
    return slug;
  }
}

/** A positive, finite page number from untrusted input (query strings, form fields). */
export function pageNumber(value: unknown, max = 100000): number {
  const n = Math.floor(Number(value));
  return Number.isFinite(n) && n > 1 ? Math.min(n, max) : 1;
}
