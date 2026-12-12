import { Section, SectionHeading } from '../section-heading';
import { dict, skillGroupLabel } from '@/lib/i18n';
import type { Locale, Skill, SkillGroup } from '@/lib/types';
import { SKILL_GROUPS } from '@/lib/types';
import { toDigits } from '@/lib/utils';
import { Code2, Database, Smartphone, Wrench, PenTool } from 'lucide-react';

const groupIcon: Record<SkillGroup, React.ReactNode> = {
  frontend: <Code2 size={20} />,
  backend: <Database size={20} />,
  mobile: <Smartphone size={20} />,
  tools: <Wrench size={20} />,
  design: <PenTool size={20} />,
};

export function Skills({ locale, skills }: { locale: Locale; skills: Skill[] }) {
  if (!skills.length) return null;
  const t = dict(locale);
  const groups = SKILL_GROUPS.map((g) => ({ g, items: skills.filter((s) => s.group_key === g) })).filter((x) => x.items.length);
  return (
    <Section id="skills">
      <SectionHeading eyebrow={t.skillsEyebrow} title={t.skillsTitle} />
      <div className="grid gap-7 md:grid-cols-2 xl:grid-cols-3">
        {groups.map(({ g, items }) => (
          <article key={g} className="reveal neu-card">
            <div className="flex items-center gap-3">
              <span className="neu-icon h-11 w-11">{groupIcon[g]}</span>
              <h3 className="text-lg">{skillGroupLabel[locale][g]}</h3>
            </div>
            <ul className="mt-6 grid gap-5">
              {items.map((s) => (
                <li key={s.id}>
                  <div className="mb-2 flex items-center justify-between text-sm font-bold">
                    <span dir="ltr">{s.name}</span>
                    <span className="text-muted">{toDigits(s.level, locale)}٪</span>
                  </div>
                  <div className="neu-track" role="meter" aria-valuenow={s.level} aria-valuemin={0} aria-valuemax={100} aria-label={s.name}>
                    <span style={{ width: `${s.level}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </Section>
  );
}
