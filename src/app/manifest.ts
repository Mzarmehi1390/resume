import type { MetadataRoute } from 'next';
import { getGeneral } from '@/lib/repo/settings';

export const dynamic = 'force-dynamic';

export default function manifest(): MetadataRoute.Manifest {
  const g = getGeneral('fa');
  return {
    name: g.siteName,
    short_name: g.siteName,
    description: g.description,
    lang: 'fa',
    dir: 'rtl',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#e4e9f2',
    theme_color: '#e4e9f2',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
    categories: ['portfolio', 'personal'],
  };
}
