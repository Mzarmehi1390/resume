import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { GlassCard } from '@/components/ui/glass-card';
import { Icon } from '@/components/ui/icon';
import { Section } from '@/components/ui/section';
import { SiteShell } from '@/components/views/site-shell';
import { findPost, getContent } from '@/lib/content';
import { localePath, translator } from '@/lib/i18n';
import { articleJsonLd } from '@/lib/seo';
import type { Locale } from '@/types/content';

interface PostViewProps {
  readonly locale: Locale;
  readonly slug: string;
}

/** Metadata for one note, generated from the same content the page renders. */
export async function postMetadata(locale: Locale, slug: string): Promise<Metadata> {
  const content = await getContent(locale);
  const post = findPost(content.site, slug);
  if (!post) return { title: '404' };

  return {
    title: post.title,
    description: post.excerpt,
    alternates: {
      canonical: localePath(locale, `/journal/${slug}`),
      languages: {
        'fa-IR': localePath('fa', `/journal/${slug}`),
        en: localePath('en', `/journal/${slug}`),
      },
    },
    openGraph: {
      type: 'article',
      title: post.title,
      description: post.excerpt,
      url: localePath(locale, `/journal/${slug}`),
    },
  };
}

/** One note. The body is a single paragraph in the content model. */
export async function PostView({ locale, slug }: PostViewProps) {
  const content = await getContent(locale);
  const post = findPost(content.site, slug);
  if (!post) notFound();

  const t = translator(locale);

  return (
    <SiteShell locale={locale}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(articleJsonLd(post, content, localePath(locale, `/journal/${slug}`))),
        }}
      />

      <Section id="post" labelledBy="post-heading" className="pt-32 sm:pt-36 md:pt-40">
        <div className="mx-auto max-w-3xl">
          <Link
            href={localePath(locale, '/journal')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted transition hover:text-ink"
          >
            <Icon name="arrow-right" className="h-3.5 w-3.5 rtl:rotate-180" />
            {t('journalBack')}
          </Link>

          <h1
            id="post-heading"
            className="mt-6 text-balance text-3xl font-semibold leading-[1.15] tracking-tightest text-ink sm:text-4xl"
            data-reveal
          >
            {post.title}
          </h1>

          <p className="mt-4 flex flex-wrap items-center gap-3 text-xs text-faint" data-reveal>
            <time dateTime={post.slug}>{post.date}</time>
            <span aria-hidden className="h-3 w-px bg-line" />
            <span>
              {t('journalMinutes')}: {post.readTime}
            </span>
          </p>

          <GlassCard reveal={1} className="mt-10 p-7 sm:p-10">
            <p className="text-[1.0625rem] leading-8 text-muted">{post.content}</p>
          </GlassCard>
        </div>
      </Section>
    </SiteShell>
  );
}
