import type { MetadataRoute } from 'next';

import { getContent } from '@/lib/content';

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const { site, profile } = await getContent('fa');

  return {
    name: `${profile.name} — ${profile.role}`,
    short_name: site.settings.siteName.slice(0, 12),
    description: site.settings.description,
    start_url: '/',
    display: 'standalone',
    background_color: '#06060a',
    theme_color: '#06060a',
    lang: 'fa',
    dir: 'rtl',
    categories: ['portfolio', 'design', 'technology'],
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
  };
}
