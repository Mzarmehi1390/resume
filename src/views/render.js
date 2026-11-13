/**
 * Shared, dependency-free page templates.
 *
 * Both the HTTP server (server-side rendering) and the browser import this
 * module, so the markup a crawler sees and the markup the client enhances can
 * never drift apart. The functions are pure: they take localized content plus a
 * translator and return escaped HTML strings.
 */

import { localePath } from "../i18n/messages.js";

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

export function safeHref(value) {
  if (typeof value !== "string" || !value || /[\u0000-\u001f\u007f\\]/.test(value)) return "#";
  if (value === "#" || (value.startsWith("/") && !value.startsWith("//"))) return value;
  try {
    const url = new URL(value);
    return ["http:", "https:", "mailto:"].includes(url.protocol) ? value : "#";
  } catch {
    return "#";
  }
}

export function renderNav(navigation = [], currentPath = "/", locale = "fa") {
  return navigation.map((item) => {
    const href = safeHref(item.href);
    const active = href === currentPath || (href === "/" && currentPath === "/");
    const target = href === "#" ? "#" : localePath(href, locale);
    return `<a href="${escapeHtml(target)}"${active ? ' aria-current="page"' : ""}>${escapeHtml(item.label)}</a>`;
  }).join("");
}


const ICON_PATHS = Object.freeze({
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>',
  moon: '<path d="M20.5 15.2A8.5 8.5 0 0 1 8.8 3.5 8.7 8.7 0 1 0 20.5 15.2Z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  arrow: '<path d="M7 17 17 7M7 7h10v10"/>'
});

export function renderIcon(name) {
  const paths = ICON_PATHS[name];
  if (!paths) return "";
  return `<svg class="icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths}</svg>`;
}

export function renderPublicHeader({ site, profile, locale, currentPath, t, theme, switchHref }) {
  const navigation = site.navigation || [];
  const navHtml = renderNav(navigation, currentPath, locale);
  const switchLocale = locale === "en" ? "fa" : "en";
  const languageSwitchLabel = `${t("lang.switch")} (${switchLocale.toUpperCase()})`;
  const themeLabel = t("theme.toggle");
  const searchLabel = t("search.label");
  const menuLabel = t("menu.open");
  const homeHref = localePath("/", locale);
  const contactHref = localePath("/contact.html", locale);
  const brand = escapeHtml(site.settings?.siteName || profile.name || "");
  const navigationLabel = locale === "en" ? "Main navigation" : "ناوبری اصلی";
  return `<header class="site-header">
    <a class="brand" href="${escapeHtml(homeHref)}"><span class="brand-mark" aria-hidden="true"></span><span>${brand}</span></a>
    <nav class="desktop-nav" aria-label="${navigationLabel}">${navHtml}</nav>
    <div class="header-actions">
      <button class="icon-button" id="search-toggle" type="button" aria-label="${escapeHtml(searchLabel)}" aria-expanded="false" aria-controls="header-search">${renderIcon("search")}</button>
      <button class="icon-button" id="theme-toggle" type="button" aria-label="${escapeHtml(themeLabel)}">${renderIcon("moon")}${renderIcon("sun")}</button>
      <button class="icon-button menu-toggle" id="menu-toggle" type="button" aria-label="${escapeHtml(menuLabel)}" aria-expanded="false" aria-controls="mobile-nav">${renderIcon("menu")}${renderIcon("close")}</button>
      <a class="icon-button lang-switch" href="${escapeHtml(switchHref || localePath(currentPath, switchLocale))}" hreflang="${switchLocale}" aria-label="${escapeHtml(languageSwitchLabel)}">${switchLocale.toUpperCase()}</a>
      <a class="button button-small button-accent desktop-cta" href="${escapeHtml(contactHref)}"><span>${escapeHtml(t("header.cta"))}</span>${renderIcon("arrow")}</a>
    </div>
    <section class="header-search" id="header-search" aria-label="${escapeHtml(searchLabel)}" hidden>
      <form id="header-search-form" class="header-search-form" role="search">
        <label class="visually-hidden" for="header-search-input">${escapeHtml(searchLabel)}</label>
        <input id="header-search-input" name="q" type="search" maxlength="200" autocomplete="off" placeholder="${escapeHtml(t("search.placeholder"))}" />
        <button class="button button-accent" type="submit">${escapeHtml(t("search.submit"))}</button>
      </form>
      <div class="header-search-results" id="header-search-results" aria-live="polite" aria-relevant="additions text" aria-busy="false"></div>
    </section>
  </header>
  <nav class="mobile-nav" id="mobile-nav" aria-label="${navigationLabel}" hidden>${navHtml}<a class="mobile-cta" href="${escapeHtml(contactHref)}">${escapeHtml(t("header.cta"))}</a></nav>`;
}

