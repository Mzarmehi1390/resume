import Link from 'next/link';
import { CircleCheck, Mail, MapPin } from 'lucide-react';
import { Section, SectionHeading } from '../section-heading';
import { Icon } from '@/components/ui/icon';
import { Arrow } from '../cards';
import { dict, href } from '@/lib/i18n';
import type { SiteContext } from '@/lib/site';
import type { Service } from '@/lib/types';

export function About({ site, hasAboutPage }: { site: SiteContext; hasAboutPage: boolean }) {
  const t = dict(site.locale);
  return (
    <Section id="about">
      <SectionHeading eyebrow={t.aboutEyebrow} title={t.aboutTitle} />
      <div className="grid gap-7 lg:grid-cols-[1.6fr_1fr]">
        <div className="reveal neu-card sm:!p-10">
          <p className="text-lg leading-[2.1]">{site.profile.bio}</p>
          {hasAboutPage && (
            <Link href={href(site.locale, '/about')} className="neu-btn mt-8">
              <span className="sr-only">{t.aboutTitle}: </span>{t.readMore} <Arrow locale={site.locale} size={16} />
            </Link>
          )}
        </div>
        <ul className="reveal grid gap-5">
          {site.profile.location && (
            <li className="neu flex items-center gap-4 p-5">
              <span className="neu-icon h-12 w-12"><MapPin size={20} /></span>
              <span>
                <span className="block text-xs font-bold text-muted">{t.location}</span>
                <span className="font-bold">{site.profile.location}</span>
              </span>
            </li>
          )}
          {site.global.email && (
            <li className="neu flex items-center gap-4 p-5">
              <span className="neu-icon h-12 w-12"><Mail size={20} /></span>
              <span className="min-w-0">
                <span className="block text-xs font-bold text-muted">{t.email}</span>
                <a href={`mailto:${site.global.email}`} className="block truncate font-bold hover:text-accent-ink" dir="ltr">{site.global.email}</a>
              </span>
            </li>
          )}
          {site.profile.availability && (
            <li className="neu flex items-center gap-4 p-5">
              <span className="neu-icon h-12 w-12 !text-success"><CircleCheck size={20} /></span>
              <span>
                <span className="block text-xs font-bold text-muted">{t.available}</span>
                <span className="font-bold">{site.profile.availability}</span>
              </span>
            </li>
          )}
        </ul>
      </div>
    </Section>
  );
}

export function Services({ site, services }: { site: SiteContext; services: Service[] }) {
  if (!services.length) return null;
  const t = dict(site.locale);
  return (
    <Section id="services">
      <SectionHeading eyebrow={t.servicesEyebrow} title={t.servicesTitle} />
      <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-4">
        {services.map((s, i) => (
          <article key={s.id} className="reveal group neu-card transition-transform duration-500 hover:-translate-y-1.5" style={{ transitionDelay: `${i * 60}ms` }}>
            <span className="neu-icon h-14 w-14 transition-transform duration-500 group-hover:rotate-6">
              <Icon name={s.icon} size={24} />
            </span>
            <h3 className="mt-6 text-lg">{s.title}</h3>
            <p className="mt-3 text-sm leading-7 text-muted">{s.description}</p>
          </article>
        ))}
      </div>
    </Section>
  );
}
