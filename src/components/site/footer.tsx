import Link from 'next/link';
import { ArrowUp, Mail, Rss } from 'lucide-react';
import { Icon } from '@/components/ui/icon';
import { dict, href } from '@/lib/i18n';
import type { SiteContext } from '@/lib/site';
import { safeHref, toDigits } from '@/lib/utils';

export function Footer({ site }: { site: SiteContext }) {
  const t = dict(site.locale);
  const year = toDigits(new Date().getFullYear(), site.locale);
  return (
    <footer data-site-footer className="container-site mt-28 pb-8">
      <div className="neu-lg grid gap-10 p-8 sm:p-10 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <p className="text-xl font-extrabold">{site.general.siteName}</p>
          <p className="mt-3 max-w-sm text-sm leading-7 text-muted">{site.general.tagline}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            {site.global.socials.map((s) => (
              <a key={s.href + s.label} href={safeHref(s.href)} target="_blank" rel="noopener noreferrer" className="neu-btn neu-btn-icon" aria-label={s.label} title={s.label}>
                <Icon name={s.icon} size={18} />
              </a>
            ))}
            <Link href={href(site.locale, '/feed.xml')} className="neu-btn neu-btn-icon" aria-label="RSS" title="RSS">
              <Rss size={18} />
            </Link>
          </div>
        </div>
        <nav aria-label={t.footerNav}>
          <p className="mb-4 text-sm font-extrabold text-muted">{t.footerNav}</p>
          <ul className="grid gap-2.5 text-sm">
            {site.footer.map((m) => (
              <li key={m.id}>
                <Link href={href(site.locale, safeHref(m.href))} className="font-semibold hover:text-accent-ink">
                  {m.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div>
          <p className="mb-4 text-sm font-extrabold text-muted">{t.footerContact}</p>
          {site.global.email && (
            <a href={`mailto:${site.global.email}`} className="neu-chip !text-sm !text-ink" dir="ltr">
              <Mail size={15} /> {site.global.email}
            </a>
          )}
          <p className="mt-4 text-sm leading-7 text-muted">{site.profile.location}</p>
        </div>
      </div>
      <div className="mt-6 flex flex-col items-center justify-between gap-3 px-2 text-xs text-muted sm:flex-row">
        <p>
          © {year} {site.general.siteName}. {t.rights}
        </p>
        <p className="text-center">{site.general.footerNote}</p>
        <a href="#top" className="neu-btn neu-btn-sm" aria-label={t.backToTop}>
          <ArrowUp size={14} /> {t.backToTop}
        </a>
      </div>
    </footer>
  );
}
