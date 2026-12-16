import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/utils';

// Rendered per request so the sitemap URL always follows the configured origin.
export const dynamic = 'force-dynamic';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/api', '/search', '/en/search'] }],
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
