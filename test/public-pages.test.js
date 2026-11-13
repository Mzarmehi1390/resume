import test from "node:test";
import assert from "node:assert/strict";
import { handlePublicPageRoute } from "../src/http/routes/public-page-routes.js";
import { handlePublicContentRoute } from "../src/http/routes/public-content-routes.js";
import { handlePublicModuleRoute } from "../src/http/routes/public-module-routes.js";

const HTML = `<!doctype html><html lang="fa" dir="rtl"><head><title>Old</title><meta name="description" content="old" /><link rel="canonical" href="/" /><meta property="og:url" content="/" /></head><body><header class="site-header"></header><main></main><footer><span>old footer</span></footer></body></html>`;

const site = {
  settings: {
    siteName: "آریا نادری",
    tagline: "شعار",
    description: "توضیح",
    accent: "#c5b7ff",
    defaultTheme: "dark",
    showAvailability: true
  },
  navigation: [],
  services: [],
  posts: [],
  i18n: {
    en: {
      settings: { siteName: "Aria Naderi", description: "English description" }
    }
  }
};

const profile = { name: "آریا نادری", role: "طراح محصول" };

function response() {
  return {
    status: null,
    headers: null,
    body: null,
    writeHead(status, headers) { this.status = status; this.headers = headers; },
    end(body) { this.body = body; }
  };
}

function pageDependencies(overrides = {}) {
  return {
    publicDir: "/public",
    readFile: async () => HTML,
    siteUrl: "https://example.com",
    getSite: () => site,
    getProfile: () => profile,
    headers: { "X-Content-Type-Options": "nosniff" },
    log: () => {},
    ...overrides
  };
}

