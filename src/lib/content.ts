import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { cache } from 'react';

import type {
  ContentProject,
  ContentSnapshot,
  Locale,
  Post,
  ProfileContent,
  ProfileFile,
  SiteContent,
  SiteFile,
} from '@/types/content';

/**
 * The content layer.
 *
 * The CMS writes `data/profile.json` and `data/site.json`: the Persian content
 * is canonical and every locale lives in an `i18n` overlay beside it — the same
 * shape the original platform used, so a migration keeps every word.
 *
 * Pages read through `getContent()`, which is memoised per request, so a page
 * that renders six sections reads the files once.
 */

const dataDir = process.env.DATA_DIR ?? path.join(process.cwd(), 'data');

async function readJsonFile<T>(file: string): Promise<T> {
  const raw = await readFile(path.join(dataDir, file), 'utf8');
  return JSON.parse(raw) as T;
}

function withoutI18n<T extends object>(value: T): T {
  const { i18n: _ignored, ...rest } = value as T & { i18n?: unknown };
  return rest as T;
}

function overlay<T extends object>(canonical: T, translation: Partial<T> | undefined): T {
  if (!translation) return canonical;
  return { ...canonical, ...translation };
}

function localizeProfile(file: ProfileFile, locale: Locale): ProfileContent {
  const base = withoutI18n(file) as ProfileContent;
  return overlay(base, locale === 'en' ? file.i18n?.en : undefined);
}

function localizeSite(file: SiteFile, locale: Locale): SiteContent {
  const base = withoutI18n(file) as SiteContent;
  return overlay(base, locale === 'en' ? file.i18n?.en : undefined);
}

export interface ContentBundle {
  readonly profile: ProfileContent;
  readonly site: SiteContent;
  readonly locale: Locale;
}

async function loadBundle(locale: Locale): Promise<ContentBundle> {
  const [profileFile, siteFile] = await Promise.all([
    readJsonFile<ProfileFile>('profile.json'),
    readJsonFile<SiteFile>('site.json'),
  ]);

  return {
    profile: localizeProfile(profileFile, locale),
    site: localizeSite(siteFile, locale),
    locale,
  };
}

/** Per-request memoisation: one read of each file per render pass. */
export const getContent = cache(loadBundle);

/** Accent names are content, colours are design: the mapping lives here. */
const accentPairs: Record<string, readonly [string, string]> = {
  violet: ['#a5b4ff', '#c9a7ff'],
  cyan: ['#7cf0f0', '#59b7ff'],
  peach: ['#ffc98a', '#ff8fb1'],
  mint: ['#a8f0c6', '#6fd6ff'],
};

export interface ProjectView extends ContentProject {
  readonly accentRgb: readonly [string, string];
  readonly monogram: string;
}

export function toProjectView(project: ContentProject): ProjectView {
  const monogram = project.title
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');

  return {
    ...project,
    accentRgb: accentPairs[project.accent] ?? accentPairs.mint ?? ['#9be7ff', '#b6a8ff'],
    monogram: monogram || '•',
  };
}

export function projectViews(profile: ProfileContent): readonly ProjectView[] {
  return profile.projects.map(toProjectView);
}

export function projectTags(profile: ProfileContent): readonly string[] {
  return Array.from(new Set(profile.projects.map((project) => project.tag)));
}

/** The headline is one string in the CMS; the hero shows it in two lines. */
export function headlineLines(headline: string): readonly [string, string] {
  const words = headline.trim().split(/\s+/);
  if (words.length < 4) return [headline, ''];
  const middle = Math.ceil(words.length / 2);
  return [words.slice(0, middle).join(' '), words.slice(middle).join(' ')];
}

export function postViews(site: SiteContent): readonly Post[] {
  return site.posts;
}

export function findPost(site: SiteContent, slug: string): Post | undefined {
  return site.posts.find((post) => post.slug === slug);
}

/** Static alternates for hreflang: same document, other locale. */
export function localeAlternates(pathname: string): Record<string, string> {
  return {
    fa: pathname,
    en: pathname === '/' ? '/en' : `/en${pathname}`,
  };
}

export async function getSnapshotForAdmin(): Promise<ContentSnapshot> {
  const [profile, site] = await Promise.all([
    readJsonFile<ProfileFile>('profile.json'),
    readJsonFile<SiteFile>('site.json'),
  ]);

  return {
    profile,
    site,
    revision: 0,
    updatedAt: new Date().toISOString(),
    updatedBy: 'content',
  };
}
