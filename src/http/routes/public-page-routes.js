import {
  LOCALE_META,
  createTranslator,
  localePath,
  parseLocalePrefix,
  resolveLocale
} from "../../i18n/messages.js";
import { localizeProfile, localizeSite } from "../../application/content-localization.js";
import {
  renderFooter,
  renderHomeMain,
  renderLegalContent,
  renderNav,
  renderPageContent
} from "../../views/render.js";
import { encodeBody, etagFor, isNotModified } from "../content-encoding.js";
import { renderPageDocument } from "../../views/block-renderers.js";

const PAGE_FILES = Object.freeze({
  "/": { file: "index.html", key: "home" },
  "/index.html": { file: "index.html", key: "home" },
  "/work.html": { file: "work.html", key: "work" },
  "/about.html": { file: "about.html", key: "about" },
  "/journal.html": { file: "journal.html", key: "journal" },
  "/contact.html": { file: "contact.html", key: "contact" },
  "/post.html": { file: "post.html", key: "post" },
  "/search.html": { file: "search.html", key: "search" },
  "/privacy.html": { file: "privacy.html", key: "privacy" },
  "/terms.html": { file: "terms.html", key: "terms" }
});

const STATIC_TITLES = Object.freeze({
  privacy: { fa: "حریم خصوصی", en: "Privacy policy" },
  terms: { fa: "شرایط استفاده", en: "Terms of service" }
});

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function pageTitleFor(key, { site, profile, post, locale, t }) {
  if (key === "home") return `${site.settings.siteName} — ${profile.role}`;
  if (key === "post") return `${post?.title || t("page.post.title")} — ${profile.name}`;
  if (STATIC_TITLES[key]) return `${STATIC_TITLES[key][locale] || STATIC_TITLES[key].fa} — ${site.settings.siteName}`;
  const titles = { work: "page.work.title", about: "page.about.title", journal: "page.journal.title", contact: "page.contact.title", search: "page.search.title" };
  return `${t(titles[key] || "page.contact.title")} — ${profile.name}`;
}

