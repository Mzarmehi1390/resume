import { Download, Mail, MapPin, Phone } from 'lucide-react';
import { PrintButton } from '@/components/site/print-button';
import { JsonLd } from '@/components/site/json-ld';
import { Timeline } from '@/components/site/sections/experience';
import { dict, skillGroupLabel } from '@/lib/i18n';
import { listExperience, listProjects, listSkills } from '@/lib/repo/portfolio';
import { getSite, pageMeta } from '@/lib/site';
import { breadcrumbNode, graph, personId, personNode, webPageNode } from '@/lib/seo';
import type { Locale } from '@/lib/types';
import { SKILL_GROUPS } from '@/lib/types';

type P = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: P) {
  const { locale } = await params;
  const site = getSite(locale);
  const skills = listSkills();
  return pageMeta(locale, '/resume', {
    title: dict(locale).resumeTitle,
    description: site.profile.headline || site.general.description,
    keywords: [site.profile.name, site.profile.role, ...skills.map((s) => s.name)].filter(Boolean).slice(0, 24),
  });
}

export default async function Resume({ params }: P) {
  const { locale } = await params;
  const site = getSite(locale);
  const t = dict(locale);
  const exp = listExperience(locale);
  const skills = listSkills();
  const projects = listProjects(locale, true).filter((p) => p.featured);
  const jsonLd = graph(
    breadcrumbNode(locale, [{ name: site.general.siteName, path: '/' }, { name: t.resumeTitle, path: '/resume' }]),
    webPageNode(site, {
      path: '/resume',
      name: `${site.profile.name} — ${t.resumeTitle}`,
      description: site.profile.headline || site.profile.bio,
      type: 'ProfilePage',
      hasBreadcrumb: true,
      mainEntity: personId(),
    }),
    personNode(site, skills.map((s) => s.name)),
  );
  return (
    <div className="container-site max-w-5xl pt-12">
      <JsonLd data={jsonLd} />
      <div className="no-print mb-8 flex flex-wrap justify-end gap-3">
        {site.resumeUrl && (
          <a href={site.resumeUrl} download className="neu-btn">
            <Download size={16} /> {t.downloadCv}
          </a>
        )}
        <PrintButton label={t.printCv} />
      </div>
      <div className="neu-lg p-6 sm:p-12">
        <header className="flex flex-wrap items-center gap-6">
          <span className="neu-icon h-24 w-24 overflow-hidden rounded-[2rem] text-3xl font-black">
            {site.avatarUrl ? <img src={site.avatarUrl} alt="" width={256} height={256} fetchPriority="high" decoding="async" className="h-full w-full object-cover" /> : site.profile.name.slice(0, 1)}
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="text-3xl sm:text-4xl">{site.profile.name}</h1>
            <p className="text-gradient mt-1 text-lg font-extrabold">{site.profile.role}</p>
            <div className="mt-3 flex flex-wrap gap-2 text-sm">
              {site.profile.location && <span className="neu-chip-inset"><MapPin size={13} /> {site.profile.location}</span>}
              {site.global.email && <span className="neu-chip-inset" dir="ltr"><Mail size={13} /> {site.global.email}</span>}
              {site.global.phone && <span className="neu-chip-inset" dir="ltr"><Phone size={13} /> {site.global.phone}</span>}
            </div>
          </div>
        </header>
        <p className="mt-8 leading-8 text-muted">{site.profile.bio}</p>
        <div className="mt-12 grid gap-10 lg:grid-cols-[1.6fr_1fr]">
          <section>
            <h2 className="mb-6 text-xl">{t.work}</h2>
            <Timeline items={exp.filter((e) => e.kind === 'work')} locale={locale} />
            {exp.some((e) => e.kind === 'education') && (
              <>
                <h2 className="mb-6 mt-10 text-xl">{t.education}</h2>
                <Timeline items={exp.filter((e) => e.kind === 'education')} locale={locale} />
              </>
            )}
          </section>
          <aside className="grid content-start gap-8">
            <section>
              <h2 className="mb-5 text-xl">{t.skillsEyebrow}</h2>
              {SKILL_GROUPS.map((g) => {
                const items = skills.filter((s) => s.group_key === g);
                if (!items.length) return null;
                return (
                  <div key={g} className="mb-5">
                    <h3 className="mb-2 text-sm font-extrabold text-muted">{skillGroupLabel[locale][g]}</h3>
                    <div className="flex flex-wrap gap-2">
                      {items.map((s) => <span key={s.id} className="neu-chip" dir="ltr">{s.name}</span>)}
                    </div>
                  </div>
                );
              })}
            </section>
            {projects.length > 0 && (
              <section>
                <h2 className="mb-5 text-xl">{t.projectsTitle}</h2>
                <ul className="grid gap-4">
                  {projects.map((p) => (
                    <li key={p.id} className="neu-inset rounded-2xl p-4">
                      <p className="font-extrabold">{p.title}</p>
                      <p className="mt-1 text-sm leading-6 text-muted">{p.summary}</p>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
