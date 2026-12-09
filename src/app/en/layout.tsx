import type { Metadata } from 'next';

import { getContent } from '@/lib/content';
import { siteUrl } from '@/lib/site';

/**
 * The English tree. `lang` and `dir` live here rather than on <html>, which is
 * valid HTML, needs no client JavaScript, and keeps one root layout.
 */
export async function generateMetadata(): Promise<Metadata> {
  const { site, profile } = await getContent('en');
  const title = `${profile.name} — ${profile.role}`;

  return {
    title: { default: title, template: `%s · ${profile.name}` },
    description: site.settings.description,
    alternates: {
      canonical: '/en',
      languages: { 'fa-IR': '/', en: '/en', 'x-default': '/' },
    },
    openGraph: {
      type: 'profile',
      locale: 'en_US',
      alternateLocale: ['fa_IR'],
      url: `${siteUrl()}/en`,
      siteName: site.settings.siteName,
      title,
      description: site.settings.description,
    },
  };
}

export default function EnglishLayout({ children }: { readonly children: React.ReactNode }) {
  return (
    <div lang="en" dir="ltr" className="font-latin">
      {children}
    </div>
  );
}
