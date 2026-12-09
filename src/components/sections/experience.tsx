import { GlassCard } from '@/components/ui/glass-card';
import { Badge } from '@/components/ui/section';
import { Icon } from '@/components/ui/icon';
import { Section } from '@/components/ui/section';
import { SectionHeading } from '@/components/ui/section-heading';
import type { Translate } from '@/lib/i18n';
import type { ContentExperience } from '@/types/content';
import { cn } from '@/lib/utils';

interface ExperienceProps {
  readonly experience: readonly ContentExperience[];
  readonly t: Translate;
}

/** Experience: a glass timeline, driven entirely by the content file. */
export function Experience({ experience, t }: ExperienceProps) {
  return (
    <Section id="experience" labelledBy="experience-heading">
      <SectionHeading
        titleId="experience-heading"
        eyebrow={t('experienceLabel')}
        title={t('experienceTitle')}
        description={t('experienceBody')}
      />

      <ol className="relative mt-12 space-y-4">
        <span
          aria-hidden
          className="absolute bottom-6 start-[0.6875rem] top-2 hidden w-px bg-[linear-gradient(180deg,var(--accent),var(--line-strong)_35%,transparent)] sm:block"
        />

        {experience.map((item) => (
          <li key={`${item.company}-${item.period}`} className="relative sm:ps-10" data-reveal>
            <span
              aria-hidden
              className={cn(
                'absolute start-0 top-7 hidden h-6 w-6 place-items-center rounded-full border sm:grid',
                item.current
                  ? 'border-[rgba(138,212,255,0.45)] bg-[rgba(138,212,255,0.16)]'
                  : 'border-[var(--glass-border)] bg-[var(--bg)]',
              )}
            >
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  item.current ? 'bg-[var(--accent)] animate-pulse-dot' : 'bg-[var(--faint)]',
                )}
              />
            </span>

            <GlassCard interactive className="p-6 sm:p-7">
              <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                <div>
                  <h3 className="text-lg font-semibold tracking-tight text-ink">
                    {item.role}
                    <span className="text-muted"> · </span>
                    <span className="text-[var(--accent)]">{item.company}</span>
                  </h3>
                  {item.current ? (
                    <p className="mt-1 text-xs text-[var(--accent)]">{t('currentRole')}</p>
                  ) : null}
                </div>
                <p className="shrink-0 text-xs font-medium text-muted">{item.period}</p>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-muted">{item.description}</p>

              {item.achievements.length > 0 ? (
                <ul className="mt-5 space-y-2.5">
                  {item.achievements.map((achievement) => (
                    <li
                      key={achievement}
                      className="flex gap-2.5 text-[0.8125rem] leading-relaxed text-muted"
                    >
                      <Icon
                        name="check"
                        className="mt-1 h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
                        strokeWidth={2.25}
                      />
                      {achievement}
                    </li>
                  ))}
                </ul>
              ) : null}

              {item.stack.length > 0 ? (
                <ul className="mt-5 flex flex-wrap gap-1.5">
                  {item.stack.map((tech) => (
                    <li key={tech}>
                      <Badge>{tech}</Badge>
                    </li>
                  ))}
                </ul>
              ) : null}
            </GlassCard>
          </li>
        ))}
      </ol>
    </Section>
  );
}
