import Link from 'next/link';
import { PageHero, Pagination, PostCard } from './cards';
import { dict, href } from '@/lib/i18n';
import type { Locale, PostListItem, Term } from '@/lib/types';
import { toDigits } from '@/lib/utils';

export function BlogList({
  locale, eyebrow, title, intro, posts, page, pages, base, categories, activeId,
}: {
  locale: Locale; eyebrow: string; title: string; intro?: string; posts: PostListItem[]; page: number; pages: number; base: string; categories: Term[]; activeId?: number;
}) {
  const t = dict(locale);
  return (
    <>
      <PageHero eyebrow={eyebrow} title={title} intro={intro}>
        {categories.length > 0 && (
          <nav className="mt-9 flex flex-wrap justify-center gap-3" aria-label={t.categories}>
            <Link href={href(locale, '/blog')} aria-current={!activeId ? 'page' : undefined} className="neu-btn neu-btn-sm">
              {t.all}
            </Link>
            {categories.filter((c) => (c.count ?? 0) > 0).map((c) => (
              <Link key={c.id} href={href(locale, `/category/${c.slug}`)} aria-current={activeId === c.id ? 'page' : undefined} className="neu-btn neu-btn-sm">
                {c.name} <span className="text-muted">{toDigits(c.count ?? 0, locale)}</span>
              </Link>
            ))}
          </nav>
        )}
      </PageHero>
      <div className="container-site pt-16">
        {posts.length ? (
          <div className="grid gap-8 md:grid-cols-2 xl:grid-cols-3">
            {posts.map((p) => (
              <PostCard key={p.id} post={p} locale={locale} />
            ))}
          </div>
        ) : (
          <p className="neu-inset rounded-2xl p-10 text-center font-bold text-muted">{t.noPosts}</p>
        )}
        <Pagination page={page} pages={pages} base={base} locale={locale} />
      </div>
    </>
  );
}
