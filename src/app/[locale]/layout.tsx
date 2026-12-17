import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import '../globals.css';
import { inter, vazirmatn } from '@/lib/fonts';
import { dict, dir, href, isLocale } from '@/lib/i18n';
import { getSite, pageMeta } from '@/lib/site';
import { ThemeScript } from '@/components/ui/theme-script';
import { Header } from '@/components/site/header';
import { Footer } from '@/components/site/footer';
import { safeHref, siteUrl } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#e4e9f2' },
    { media: '(prefers-color-scheme: dark)', color: '#232731' },
  ],
  width: 'device-width',
  initialScale: 1,
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const site = getSite(locale);
  return {
    metadataBase: new URL(siteUrl()),
    applicationName: site.general.siteName,
    authors: [{ name: site.profile.name, url: siteUrl() }],
    creator: site.profile.name,
    publisher: site.profile.name,
    icons: {
      icon: [
        { url: '/icon.svg', type: 'image/svg+xml', sizes: 'any' },
        { url: '/icon-192.png', type: 'image/png', sizes: '192x192' },
        { url: '/icon-512.png', type: 'image/png', sizes: '512x512' },
      ],
      apple: '/icon-192.png',
    },
    manifest: '/manifest.webmanifest',
    ...pageMeta(locale, '/'),
  };
}

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const site = getSite(locale);
  const t = dict(locale);
  const path = (await headers()).get('x-pathname') || (locale === 'en' ? '/en' : '/');
  return (
    <html
      lang={locale}
      dir={dir(locale)}
      data-accent={site.global.accent}
      data-default-theme={site.global.defaultTheme}
      suppressHydrationWarning
      className={`${inter.variable} ${vazirmatn.variable}`}
      style={{ ['--font-sans' as string]: locale === 'fa' ? 'var(--font-vazir), var(--font-inter)' : 'var(--font-inter), var(--font-vazir)' }}
    >
      <head>
        <ThemeScript fallback={site.global.defaultTheme} />
      </head>
      <body id="top" data-analytics={site.global.analytics ? '1' : '0'}>
        <a href="#main" className="neu-btn sr-only fixed start-4 top-4 z-[100] focus:not-sr-only">
          {t.skip}
        </a>
        <Header
          locale={locale}
          path={path}
          siteName={site.general.siteName}
          role={site.profile.role}
          avatarUrl={site.avatarUrl}
          items={site.header.map((m) => ({ label: m.label, href: href(locale, safeHref(m.href)), newTab: !!m.new_tab }))}
          homeHref={href(locale, '/')}
          searchHref={href(locale, '/search')}
          contactHref={href(locale, '/#contact')}
          labels={{
            menu: t.menu,
            close: t.closeMenu,
            language: t.language,
            light: t.themeLight,
            dark: t.themeDark,
            cta: t.hireMe,
            search: t.searchTitle,
          }}
        />
        <main id="main">{children}</main>
        <Footer site={site} />
        <script src="/site.js" defer />
      </body>
    </html>
  );
}
