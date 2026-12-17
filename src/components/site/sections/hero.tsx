import Link from 'next/link';
import { Download, MapPin, Sparkles } from 'lucide-react';
import { Icon } from '@/components/ui/icon';
import { Arrow } from '../cards';
import { dict, href } from '@/lib/i18n';
import type { SiteContext } from '@/lib/site';
import type { Skill } from '@/lib/types';
import { safeHref } from '@/lib/utils';

export function Hero({ site, skills }: { site: SiteContext; skills: Skill[] }) {
  const { profile, global, locale } = site;
  const t = dict(locale);
  const initials = profile.name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('');
  const orbit = skills.slice(0, 4);
  return (
    <section className="container-site relative pt-10 sm:pt-16">
      <div className="grid items-center gap-14 lg:grid-cols-[1.15fr_1fr]">
        <div className="reveal">
          {global.showAvailability && profile.availability && (
            <span className="neu-chip !py-2 !text-[13px] !text-ink">
              <span className="pulse-dot h-2.5 w-2.5 rounded-full bg-success" aria-hidden />
              {profile.availability}
            </span>
          )}
          <p className="mt-8 text-lg font-bold text-muted">{t.hello}</p>
          <h1 className="mt-2 text-4xl leading-[1.25] sm:text-6xl sm:leading-[1.2]">{profile.name}</h1>
          <p className="text-gradient mt-3 text-xl font-extrabold sm:text-2xl">{profile.role}</p>
          <p className="mt-6 max-w-xl text-lg leading-9 text-muted">{profile.headline}</p>

          <div className="mt-9 flex flex-wrap items-center gap-4">
            <Link href={href(locale, '/#contact')} className="neu-btn-primary !px-7 !py-3.5 !text-[15px]">
              <Sparkles size={17} /> {t.hireMe}
            </Link>
            <Link href={href(locale, '/projects')} className="neu-btn !px-7 !py-3.5 !text-[15px]">
              {t.viewWork} <Arrow locale={locale} size={17} />
            </Link>
            {site.resumeUrl && (
              <a href={site.resumeUrl} download className="neu-btn neu-btn-icon" aria-label={t.downloadCv} title={t.downloadCv}>
                <Download size={18} />
              </a>
            )}
          </div>

          <div className="mt-10 flex flex-wrap items-center gap-3">
            {global.socials.map((s) => (
              <a key={s.href + s.label} href={safeHref(s.href)} target="_blank" rel="noopener noreferrer" className="neu-btn neu-btn-icon" aria-label={s.label} title={s.label}>
                <Icon name={s.icon} size={18} />
              </a>
            ))}
            {profile.location && (
              <span className="ms-2 inline-flex items-center gap-1.5 text-sm font-semibold text-muted">
                <MapPin size={15} /> {profile.location}
              </span>
            )}
          </div>
        </div>

        <div className="reveal relative mx-auto aspect-square w-full max-w-[26rem]" aria-hidden>
          <div className="absolute inset-0 rounded-full neu-lg" />
          <div className="absolute inset-[9%] rounded-full neu-inset" />
          <div className="absolute inset-[4%] overflow-hidden rounded-full">
            <div className="absolute inset-0 animate-spin-slow rounded-full border-2 border-dashed border-subtle/30" />
          </div>
          <div className="absolute inset-[17%] grid place-items-center overflow-hidden rounded-full neu-convex">
            {site.avatarUrl ? (
              <img src={site.avatarUrl} alt="" width={416} height={416} fetchPriority="high" decoding="async" className="h-full w-full object-cover" />
            ) : (
              <span className="text-gradient text-7xl font-black sm:text-8xl">{initials}</span>
            )}
          </div>
          {orbit.map((s, i) => {
            const pos = ['top-[6%] start-0 sm:start-[-2%]', 'top-[18%] end-0 sm:end-[-6%]', 'bottom-[14%] start-0 sm:start-[-6%]', 'bottom-[4%] end-[4%]'][i];
            return (
              <span key={s.id} className={`neu-chip animate-float absolute ${pos} !px-4 !py-2 !text-[13px] !text-ink`} style={{ animationDelay: `${i * 1.3}s` }} dir="ltr">
                <span className="h-2 w-2 rounded-full bg-accent" /> {s.name}
              </span>
            );
          })}
        </div>
      </div>

      {profile.stats.length > 0 && (
        <dl className="reveal mt-16 grid gap-5 sm:grid-cols-3">
          {profile.stats.map((s) => (
            <div key={s.label} className="neu flex items-center gap-5 px-6 py-5">
              <dt className="order-2 text-sm font-bold leading-6 text-muted">{s.label}</dt>
              <dd className="order-1 text-gradient text-4xl font-black">{s.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
