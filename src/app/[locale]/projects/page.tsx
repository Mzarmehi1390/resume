import { PageHero, ProjectCard } from '@/components/site/cards';
import { ProjectFilter } from '@/components/site/project-filter';
import { JsonLd } from '@/components/site/json-ld';
import { dict } from '@/lib/i18n';
import { listProjects } from '@/lib/repo/portfolio';
import { getSite, pageMeta } from '@/lib/site';
import { breadcrumbNode, graph, itemListNode, webPageNode } from '@/lib/seo';
import type { Locale } from '@/lib/types';

type P = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: P) {
  const { locale } = await params;
  const t = dict(locale);
  return pageMeta(locale, '/projects', { title: t.projectsTitle });
}

export default async function Projects({ params }: P) {
  const { locale } = await params;
  const t = dict(locale);
  const site = getSite(locale);
  const projects = listProjects(locale, true);
  const cats = [...new Set(projects.map((p) => p.category).filter(Boolean))];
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
        <ProjectFilter categories={cats} allLabel={t.all}>
          <div className="grid gap-8 md:grid-cols-2 xl:grid-cols-3">
            {projects.map((p) => (
              <div key={p.id} data-project-cat={p.category}>
                <ProjectCard project={p} locale={locale} />
              </div>
            ))}
          </div>
        </ProjectFilter>
      </div>
    </>
  );
}
