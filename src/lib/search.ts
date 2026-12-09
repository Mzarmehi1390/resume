import type { ContentBundle } from '@/lib/content';
import { localePath } from '@/lib/i18n';

/**
 * Search across everything the content files hold: projects, journal posts,
 * skills and roles. Normalised for Persian (ZWNJ, Arabic yeh/kaf, diacritics),
 * scored so a title match outranks a body match, and paginated.
 */

export type SearchType = 'project' | 'post' | 'skill' | 'experience';

export interface SearchResult {
  readonly type: SearchType;
  readonly title: string;
  readonly excerpt: string;
  readonly href: string;
  readonly badge: string;
}

const PAGE_SIZE = 8;

export function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[\u200c\u200e\u200f]/g, ' ')
    .replace(/[\u064b-\u065f\u0670]/g, '')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\s+/g, ' ')
    .trim();
}

function score(haystack: string, needle: string): number {
  const value = normalize(haystack);
  if (!value.includes(needle)) return 0;

  const title = value.startsWith(needle) ? 3 : 0;
  const word = value.split(' ').some((token) => token.startsWith(needle)) ? 2 : 0;
  return 1 + title + word;
}

function indexResults({ profile, site, locale }: ContentBundle): SearchResult[] {
  const results: SearchResult[] = [];

  for (const project of profile.projects) {
    results.push({
      type: 'project',
      title: project.title,
      excerpt: project.description,
      href: `${localePath(locale, '/')}#projects`,
      badge: project.tag,
    });
  }

  for (const post of site.posts) {
    results.push({
      type: 'post',
      title: post.title,
      excerpt: post.excerpt,
      href: localePath(locale, `/journal/${post.slug}`),
      badge: post.readTime,
    });
  }

  for (const skill of profile.skills) {
    results.push({
      type: 'skill',
      title: skill,
      excerpt: profile.role,
      href: `${localePath(locale, '/')}#skills`,
      badge: profile.role,
    });
  }

  for (const role of profile.experience) {
    results.push({
      type: 'experience',
      title: `${role.role} · ${role.company}`,
      excerpt: role.description,
      href: `${localePath(locale, '/')}#experience`,
      badge: role.period,
    });
  }

  return results;
}

export interface SearchResponse {
  readonly items: readonly SearchResult[];
  readonly total: number;
  readonly page: number;
  readonly pages: number;
  readonly counts: Readonly<Record<SearchType, number>>;
}

export function searchContent(
  bundle: ContentBundle,
  query: string,
  type: SearchType | 'all' = 'all',
  page = 1,
): SearchResponse {
  const needle = normalize(query);
  const all = indexResults(bundle);

  const counts = {
    project: all.filter((item) => item.type === 'project').length,
    post: all.filter((item) => item.type === 'post').length,
    skill: all.filter((item) => item.type === 'skill').length,
    experience: all.filter((item) => item.type === 'experience').length,
  };

  const filtered = type === 'all' ? all : all.filter((item) => item.type === type);

  if (needle.length === 0) {
    return { items: [], total: 0, page: 1, pages: 1, counts };
  }

  const ranked = filtered
    .map((item) => ({
      item,
      weight: Math.max(score(item.title, needle), score(item.excerpt, needle)),
    }))
    .filter((entry) => entry.weight > 0)
    .sort((a, b) => b.weight - a.weight)
    .map((entry) => entry.item);

  const pages = Math.max(1, Math.ceil(ranked.length / PAGE_SIZE));
  const current = Math.min(Math.max(1, page), pages);

  return {
    items: ranked.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE),
    total: ranked.length,
    page: current,
    pages,
    counts,
  };
}
