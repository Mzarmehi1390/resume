import { GlassCard } from '@/components/ui/glass-card';
import { Icon } from '@/components/ui/icon';
import { Section } from '@/components/ui/section';
import { SectionHeading } from '@/components/ui/section-heading';
import type { Translate } from '@/lib/i18n';
import type { ProfileContent, SiteContent } from '@/types/content';

interface AboutProps {
  readonly profile: ProfileContent;
  readonly site: SiteContent;
  readonly t: Translate;
}

/** About: the narrative, what I do, and the verifiable facts beside it. */
export function About({ profile, site, t }: AboutProps) {
  const facts = [
    { icon: 'map-pin', label: t('locationLabel'), value: profile.location },
    { icon: 'briefcase', label: t('roleLabel'), value: profile.role },
    { icon: 'layers', label: t('servicesLabel'), value: `${site.services.length}` },
    { icon: 'star', label: t('skillsLabel'), value: profile.skills[0] ?? '—' },
  ] as const;

  return (
    <Section id="about" labelledBy="about-heading">
      <div className="grid gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
        <div>
          <SectionHeading
            titleId="about-heading"
            eyebrow={t('aboutLabel')}
            title={t('aboutTitle')}
            description={t('aboutBody')}
          />

          <div className="mt-8 space-y-5" data-reveal>
            <p className="text-[0.9375rem] leading-relaxed text-muted">{profile.bio}</p>
          </div>

          <div className="mt-10" data-reveal>
            <h3 className="eyebrow">{t('servicesTitle')}</h3>
            <ul className="mt-4 space-y-3">
              {site.services.map((service) => (
                <li key={service} className="flex gap-3 text-sm leading-relaxed text-muted">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border border-[var(--glass-border)] bg-[rgba(138,212,255,0.14)]">
                    <Icon name="check" className="h-3 w-3 text-[var(--accent)]" strokeWidth={2.5} />
                  </span>
                  {service}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {facts.map((fact, index) => (
            <GlassCard key={fact.label} interactive sheen reveal={index + 1} className="group p-5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--glass-border)] bg-white/[0.05] text-[var(--accent)]">
                <Icon name={fact.icon} className="h-4 w-4" />
              </span>
              <p className="mt-4 text-[0.625rem] font-semibold uppercase tracking-[0.16em] text-faint">
                {fact.label}
              </p>
              <p className="mt-1.5 text-[0.9375rem] font-medium leading-snug text-ink">{fact.value}</p>
            </GlassCard>
          ))}
        </div>
      </div>
    </Section>
  );
}
