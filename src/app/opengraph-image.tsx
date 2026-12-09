import { ImageResponse } from 'next/og';

import { getContent } from '@/lib/content';
import { siteUrl } from '@/lib/site';

/**
 * Social card, generated at build time from the same content as the page.
 * Only solid fills are used: the image renderer supports a narrow subset of CSS,
 * and a card that builds is worth more than one that is "nicer".
 */
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'Portfolio';

export default async function OpengraphImage() {
  // Latin content only: the image renderer cannot shape Arabic script, and a
  // social card must build. The page itself is fully bilingual.
  const { profile, site } = await getContent('en');

  return new ImageResponse(
    (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          position: 'relative',
          width: '100%',
          height: '100%',
          padding: 72,
          backgroundColor: '#06060a',
          color: '#f5f6f8',
          fontSize: 30,
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: -220,
            left: -160,
            width: 620,
            height: 620,
            borderRadius: 310,
            backgroundColor: 'rgba(138,212,255,0.16)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: -260,
            right: -140,
            width: 660,
            height: 660,
            borderRadius: 330,
            backgroundColor: 'rgba(182,168,255,0.14)',
          }}
        />

        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 78,
              height: 78,
              borderRadius: 999,
              border: '1px solid rgba(255,255,255,0.24)',
              backgroundColor: 'rgba(138,212,255,0.2)',
              fontSize: 28,
              fontWeight: 600,
            }}
          >
            {profile.name.slice(0, 2)}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ fontSize: 24, color: '#8ad4ff' }}>{profile.role}</div>
            <div style={{ fontSize: 24, color: '#a4a8b4' }}>{profile.location}</div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 70, fontWeight: 600, lineHeight: 1.1 }}>{profile.name}</div>
          <div style={{ marginTop: 14, fontSize: 34, color: '#8ad4ff' }}>{site.settings.tagline}</div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderTop: '1px solid rgba(255,255,255,0.14)',
            paddingTop: 28,
            fontSize: 22,
            color: '#a4a8b4',
          }}
        >
          <div style={{ display: 'flex' }}>{profile.skills.slice(0, 4).join(' · ')}</div>
          <div style={{ display: 'flex' }}>{siteUrl().replace(/^https?:\/\//, '')}</div>
        </div>
      </div>
    ),
    { ...size },
  );
}
