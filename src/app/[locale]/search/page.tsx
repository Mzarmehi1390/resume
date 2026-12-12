import Link from 'next/link';
import { FileText, FolderKanban, Newspaper, Search as SearchIcon } from 'lucide-react';
import { PageHero } from '@/components/site/cards';
import { dict, href } from '@/lib/i18n';
import { searchLive } from '@/lib/repo/posts';
import { searchProjects } from '@/lib/repo/portfolio';
import { pageMeta } from '@/lib/site';
import type { Locale } from '@/lib/types';
import { formatDate, normalize, toDigits } from '@/lib/utils';

type P = { params: Promise<{ locale: Locale }>; searchParams: Promise<{ q?: string }> };

export async function generateMetadata({ params }: P) {
  const { locale } = await params;
  return pageMeta(locale, '/search', { title: dict(locale).searchTitle, noindex: true });
}

export default async function SearchPage({ params, searchParams }: P) {
  const { locale } = await params;
  const q = ((await searchParams).q ?? '').trim().slice(0, 100);
  const t = dict(locale);
  const needle = normalize(q);
  const results = needle.length >= 2
    ? [
        ...searchProjects(locale, needle).map((p) => ({ kind: 'project' as const, title: p.title, excerpt: p.summary, url: href(locale, `/projects/${p.slug}`), date: '' })),
        ...searchLive(locale, q).map((p) => ({
          kind: p.type,
          title: p.title,
          excerpt: p.excerpt || p.content_text.slice(0, 180),
          url: href(locale, p.type === 'post' ? `/blog/${p.slug}` : `/${p.slug}`),
          date: p.type === 'post' ? formatDate(p.published_at, locale) : '',
        })),
      ]
    : [];
  const icon = { post: <Newspaper size={18} />, page: <FileText size={18} />, project: <FolderKanban size={18} /> };
  const label = { post: t.typePost, page: t.typePage, project: t.typeProject };
  return (
    <>
      <PageHero eyebrow={t.searchTitle} title={q ? `«${q}»` : t.searchTitle}>
        <form action={href(locale, '/search')} className="mx-auto mt-9 flex max-w-xl gap-3" role="search">
          <label htmlFor="q" className="sr-only">{t.searchTitle}</label>
          <input id="q" name="q" defaultValue={q} placeholder={t.searchPlaceholder} className="neu-input !py-3.5" autoFocus={!q} />
          <button className="neu-btn-primary neu-btn-icon !h-auto !w-14 shrink-0" aria-label={t.searchTitle}>
            <SearchIcon size={19} />
          </button>
        </form>
      </PageHero>
      <div className="container-site max-w-4xl pt-14">
        {!q ? (
          <p className="text-center text-muted">{t.searchHint}</p>
        ) : results.length ? (
          <>
            <p className="mb-6 text-sm font-bold text-muted">
              {toDigits(results.length, locale)} {t.searchResults} «{q}»
            </p>
            <ul className="grid gap-5">
              {results.map((r) => (
                <li key={r.url}>
                  <Link href={r.url} className="neu group flex gap-5 p-5 transition-transform hover:-translate-y-1 sm:p-6">
                    <span className="neu-icon h-12 w-12">{icon[r.kind]}</span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-2 text-xs font-bold text-muted">
                        {label[r.kind]} {r.date && `· ${r.date}`}
                      </span>
                      <span className="mt-1 block text-lg font-extrabold group-hover:text-accent-ink">{r.title}</span>
                      <span className="mt-1 line-clamp-2 block text-sm leading-7 text-muted">{r.excerpt}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="neu-inset rounded-2xl p-10 text-center font-bold text-muted">{t.searchEmpty}</p>
        )}
      </div>
    </>
  );
}