function injectHead(html, { title, description, canonical, alternate, headLinks }) {
  let output = html;
  output = output.replace(/<html[^>]*>/i, `<html lang="${headLinks.lang}" dir="${headLinks.dir}">`);
  output = output.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title)}</title>`);
  if (/<meta\s+name="description"[^>]*>/i.test(output)) {
    output = output.replace(/<meta\s+name="description"[^>]*>/i, `<meta name="description" content="${escapeHtml(description)}" />`);
  } else {
    output = output.replace("</head>", `  <meta name="description" content="${escapeHtml(description)}" />\n  </head>`);
  }
  const canonicalTag = `<link rel="canonical" href="${escapeHtml(canonical)}" />`;
  if (/<link\s+rel="canonical"[^>]*>/i.test(output)) {
    output = output.replace(/<link\s+rel="canonical"[^>]*>/i, canonicalTag);
  } else {
    output = output.replace("</head>", `  ${canonicalTag}\n  </head>`);
  }
  const socialMeta = [
    `<meta property="og:url" content="${escapeHtml(canonical)}" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:locale" content="${headLinks.ogLocale}" />`,
    `<meta property="og:locale:alternate" content="${headLinks.alternateOgLocale}" />`,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`
  ].join("\n    ");
  if (/<meta\s+property="og:url"[^>]*>/i.test(output)) {
    output = output.replace(/<meta\s+property="og:url"[^>]*>/i, socialMeta);
  } else {
    output = output.replace("</head>", `    ${socialMeta}\n  </head>`);
  }
  const alternateEntries = Object.entries(alternate).filter(([, href]) => typeof href === "string" && href);
  const defaultAlternate = alternate.fa || alternate.en || canonical;
  const alternates = [
    ...alternateEntries.map(([language, href]) => `<link rel="alternate" hreflang="${language}" href="${escapeHtml(href)}" />`),
    `<link rel="alternate" hreflang="x-default" href="${escapeHtml(defaultAlternate)}" />`
  ].join("\n    ");
  output = output.replace("</head>", `    ${alternates}\n  </head>`);
  return output;
}

const PAGE_KICKERS = Object.freeze({
  work: { fa: "WORK / ۰۱", en: "WORK / 01" },
  about: { fa: "ABOUT / ۰۲", en: "ABOUT / 02" },
  journal: { fa: "JOURNAL / ۰۳", en: "JOURNAL / 03" },
  post: { fa: "JOURNAL / ۰۴", en: "JOURNAL / 04" },
  contact: { fa: "CONTACT / ۰۵", en: "CONTACT / 05" },
  search: { fa: "SEARCH / ۰۶", en: "SEARCH / 06" }
});

/**
 * Replace the empty markup shells with server-rendered content.
 * Navigation, menu controls, footer, legal pages, and every public page body are
 * produced here; the browser only needs to bind interactions.
 */
function applyServerRendering(html, {
  page,
  pageDocument,
  nonce,
  locale,
  t,
  url,
  post,
  localizedSite,
  localizedProfile,
  currentPath
}) {
  const interactive = !["privacy", "terms"].includes(page.key);
  const navigation = localizedSite.navigation || [];
  const navHtml = renderNav(navigation, currentPath, locale);
  let output = html;

  output = output.replace(
    /<nav class="desktop-nav"[^>]*>[\s\S]*?<\/nav>/i,
    `<nav class="desktop-nav" aria-label="Site navigation">${navHtml}</nav>`
  );

  if (interactive && !output.includes('id="menu-toggle"')) {
    output = output.replace(
      "</header>",
      `<button class="icon-button menu-button" id="menu-toggle" aria-label="${escapeHtml(t("menu.open"))}" aria-expanded="false" aria-controls="mobile-nav">☰</button></header>`
    );
  }
  if (interactive && !output.includes('id="mobile-nav"')) {
    output = output.replace(
      "</header>",
      `</header><nav class="mobile-nav glass" id="mobile-nav" aria-label="Mobile navigation" hidden>${navHtml}</nav>`
    );
  }

  const mainId = page.key === "home" ? "top" : "main-content";
  if (!output.includes('class="skip-link"')) {
    output = output.replace(
      /<body[^>]*>/i,
      (match) => `${match}<a class="skip-link" href="#${mainId}" data-i18n="skip">${escapeHtml(t("skip"))}</a>`
    );
  }

  if (pageDocument) {
    const content = renderPageDocument(pageDocument, { profile: localizedProfile, site: localizedSite, locale, nonce });
    const heading = escapeHtml(pageDocument.title);
    const mainId = page.key === "home" ? "top" : "main-content";
    output = output.replace(
      /<main[^>]*>[\s\S]*?<\/main>/i,
      '<main id="' + mainId + '" tabindex="-1"><section class="page-hero"><h1 id="page-title">' + heading + '</h1></section><div class="page-composition">' + content + '</div></main>'
    );
  } else if (page.key === "home") {
    const content = renderHomeMain({ profile: localizedProfile, site: localizedSite, t, locale });
    output = output.replace(/<main[^>]*>[\s\S]*?<\/main>/i, `<main id="top" tabindex="-1">${content}</main>`);
  } else if (page.key === "privacy" || page.key === "terms") {
    const legal = renderLegalContent({ kind: page.key, locale });
    if (legal) {
      output = output.replace(/<main[^>]*>[\s\S]*?<\/main>/i, `<main id="main-content" tabindex="-1">${legal}</main>`);
    }
  } else {
    const content = renderPageContent({
      page: page.key,
      site: localizedSite,
      profile: localizedProfile,
      post,
      t,
      locale,
      pageNumber: Math.max(1, Number(url.searchParams?.get?.("page") || 1) || 1),
      query: url.searchParams?.get?.("q") || ""
    });
    const kicker = PAGE_KICKERS[page.key]?.[locale] || "";
    const heading = page.key === "post" ? (post?.title || t("page.post.title")) : t(`page.${page.key}.title`);
    output = output.replace(
      /<main[^>]*>[\s\S]*?<\/main>/i,
      `<main id="main-content" tabindex="-1"><section class="page-hero"><span class="kicker">${escapeHtml(kicker)}</span><h1 id="page-title">${escapeHtml(heading)}</h1></section><section class="page-content" id="page-content">${content}</section></main>`
    );
  }

  output = output.replace(/<footer[\s\S]*?<\/footer>/i, renderFooter({ profile: localizedProfile, t, locale }));
  return output;
}

/**
 * Server-render crawler-facing metadata for public HTML pages.
 *
 * The HTML shell is still enhanced by the client, but titles, descriptions,
 * canonical URLs, social metadata, and hreflang links are correct for crawlers
 * and for link previews without executing JavaScript.
 */
export async function handlePublicPageRoute(req, res, url, {
  publicDir,
  readFile,
  siteUrl,
  getSite,
  getProfile,
  getDraftSite = getSite,
  getDraftProfile = getProfile,
  authorize = () => false,
  headers,
  log = () => {}
}) {
  if (!["GET", "HEAD"].includes(req.method)) return false;
  const prefixed = parseLocalePrefix(url.pathname);
  const customPath = prefixed.pathname.startsWith("/pages/") && /^[a-z0-9-]{1,64}$/.test(prefixed.pathname.slice(7));
  const page = PAGE_FILES[prefixed.pathname] || (customPath ? { file: "index.html", key: "custom" } : null);
  if (!page) return false;

  const preview = url.searchParams.get("preview") === "1";
  if (preview && !authorize(req, "content:read")) {
    res.writeHead(403, { ...headers, "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" });
    res.end(req.method === "HEAD" ? undefined : "Forbidden");
    return true;
  }
  const locale = resolveLocale(prefixed.locale, url.searchParams.get("lang"));
  const responseHeaders = preview ? { ...headers } : headers;
  if (preview) {
    delete responseHeaders["X-Frame-Options"];
    res.removeHeader?.("X-Frame-Options");
    if (typeof responseHeaders["Content-Security-Policy"] === "string") {
      responseHeaders["Content-Security-Policy"] = responseHeaders["Content-Security-Policy"]
        .replace(/frame-ancestors\s+[^;]+/i, "frame-ancestors 'self'");
    }
  }
  const meta = LOCALE_META[locale];
  const t = createTranslator(locale);
  const site = preview ? getDraftSite() : getSite();
  const profile = preview ? getDraftProfile() : getProfile();
  const contentPath = prefixed.pathname === "/index.html" ? "/" : prefixed.pathname;
  const pageDocument = (site.pages || []).find((item) => item.path === contentPath && item.locale === locale);\n  const pageLocales = new Set((site.pages || []).filter((item) => item.path === contentPath).map((item) => item.locale));
  if (page.key === "custom" && !pageDocument) return false;

  // Localized content is used only for metadata here; the client renders the
  // same localized content from /api/site?lang=.
  const localizedSite = localizeSite(site, locale);
  const localizedProfile = localizeProfile(profile, locale);
  const slug = url.pathname.endsWith("/post.html") ? url.searchParams.get("slug") : null;
  const post = slug ? (localizedSite.posts || []).find((item) => item.slug === slug) : null;

  if (page.key === "post" && !post) {
    let notFoundHtml = "<!doctype html><html lang=\"en\"><title>Not found</title><h1>Not found</h1></html>";
    try {
      notFoundHtml = await readFile(`${publicDir}/404.html`, "utf8");
    } catch {
      // Keep a minimal noindex response available if the custom 404 page is missing.
    }
    res.writeHead(404, {
      ...headers,
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow"
    });
    res.end(req.method === "HEAD" ? undefined : notFoundHtml);
    return true;
  }

  const basePath = prefixed.pathname === "/index.html" ? "/" : prefixed.pathname;
  const canonicalPath = localePath(basePath, locale);
  // Only the article slug is part of a canonical URL. Search, pagination,
  // tracking, and other query parameters must not create duplicate indexable URLs.
  const suffix = page.key === "post" && slug ? `?slug=${encodeURIComponent(slug)}` : "";
  const canonical = `${siteUrl}${canonicalPath}${suffix}`;
  const faCanonical = `${siteUrl}${basePath}${suffix}`;
  const enCanonical = `${siteUrl}${localePath(basePath, "en")}${suffix}`;
  const title = pageDocument?.title || pageTitleFor(page.key, { site: localizedSite, profile: localizedProfile, post, locale, t });
  const description = pageDocument?.description || post?.excerpt || localizedSite.settings.description;

  let html;
  try {
    html = await readFile(`${publicDir}/${page.file}`, "utf8");
  } catch (error) {
    log("error", "page.render_read_failed", { file: page.file, error: error.message });
    return false;
  }

  const switchLocale = locale === "en" ? "fa" : "en";
  const switchPath = localePath(basePath, switchLocale);
  const switchHref = `${switchPath}${page.key === "post" && slug ? `?slug=${encodeURIComponent(slug)}` : ""}`;
  let output = injectHead(html, {
    title,
    description,
    canonical,
    alternate: pageDocument
      ? { fa: pageLocales.has("fa") ? faCanonical : null, en: pageLocales.has("en") ? enCanonical : null }
      : { fa: faCanonical, en: enCanonical },
    headLinks: {
      lang: meta.htmlLang,
      dir: meta.dir,
      ogLocale: meta.ogLocale,
      alternateOgLocale: LOCALE_META[switchLocale].ogLocale
    }
  });
  if (!pageDocument || pageLocales.has(switchLocale)) {
  output = output.replace("</header>", `  <a class="icon-button lang-switch" href="${escapeHtml(switchHref)}" hreflang="${switchLocale}" aria-label="${escapeHtml(t("lang.switch"))}">${LOCALE_META[switchLocale].short}</a>\n    </header>`);
  }

  output = applyServerRendering(output, {
    page,
    pageDocument,
    nonce: (headers["Content-Security-Policy"] || "").match(/nonce-([A-Za-z0-9_-]+)/)?.[1] || "",
    locale,
    t,
    url,
    post,
    localizedSite,
    localizedProfile,
    currentPath: prefixed.pathname
  });

  const lightTheme = localizedSite.settings.defaultTheme === "light";
  output = output.replace(/<body([^>]*)>/i, (match, attributes) => {
    const hasClass = /\bclass\s*=/i.test(attributes);
    const classAttribute = lightTheme && !hasClass ? ' class="light"' : "";
    return `<body${attributes} data-locale="${locale}"${classAttribute}>`;
  });
  if (!output.includes('href="/theme.css"')) {
    output = output.replace("</head>", '  <link rel="stylesheet" href="/theme.css" />\n  </head>');
  }
  if (preview) output = output.replace('href="/theme.css"', 'href="/theme.css?preview=1"');

  if (preview) {
    output = output.replace(/\s*<link\s+rel="canonical"[^>]*>/gi, "");
    output = output.replace(/\s*<link\s+rel="alternate"\s+hreflang="[^"]+"[^>]*>/gi, "");
    output = output.replace("</head>", `  <meta name="robots" content="noindex,nofollow,noarchive" />\n  </head>`);
  }
  const etag = preview ? null : etagFor(output);
  const vary = "Accept-Encoding, Accept-Language, Cookie";
  if (!preview && isNotModified(req, etag)) {
    res.writeHead(304, { ...headers, "ETag": etag, "Cache-Control": "no-cache", "Vary": vary });
    res.end();
    return true;
  }
  const encoded = encodeBody(req, output, "text/html; charset=utf-8");
  res.writeHead(200, {
    ...responseHeaders,
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": preview ? "no-store" : "no-cache",
    ...(preview ? { "X-Robots-Tag": "noindex, nofollow, noarchive" } : { "ETag": etag }),
    "Vary": vary,
    ...(encoded.encoding ? { "Content-Encoding": encoded.encoding } : {})
  });
  res.end(req.method === "HEAD" ? undefined : encoded.body);
  return true;
}
