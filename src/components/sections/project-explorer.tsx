'use client';

import { useCallback, useMemo, useState } from 'react';

import { ProjectDialog } from '@/components/sections/project-dialog';
import { Icon } from '@/components/ui/icon';
import type { ProjectView } from '@/lib/content';
import { cn } from '@/lib/utils';

export interface ProjectLabels {
  readonly all: string;
  readonly count: string;
  readonly read: string;
  readonly close: string;
  readonly role: string;
  readonly type: string;
  readonly stack: string;
  readonly live: string;
  readonly source: string;
  readonly done: string;
}

interface ProjectExplorerProps {
  readonly projects: readonly ProjectView[];
  readonly labels: ProjectLabels;
}

/**
 * The only sizeable client island: filtering plus the details dialog.
 * Everything it renders is pre-rendered, so crawlers see the markup first.
 */
export function ProjectExplorer({ projects, labels }: ProjectExplorerProps) {
  const [filter, setFilter] = useState<string>('all');
  const [active, setActive] = useState<ProjectView | null>(null);

  const tags = useMemo(
    () => Array.from(new Set(projects.map((project) => project.tag))),
    [projects],
  );

  const visible = useMemo(
    () => (filter === 'all' ? projects : projects.filter((project) => project.tag === filter)),
    [filter, projects],
  );

  const closeDialog = useCallback(() => setActive(null), []);

  return (
    <div className="mt-10">
      <div role="group" aria-label={labels.all} className="flex flex-wrap items-center gap-1.5">
        {[{ tag: 'all', label: labels.all }, ...tags.map((tag) => ({ tag, label: tag }))].map(
          ({ tag, label }) => {
            const isActive = filter === tag;
            return (
              <button
                key={tag}
                type="button"
                onClick={() => setFilter(tag)}
                aria-pressed={isActive}
                className={cn(
                  'rounded-full border px-4 py-2 text-xs font-medium transition duration-300',
                  isActive
                    ? 'border-[var(--glass-border)] bg-white/[0.09] text-ink'
                    : 'border-line text-muted hover:border-[var(--line-strong)] hover:text-ink',
                )}
              >
                {label}
              </button>
            );
          },
        )}
        <p aria-live="polite" className="ms-auto hidden text-xs tabular-nums text-faint sm:block">
          {visible.length} {labels.count}
        </p>
      </div>

      <ul className="mt-6 grid gap-4 sm:grid-cols-2">
        {visible.map((project) => (
          <li key={project.slug}>
            <button
              type="button"
              onClick={() => setActive(project)}
              aria-haspopup="dialog"
              className="group glass glass-hover glass-press sheen flex h-full w-full flex-col overflow-hidden rounded-3xl text-start"
            >
              <div className="relative h-36 w-full overflow-hidden">
                <div aria-hidden className="absolute inset-0 bg-[#080a12]" />
                <div
                  aria-hidden
                  className="absolute inset-0 opacity-45 transition-opacity duration-500 group-hover:opacity-60"
                  style={{
                    backgroundImage: `linear-gradient(135deg, ${project.accentRgb[0]}, ${project.accentRgb[1]})`,
                  }}
                />
                <div aria-hidden className="mesh-grid absolute inset-0 opacity-40" />
                <div className="absolute inset-0 flex items-start justify-between gap-3 p-5">
                  <span className="text-2xl font-semibold tracking-tightest text-white/90">
                    {project.monogram}
                  </span>
                  <span className="rounded-full border border-white/25 bg-black/25 px-2.5 py-1 text-[0.625rem] font-medium text-white/85">
                    {project.type}
                  </span>
                </div>
                <div className="absolute inset-x-0 bottom-0 p-4">
                  <span className="rounded-full border border-white/20 bg-black/25 px-2.5 py-1 text-[0.625rem] font-medium text-white/85">
                    {project.tag}
                  </span>
                </div>
              </div>

              <div className="flex flex-1 flex-col p-5 sm:p-6">
                <h3 className="text-base font-semibold tracking-tight text-ink">{project.title}</h3>
                <p className="mt-2 flex-1 text-[0.8125rem] leading-relaxed text-muted">
                  {project.description}
                </p>

                {project.stack.length > 0 ? (
                  <ul className="mt-4 flex flex-wrap gap-1.5">
                    {project.stack.slice(0, 3).map((tech) => (
                      <li key={tech} className="chip">
                        {tech}
                      </li>
                    ))}
                  </ul>
                ) : null}

                <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)]">
                  {labels.read}
                  <Icon
                    name="arrow-up-right"
                    className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 rtl:-scale-x-100"
                  />
                </span>
              </div>
            </button>
          </li>
        ))}
      </ul>

      {active ? <ProjectDialog project={active} labels={labels} onClose={closeDialog} /> : null}
    </div>
  );
}
