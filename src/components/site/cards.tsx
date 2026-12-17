import Link from 'next/link';
import { ArrowUpLeft, ArrowUpRight, Calendar, Clock, Github, MessageCircle, Pin } from 'lucide-react';
import { dict, href } from '@/lib/i18n';
import type { Locale, PostListItem, Project } from '@/lib/types';
import { formatDate, mediaUrl, readingMinutes, safeHref, toDigits } from '@/lib/utils';

export function Arrow({ locale, size = 18 }: { locale: Locale; size?: number }) {
  return locale === 'fa' ? <ArrowUpLeft size={size} /> : <ArrowUpRight size={size} />;
}

export function ProjectCover({ project, className = '' }: { project: Project; className?: string }) {
  const url = mediaUrl(project.cover_filename);
  if (url) return <img src={url} alt="" width={640} height={400} loading="lazy" decoding="async" className={`h-full w-full object-cover ${className}`} />;
  return (
    <div className={`relative grid h-full w-full place-items-center overflow-hidden ${className}`} aria-hidden>
      <div className="absolute -end-10 -top-10 h-40 w-40 rounded-full neu-convex opacity-50" />
      <div className="absolute -bottom-12 -start-8 h-32 w-32 rounded-full neu-inset opacity-60" />
      <span className="neu-icon relative h-24 w-24 rounded-[2rem] text-4xl font-black">{project.title.slice(0, 1)}</span>
    </div>
  );
}

export function ProjectCard({ project, locale }: { project: Project; locale: Locale }) {
  const t = dict(locale);
  return (
    <article className="reveal group neu flex h-full flex-col p-4 transition-transform duration-500 hover:-translate-y-1.5">
      <Link href={href(locale, `/projects/${project.slug}`)} className="block overflow-hidden rounded-[1.1rem] neu-inset aspect-[16/10]" tabIndex={-1} aria-hidden>
        <ProjectCover project={project} className="transition-transform duration-700 group-hover:scale-[1.04]" />
      </Link>
      <div className="flex flex-1 flex-col px-2 pb-2 pt-5">
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-muted">
          <span className="neu-chip-inset !text-accent-ink">{project.category}</span>
          <span>{project.year}</span>
        </div>
        <h2 className="mt-3 text-xl">
          <Link href={href(locale, `/projects/${project.slug}`)} className="hover:text-accent-ink">
            {project.title}
          </Link>
        </h2>
        <p className="mt-2 line-clamp-3 text-sm leading-7 text-muted">{project.summary}</p>
        <ul className="mt-4 flex flex-wrap gap-2" aria-label={t.stack}>
          {project.stack.slice(0, 4).map((s) => (
            <li key={s} className="neu-chip !px-2.5 !py-0.5 !text-[11px]" dir="ltr">
              {s}
            </li>
          ))}
        </ul>
        <div className="mt-auto flex items-center gap-2 pt-6">
          <Link href={href(locale, `/projects/${project.slug}`)} className="neu-btn neu-btn-sm">
            {t.details} <Arrow locale={locale} size={15} />
          </Link>
          {project.source_url && safeHref(project.source_url) !== '#' && (
            <a href={safeHref(project.source_url)} target="_blank" rel="noopener noreferrer" className="neu-btn neu-btn-icon neu-btn-sm" aria-label={t.source} title={t.source}>
              <Github size={15} />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}

export function PostCard({ post, locale, compact = false }: { post: PostListItem; locale: Locale; compact?: boolean }) {
  const t = dict(locale);
  const img = mediaUrl(post.featured_filename);
  const link = href(locale, `/blog/${post.slug}`);
  return (
    <article className="reveal group neu flex h-full flex-col p-4 transition-transform duration-500 hover:-translate-y-1.5">
      {!compact && (
        <Link href={link} className="relative block aspect-[16/9] overflow-hidden rounded-[1.1rem] neu-inset" tabIndex={-1} aria-hidden>
          {img ? (
            <img src={img} alt={post.featured_alt ?? ''} width={640} height={360} loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
          ) : (
            <div className="grid h-full place-items-center">
              <span className="text-gradient text-5xl font-black opacity-80">{post.title.slice(0, 1)}</span>
            </div>
          )}
          {!!post.pinned && (
            <span className="neu-chip absolute start-3 top-3 !text-accent-ink">
              <Pin size={12} /> {t.pinned}
            </span>
          )}
        </Link>
      )}
      <div className="flex flex-1 flex-col px-2 pb-2 pt-5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-muted">
          <span className="inline-flex items-center gap-1.5">
            <Calendar size={13} /> {formatDate(post.published_at, locale)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock size={13} /> {toDigits(readingMinutes(post.content_text), locale)} {t.minRead}
          </span>
          {post.comment_count > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <MessageCircle size={13} /> {toDigits(post.comment_count, locale)}
            </span>
          )}
        </div>
        <h2 className="mt-3 text-lg leading-8">
          <Link href={link} className="hover:text-accent-ink">
            {post.title}
          </Link>
        </h2>
        <p className="mt-2 line-clamp-3 text-sm leading-7 text-muted">{post.excerpt}</p>
        <Link href={link} className="mt-auto inline-flex items-center gap-1.5 pt-5 text-sm font-extrabold text-accent-ink">
          <span className="sr-only">{post.title}: </span>{t.readMore} <Arrow locale={locale} size={15} />
        </Link>
      </div>
    </article>
  );
}

export function Pagination({ page, pages, base, locale }: { page: number; pages: number; base: string; locale: Locale }) {
  if (pages <= 1) return null;
  const t = dict(locale);
  const url = (p: number) => (p <= 1 ? base : `${base}${base.includes('?') ? '&' : '?'}page=${p}`);
  return (
    <nav className="mt-14 flex flex-wrap items-center justify-center gap-3" aria-label={t.page}>
      {page > 1 && (
        <Link href={url(page - 1)} className="neu-btn neu-btn-sm">
          {t.prev}
        </Link>
      )}
      {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
        <Link key={p} href={url(p)} aria-current={p === page ? 'page' : undefined} className="neu-btn neu-btn-icon neu-btn-sm">
          {toDigits(p, locale)}
        </Link>
      ))}
      {page < pages && (
        <Link href={url(page + 1)} className="neu-btn neu-btn-sm">
          {t.next}
        </Link>
      )}
    </nav>
  );
}

export function PageHero({ eyebrow, title, intro, children }: { eyebrow?: string; title: string; intro?: string; children?: React.ReactNode }) {
  return (
    <div className="container-site pt-14 sm:pt-20">
      <div className="neu-lg relative overflow-hidden px-6 py-14 text-center sm:px-12 sm:py-20">
        <div className="pointer-events-none absolute -end-16 -top-16 h-56 w-56 rounded-full neu-inset opacity-70" aria-hidden />
        <div className="pointer-events-none absolute -bottom-20 -start-10 h-48 w-48 rounded-full neu-convex opacity-60" aria-hidden />
        <div className="relative">
          {eyebrow && <span className="eyebrow">{eyebrow}</span>}
          <h1 className="mx-auto mt-4 max-w-3xl text-3xl sm:text-5xl">{title}</h1>
          {intro && <p className="mx-auto mt-5 max-w-2xl text-base leading-8 text-muted">{intro}</p>}
          {children}
        </div>
      </div>
    </div>
  );
}
