/** Canonical origin. Set `NEXT_PUBLIC_SITE_URL` when the domain differs. */
export function siteUrl(): string {
  return (
    process.env.NEXT_PUBLIC_SITE_URL ?? 'https://portfolio-liquid-glass-34i8.freemilk.app'
  ).replace(/\/$/, '');
}

export function absoluteUrl(path = '/'): string {
  return `${siteUrl()}${path.startsWith('/') ? path : `/${path}`}`;
}

export const twitterHandle = '@aria_naderi';