function splitHeading(text, locale) {
  const delimiter = locale === "en" ? ", " : "،";
  const parts = String(text ?? "").split(delimiter);
  if (parts.length < 2) return escapeHtml(text);
  return `${escapeHtml(parts[0])}${delimiter}<br /><em>${escapeHtml(parts.slice(1).join(delimiter))}</em>`;
}

function socialsHtml(socials = []) {
  return socials.map((social) => {
    const href = safeHref(social.href);
    return href === "#"
      ? `<span class="social-link is-disabled" aria-disabled="true" title="لینک هنوز تنظیم نشده">${escapeHtml(social.label)}</span>`
      : `<a class="social-link" href="${escapeHtml(href)}"${/^https?:\/\//i.test(href) ? ' target="_blank" rel="noopener noreferrer"' : ""}>${escapeHtml(social.label)}${renderIcon("arrow")}</a>`;
  }).join("");
}

function projectCards(projects = []) {
  return projects.map((project, index) => `<article id="project-${index + 1}" class="project-card ${escapeHtml(project.accent)}"><div class="project-visual"><span>0${index + 1}</span><div class="project-shape"></div></div><div class="project-meta"><div><h3>${escapeHtml(project.title)}</h3><span>${escapeHtml(project.type)}</span></div><span class="project-tag">${escapeHtml(project.tag)}</span></div><p>${escapeHtml(project.description)}</p></article>`).join("");
}

function contactFormHtml(t, { page = false } = {}) {
  return `<form id="contact-form" class="${page ? "glass page-form" : ""}"><div class="honeypot" aria-hidden="true"><label>website<input name="website" tabindex="-1" autocomplete="off" /></label></div><label>${escapeHtml(t("form.name"))}<input name="name" type="text" autocomplete="name" required /></label><label>${escapeHtml(t("form.email"))}<input name="email" type="email" autocomplete="email" required /></label><label>${escapeHtml(t("form.message"))}<textarea name="message" rows="${page ? 7 : 4}" required></textarea></label><button class="button button-accent" type="submit">${escapeHtml(t("form.submit"))}${renderIcon("arrow")}</button><p class="form-status" role="status" aria-live="polite"></p></form>`;
}

