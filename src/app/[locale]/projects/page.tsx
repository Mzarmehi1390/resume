import Link from 'next/link';
import { PageHero, ProjectCard } from '@/components/site/cards';
import { JsonLd } from '@/components/site/json-ld';
import { dict, href } from '@/lib/i18n';
import { listProjects } from '@/lib/repo/portfolio';
import { getSite, pageMeta } from '@/lib/site';
import { breadcrumbNode, graph, itemListNode, webPageNode } from '@/lib/seo';
import type { Locale } from '@/lib/types';

type P = { params: Promise<{ locale: Locale }>; searchParams: Promise<{ category?: string }> };

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const t = dict(locale);
  return pageMeta(locale, '/projects', { title: t.projectsTitle });
}

export default async function Projects({ params, searchParams }: P) {
  const { locale } = await params;
  const { category } = await searchParams;
  const t = dict(locale);
  const site = getSite(locale);
  const all = listProjects(locale, true);
  const cats = [...new Set(all.map((p) => p.category).filter(Boolean))];
  const active = category && cats.includes(category) ? category : null;
  const projects = active ? all.filter((p) => p.category === active) : all;
  const jsonLd = graph(
    breadcrumbNode(locale, [{ name: site.general.siteName, path: '/' }, { name: t.projectsTitle, path: '/projects' }]),
    webPageNode(site, { path: '/projects', name: t.projectsTitle, type: 'CollectionPage', hasBreadcrumb: true }),
    itemListNode(locale, projects.map((p) => ({ name: p.title, path: `/projects/${p.slug}` }))),
  );
  return (
    <>
      <JsonLd data={jsonLd} />
      <PageHero eyebrow={t.projectsEyebrow} title={t.projectsTitle} />
      <div className="container-site pt-14">
        <nav className="mb-12 flex flex-wrap justify-center gap-3" aria-label={t.categories}>
          <Link href={href(locale, '/projects')} className="neu-btn neu-btn-sm" aria-current={!active ? 'page' : undefined}>
            {t.all}
          </Link>
          {cats.map((c) => (
            <Link
              key={c}
              href={href(locale, `/projects?category=${encodeURIComponent(c)}`)}
              className="neu-btn neu-btn-sm"
              aria-current={active === c ? 'page' : undefined}
            >
              {c}
            </Link>
          ))}
        </nav>
        <div className="grid gap-8 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((p) => (
            <div key={p.id} data-project-cat={p.category}>
              <ProjectCard project={p} locale={locale} />
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
