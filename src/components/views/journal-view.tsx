import Link from 'next/link';

import { SiteShell } from '@/components/views/site-shell';
import { GlassCard } from '@/components/ui/glass-card';
import { Icon } from '@/components/ui/icon';
import { Section } from '@/components/ui/section';
import { SectionHeading } from '@/components/ui/section-heading';
import { getContent } from '@/lib/content';
import { localePath, translator } from '@/lib/i18n';
import type { Locale } from '@/types/content';

/** The journal index: every published post, newest content first as authored. */
export async function JournalView({ locale }: { readonly locale: Locale }) {
  const content = await getContent(locale);
  const t = translator(locale);

  return (
    <SiteShell locale={locale}>
      <Section id="journal" labelledBy="journal-heading" className="pt-32 sm:pt-36 md:pt-40">
        <SectionHeading
          titleId="journal-heading"
          eyebrow={t('journalLabel')}
          title={t('journalTitle')}
          description={t('journalBody')}
        />

        {content.site.posts.length === 0 ? (
          <p className="mt-12 text-sm text-muted">{t('journalEmpty')}</p>
        ) : (
          <ul className="mt-12 grid gap-4 md:grid-cols-2">
            {content.site.posts.map((post, index) => (
              <li key={post.slug} data-reveal className={`reveal-${Math.min(index + 1, 4)}`}>
                <GlassCard interactive sheen className="group flex h-full flex-col p-6 sm:p-7">
                  <div className="flex items-center justify-between gap-3 text-xs text-faint">
                    <time dateTime={post.slug}>{post.date}</time>
                    <span>
                      {t('journalMinutes')}: {post.readTime}
                    </span>
                  </div>
                  <h2 className="mt-4 text-lg font-semibold leading-snug tracking-tight text-ink">
                    {post.title}
                  </h2>
                  <p className="mt-3 flex-1 text-sm leading-relaxed text-muted">{post.excerpt}</p>
                  <Link
                    href={localePath(locale, `/journal/${post.slug}`)}
                    className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)]"
                  >
                    {t('journalRead')}
                    <Icon
                      name="arrow-up-right"
                      className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 rtl:-scale-x-100"
                    />
                  </Link>
                </GlassCard>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </SiteShell>
  );
}
