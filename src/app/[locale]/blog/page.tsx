import { BlogList } from '@/components/site/blog-list';
import { dict, href } from '@/lib/i18n';
import { publicListPosts } from '@/lib/repo/posts';
import { listTerms } from '@/lib/repo/terms';
import { getSite, pageMeta } from '@/lib/site';
import type { Locale } from '@/lib/types';

type P = { params: Promise<{ locale: Locale }>; searchParams: Promise<{ page?: string }> };

export async function generateMetadata({ params }: P) {
  const { locale } = await params;
  const t = dict(locale);
  return pageMeta(locale, '/blog', { title: t.blogEyebrow, description: t.blogIntro });
}

export default async function Blog({ params, searchParams }: P) {
  const { locale } = await params;
  const { page } = await searchParams;
  const t = dict(locale);
  const site = getSite(locale);
  const r = publicListPosts(locale, { page: Number(page) || 1, perPage: site.global.postsPerPage });
  return (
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
  );
}