/** Home page body (the value of <main>). */
export function renderHomeMain({ profile, site, t, locale }) {
  const settings = site.settings || {};
  const projects = (profile.projects || []).slice(0, 3);
  const posts = (site.posts || []).slice(0, 2);
  const stats = (profile.stats || []).filter((item) => item.value && item.label);
  const isPlaceholder = ["نام شما", "Your name"].includes(profile.name)
    || ["عنوان حرفه‌ای شما", "Your professional title"].includes(profile.role)
    || ["معرفی هنوز تکمیل نشده است.", "Your profile introduction has not been added yet."].includes(profile.bio);
  const hasProfileContent = !isPlaceholder && Boolean(profile.bio && profile.bio.trim());
  const title = settings.tagline || (hasProfileContent ? profile.name + " — " + profile.role : t("home.setupTitle"));
  const intro = hasProfileContent ? profile.bio : t("home.setupCopy");
  const avatar = profile.avatar
    ? '<img class="hero-avatar" src="' + escapeHtml(profile.avatar) + '" alt="" loading="lazy" />'
    : '<div class="orb"><div class="orb-core"></div></div>';
  const hasAvailability = settings.showAvailability && profile.availability && !["وضعیت همکاری تنظیم نشده", "Availability not set"].includes(profile.availability);
  const availability = hasAvailability
    ? '<div class="eyebrow"><span class="status-dot"></span><span id="availability">' + escapeHtml(profile.availability) + '</span></div>'
    : "";
  const statsSection = stats.length
    ? '<section class="stats-row" id="stats">' + stats.map((stat) => '<div class="stat"><strong>' + escapeHtml(stat.value) + '</strong><span>' + escapeHtml(stat.label) + '</span></div>').join("") + "</section>"
    : "";
  const projectSection = projects.length
    ? '<section class="section home-projects" id="work"><div class="section-heading"><div><span class="kicker">01 / ' + escapeHtml(t("home.workKicker")) + '</span><h2>' + escapeHtml(t("home.work1")) + '<br /><span>' + escapeHtml(t("home.work2")) + '</span></h2></div><a class="text-link" href="' + escapeHtml(localePath("/work.html", locale)) + '">' + escapeHtml(t("home.readMore")) + ' ' + renderIcon("arrow") + '</a></div><div class="projects-grid">' + projectCards(projects) + "</div></section>"
    : "";
  const aboutSection = hasProfileContent
    ? '<section class="home-about-preview section" id="about"><div><span class="kicker">02 / ' + escapeHtml(t("home.aboutKicker")) + '</span><h2>' + escapeHtml(t("home.about1")) + '<br /><span>' + escapeHtml(t("home.about2")) + '</span></h2></div><div><p class="large-copy">' + escapeHtml(profile.bio.length > 240 ? profile.bio.slice(0, 237).trimEnd() + "…" : profile.bio) + '</p><a class="text-link" href="' + escapeHtml(localePath("/about.html", locale)) + '">' + escapeHtml(t("home.readMore")) + " " + renderIcon("arrow") + "</a></div></section>"
    : "";
  const journalSection = posts.length
    ? '<section class="section home-journal"><div class="section-heading"><div><span class="kicker">03 / JOURNAL</span><h2>' + escapeHtml(t("page.journal.title")) + '</h2></div><a class="text-link" href="' + escapeHtml(localePath("/journal.html", locale)) + '">' + escapeHtml(t("home.readMore")) + " " + renderIcon("arrow") + '</a></div><div class="home-journal-list">' + posts.map((post) => '<article class="home-journal-item"><span class="period">' + escapeHtml(post.date) + '</span><div><h3>' + escapeHtml(post.title) + '</h3><p>' + escapeHtml(post.excerpt) + '</p><a href="' + escapeHtml(localePath("/post.html?slug=" + encodeURIComponent(post.slug), locale)) + '">' + escapeHtml(t("journal.readMore")) + '</a></div></article>').join("") + "</div></section>"
    : "";
  const setupNote = hasProfileContent ? "" : '<p class="setup-note"><a href="/admin.html">' + escapeHtml(t("home.setupAction")) + "</a></p>";

  return '<section class="hero section-grid"><div class="hero-copy">' + availability
    + '<h1 id="hero-tagline">' + splitHeading(title, locale) + "</h1>"
    + '<p class="hero-lede" id="bio">' + escapeHtml(intro) + "</p>"
    + '<div class="hero-actions"><a class="button button-accent" href="' + escapeHtml(localePath("/work.html", locale)) + '">' + escapeHtml(t("hero.work")) + " " + renderIcon("arrow") + '</a><a class="text-link" href="' + escapeHtml(localePath("/contact.html", locale)) + '">' + escapeHtml(t("home.contactCta")) + "</a></div>"
    + setupNote
    + '</div><div class="hero-visual" aria-hidden="true"><div class="visual-top"><span class="mono-label">PORTFOLIO /</span></div>' + avatar + '<div class="visual-caption"><span>' + escapeHtml(t("home.visual1")) + '</span><span>' + escapeHtml(t("home.visual2")) + "</span></div></div></section>"
    + statsSection + projectSection + aboutSection + journalSection
    + '<section class="home-contact-cta"><div><span class="kicker">04 / ' + escapeHtml(t("home.contactKicker")) + '</span><h2>' + escapeHtml(t("home.contact1")) + ' <em>' + escapeHtml(t("home.contact2")) + '</em></h2></div><a class="button button-accent" href="' + escapeHtml(localePath("/contact.html", locale)) + '">' + escapeHtml(t("home.contactCta")) + " " + renderIcon("arrow") + "</a></section>";
}
function paginationHtml({ currentPage, totalPages, hrefFor, label }) {
  if (totalPages <= 1) return "";
  return `<nav class="pagination" aria-label="${escapeHtml(label)}">${Array.from({ length: totalPages }, (_, index) => `<a href="${escapeHtml(hrefFor(index + 1))}"${index + 1 === currentPage ? ' aria-current="page"' : ""}>${index + 1}</a>`).join("")}</nav>`;
}

