import { ProjectExplorer } from '@/components/sections/project-explorer';
import { ButtonLink } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Section } from '@/components/ui/section';
import { SectionHeading } from '@/components/ui/section-heading';
import { toProjectView } from '@/lib/content';
import type { Translate } from '@/lib/i18n';
import type { Locale, ProfileContent } from '@/types/content';

interface ProjectsProps {
  readonly profile: ProfileContent;
  readonly locale: Locale;
  readonly t: Translate;
}

/** Projects: server-rendered shell, one client island for filters and details. */
export function Projects({ profile, locale, t }: ProjectsProps) {
  const projects = profile.projects.map(toProjectView);
  const github = profile.socials.find((social) => social.icon === 'github');

  return (
    <Section id="projects" labelledBy="projects-heading">
      <SectionHeading
        titleId="projects-heading"
        eyebrow={t('projectsLabel')}
        title={t('projectsTitle')}
        description={profile.role}
      />

      <ProjectExplorer
        projects={projects}
        labels={{
          all: t('allProjects'),
          count: t('projectCount'),
          read: t('readCaseStudy'),
          close: t('closeDetails'),
          role: t('role'),
          type: t('type'),
          stack: t('stack'),
          live: t('viewLive'),
          source: t('sourceCode'),
          done: t('doneHere'),
        }}
      />

      {github && github.href !== '#' ? (
        <div className="mt-10 flex flex-wrap items-center justify-between gap-4" data-reveal>
          <p className="text-sm text-muted">{t('elsewhere')}</p>
          <ButtonLink href={github.href} target="_blank" rel="noreferrer noopener" variant="glass">
            <Icon name="github" className="h-4 w-4" />
            {github.label}
            <Icon name="arrow-up-right" className="h-3.5 w-3.5 opacity-60" />
          </ButtonLink>
        </div>
      ) : null}
    </Section>
  );
}
