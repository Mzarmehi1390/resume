import Link from 'next/link';

import { GlassCard } from '@/components/ui/glass-card';
import { Icon } from '@/components/ui/icon';
import { Section } from '@/components/ui/section';
import { SectionHeading } from '@/components/ui/section-heading';
import { SiteShell } from '@/components/views/site-shell';
import { getContent } from '@/lib/content';
import { localePath, translator } from '@/lib/i18n';
import { searchContent, type SearchType } from '@/lib/search';
import type { Locale } from '@/types/content';
import { cn } from '@/lib/utils';

const types: readonly (SearchType | 'all')[] = ['all', 'project', 'post', 'skill', 'experience'];

interface SearchViewProps {
  readonly locale: Locale;
  readonly query: string;
  readonly type: string;
  readonly page: string;
}

/** Server-rendered search: shareable URLs, no client JavaScript, no index to sync. */
export async function SearchView({ locale, query, type, page }: SearchViewProps) {
  const content = await getContent(locale);
  const t = translator(locale);

  const activeType = (types as readonly string[]).includes(type)
    ? (type as SearchType | 'all')
    : 'all';

  const response = searchContent(content, query, activeType, Number.parseInt(page, 10) || 1);
  const headings: Record<SearchType, string> = {
    project: t('searchProjects'),
    post: t('searchPosts'),
    skill: t('searchSkills'),
    experience: t('searchExperience'),
  };

  const labelFor = (value: SearchType | 'all'): string =>
    value === 'all' ? t('searchAll') : headings[value];

  return (
    <SiteShell locale={locale}>
      <Section id="search" labelledBy="search-heading" className="pt-32 sm:pt-36 md:pt-40">
        <SectionHeading
          titleId="search-heading"
          eyebrow={t('searchLabel')}
          title={t('searchTitle')}
          description={t('searchBody')}
        />

        <form action={localePath(locale, '/search')} method="get" className="mt-10" role="search">
          <div className="glass flex items-center gap-2 rounded-full p-1.5 ps-4">
            <Icon name="search" className="h-4 w-4 shrink-0 text-faint" />
            <input
              type="search"
              name="q"
              defaultValue={query}
              placeholder={t('searchPlaceholder')}
              aria-label={t('searchPlaceholder')}
              className="w-full bg-transparent py-2 text-sm text-ink outline-none placeholder:text-faint"
            />
            <input type="hidden" name="type" value={activeType} />
            <button
              type="submit"
              className="shrink-0 rounded-full bg-[linear-gradient(180deg,rgba(255,255,255,0.95),rgba(236,244,255,0.8))] px-4 py-2 text-[0.8125rem] font-medium text-[#070810] transition active:scale-[0.973]"
            >
              {t('searchAction')}
            </button>
          </div>
        </form>

        <div className="mt-5 flex flex-wrap items-center gap-1.5">
          {types.map((value) => (
            <Link
              key={value}
              href={`${localePath(locale, '/search')}?q=${encodeURIComponent(query)}&type=${value}`}
              aria-current={activeType === value ? 'true' : undefined}
              className={cn(
                'rounded-full border px-3.5 py-1.5 text-xs font-medium transition',
                activeType === value
                  ? 'border-[var(--glass-border)] bg-white/[0.09] text-ink'
                  : 'border-line text-muted hover:text-ink',
              )}
            >
              {labelFor(value)}
            </Link>
          ))}
          {query ? (
            <span aria-live="polite" className="ms-auto text-xs text-faint">
              {response.total} {t('searchResults')}
            </span>
          ) : null}
        </div>

        <ul className="mt-8 space-y-3">
          {response.items.map((item) => (
            <li key={`${item.type}-${item.title}`} data-reveal>
              <GlassCard interactive className="flex flex-col gap-1 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-[0.625rem] font-semibold uppercase tracking-[0.16em] text-faint">
                    {headings[item.type]}
                  </p>
                  <Link
                    href={item.href}
                    className="mt-1 block text-[0.9375rem] font-medium text-ink hover:text-[var(--accent)]"
                  >
                    {item.title}
                  </Link>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted">{item.excerpt}</p>
                </div>
                <span className="chip mt-2 self-start sm:mt-0">{item.badge}</span>
              </GlassCard>
            </li>
          ))}
        </ul>

        {query && response.items.length === 0 ? (
          <p className="mt-8 text-sm text-muted">{t('searchEmpty')}</p>
        ) : null}

        {response.pages > 1 ? (
          <nav aria-label={t('searchLabel')} className="mt-8 flex items-center gap-2">
            {Array.from({ length: response.pages }, (_, index) => index + 1).map((number) => (
              <Link
                key={number}
                href={`${localePath(locale, '/search')}?q=${encodeURIComponent(query)}&type=${activeType}&page=${number}`}
                aria-current={response.page === number ? 'page' : undefined}
                className={cn(
                  'inline-flex h-9 w-9 items-center justify-center rounded-full border text-xs',
                  response.page === number
                    ? 'border-[var(--glass-border)] bg-white/[0.09] text-ink'
                    : 'border-line text-muted hover:text-ink',
                )}
              >
                {number}
              </Link>
            ))}
          </nav>
        ) : null}
      </Section>
    </SiteShell>
  );
}
