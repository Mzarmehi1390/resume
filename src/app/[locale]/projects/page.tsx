import { PageHero, ProjectCard } from '@/components/site/cards';
import { ProjectFilter } from '@/components/site/project-filter';
import { dict } from '@/lib/i18n';
import { listProjects } from '@/lib/repo/portfolio';
import { pageMeta } from '@/lib/site';
import type { Locale } from '@/lib/types';

type P = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: P) {
  const { locale } = await params;
  return pageMeta(locale, '/projects', { title: dict(locale).projectsTitle });
}

export default async function Projects({ params }: P) {
  const { locale } = await params;
  const t = dict(locale);
  const projects = listProjects(locale, true);
  const cats = [...new Set(projects.map((p) => p.category).filter(Boolean))];
  return (
    <>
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