/** Secondary page body (the value of #page-content). */
export function renderPageContent({ page, site, profile, post, t, locale, pageNumber = 1, query = "" }) {
  if (page === "work") {
    const projects = profile.projects || [];
    return projects.length
      ? `<div class="page-grid">${projectCards(projects)}</div>`
      : `<p class="empty-state">${escapeHtml(t("work.empty"))}</p>`;
  }
  if (page === "about") {
    const testimonial = (site.testimonials || []).find((item) => item.quote && item.author);
    const services = site.services || [];
    const hasBio = profile.bio && !["معرفی هنوز تکمیل نشده است.", "Your profile introduction has not been added yet."].includes(profile.bio);
    const bio = hasBio ? `<p class="large-copy">${escapeHtml(profile.bio)}</p>` : "";
    const serviceList = services.length
      ? `<section class="about-section"><h2>${escapeHtml(t("about.services"))}</h2><ul class="service-list">${services.map((service, index) => `<li id="service-${index + 1}">${escapeHtml(service)}</li>`).join("")}</ul></section>`
      : "";
    const skills = (profile.skills || []).filter(Boolean);
    const skillsList = skills.length
      ? `<section class="about-section"><h2>${escapeHtml(t("about.skills"))}</h2><div class="about-skill-list">${skills.map((skill) => `<span class="skill">${escapeHtml(skill)}</span>`).join("")}</div></section>`
      : "";
    const experience = (profile.experience || []).filter((item) => item.role || item.company);
    const experienceList = experience.length
      ? `<section class="about-section"><h2>${escapeHtml(t("about.experience"))}</h2><div class="timeline">${experience.map((item, index) => `<article id="experience-${index + 1}" class="timeline-item"><span class="period">${escapeHtml(item.period)}</span><div><h3>${escapeHtml(item.role)}</h3><strong>${escapeHtml(item.company)}</strong><p>${escapeHtml(item.description)}</p></div></article>`).join("")}</div></section>`
      : "";
    const socialLinks = (profile.socials || []).length
      ? `<section class="about-section"><h2>${escapeHtml(t("about.socials"))}</h2><div class="socials">${socialsHtml(profile.socials)}</div></section>`
      : "";
    const quote = testimonial
      ? `<blockquote class="quote-card"><p>“${escapeHtml(testimonial.quote)}”</p><strong>${escapeHtml(testimonial.author)}</strong><small>${escapeHtml(testimonial.role || "")}</small></blockquote>`
      : "";
    if (!bio && !serviceList && !skillsList && !experienceList && !socialLinks && !quote) return `<p class="empty-state">${escapeHtml(t("about.empty"))}</p>`;
    return `<div class="editorial-grid"><div>${bio}${serviceList}${skillsList}${experienceList}${socialLinks}</div>${quote}</div>`;
  }
  if (page === "journal") {
    const perPage = 4;
    const posts = site.posts || [];
    const totalPages = Math.max(1, Math.ceil(posts.length / perPage));
    const currentPage = Math.min(Math.max(1, pageNumber), totalPages);
    const visible = posts.slice((currentPage - 1) * perPage, currentPage * perPage);
    const body = visible.length
      ? `<div class="journal-list">${visible.map((item) => `<article class="journal-item"><span>${escapeHtml(item.date)} · ${escapeHtml(item.readTime)}</span><div><h2>${escapeHtml(item.title)}</h2><p>${escapeHtml(item.excerpt)}</p><a href="${escapeHtml(localePath(`/post.html?slug=${encodeURIComponent(item.slug)}`, locale))}">${escapeHtml(t("journal.readMore"))}${renderIcon("arrow")}</a></div></article>`).join("")}</div>`
      : `<p class="muted">${escapeHtml(t("journal.empty"))}</p>`;
    return body + paginationHtml({
      currentPage,
      totalPages,
      hrefFor: (number) => localePath(`/journal.html?page=${number}`, locale),
      label: t("journal.pagination")
    });
  }
  if (page === "post") {
    if (!post) return `<p class="muted">${escapeHtml(t("post.missing"))}</p>`;
    return `<article class="post-article"><span class="kicker">${escapeHtml(post.date)} · ${escapeHtml(post.readTime)}</span><h2>${escapeHtml(post.title)}</h2><p class="large-copy">${escapeHtml(post.content || post.excerpt)}</p><a class="button button-accent" href="${escapeHtml(localePath("/journal.html", locale))}">${escapeHtml(t("post.back"))}${renderIcon("arrow")}</a></article>`;
  }
  if (page === "contact") {
    return `<div class="contact-layout"><div><p class="large-copy">${escapeHtml(t("contact.intro"))}</p><p class="muted">${escapeHtml(t("contact.response"))}</p></div>${contactFormHtml(t, { page: true })}</div>`;
  }
  if (page === "search") {
    return `<form class="glass page-form search-form" id="search-form" role="search"><label>${escapeHtml(t("search.label"))}<input name="q" type="search" value="${escapeHtml(query)}" placeholder="${escapeHtml(t("search.placeholder"))}" autofocus /></label><button class="button button-accent" type="submit">${escapeHtml(t("search.submit"))}${renderIcon("arrow")}</button></form><div id="search-results" aria-live="polite"></div>`;
  }
  return "";
}

