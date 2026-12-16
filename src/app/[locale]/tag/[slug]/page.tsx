import { notFound, redirect } from 'next/navigation';
import { BlogList } from '@/components/site/blog-list';
import { JsonLd } from '@/components/site/json-ld';
import { dict, href } from '@/lib/i18n';
import { publicListPosts } from '@/lib/repo/posts';
import { getTermBySlug, listTerms } from '@/lib/repo/terms';
import { getSite, pageMeta } from '@/lib/site';
import { breadcrumbNode, graph, itemListNode, webPageNode } from '@/lib/seo';
import { decodeSlug, pageNumber, toDigits } from '@/lib/utils';
import type { Locale } from '@/lib/types';

type P = { params: Promise<{ locale: Locale; slug: string }>; searchParams: Promise<{ page?: string }> };

const otherLocale = (l: Locale): Locale => (l === 'fa' ? 'en' : 'fa');

export async function generateMetadata({ params, searchParams }: P) {
  const { locale, slug } = await params;
  const term = getTermBySlug('tag', locale, decodeSlug(slug));
  if (!term) return {};
  const t = dict(locale);
  const site = getSite(locale);
  const page = pageNumber((await searchParams).page);
  const base = `/tag/${term.slug}`;
  const path = (n: number) => (n <= 1 ? base : `${base}?page=${n}`);
  const res = publicListPosts(locale, { page, perPage: site.global.postsPerPage, termId: term.id });
  return pageMeta(locale, path(page), {
    title: page > 1 ? `#${term.name} — ${t.page} ${toDigits(page, locale)}` : `#${term.name}`,
    description: term.description || t.archiveTag,
    hasAlternate: !!getTermBySlug('tag', otherLocale(locale), term.slug),
    previous: page > 1 ? path(page - 1) : undefined,
    next: page < res.pages ? path(page + 1) : undefined,
  });
}

export default async function Archive({ params, searchParams }: P) {
  const { locale, slug } = await params;
  const term = getTermBySlug('tag', locale, decodeSlug(slug));
  if (!term) {
    if (getTermBySlug('tag', otherLocale(locale), decodeSlug(slug))) redirect(href(locale, '/blog'));
    notFound();
  }
  const t = dict(locale);
  const site = getSite(locale);
  const page = pageNumber((await searchParams).page);
  const r = publicListPosts(locale, { page, perPage: site.global.postsPerPage, termId: term.id });
  const base = `/tag/${term.slug}`;
  const current = r.page <= 1 ? base : `${base}?page=${r.page}`;
  const jsonLd = graph(
    breadcrumbNode(locale, [{ name: site.general.siteName, path: '/' }, { name: t.blogEyebrow, path: '/blog' }, { name: term.name, path: base }], current),
    webPageNode(site, {
      path: current,
      name: `#${term.name} — ${t.blogEyebrow}`,
      description: term.description || t.archiveTag,
      type: 'CollectionPage',
      hasBreadcrumb: true,
    }),
    itemListNode(locale, r.rows.map((p) => ({ name: p.title, path: `/blog/${p.slug}` }))),
  );
  return (
    <>
      <JsonLd data={jsonLd} />
      <BlogList
        locale={locale}
        eyebrow={t.archiveTag}
        title={`\u2068#${term.name}\u2069`}
        intro={term.description || undefined}
        posts={r.rows}
        page={r.page}
        pages={r.pages}
        base={href(locale, base)}
        categories={listTerms('category', locale, true)}
        activeId={term.id}
      />
    </>
  );
}
