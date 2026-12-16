import { ImageResponse } from 'next/og';
import { getGeneral, getProfile } from '@/lib/repo/settings';
import { siteUrl } from '@/lib/utils';

export const dynamic = 'force-dynamic';

/**
 * Default social card. It uses the English settings and Latin text only, so the
 * built-in font renders it without loading any custom font file.
 */
export async function GET() {
  const general = getGeneral('en');
  const profile = getProfile('en');
  const title = general.siteName || 'Portfolio';
  const role = profile.role || general.tagline || '';
  const host = siteUrl().replace(/^https?:\/\//i, '');
  const initials = title.split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || 'P';
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '72px',
          backgroundColor: '#e4e9f2',
          backgroundImage: 'linear-gradient(135deg, #e4e9f2 0%, #cfd7e6 100%)',
          color: '#1f2430',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '28px' }}>
          <div
            style={{
              width: '96px',
              height: '96px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '28px',
              backgroundImage: 'linear-gradient(135deg, #4f5fef 0%, #8068ff 100%)',
              color: '#ffffff',
              fontSize: 40,
              fontWeight: 700,
            }}
          >
            {initials}
          </div>
          <div style={{ fontSize: 30, color: '#4b5368' }}>{host}</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.15 }}>{title}</div>
          <div style={{ marginTop: '18px', fontSize: 36, color: '#4b5368' }}>{role || host}</div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: { 'Cache-Control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400' },
    },
  );
}
