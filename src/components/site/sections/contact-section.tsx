import { Mail, MapPin, Phone } from 'lucide-react';
import { Section, SectionHeading } from '../section-heading';
import { ContactForm } from './contact';
import { Icon } from '@/components/ui/icon';
import { dict } from '@/lib/i18n';
import type { SiteContext } from '@/lib/site';
import { safeHref } from '@/lib/utils';

export function ContactSection({ site }: { site: SiteContext }) {
  const t = dict(site.locale);
  return (
    <Section id="contact">
      <SectionHeading eyebrow={t.contactEyebrow} title={t.contactTitle} intro={t.contactIntro} />
      <div className="grid gap-8 lg:grid-cols-[1fr_1.8fr]">
        <div className="reveal grid content-start gap-5">
          {site.global.email && (
            <a href={`mailto:${site.global.email}`} className="neu group flex items-center gap-4 p-5 transition-transform hover:-translate-y-1">
              <span className="neu-icon h-12 w-12"><Mail size={20} /></span>
              <span className="min-w-0">
                <span className="block text-xs font-bold text-muted">{t.email}</span>
                <span className="block truncate font-bold group-hover:text-accent-ink" dir="ltr">{site.global.email}</span>
              </span>
            </a>
          )}
          {site.global.phone && (
            <a href={`tel:${site.global.phone}`} className="neu group flex items-center gap-4 p-5 transition-transform hover:-translate-y-1">
              <span className="neu-icon h-12 w-12"><Phone size={20} /></span>
              <span className="font-bold group-hover:text-accent-ink" dir="ltr">{site.global.phone}</span>
            </a>
          )}
          {site.profile.location && (
            <div className="neu flex items-center gap-4 p-5">
              <span className="neu-icon h-12 w-12"><MapPin size={20} /></span>
              <span className="font-bold">{site.profile.location}</span>
            </div>
          )}
          <div className="neu flex flex-wrap gap-3 p-5">
            {site.global.socials.map((s) => (
              <a key={s.href + s.label} href={safeHref(s.href)} target="_blank" rel="noopener noreferrer" className="neu-btn neu-btn-sm">
                <Icon name={s.icon} size={15} /> {s.label}
              </a>
            ))}
          </div>
        </div>
        <div className="reveal neu-lg p-6 sm:p-10">
          <ContactForm
            locale={site.locale}
            t={{
              formName: t.formName, formEmail: t.formEmail, formSubject: t.formSubject, formMessage: t.formMessage,
              formSend: t.formSend, formSending: t.formSending, formSuccess: t.formSuccess, formError: t.formError,
              formRate: t.formRate, required: t.required, invalidEmail: t.invalidEmail, tooShort: t.tooShort,
            }}
          />
        </div>
      </div>
    </Section>
  );
}
