import { ContactForm } from '@/components/sections/contact-form';
import { GlassCard } from '@/components/ui/glass-card';
import { Icon } from '@/components/ui/icon';
import { Section } from '@/components/ui/section';
import { SectionHeading } from '@/components/ui/section-heading';
import type { Translate } from '@/lib/i18n';
import type { Locale, ProfileContent } from '@/types/content';

interface ContactProps {
  readonly profile: ProfileContent;
  readonly locale: Locale;
  readonly t: Translate;
}

/** Contact: direct channels on one side, a validated, stored message on the other. */
export function Contact({ profile, locale, t }: ContactProps) {
  return (
    <Section id="contact" labelledBy="contact-heading">
      <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
        <div>
          <SectionHeading
            titleId="contact-heading"
            eyebrow={t('contactLabel')}
            title={t('contactTitle')}
            description={t('contactBody')}
          />

          <ul className="mt-9 space-y-2" data-reveal>
            <li>
              <div className="flex items-center gap-3 rounded-2xl border border-transparent px-2 py-2.5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[var(--glass-border)] bg-white/[0.05] text-[var(--accent)]">
                  <Icon name="map-pin" className="h-4 w-4" />
                </span>
                <span>
                  <span className="block text-[0.625rem] font-semibold uppercase tracking-[0.16em] text-faint">
                    {t('locationLabel')}
                  </span>
                  <span className="mt-0.5 block text-sm text-ink" dir="auto">
                    {profile.location}
                  </span>
                </span>
              </div>
            </li>
            <li>
              <div className="flex items-center gap-3 rounded-2xl border border-transparent px-2 py-2.5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[var(--glass-border)] bg-white/[0.05] text-[var(--accent)]">
                  <Icon name="briefcase" className="h-4 w-4" />
                </span>
                <span>
                  <span className="block text-[0.625rem] font-semibold uppercase tracking-[0.16em] text-faint">
                    {t('roleLabel')}
                  </span>
                  <span className="mt-0.5 block text-sm text-ink" dir="auto">
                    {profile.role}
                  </span>
                </span>
              </div>
            </li>
          </ul>

          <ul className="mt-6 flex items-center gap-1" data-reveal>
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
                  <Icon name={social.icon ?? 'globe'} className="h-4 w-4" />
                </a>
              </li>
            ))}
          </ul>
        </div>

        <GlassCard lens reveal={1} className="p-6 sm:p-8">
          <h3 className="text-lg font-semibold tracking-tight text-ink">{t('formSubmit')}</h3>
          <p className="mt-1.5 text-xs leading-relaxed text-muted">{t('contactIntro')}</p>
          <div className="mt-6">
            <ContactForm
              locale={locale}
              labels={{
                name: t('formName'),
                email: t('formEmail'),
                subject: t('formSubject'),
                message: t('formMessage'),
                submit: t('formSubmit'),
                sending: t('formSending'),
                success: t('formSuccess'),
                error: t('formError'),
                namePlaceholder: t('formNamePlaceholder'),
                emailPlaceholder: t('formEmailPlaceholder'),
                subjectPlaceholder: t('formSubjectPlaceholder'),
                messagePlaceholder: t('formMessagePlaceholder'),
                intro: t('contactIntro'),
              }}
            />
          </div>
        </GlassCard>
      </div>
    </Section>
  );
}
