import { notFound, redirect } from 'next/navigation';
import { BlogList } from '@/components/site/blog-list';
import { dict, href } from '@/lib/i18n';
import { publicListPosts } from '@/lib/repo/posts';
import { getTermBySlug, listTerms } from '@/lib/repo/terms';
import { getSite, pageMeta } from '@/lib/site';
import { decodeSlug } from '@/lib/utils';
import type { Locale } from '@/lib/types';

type P = { params: Promise<{ locale: Locale; slug: string }>; searchParams: Promise<{ page?: string }> };

export async function generateMetadata({ params }: P) {
  const { locale, slug } = await params;
  const term = getTermBySlug('category', locale, decodeSlug(slug));
  return term ? pageMeta(locale, `/category/${term.slug}`, { title: term.name, description: term.description }) : {};
}

export default async function Archive({ params, searchParams }: P) {
  const { locale, slug } = await params;
  const { page } = await searchParams;
  const term = getTermBySlug('category', locale, decodeSlug(slug));
  if (!term) {
    if (getTermBySlug('category', (locale === 'fa' ? 'en' : 'fa'), decodeSlug(slug))) redirect(href(locale, '/blog'));
    notFound();
  }
  const t = dict(locale);
  const r = publicListPosts(locale, { page: Number(page) || 1, perPage: getSite(locale).global.postsPerPage, termId: term.id });
  return (
    <BlogList
      locale={locale}
      eyebrow={t.archiveCategory}
      title={term.name}
      intro={term.description || undefined}
      posts={r.rows}
      page={r.page}
      pages={r.pages}
      base={href(locale, `/category/${term.slug}`)}
      categories={listTerms('category', locale, true)}
      activeId={term.id}
    />
  );
}
