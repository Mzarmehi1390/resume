import { BlogList } from '@/components/site/blog-list';
import { JsonLd } from '@/components/site/json-ld';
import { dict, href } from '@/lib/i18n';
import { publicListPosts } from '@/lib/repo/posts';
import { listTerms } from '@/lib/repo/terms';
import { getSite, pageMeta } from '@/lib/site';
import { breadcrumbNode, graph, itemListNode, webPageNode } from '@/lib/seo';
import type { Locale } from '@/lib/types';
import { pageNumber, toDigits } from '@/lib/utils';

type P = { params: Promise<{ locale: Locale }>; searchParams: Promise<{ page?: string }> };

const pagePath = (n: number) => (n <= 1 ? '/blog' : `/blog?page=${n}`);

export async function generateMetadata({ params, searchParams }: P) {
  const { locale } = await params;
  const t = dict(locale);
  const site = getSite(locale);
  const page = pageNumber((await searchParams).page);
  const res = publicListPosts(locale, { page, perPage: site.global.postsPerPage });
  return pageMeta(locale, pagePath(page), {
    title: page > 1 ? `${t.blogEyebrow} — ${t.page} ${toDigits(page, locale)}` : t.blogEyebrow,
    description: t.blogIntro,
    previous: page > 1 ? pagePath(page - 1) : undefined,
    next: page < res.pages ? pagePath(page + 1) : undefined,
  });
}

export default async function Blog({ params, searchParams }: P) {
  const { locale } = await params;
  const t = dict(locale);
  const site = getSite(locale);
  const page = pageNumber((await searchParams).page);
  const r = publicListPosts(locale, { page, perPage: site.global.postsPerPage });
  const current = pagePath(r.page);
  const jsonLd = graph(
    breadcrumbNode(locale, [{ name: site.general.siteName, path: '/' }, { name: t.blogEyebrow, path: '/blog' }], current),
    webPageNode(site, { path: current, name: t.blogTitle, description: t.blogIntro, type: 'CollectionPage', hasBreadcrumb: true }),
    itemListNode(locale, r.rows.map((p) => ({ name: p.title, path: `/blog/${p.slug}` }))),
  );
  return (
    <>
      <JsonLd data={jsonLd} />
      <BlogList
        locale={locale}
        eyebrow={t.blogEyebrow}
        title={t.blogTitle}
        intro={t.blogIntro}
        posts={r.rows}
        page={r.page}
        pages={r.pages}
        base={href(locale, '/blog')}
        categories={listTerms('category', locale, true)}
      />
    </>
  );
}
