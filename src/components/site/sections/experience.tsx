import { Briefcase, GraduationCap } from 'lucide-react';
import { Section, SectionHeading } from '../section-heading';
import { dict } from '@/lib/i18n';
import type { Experience as Exp, Locale } from '@/lib/types';

export function Timeline({ items, locale }: { items: Exp[]; locale: Locale }) {
  const t = dict(locale);
  return (
    <ol className="relative grid gap-6 ps-8">
      <span className="neu-inset absolute inset-y-2 start-[11px] w-1.5 rounded-full" aria-hidden />
      {items.map((e) => (
        <li key={e.id} className="reveal relative">
          <span className="absolute -start-8 top-6 grid h-6 w-6 place-items-center rounded-full neu-sm" aria-hidden>
            <span className={`h-2.5 w-2.5 rounded-full ${e.current ? 'pulse-dot bg-success' : 'bg-accent'}`} />
          </span>
          <article className="neu-card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="neu-chip-inset !text-accent-ink">{e.period}</span>
              {!!e.current && <span className="neu-badge bg-success/15 text-success">{t.present}</span>}
            </div>
            <h3 className="mt-4 text-lg">{e.title}</h3>
            <p className="mt-1 text-sm font-bold text-muted">
              {e.organization}
              {e.location && ` · ${e.location}`}
            </p>
            {e.description && <p className="mt-3 text-sm leading-7 text-muted">{e.description}</p>}
            {e.stack.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-2">
                {e.stack.map((s) => (
                  <li key={s} className="neu-chip !px-2.5 !py-0.5 !text-[11px]" dir="ltr">{s}</li>
                ))}
              </ul>
            )}
          </article>
        </li>
      ))}
    </ol>
  );
}

export function ExperienceSection({ locale, items }: { locale: Locale; items: Exp[] }) {
  if (!items.length) return null;
  const t = dict(locale);
  const work = items.filter((e) => e.kind === 'work');
  const edu = items.filter((e) => e.kind === 'education');
  return (
    <Section id="experience">
      <SectionHeading eyebrow={t.experienceEyebrow} title={t.experienceTitle} />
      <div className="grid gap-12 lg:grid-cols-[1.5fr_1fr]">
        {work.length > 0 && (
          <div>
            <h3 className="mb-6 flex items-center gap-3 text-xl">
              <span className="neu-icon h-10 w-10"><Briefcase size={18} /></span> {t.work}
            </h3>
            <Timeline items={work} locale={locale} />
          </div>
        )}
        {edu.length > 0 && (
          <div>
            <h3 className="mb-6 flex items-center gap-3 text-xl">
              <span className="neu-icon h-10 w-10"><GraduationCap size={18} /></span> {t.education}
            </h3>
            <Timeline items={edu} locale={locale} />
          </div>
        )}
      </div>
    </Section>
  );
}