test("renders localized metadata, canonical URLs, and hreflang links", async () => {
  const res = response();
  const handled = await handlePublicPageRoute(
    { method: "GET" },
    res,
    new URL("https://example.com/en/about.html"),
    pageDependencies()
  );
  assert.equal(handled, true);
  assert.equal(res.status, 200);
  assert.match(res.headers["Content-Type"], /text\/html/);
  assert.equal(res.headers["Vary"], "Accept-Encoding, Accept-Language, Cookie");
  assert.match(res.body, /<html[^>]*lang="en" dir="ltr"/g);
  assert.match(res.body, /<title>A closer look at my path\. — آریا نادری<\/title>/);
  assert.match(res.body, /rel="canonical" href="https:\/\/example.com\/en\/about.html"/);
  assert.match(res.body, /hreflang="fa" href="https:\/\/example.com\/about.html"/);
  assert.match(res.body, /hreflang="en" href="https:\/\/example.com\/en\/about.html"/);
  assert.match(res.body, /hreflang="x-default"/);
  assert.match(res.body, /og:locale" content="en_US"/);
  assert.match(res.body, /class="icon-button lang-switch"/);
  assert.match(res.body, /data-locale="en"/);
});

test("keeps Persian as the default and builds localized post metadata", async () => {
  const res = response();
  const postsSite = {
    ...site,
    posts: [{ slug: "one", title: "یادداشت یک", excerpt: "خلاصه", content: "متن", date: "۱", readTime: "۲" }]
  };
  await handlePublicPageRoute(
    { method: "GET" },
    res,
    new URL("http://localhost/post.html?slug=one"),
    pageDependencies({ getSite: () => postsSite })
  );
  assert.match(res.body, /<html[^>]*lang="fa" dir="rtl"/g);
  assert.match(res.body, /<title>یادداشت یک — آریا نادری<\/title>/);
  assert.match(res.body, /canonical" href="https:\/\/example.com\/post.html\?slug=one"/);
  assert.match(res.body, /meta name="description" content="خلاصه"/);
});

test("supports HEAD requests and ignores unknown or non-GET requests", async () => {
  const head = response();
  await handlePublicPageRoute({ method: "HEAD" }, head, new URL("http://localhost/"), pageDependencies());
  assert.equal(head.status, 200);
  assert.equal(head.body, undefined);

  assert.equal(await handlePublicPageRoute({ method: "POST" }, response(), new URL("http://localhost/"), pageDependencies()), false);
  assert.equal(await handlePublicPageRoute({ method: "GET" }, response(), new URL("http://localhost/unknown.html"), pageDependencies()), false);
});

test("falls back to static handling when the page file cannot be read", async () => {
  const handled = await handlePublicPageRoute(
    { method: "GET" },
    response(),
    new URL("http://localhost/"),
    pageDependencies({ readFile: async () => { throw new Error("ENOENT"); } })
  );
  assert.equal(handled, false);
});

test("serves localized public content including profile and locale", async () => {
  const calls = [];
  const deps = {
    sendJson(_res, status, body) { calls.push({ status, body }); },
    getProfile: () => profile,
    getSite: () => site
  };
  await handlePublicContentRoute({ method: "GET" }, {}, new URL("http://localhost/api/site?lang=en"), deps);
  assert.equal(calls[0].body.locale, "en");
  assert.equal(calls[0].body.settings.siteName, "Aria Naderi");
  assert.equal(calls[0].body.profile.name, "آریا نادری");

  await handlePublicContentRoute({ method: "GET" }, {}, new URL("http://localhost/api/v1/profile?lang=en"), deps);
  assert.equal(calls[1].status, 200);
  assert.equal(calls[1].body.role, "طراح محصول");
});

test("serves the shared locale catalogue as a browser module", async () => {
  const res = response();
  const handled = await handlePublicModuleRoute({ method: "GET" }, res, new URL("http://localhost/locales.js"), {
    readFile: async () => "export const MESSAGES = {};",
    rootDirectory: "/app",
    headers: {}
  });
  assert.equal(handled, true);
  assert.match(res.headers["Content-Type"], /text\/javascript/);
  assert.match(res.body, /MESSAGES/);
  assert.equal(await handlePublicModuleRoute({ method: "GET" }, response(), new URL("http://localhost/other.js"), { readFile: async () => "", rootDirectory: "/app", headers: {} }), false);
});

test("supports conditional requests for rendered pages", async () => {
  const first = response();
  await handlePublicPageRoute({ method: "GET" }, first, new URL("http://localhost/about.html"), pageDependencies());
  assert.match(first.headers.ETag, /^"[^"]+"$/);
  const second = response();
  await handlePublicPageRoute({ method: "GET", headers: { "if-none-match": first.headers.ETag } }, second, new URL("http://localhost/about.html"), pageDependencies());
  assert.equal(second.status, 304);
  assert.equal(second.body, undefined);
});

const richProfile = {
  name: "آریا نادری",
  role: "توسعه‌دهنده",
  location: "تهران",
  availability: "آماده",
  bio: "متن معرفی",
  skills: ["JavaScript", "UX"],
  stats: [{ value: "۵+", label: "سال" }],
  projects: [{ title: "فروشگاه نُوا", type: "فروشگاه", description: "توضیح پروژه", tag: "Full-stack", accent: "violet" }],
  experience: [{ period: "۱۴۰۳", company: "استودیو", role: "توسعه‌دهنده", description: "شرح" }],
  socials: [{ label: "GitHub", href: "https://github.com/example" }]
};

const richSite = {
  ...site,
  navigation: [
    { label: "خانه", href: "/" },
    { label: "پروژه‌ها", href: "/work.html" },
    { label: "ارتباط", href: "/contact.html" }
  ],
  services: ["توسعه وب", "طراحی رابط"],
  posts: [
    { slug: "one", title: "یادداشت یک", excerpt: "خلاصه ۱", content: "متن ۱", date: "۱", readTime: "۲" },
    { slug: "two", title: "یادداشت دو", excerpt: "خلاصه ۲", content: "متن ۲", date: "۲", readTime: "۳" },
    { slug: "three", title: "یادداشت سه", excerpt: "خلاصه ۳", content: "متن ۳", date: "۳", readTime: "۴" },
    { slug: "four", title: "یادداشت چهار", excerpt: "خلاصه ۴", content: "متن ۴", date: "۴", readTime: "۵" },
    { slug: "five", title: "یادداشت پنج", excerpt: "خلاصه ۵", content: "متن ۵", date: "۵", readTime: "۶" }
  ],
  testimonials: [{ quote: "نقل‌قول", author: "نگار", role: "مدیر محصول" }],
  i18n: {
    en: {
      settings: { siteName: "Aria Naderi", description: "English description" },
      navigation: [{ label: "Home", href: "/" }, { label: "Work", href: "/work.html" }],
      services: ["Web development"],
      posts: [{ slug: "one", title: "Note one", excerpt: "Excerpt one", content: "Body one", date: "1", readTime: "2" }]
    }
  }
};

function richDeps(overrides = {}) {
  return pageDependencies({ getSite: () => richSite, getProfile: () => richProfile, ...overrides });
}

test("server-renders the home page body, navigation, and footer", async () => {
  const res = response();
  await handlePublicPageRoute({ method: "GET" }, res, new URL("http://localhost/"), richDeps());
  assert.match(res.body, /<main id="top" tabindex="-1">/);
  assert.match(res.body, /فروشگاه نُوا/);
  assert.match(res.body, /۵\+/);
  assert.match(res.body, /href="\/work.html">پروژه‌ها<\/a>/);
  assert.match(res.body, /href="\/" aria-current="page"/);
  assert.match(res.body, /<footer>/);
  assert.doesNotMatch(res.body, /account\.html|حساب کاربری/);
  assert.doesNotMatch(res.body, /id="contact-form"/);
  assert.doesNotMatch(res.body, /id="experience"/);
  assert.match(res.body, /home-contact-cta/);
  assert.match(res.body, /class="skip-link"/);
  assert.match(res.body, /href="\/theme.css"/);
});

test("server-renders secondary pages with localized chrome and content", async () => {
  const work = response();
  await handlePublicPageRoute({ method: "GET" }, work, new URL("http://localhost/en/work.html"), richDeps());
  assert.match(work.body, /Work that makes a difference\./);
  assert.match(work.body, /href="\/en\/work.html" aria-current="page">Work<\/a>/);
  assert.match(work.body, /class="page-grid"/);
  assert.match(work.body, /id="project-1"/);
  assert.match(work.body, /id="page-title"/);

  const about = response();
  await handlePublicPageRoute({ method: "GET" }, about, new URL("http://localhost/en/about.html"), richDeps());
  assert.match(about.body, /Services/);
  assert.match(about.body, /Web development/);
  assert.match(about.body, /quote-card/);
  assert.match(about.body, /Professional experience|تجربه‌های حرفه‌ای/);
  assert.match(about.body, /Skills|مهارت‌ها/);
  assert.match(about.body, /id="service-1"/);
  assert.match(about.body, /id="experience-1"/);

  const contact = response();
  await handlePublicPageRoute({ method: "GET" }, contact, new URL("http://localhost/en/contact.html"), richDeps());
  assert.match(contact.body, /Send message/);
  assert.match(contact.body, /mailto|type="email"/);
  assert.match(contact.body, /Use this form to send a message or collaboration enquiry/);
});

test("server-renders journal pagination and post bodies", async () => {
  const first = response();
  await handlePublicPageRoute({ method: "GET" }, first, new URL("http://localhost/journal.html"), richDeps());
  assert.match(first.body, /یادداشت یک/);
  assert.match(first.body, /یادداشت چهار/);
  assert.doesNotMatch(first.body, /یادداشت پنج/);
  assert.match(first.body, /href="\/journal.html\?page=2"/);

  const second = response();
  await handlePublicPageRoute({ method: "GET" }, second, new URL("http://localhost/journal.html?page=2"), richDeps());
  assert.match(second.body, /یادداشت پنج/);
  assert.doesNotMatch(second.body, /یادداشت یک</);

  const post = response();
  await handlePublicPageRoute({ method: "GET" }, post, new URL("http://localhost/post.html?slug=two"), richDeps());
  assert.match(post.body, /<h2>یادداشت دو<\/h2>/);
  assert.match(post.body, /متن ۲/);
});

test("server-renders the search form with the submitted query", async () => {
  const res = response();
  await handlePublicPageRoute({ method: "GET" }, res, new URL("http://localhost/search.html?q=design"), richDeps());
  assert.match(res.body, /id="search-form"/);
  assert.match(res.body, /value="design"/);
  assert.match(res.body, /id="search-results"/);
});

test("renders English legal pages and injects mobile navigation controls", async () => {
  const privacy = response();
  await handlePublicPageRoute({ method: "GET" }, privacy, new URL("http://localhost/en/privacy.html"), richDeps());
  assert.match(privacy.body, /<h1>Privacy policy<\/h1>/);
  assert.match(privacy.body, /Information we receive/);
  assert.ok(privacy.body.includes('href="/en/contact.html"'));
  assert.match(privacy.body, /<html[^>]*lang="en" dir="ltr"/g);

  const persianPrivacy = response();
  await handlePublicPageRoute({ method: "GET" }, persianPrivacy, new URL("http://localhost/privacy.html"), richDeps());
  assert.match(persianPrivacy.body, /<main[^>]*>/);
  assert.doesNotMatch(persianPrivacy.body, /Information we receive/);
});

test("injects a menu button and mobile navigation when the shell lacks them", async () => {
  const res = response();
  await handlePublicPageRoute({ method: "GET" }, res, new URL("http://localhost/about.html"), richDeps());
  assert.match(res.body, /id="menu-toggle"/);
  assert.match(res.body, /id="mobile-nav"/);
  assert.match(res.body, /aria-controls="mobile-nav"/);
});


test("shared public header keeps all navigation controls in one accessible action group", async () => {
  const { renderPublicHeader } = await import("../src/views/render.js");
  const header = renderPublicHeader({
    site: richSite,
    profile: richProfile,
    locale: "fa",
    currentPath: "/work.html",
    t: (key) => key
  });

  assert.equal((header.match(/class="site-header/g) || []).length, 1);
  assert.equal((header.match(/class="desktop-nav"/g) || []).length, 1);
  assert.equal((header.match(/class="mobile-nav"/g) || []).length, 1);
  assert.equal((header.match(/id="menu-toggle"/g) || []).length, 1);
  assert.equal((header.match(/id="theme-toggle"/g) || []).length, 1);
  assert.equal((header.match(/id="mobile-nav"/g) || []).length, 1);
  assert.match(header, /class="header-actions"[\s\S]*id="search-toggle"/);
  assert.match(header, /id="menu-toggle"[^>]*><svg[^>]*aria-hidden="true"/);
  const menuStart = header.indexOf('<button class="icon-button menu-toggle"');
  const menuEnd = header.indexOf("</button>", menuStart);
  const menuButton = header.slice(menuStart, menuEnd);
  assert.equal((menuButton.match(/<svg/g) || []).length, 2);
  assert.match(header, /id="theme-toggle"[^>]*><svg[^>]*aria-hidden="true"/);
  assert.match(header, /id="search-toggle"[^>]*><svg[^>]*aria-hidden="true"/);
  assert.match(header, /<button class="icon-button" id="search-toggle" type="button"[^>]*aria-expanded="false" aria-controls="header-search"/);
  assert.match(header, /<section class="header-search" id="header-search"[^>]*hidden/);
  assert.match(header, /id="header-search-form"/);
  assert.match(header, /id="header-search-results"[^>]*aria-live="polite"/);
  assert.ok(!header.includes('href="/search.html"'));
  assert.match(header, /aria-controls="mobile-nav"/);
  assert.match(header, /aria-expanded="false"/);
  assert.match(header, /aria-current="page">پروژه‌ها/);
});

test("all public pages use the same shared header and mobile navigation structure", async () => {
  const paths = ["/", "/about.html", "/work.html", "/journal.html", "/post.html?slug=one", "/contact.html", "/search.html", "/privacy.html", "/terms.html"];
  for (const path of paths) {
    const res = response();
    await handlePublicPageRoute({ method: "GET" }, res, new URL(`http://localhost${path}`), richDeps());
    assert.equal((res.body.match(/class="site-header/g) || []).length, 1, path);
    assert.equal((res.body.match(/id="menu-toggle"/g) || []).length, 1, path);
    assert.equal((res.body.match(/id="mobile-nav"/g) || []).length, 1, path);
    assert.match(res.body, /class="header-actions"/, path);
    assert.match(res.body, /id="header-search"[^>]*hidden/, path);
    assert.match(res.body, /id="search-toggle"[^>]*aria-controls="header-search"/, path);
  }
});


test("server renders a valid saved theme before the first stylesheet", async () => {
  const res = response();
  await handlePublicPageRoute(
    { method: "GET", headers: { cookie: "session=opaque; theme=light" } },
    res,
    new URL("http://localhost/about.html"),
    pageDependencies({ readFile: async () => HTML.replace("</head>", '<link rel="stylesheet" href="/styles.css" /></head>') })
  );
  assert.match(res.body, /<html[^>]*data-theme="light"/);
  assert.match(res.body, /<body[^>]*class="light"/);
  assert.ok(res.body.indexOf('<script src="/theme-init.js"></script>') < res.body.indexOf('<link rel="stylesheet" href="/styles.css"'));
});

test("invalid saved theme values fall back to the configured site theme", async () => {
  const res = response();
  await handlePublicPageRoute(
    { method: "GET", headers: { cookie: "theme=purple" } },
    res,
    new URL("http://localhost/about.html"),
    pageDependencies()
  );
  assert.match(res.body, /<html[^>]*data-theme="dark"/);
  assert.match(res.body, /<body[^>]*class="dark"/);
});


test("home page renders bounded previews instead of duplicating full destination pages", async () => {
  const { renderHomeMain } = await import("../src/views/render.js");
  const profile = {
    ...richProfile,
    name: "Test Person",
    role: "Designer",
    bio: "A concise introduction for the home page. ".repeat(12),
    projects: Array.from({ length: 7 }, (_, index) => ({
      title: "Project " + index,
      type: "Product",
      description: "A project description " + index,
      tag: "Product",
      accent: "blue"
    })),
    experience: Array.from({ length: 6 }, (_, index) => ({
      period: "2020–2021",
      company: "Company " + index,
      role: "Role " + index,
      description: "Full experience description " + index
    }))
  };
  const site = {
    ...richSite,
    posts: Array.from({ length: 8 }, (_, index) => ({
      slug: "note-" + index,
      title: "Note " + index,
      excerpt: "A short note " + index,
      date: "2026-01-01",
      readTime: "3 min"
    }))
  };
  const html = renderHomeMain({ profile, site, locale: "en", t: (key) => key });
  assert.equal((html.match(/class="project-card/g) || []).length, 3);
  assert.equal((html.match(/class="home-journal-item/g) || []).length, 2);
  assert.doesNotMatch(html, /Full experience description/);
  assert.doesNotMatch(html, /contact-form/);
  assert.match(html, /\/work\.html/);
  assert.match(html, /\/about\.html/);
  assert.match(html, /\/journal\.html/);
});
