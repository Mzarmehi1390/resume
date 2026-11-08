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
      ...site.posts.map((post) => `/post.html?slug=${encodeURIComponent(post.slug)}`)
    ];
    const sitemap = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map((path) => `<url><loc>${escapeXml(`${siteUrl}${path}`)}</loc></url>`).join("")}</urlset>`;
    res.writeHead(200, {
      ...headers,
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600"
    });
    res.end(sitemap);
    return true;
  }

  if (url.pathname === "/robots.txt") {
    const robots = `User-agent: *\nAllow: /\nDisallow: /admin.html\nDisallow: /api/\nDisallow: /metrics\n\nSitemap: ${siteUrl}/sitemap.xml\n`;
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
