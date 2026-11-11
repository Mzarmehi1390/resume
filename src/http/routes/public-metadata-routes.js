/**
 * Serve crawler-facing metadata documents using the current published site data.
 */
export function handlePublicMetadataRoute(req, res, url, {
  siteUrl,
  headers,
  escapeXml,
  getSite
}) {
  if (req.method !== "GET") return false;

  if (url.pathname === "/sitemap.xml") {
    const site = getSite();
    const paths = [
      "/", "/work.html", "/about.html", "/journal.html", "/contact.html",
      "/privacy.html", "/terms.html",
      ...site.posts.map((post) => `/post.html?slug=${encodeURIComponent(post.slug)}`),
      ...new Set((site.pages || []).filter((page) => page.path.startsWith("/pages/")).map((page) => page.path))
    ];
    const alternatesFor = (path) => {
      const fa = `${siteUrl}${path}`;
      const en = `${siteUrl}${path === "/" ? "/en/" : `/en${path}`}`;
      return { fa, en };
    };
    const entries = paths.map((path) => {
      const { fa, en } = alternatesFor(path);
      const links = [fa, en]
        .map((href, index) => `<xhtml:link rel="alternate" hreflang="${index === 0 ? "fa" : "en"}" href="${escapeXml(href)}"/>`)
        .join("");
      return `<url><loc>${escapeXml(fa)}</loc>${links}</url><url><loc>${escapeXml(en)}</loc>${links}</url>`;
    }).join("");
    const sitemap = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${entries}</urlset>`;
    res.writeHead(200, {
      ...headers,
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600"
    });
    res.end(sitemap);
    return true;
  }

  if (url.pathname === "/robots.txt") {
    const robots = `User-agent: *\nAllow: /\nDisallow: /admin.html\nDisallow: /account.html\nDisallow: /api/\nDisallow: /metrics\nDisallow: /en/admin.html\nDisallow: /en/account.html\n\nSitemap: ${siteUrl}/sitemap.xml\n`;
    res.writeHead(200, {
      ...headers,
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600"
    });
    res.end(robots);
    return true;
  }

  return false;
}
