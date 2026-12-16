import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, ExternalLink, Github } from 'lucide-react';
import { ProjectCard, ProjectCover } from '@/components/site/cards';
import { JsonLd } from '@/components/site/json-ld';
import { dict, href } from '@/lib/i18n';
import { getProjectBySlug, listProjects } from '@/lib/repo/portfolio';
import { can, currentUser } from '@/lib/auth';
import { getSite, pageMeta } from '@/lib/site';
import { abs, breadcrumbNode, graph, langTag, ogImageUrl, webPageNode, websiteId } from '@/lib/seo';
import { sanitizeRich } from '@/lib/sanitize';
import type { Locale } from '@/lib/types';
import { decodeSlug, mediaUrl, safeHref } from '@/lib/utils';

type P = { params: Promise<{ locale: Locale; slug: string }> };

const otherLocale = (l: Locale): Locale => (l === 'fa' ? 'en' : 'fa');

async function load(locale: Locale, slug: string) {
  const s = decodeSlug(slug);
  return getProjectBySlug(locale, s, true) ?? (can(await currentUser(), 'portfolio') ? getProjectBySlug(locale, s, false) : undefined);
}

export async function generateMetadata({ params }: P) {
  const { locale, slug } = await params;
  const p = await load(locale, slug);
  if (!p) return {};
  return pageMeta(locale, `/projects/${p.slug}`, {
    title: p.title,
    description: p.summary,
    image: mediaUrl(p.cover_filename),
    imageWidth: p.cover_width ?? undefined,
    imageHeight: p.cover_height ?? undefined,
    type: 'article',
    noindex: p.status !== 'published',
    hasAlternate: !!getProjectBySlug(otherLocale(locale), p.slug, true),
    keywords: p.stack.length ? p.stack : undefined,
    modifiedTime: p.updated_at,
    section: p.category || undefined,
  });
}

export default async function ProjectPage({ params }: P) {
  const { locale, slug } = await params;
  const p = await load(locale, slug);
  if (!p) notFound();
  const t = dict(locale);
  const site = getSite(locale);
  const others = listProjects(locale, true).filter((x) => x.id !== p.id).slice(0, 3);
  const Back = locale === 'fa' ? ArrowRight : ArrowLeft;
  // Imported content can carry any URL; only http(s) links are rendered.
  const liveUrl = safeHref(p.live_url);
  const sourceUrl = safeHref(p.source_url);
  const cover = mediaUrl(p.cover_filename);
  const path = `/projects/${p.slug}`;
  const url = abs(locale, path);
  const links = [p.live_url, p.source_url].filter((u) => /^https?:\/\//i.test(u));
  const person = { '@type': 'Person', name: site.profile.name, url: abs(locale, '/') };
  const jsonLd = graph(
    breadcrumbNode(locale, [
      { name: site.general.siteName, path: '/' },
      { name: t.projectsTitle, path: '/projects' },
      { name: p.title, path },
    ]),
    {
      '@type': 'CreativeWork',
      '@id': `${url}#work`,
      name: p.title,
      headline: p.title,
      description: p.summary,
      url,
      mainEntityOfPage: { '@type': 'WebPage', '@id': `${url}#webpage` },
      image: [ogImageUrl(locale, cover)],
      dateCreated: p.created_at,
      dateModified: p.updated_at,
      genre: p.category || undefined,
      keywords: p.stack.length ? p.stack : undefined,
      inLanguage: langTag(locale),
      author: person,
      creator: person,
      isPartOf: { '@id': websiteId() },
      sameAs: links.length ? links : undefined,
    },
    webPageNode(site, {
      path,
      name: p.title,
      description: p.summary,
      image: cover,
      dateModified: p.updated_at,
      hasBreadcrumb: true,
      mainEntity: `${url}#work`,
    }),
  );
  return (
    <article className="container-site pt-12 sm:pt-16">
      <JsonLd data={jsonLd} />
      <Link href={href(locale, '/projects')} className="neu-btn neu-btn-sm">
        <Back size={15} /> {t.backToProjects}
      </Link>
      <div className="mt-10 grid items-center gap-12 lg:grid-cols-2">
        <div>
          <span className="neu-chip !text-accent-ink">{p.category}</span>
          <h1 className="mt-5 text-4xl sm:text-5xl">{p.title}</h1>
          <p className="mt-6 text-lg leading-9 text-muted">{p.summary}</p>
          <div className="mt-8 flex flex-wrap gap-4">
            {liveUrl !== '#' && (
              <a href={liveUrl} target="_blank" rel="noopener noreferrer" className="neu-btn-primary">
                <ExternalLink size={16} /> {t.liveSite}
              </a>
            )}
            {sourceUrl !== '#' && (
              <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="neu-btn">
                <Github size={16} /> {t.source}
              </a>
            )}
          </div>
        </div>
        <div className="neu-lg p-3">
          <div className="neu-inset aspect-[16/10] overflow-hidden rounded-[1.5rem]">
            <ProjectCover project={p} />
          </div>
        </div>
      </div>

      <div className="mt-14 grid gap-8 lg:grid-cols-[1fr_2.2fr]">
        <aside className="neu-card h-fit lg:sticky lg:top-28">
          <dl className="grid gap-5 text-sm">
            {[[t.role, p.role], [t.year, p.year], [t.category, p.category]].filter(([, v]) => v).map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs font-bold text-muted">{k}</dt>
                <dd className="mt-1 font-extrabold">{v}</dd>
              </div>
            ))}
            <div>
              <dt className="text-xs font-bold text-muted">{t.stack}</dt>
              <dd className="mt-3 flex flex-wrap gap-2">
                {p.stack.map((s) => (
                  <span key={s} className="neu-chip" dir="ltr">{s}</span>
                ))}
              </dd>
            </div>
          </dl>
        </aside>
        <div className="neu-lg p-6 sm:p-10">
          <div className="prose-neu" dangerouslySetInnerHTML={{ __html: sanitizeRich(p.content || `<p>${p.summary}</p>`) }} />
        </div>
      </div>

      {others.length > 0 && (
        <section className="mt-24">
          <h2 className="mb-10 text-center text-2xl">{t.projectsTitle}</h2>
          <div className="grid gap-8 md:grid-cols-3">
            {others.map((o) => (
              <ProjectCard key={o.id} project={o} locale={locale} />
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
