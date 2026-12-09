import { GlassCard } from '@/components/ui/glass-card';
import { Icon } from '@/components/ui/icon';
import { Section } from '@/components/ui/section';
import { SectionHeading } from '@/components/ui/section-heading';
import type { Translate } from '@/lib/i18n';
import type { ProfileContent } from '@/types/content';

interface SkillsProps {
  readonly profile: ProfileContent;
  readonly t: Translate;
}

/**
 * Skills. The content model holds a flat list of what the person actually uses,
 * so the interface shows the list — no invented proficiency numbers.
 */
export function Skills({ profile, t }: SkillsProps) {
  const half = Math.ceil(profile.skills.length / 2);
  const groups = [profile.skills.slice(0, half), profile.skills.slice(half)];

  return (
    <Section id="skills" labelledBy="skills-heading">
      <SectionHeading
        titleId="skills-heading"
        eyebrow={t('skillsLabel')}
        title={t('skillsTitle')}
        description={t('skillsBody')}
      />

      <div className="mt-12 grid gap-4 md:grid-cols-2">
        {groups.map((group, index) => (
          <GlassCard
            key={index === 0 ? 'front' : 'back'}
            interactive
            sheen
            reveal={index + 1}
            className="group p-6 sm:p-7"
          >
            <h3 className="flex items-center gap-2.5 text-base font-semibold tracking-tight text-ink">
              <span className="grid h-8 w-8 place-items-center rounded-full border border-[var(--glass-border)] bg-white/[0.05] text-[var(--accent)]">
                <Icon name={index === 0 ? 'code' : 'server'} className="h-4 w-4" />
              </span>
              {index === 0 ? t('frontendLabel') : t('backendLabel')}
            </h3>
            <ul className="mt-5 flex flex-wrap gap-2">
              {group.map((skill) => (
                <li key={skill} className="chip">
                  {skill}
                </li>
              ))}
            </ul>
          </GlassCard>
        ))}
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-2" data-reveal>
        <span className="text-xs uppercase tracking-[0.16em] text-faint">{t('servicesTitle')}</span>
        <span aria-hidden className="h-3 w-px bg-line" />
        <span className="text-sm text-muted">{profile.role}</span>
      </div>
    </Section>
  );
}
