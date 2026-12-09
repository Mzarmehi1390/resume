'use client';

import { X } from 'lucide-react';
import { useEffect, useRef, type MouseEvent } from 'react';

import type { ProjectLabels } from '@/components/sections/project-explorer';
import { ButtonLink } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import type { ProjectView } from '@/lib/content';

interface ProjectDialogProps {
  readonly project: ProjectView;
  readonly labels: ProjectLabels;
  readonly onClose: () => void;
}

/**
 * Details dialog built on the native <dialog> element, which gives focus
 * trapping, Escape to close, an inert background and focus restoration free.
 */
export function ProjectDialog({ project, labels, onClose }: ProjectDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (typeof dialog.showModal === 'function' && !dialog.open) dialog.showModal();

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleClose = () => onClose();
    dialog.addEventListener('close', handleClose);

    return () => {
      dialog.removeEventListener('close', handleClose);
      document.body.style.overflow = previousOverflow;
      if (dialog.open) dialog.close();
    };
  }, [onClose]);

  const handleBackdropClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === dialogRef.current) onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      onClick={handleBackdropClick}
      aria-labelledby="project-dialog-title"
      className="no-scrollbar m-auto max-h-[86vh] w-[min(94vw,44rem)] overflow-y-auto rounded-3xl border border-[var(--glass-border)] bg-canvas p-0 text-ink shadow-[0_40px_120px_-40px_rgba(0,0,0,0.9)]"
    >
      <article>
        <header className="relative h-40 w-full overflow-hidden">
          <div aria-hidden className="absolute inset-0 bg-[#080a12]" />
          <div
            aria-hidden
            className="absolute inset-0 opacity-50"
            style={{
              backgroundImage: `linear-gradient(135deg, ${project.accentRgb[0]}, ${project.accentRgb[1]})`,
            }}
          />
          <div aria-hidden className="mesh-grid absolute inset-0 opacity-40" />
          <div className="absolute inset-0 flex items-end justify-between gap-4 p-6">
            <div>
              <p className="text-[0.625rem] font-medium text-white/70">{project.tag}</p>
              <h2
                id="project-dialog-title"
                className="mt-1 text-2xl font-semibold tracking-tightest text-white"
              >
                {project.title}
              </h2>
            </div>
            <span aria-hidden className="text-3xl font-semibold tracking-tightest text-white/70">
              {project.monogram}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={labels.close}
            className="absolute end-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-black/35 text-white transition hover:bg-black/55"
          >
            <X aria-hidden className="h-4 w-4" />
          </button>
        </header>

        <div className="p-6 sm:p-8">
          <p className="text-[0.9375rem] leading-relaxed text-muted">{project.description}</p>

          <dl className="mt-6 grid gap-3 border-y border-line py-5 sm:grid-cols-2">
            <div>
              <dt className="text-[0.625rem] font-semibold uppercase tracking-[0.16em] text-faint">
                {labels.type}
              </dt>
              <dd className="mt-1 text-[0.8125rem] leading-snug text-ink">{project.type}</dd>
            </div>
            <div>
              <dt className="text-[0.625rem] font-semibold uppercase tracking-[0.16em] text-faint">
                {labels.stack}
              </dt>
              <dd className="mt-1 text-[0.8125rem] leading-snug text-ink">
                {project.stack.join(' · ') || '—'}
              </dd>
            </div>
          </dl>

          {project.highlights.length > 0 ? (
            <>
              <h3 className="mt-7 text-[0.625rem] font-semibold uppercase tracking-[0.16em] text-faint">
                {labels.done}
              </h3>
              <ul className="mt-3 space-y-2.5">
                {project.highlights.map((highlight) => (
                  <li
                    key={highlight}
                    className="flex gap-2.5 text-[0.8125rem] leading-relaxed text-muted"
                  >
                    <Icon
                      name="check"
                      className="mt-1 h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
                      strokeWidth={2.25}
                    />
                    {highlight}
                  </li>
                ))}
              </ul>
            </>
          ) : null}

          <div className="mt-7">
            <h3 className="text-[0.625rem] font-semibold uppercase tracking-[0.16em] text-faint">
              {labels.stack}
            </h3>
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {project.stack.map((tech) => (
                <li key={tech} className="chip">
                  {tech}
                </li>
              ))}
            </ul>
          </div>

          {project.links.live || project.links.source ? (
            <div className="mt-8 flex flex-wrap gap-2.5">
              {project.links.live ? (
                <ButtonLink
                  href={project.links.live}
                  target="_blank"
                  rel="noreferrer noopener"
                  variant="primary"
                >
                  {labels.live}
                  <Icon name="arrow-up-right" className="h-4 w-4" />
                </ButtonLink>
              ) : null}
              {project.links.source ? (
                <ButtonLink
                  href={project.links.source}
                  target="_blank"
                  rel="noreferrer noopener"
                  variant="glass"
                >
                  <Icon name="github" className="h-4 w-4" />
                  {labels.source}
                </ButtonLink>
              ) : null}
            </div>
          ) : null}
        </div>
      </article>
    </dialog>
  );
}
