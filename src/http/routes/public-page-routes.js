import {
  LOCALE_META,
  createTranslator,
  localePath,
  parseLocalePrefix,
  resolveLocale
} from "../../i18n/messages.js";
import { localizeProfile, localizeSite } from "../../application/content-localization.js";
import { encodeBody, etagFor, isNotModified } from "../content-encoding.js";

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
  const alternates = [
    `<link rel="alternate" hreflang="fa" href="${escapeHtml(alternate.fa)}" />`,
    `<link rel="alternate" hreflang="en" href="${escapeHtml(alternate.en)}" />`,
    `<link rel="alternate" hreflang="x-default" href="${escapeHtml(alternate.fa)}" />`
  ].join("\n    ");
  output = output.replace("</head>", `    ${alternates}\n  </head>`);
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
  headers,
  log = () => {}
}) {
  if (!["GET", "HEAD"].includes(req.method)) return false;
  const prefixed = parseLocalePrefix(url.pathname);
  const page = PAGE_FILES[prefixed.pathname];
  if (!page) return false;

  const locale = resolveLocale(prefixed.locale, url.searchParams.get("lang"));
  const meta = LOCALE_META[locale];
  const t = createTranslator(locale);
  const site = getSite();
  const profile = getProfile();

  // Localized content is used only for metadata here; the client renders the
  // same localized content from /api/site?lang=.
  const localizedSite = localizeSite(site, locale);
  const localizedProfile = localizeProfile(profile, locale);
  const params = new URLSearchParams(url.search);
  params.delete("lang");
  const query = params.toString();
  const slug = url.pathname.endsWith("/post.html") ? url.searchParams.get("slug") : null;
  const post = slug ? (localizedSite.posts || []).find((item) => item.slug === slug) : null;

  const basePath = prefixed.pathname === "/index.html" ? "/" : prefixed.pathname;
  const canonicalPath = localePath(basePath, locale);
  const suffix = page.key === "post" && slug ? `?slug=${encodeURIComponent(slug)}` : (query ? `?${query}` : "");
  const canonical = `${siteUrl}${canonicalPath}${suffix}`;
  const faCanonical = `${siteUrl}${basePath}${suffix}`;
  const enCanonical = `${siteUrl}${localePath(basePath, "en")}${suffix}`;
  const title = pageTitleFor(page.key, { site: localizedSite, profile: localizedProfile, post, locale, t });
  const description = post?.excerpt || localizedSite.settings.description;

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
    alternate: { fa: faCanonical, en: enCanonical },
    headLinks: {
      lang: meta.htmlLang,
      dir: meta.dir,
      ogLocale: meta.ogLocale,
      alternateOgLocale: LOCALE_META[switchLocale].ogLocale
    }
  });
  output = output.replace("</header>", `  <a class="icon-button lang-switch" href="${escapeHtml(switchHref)}" hreflang="${switchLocale}" aria-label="${escapeHtml(t("lang.switch"))}">${LOCALE_META[switchLocale].short}</a>\n    </header>`);
  output = output.replace("<body", `<body data-locale="${locale}"`);

  const etag = etagFor(output);
  const vary = "Accept-Encoding, Accept-Language, Cookie";
  if (isNotModified(req, etag)) {
    res.writeHead(304, { ...headers, "ETag": etag, "Cache-Control": "no-cache", "Vary": vary });
    res.end();
    return true;
  }
  const encoded = encodeBody(req, output, "text/html; charset=utf-8");
  res.writeHead(200, {
    ...headers,
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-cache",
    "ETag": etag,
    "Vary": vary,
    ...(encoded.encoding ? { "Content-Encoding": encoded.encoding } : {})
  });
  res.end(req.method === "HEAD" ? undefined : encoded.body);
  return true;
}
