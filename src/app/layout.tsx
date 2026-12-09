import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';

import { GlassLight } from '@/components/ui/glass-light';
import { LiquidBackground } from '@/components/ui/liquid-background';
import { ScrollReveal } from '@/components/ui/scroll-reveal';
import { getContent } from '@/lib/content';
import { jsonLdGraph } from '@/lib/seo';
import { siteUrl } from '@/lib/site';

import './globals.css';

/**
 * Two self-hosted variable fonts: Vazirmatn for the Persian interface and Inter
 * for Latin text. Both are preloaded and swap, so a first paint never waits on
 * a third-party font host and Persian never falls back to a system default.
 */
const arabic = localFont({
  src: '../fonts/vazirmatn-arabic-wght-normal.woff2',
  variable: '--font-arabic',
  display: 'swap',
  weight: '100 900',
  preload: true,
  fallback: ['system-ui', 'sans-serif'],
});

const latin = localFont({
  src: '../fonts/inter-latin-wght-normal.woff2',
  variable: '--font-latin',
  display: 'swap',
  weight: '100 900',
  preload: true,
  fallback: ['system-ui', 'sans-serif'],
});

/** Runs before first paint: marks that JS is available, restores the theme. */
const bootstrapScript = `(function(){var d=document.documentElement;d.classList.add('js');try{var t=localStorage.getItem('theme');if(t==='light'){d.dataset.theme='light';}}catch(e){}})();`;

export async function generateMetadata(): Promise<Metadata> {
  const { site, profile } = await getContent('fa');
  const title = `${profile.name} — ${profile.role}`;

  return {
    metadataBase: new URL(siteUrl()),
    title: { default: title, template: `%s · ${profile.name}` },
    description: site.settings.description,
    keywords: [profile.name, profile.role, ...profile.skills],
    authors: [{ name: profile.name, url: siteUrl() }],
    creator: profile.name,
    publisher: profile.name,
    category: 'technology',
    alternates: {
      canonical: '/',
      languages: { 'fa-IR': '/', en: '/en', 'x-default': '/' },
    },
    icons: { icon: [{ url: '/icon.svg', type: 'image/svg+xml' }], apple: '/icon.svg' },
    openGraph: {
      type: 'profile',
      locale: 'fa_IR',
      alternateLocale: ['en_US'],
      url: siteUrl(),
      siteName: site.settings.siteName,
      title,
      description: site.settings.description,
    },
    twitter: { card: 'summary_large_image', title, description: site.settings.description },
    robots: {
      index: true,
      follow: true,
      googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 },
    },
    formatDetection: { email: false, address: false, telephone: false },
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'dark light',
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#06060a' },
    { media: '(prefers-color-scheme: light)', color: '#f2f4f9' },
  ],
};

export default async function RootLayout({ children }: { readonly children: React.ReactNode }) {
  const content = await getContent('fa');

  return (
    <html
      lang="fa"
      dir="rtl"
      className={`${arabic.variable} ${latin.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: bootstrapScript }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdGraph(content) }}
        />
      </head>
      <body className="relative min-h-screen bg-canvas font-sans antialiased">
        <a
          href="#main"
          className="no-print sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-black"
        >
          رفتن به محتوای اصلی
        </a>

        <LiquidBackground />
        {children}
        <ScrollReveal />
        <GlassLight />
      </body>
    </html>
  );
}
