import { NextResponse, type NextRequest } from 'next/server';

const PASSTHROUGH = /^\/(admin|api|uploads|_next)(\/|$)|^\/(sitemap\.xml|robots\.txt|manifest\.webmanifest|site\.js|icon\.svg|icon-(?:maskable-)?(?:192|512)\.png|favicon\.ico|opengraph-image)/;

/**
 * Persian is served at the root and English under /en. Internally every
 * public route lives under app/[locale], so root paths are rewritten to /fa.
 */
export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (PASSTHROUGH.test(pathname)) {
    if (pathname.startsWith('/admin') && !pathname.startsWith('/admin/login') && !pathname.startsWith('/admin/setup')) {
      if (!req.cookies.get('sid')) {
        const url = req.nextUrl.clone();
        url.pathname = '/admin/login';
        url.search = pathname === '/admin' ? '' : `?next=${encodeURIComponent(pathname + search)}`;
        return NextResponse.redirect(url);
      }
    }
    return NextResponse.next();
  }
  if (pathname === '/fa' || pathname.startsWith('/fa/')) {
    const url = req.nextUrl.clone();
    url.pathname = pathname.slice(3) || '/';
    return NextResponse.redirect(url, 308);
  }
  // Expose the public pathname to server components (used by the header language link).
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set('x-pathname', pathname);
  if (pathname === '/en' || pathname.startsWith('/en/')) return NextResponse.next({ request: { headers: requestHeaders } });
  const url = req.nextUrl.clone();
  url.pathname = `/fa${pathname === '/' ? '' : pathname}`;
  return NextResponse.rewrite(url, { request: { headers: requestHeaders } });
}

export const config = {
  matcher: ['/((?!_next/static|_next/image).*)'],
};
