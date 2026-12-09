import Link from 'next/link';

import type { HeaderLink } from '@/components/layout/header';
import { Icon } from '@/components/ui/icon';
import type { Translate } from '@/lib/i18n';
import type { ProfileContent, SiteContent } from '@/types/content';
import { currentYear } from '@/lib/utils';

interface FooterProps {
  readonly profile: ProfileContent;
  readonly site: SiteContent;
  readonly navigation: readonly HeaderLink[];
  readonly t: Translate;
  readonly contactHref: string;
}

export function Footer({ profile, site, navigation, t, contactHref }: FooterProps) {
  return (
    <footer className="relative mt-8 px-6 pb-10">
      <div className="mx-auto w-full max-w-content">
        <div className="divider mb-10" />

        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr]">
          <div className="max-w-sm">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-full border border-[var(--glass-border)] bg-[linear-gradient(140deg,rgba(138,212,255,0.32),rgba(182,168,255,0.24))] text-[0.6875rem] font-semibold text-ink">
                {profile.name.slice(0, 2)}
              </span>
              <span className="text-sm font-medium text-ink">{site.settings.siteName}</span>
            </Link>
            <p className="mt-4 text-sm leading-relaxed text-muted">{site.settings.description}</p>
            <p className="mt-4 inline-flex items-center gap-2 text-xs text-faint">
              <Icon name="map-pin" className="h-3.5 w-3.5" />
              {profile.location}
            </p>
          </div>

          <nav aria-label={t('sections')}>
            <h3 className="eyebrow">{t('sections')}</h3>
            <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 sm:grid-cols-1">
              {navigation.map((link) => (
                <li key={`${link.label}-${link.href}`}>
                  <Link href={link.href} className="text-sm text-muted transition-colors hover:text-ink">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <h3 className="eyebrow">{t('elsewhere')}</h3>
            <ul className="mt-4 space-y-2.5">
              {profile.socials.map((social) => (
                <li key={social.label}>
                  <a
                    href={social.href}
                    target={social.href.startsWith('http') ? '_blank' : undefined}
                    rel={social.href.startsWith('http') ? 'noreferrer noopener' : undefined}
                    className="group inline-flex items-center gap-2 text-sm text-muted transition-colors hover:text-ink"
                  >
                    <Icon name={social.icon ?? 'globe'} className="h-3.5 w-3.5 opacity-70" />
                    <span>{social.label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-line pt-6 sm:flex-row sm:items-center">
          <p className="text-xs text-faint">
            © {currentYear()} {site.settings.siteName} — {t('rights')}
          </p>
          <div className="flex items-center gap-5">
            <Link href={contactHref} className="text-xs font-medium text-muted hover:text-ink">
              {t('contactLabel')}
            </Link>
            <span aria-hidden className="h-3 w-px bg-line" />
            <Link href="#home" className="text-xs font-medium text-muted hover:text-ink">
              {t('backToTop')}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
