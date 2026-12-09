import { GlassCard } from '@/components/ui/glass-card';
import { Icon } from '@/components/ui/icon';
import { ButtonLink } from '@/components/ui/button';
import { PrintResumeButton } from '@/components/ui/print-resume-button';
import { headlineLines } from '@/lib/content';
import type { Translate } from '@/lib/i18n';
import type { Locale, ProfileContent } from '@/types/content';

interface HeroProps {
  readonly profile: ProfileContent;
  readonly locale: Locale;
  readonly t: Translate;
  readonly printLabel: string;
}

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0] ?? '')
    .join('');
}

/**
 * Hero: the one screen that must land in under a second and still feel crafted.
 * Server-rendered; the only motion is CSS, and it stops under reduced-motion.
 */
export function Hero({ profile, locale, t, printLabel }: HeroProps) {
  const [firstLine, secondLine] = headlineLines(profile.headline);
  const initials = initialsOf(profile.name);

  return (
    <section
      id="home"
      aria-labelledby="hero-heading"
      className="relative scroll-mt-28 px-6 pb-16 pt-32 sm:pt-36 md:pb-24 md:pt-40"
    >
      <div className="mx-auto grid w-full max-w-content items-center gap-14 lg:grid-cols-[1.08fr_0.92fr] lg:gap-20">
        <div>
          <p className="eyebrow" data-reveal>
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inset-0 rounded-full bg-[var(--accent)] animate-pulse-dot" />
              <span className="relative h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
            </span>
            {profile.availability}
          </p>

          <h1
            id="hero-heading"
            className="mt-6 text-[2.4rem] font-semibold leading-[1.05] tracking-tightest text-ink sm:text-5xl lg:text-[3.5rem]"
            data-reveal
          >
            <span className="block">{firstLine}</span>
            {secondLine ? <span className="text-gradient block pb-1">{secondLine}</span> : null}
          </h1>

          <p className="mt-6 text-sm font-medium text-[var(--accent)]" data-reveal>
            {profile.role} · {profile.location}
          </p>

          <p
            className="mt-5 max-w-xl text-[0.9375rem] leading-relaxed text-muted sm:text-base"
            data-reveal
          >
            {profile.bio}
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-3" data-reveal>
            <ButtonLink href="#projects" variant="primary" size="lg">
              {t('projectsLabel')}
              <Icon
                name="arrow-right"
                className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 rtl:rotate-180"
              />
            </ButtonLink>
            <PrintResumeButton label={printLabel} />
            <ButtonLink href="#contact" variant="ghost" size="lg">
              {t('contactLabel')}
            </ButtonLink>
          </div>

          <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3" data-reveal>
            <ul className="flex items-center gap-1">
              {profile.socials.map((social) => (
                <li key={social.label}>
                  <a
                    href={social.href}
                    target={social.href.startsWith('http') ? '_blank' : undefined}
                    rel={social.href.startsWith('http') ? 'noreferrer noopener' : undefined}
                    aria-label={social.label}
                    title={social.label}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-transparent text-muted transition duration-300 hover:border-line hover:bg-white/[0.05] hover:text-ink"
                  >
                    <Icon name={social.icon ?? 'globe'} className="h-[1.05rem] w-[1.05rem]" />
                  </a>
                </li>
              ))}
            </ul>
            <span aria-hidden className="hidden h-4 w-px bg-line sm:block" />
            <a
              href={locale === 'fa' ? '/journal' : '/en/journal'}
              className="text-xs font-medium text-muted underline-offset-4 transition hover:text-ink hover:underline"
            >
              {t('journalLabel')}
            </a>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-md lg:max-w-none" data-reveal>
          <div className="absolute -left-3 top-8 z-20 hidden animate-float sm:block">
            <div className="glass glass-clear flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium text-ink shadow-lg">
              <Icon name="briefcase" className="h-3.5 w-3.5 text-[var(--accent)]" />
              {profile.experience[0]?.company ?? profile.role}
            </div>
          </div>

          <div
            className="absolute -right-2 bottom-24 z-20 hidden animate-float sm:block"
            style={{ animationDelay: '1.4s' }}
          >
            <div className="glass glass-clear flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium text-ink shadow-lg">
              <Icon name="layers" className="h-3.5 w-3.5 text-[var(--accent-soft)]" />
              {profile.skills.length} {t('skillsLabel')}
            </div>
          </div>

          <GlassCard lens className="p-3 sm:p-4">
            <div className="relative aspect-[4/5] overflow-hidden rounded-xl border border-[var(--glass-border)]">
              <div
                aria-hidden
                className="absolute inset-0"
                style={{
                  background:
                    'radial-gradient(120% 90% at 18% 8%, rgba(138,212,255,0.45), transparent 55%), radial-gradient(100% 80% at 88% 92%, rgba(182,168,255,0.42), transparent 58%), linear-gradient(160deg, rgba(14,18,28,0.9), rgba(8,9,16,0.98))',
                }}
              />
              <div aria-hidden className="mesh-grid absolute inset-0 opacity-60" />
              <div
                aria-hidden
                className="absolute inset-0 opacity-30"
                style={{
                  background:
                    'linear-gradient(115deg, transparent 42%, rgba(255,255,255,0.28) 50%, transparent 58%)',
                }}
              />
              <div className="absolute inset-0 grid place-items-center">
                <span className="text-[3.25rem] font-semibold tracking-tightest text-white/85">
                  {initials}
                </span>
              </div>
              <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/70 to-transparent p-4">
                <div>
                  <p className="text-sm font-medium text-white">{profile.name}</p>
                  <p className="text-xs text-white/70">{profile.role}</p>
                </div>
                <span className="rounded-full border border-white/25 bg-white/10 px-2.5 py-1 text-[0.625rem] font-medium text-white/85">
                  {profile.stats[0]?.value ?? ''}
                </span>
              </div>
            </div>

            <dl className="mt-3 grid grid-cols-2 gap-2 sm:mt-4">
              {profile.stats.slice(0, 4).map((stat) => (
                <div
                  key={stat.label}
                  className="flex flex-col rounded-2xl border border-line bg-white/[0.03] px-3.5 py-3"
                >
                  <dt className="order-2 mt-1 text-[0.6875rem] leading-snug text-faint">{stat.label}</dt>
                  <dd className="order-1 text-lg font-semibold tracking-tight text-ink">{stat.value}</dd>
                </div>
              ))}
            </dl>
          </GlassCard>
        </div>
      </div>
    </section>
  );
}