const LEGAL = Object.freeze({
  fa: {
    privacy: { kicker: "PRIVACY / ۰۵", title: "حریم خصوصی" },
    terms: { kicker: "TERMS / ۰۶", title: "شرایط استفاده" }
  },
  en: {
    privacy: { kicker: "PRIVACY / 05", title: "Privacy policy" },
    terms: { kicker: "TERMS / 06", title: "Terms of service" }
  }
});

/** English legal pages, which are not present in the static Persian HTML. */
export function renderLegalContent({ kind, locale }) {
  const heading = LEGAL[locale]?.[kind];
  if (!heading) return null;
  if (locale === "fa") {
    if (kind === "privacy") {
      return `<section class="page-hero"><span class="kicker">${heading.kicker}</span><h1>${heading.title}</h1></section>
        <article class="page-content legal-content">
          <p>این صفحه توضیح می‌دهد اطلاعاتی که از طریق فرم تماس ارسال می‌کنید چگونه استفاده و نگهداری می‌شود.</p>
          <h2>اطلاعاتی که دریافت می‌شود</h2>
          <p>نام، ایمیل و متن پیام شما فقط برای پاسخ‌گویی و پیگیری درخواست ذخیره می‌شود. اطلاعات پرداخت، رمز عبور یا داده‌های حساس از طریق این سایت دریافت نمی‌شود.</p>
          <h2>نگهداری و حذف</h2>
          <p>پیام‌ها در فضای ذخیره‌سازی خصوصی سرویس نگهداری می‌شوند و برای فروش یا تبلیغات به شخص ثالث داده نمی‌شوند. برای درخواست حذف پیام خود می‌توانید از طریق صفحه تماس اقدام کنید.</p>
          <h2>تماس</h2>
          <p>برای پرسش درباره حریم خصوصی، <a class="text-link" href="${escapeHtml(localePath("/contact.html", locale))}">با ما تماس بگیرید</a>.</p>
        </article>`;
    }
    return `<section class="page-hero"><span class="kicker">${heading.kicker}</span><h1>${heading.title}</h1></section>
      <article class="page-content legal-content">
        <p>با استفاده از این وب‌سایت، شما با شرایط زیر موافقت می‌کنید.</p>
        <h2>محتوا</h2>
        <p>محتوای متنی، طراحی و کد این سایت برای معرفی خدمات و نمونه‌کارهاست. استفاده یا بازنشر آن بدون اجازه کتبی مجاز نیست.</p>
        <h2>فرم تماس</h2>
        <p>اطلاعات ارسالی باید دقیق و مرتبط با درخواست شما باشد. ارسال محتوای مخرب، تبلیغاتی یا غیرقانونی ممنوع است.</p>
        <h2>تغییرات</h2>
        <p>ممکن است این شرایط برای هماهنگی با تغییرات سرویس به‌روزرسانی شود.</p>
      </article>`;
  }
  if (kind === "privacy") {
    return `<section class="page-hero"><span class="kicker">${heading.kicker}</span><h1>${heading.title}</h1></section>
      <article class="page-content legal-content">
        <p>This page explains how information you submit through the contact form is used and retained.</p>
        <h2>Information we receive</h2>
        <p>Your name, e-mail address, and message are stored only to reply to you and follow up on your enquiry. Payment data, passwords, or other sensitive data are never collected through this site.</p>
        <h2>Retention and deletion</h2>
        <p>Messages are kept in the service's private storage and are never sold or shared with third parties for advertising. To request deletion of your message, use the contact page.</p>
        <h2>Contact</h2>
        <p>For privacy questions, <a class="text-link" href="/en/contact.html">contact us</a>.</p>
      </article>`;
  }
  return `<section class="page-hero"><span class="kicker">${heading.kicker}</span><h1>${heading.title}</h1></section>
    <article class="page-content legal-content">
      <p>These terms describe the conditions for using this website and its content.</p>
      <h2>Content</h2>
      <p>Content published on this website is managed by the site operator. Do not reproduce or redistribute material without the relevant permission.</p>
      <h2>Acceptable use</h2>
      <p>Do not attempt to disrupt the service, access other accounts, or submit unlawful or harmful content through the contact form.</p>
      <h2>Liability</h2>
      <p>The site is provided "as is" without warranties. The operator is not liable for decisions made based on sample content.</p>
      <h2>Contact</h2>
      <p>Questions about these terms can be sent through the <a class="text-link" href="/en/contact.html">contact page</a>.</p>
    </article>`;
}

export function renderFooter({ profile, t, locale }) {
  const year = locale === "en" ? String(new Date().getFullYear()) : new Intl.DateTimeFormat("fa-IR", { year: "numeric" }).format(new Date());
  return `<footer><span>© ${escapeHtml(year)} ${escapeHtml(profile.name)}</span><span><a href="${escapeHtml(localePath("/terms.html", locale))}">${escapeHtml(t("footer.terms"))}</a> · <a href="${escapeHtml(localePath("/privacy.html", locale))}">${escapeHtml(t("footer.privacy"))}</a> · <span class="mono-label">DESIGNED &amp; BUILT WITH INTENTION</span></span></footer>`;
}
