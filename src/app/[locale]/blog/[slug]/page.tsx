import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Calendar, Clock, Eye, Folder, Hash, User } from 'lucide-react';
import { Comments } from '@/components/site/comments';
import { Share } from '@/components/site/share';
import { PostCard } from '@/components/site/cards';
import { dict, href } from '@/lib/i18n';
import { adjacentPosts, bumpViews, getAnyBySlug, getLiveBySlug, postTerms, relatedPosts } from '@/lib/repo/posts';
import { approvedComments } from '@/lib/repo/comments';
import { currentUser, can } from '@/lib/auth';
import { getSite, pageMeta } from '@/lib/site';
import { sanitizeRich } from '@/lib/sanitize';
import type { Locale } from '@/lib/types';
import { decodeSlug, formatDate, mediaUrl, readingMinutes, siteUrl, toDigits } from '@/lib/utils';

type P = { params: Promise<{ locale: Locale; slug: string }>; searchParams: Promise<{ preview?: string }> };

async function load(locale: Locale, slug: string, preview?: string) {
  const s = decodeSlug(slug);
  const live = getLiveBySlug('post', locale, s);
  if (live) return { post: live, isPreview: false };
  if (preview) {
    const user = await currentUser();
    if (user) {
      const any = getAnyBySlug('post', locale, s);
      // Unpublished posts are for editors and the post's own author only.
      if (any && (can(user, 'posts:all') || any.author_id === user.id)) return { post: any, isPreview: true };
    }
  }
  return null;
}

export async function generateMetadata({ params, searchParams }: P) {
  const { locale, slug } = await params;
  const r = await load(locale, slug, (await searchParams).preview);
  if (!r) return {};
  return pageMeta(locale, `/blog/${r.post.slug}`, {
    title: r.post.meta_title || r.post.title,
    description: r.post.meta_description || r.post.excerpt,
    image: mediaUrl(r.post.featured_filename),
    type: 'article',
    noindex: r.isPreview,
  });
}

export default async function PostPage({ params, searchParams }: P) {
  const { locale, slug } = await params;
  const r = await load(locale, slug, (await searchParams).preview);
  // Switching language on an untranslated post lands on that language's blog instead of a 404.
  if (!r) {
    if (getLiveBySlug('post', (locale === 'fa' ? 'en' : 'fa'), decodeSlug(slug))) redirect(href(locale, '/blog'));
    notFound();
  }
  const { post, isPreview } = r;
  if (!isPreview) bumpViews(post.id);
  const t = dict(locale);
  const site = getSite(locale);
  const user = await currentUser();
  const terms = postTerms(post.id);
  const cats = terms.filter((x) => x.taxonomy === 'category');
  const tags = terms.filter((x) => x.taxonomy === 'tag');
  const { prev, next } = adjacentPosts(post);
  const related = relatedPosts(post);
  const comments = approvedComments(post.id).map((c) => ({
    id: c.id, parent_id: c.parent_id, author_name: c.author_name, content: c.content, date: formatDate(c.created_at, locale),
  }));
  const img = mediaUrl(post.featured_filename);
  const url = `${siteUrl()}${href(locale, `/blog/${post.slug}`)}`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.excerpt,
    datePublished: post.published_at,
    dateModified: post.updated_at,
    author: { '@type': 'Person', name: post.author_name || site.profile.name },
    image: img ? `${siteUrl()}${img}` : undefined,
    mainEntityOfPage: url,
    inLanguage: locale,
  };

  return (
    <article className="container-site pt-12 sm:pt-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      {isPreview && <p className="neu-inset mx-auto mb-8 max-w-3xl rounded-2xl p-4 text-center text-sm font-bold text-warning">{t.draftPreview}</p>}
      <header className="mx-auto max-w-3xl text-center">
        <div className="flex flex-wrap justify-center gap-2">
          {cats.map((c) => (
            <Link key={c.id} href={href(locale, `/category/${c.slug}`)} className="neu-chip !text-accent-ink">
              <Folder size={13} /> {c.name}
            </Link>
          ))}
        </div>
        <h1 className="mt-6 text-3xl leading-[1.4] sm:text-5xl sm:leading-[1.3]">{post.title}</h1>
        {post.excerpt && <p className="mt-6 text-lg leading-9 text-muted">{post.excerpt}</p>}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3 text-sm font-semibold text-muted">
          <span className="neu-chip-inset"><User size={14} /> {post.author_name || site.profile.name}</span>
          <span className="neu-chip-inset"><Calendar size={14} /> {formatDate(post.published_at ?? post.created_at, locale)}</span>
          <span className="neu-chip-inset"><Clock size={14} /> {toDigits(readingMinutes(post.content_text), locale)} {t.minRead}</span>
          <span className="neu-chip-inset"><Eye size={14} /> {toDigits(post.views, locale)} {locale === 'en' && post.views === 1 ? 'view' : t.views}</span>
        </div>
      </header>

      {img && (
        <div className="neu-lg mx-auto mt-12 max-w-5xl overflow-hidden p-3">
          <img src={img} alt={post.featured_alt ?? ''} className="aspect-[16/8] w-full rounded-[1.5rem] object-cover" />
        </div>
      )}

      <div className="neu-lg mx-auto mt-12 max-w-3xl p-6 sm:p-12">
        <div className="prose-neu" dangerouslySetInnerHTML={{ __html: sanitizeRich(post.content) }} />
        {tags.length > 0 && (
          <div className="mt-12 flex flex-wrap gap-2">
            {tags.map((tg) => (
              <Link key={tg.id} href={href(locale, `/tag/${tg.slug}`)} className="neu-chip hover:!text-accent-ink">
                <Hash size={12} /> {tg.name}
              </Link>
            ))}
          </div>
        )}
        <div className="neu-divider my-10" />
        <Share url={url} title={post.title} labels={{ share: t.share, copy: t.copyLink, copied: t.copied }} />
      </div>

      {(prev || next) && (
        <nav className="mx-auto mt-10 grid max-w-3xl gap-5 sm:grid-cols-2" aria-label="Posts">
          {prev ? (
            <Link href={href(locale, `/blog/${prev.slug}`)} className="neu group p-5 transition-transform hover:-translate-y-1">
              <span className="text-xs font-bold text-muted">{t.prevPost}</span>
              <span className="mt-1 block font-extrabold group-hover:text-accent-ink">{prev.title}</span>
            </Link>
          ) : <span />}
          {next && (
            <Link href={href(locale, `/blog/${next.slug}`)} className="neu group p-5 text-end transition-transform hover:-translate-y-1">
              <span className="text-xs font-bold text-muted">{t.nextPost}</span>
              <span className="mt-1 block font-extrabold group-hover:text-accent-ink">{next.title}</span>
            </Link>
          )}
        </nav>
      )}

      {site.global.commentsEnabled && (
        <div className="mx-auto max-w-3xl">
          <Comments postId={post.id} comments={comments} open={!!post.comments_open && !isPreview} t={t} signedInAs={user?.name ?? null} />
        </div>
      )}

      {related.length > 0 && (
        <section className="mt-24">
          <h2 className="mb-10 text-center text-2xl">{t.related}</h2>
          <div className="grid gap-8 md:grid-cols-3">
            {related.map((p) => (
              <PostCard key={p.id} post={p} locale={locale} />
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
