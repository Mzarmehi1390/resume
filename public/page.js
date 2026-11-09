import { t, currentLocale } from "/i18n.js";

const $ = (selector) => document.querySelector(selector);
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[char]);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
const fetchWithTimeout = (url, options = {}, timeoutMs = 8_000) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...options, signal: controller.signal }).finally(() => clearTimeout(timeout));
};
const page = document.body.dataset.page;
const main = document.querySelector("main");
if (main) {
  main.id = "main-content";
  main.tabIndex = -1;
  const skipLink = document.createElement("a");
  skipLink.className = "skip-link";
  skipLink.href = "#main-content";
  skipLink.textContent = "پرش به محتوای اصلی";
  document.body.prepend(skipLink);
}
const safeStorageGet = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const safeStorageSet = (key, value) => { try { localStorage.setItem(key, value); return true; } catch { return false; } };
const getPreferredTheme = (defaultTheme = "dark") => safeStorageGet("theme") || defaultTheme;
const isSafeNavigationHref = (value) => {
  if (typeof value !== "string" || !value || /[\u0000-\u001f\u007f\\]/.test(value)) return false;
  if (value === "#") return true;
  if (value.startsWith("/") && !value.startsWith("//")) return true;
  try { return ["http:", "https:", "mailto:"].includes(new URL(value).protocol); } catch { return false; }
};
const applyTheme = (theme) => { document.body.classList.toggle("light", theme === "light"); $("#theme-toggle").textContent = theme === "light" ? "☾" : "☼"; $("#theme-toggle").setAttribute("aria-label", theme === "light" ? t("theme.dark") : t("theme.light")); };
const showLoadError = () => { $("#page-content").innerHTML = '<p class="muted" role="alert">بارگذاری اطلاعات ممکن نشد. لطفاً صفحه را دوباره بارگذاری کنید.</p>'; };

try {
  const response = await fetchWithTimeout(`/api/site?lang=${encodeURIComponent(currentLocale)}`);
  if (!response.ok) throw new Error("site_load_failed");
  const site = await response.json();
  const post = page === "post" ? site.posts.find((item) => item.slug === new URLSearchParams(location.search).get("slug")) : null;
  document.documentElement.style.setProperty("--accent", site.settings.accent);
  const pageTitles = { work: t("page.work.title"), about: t("page.about.title"), journal: t("page.journal.title"), contact: t("page.contact.title"), search: t("page.search.title") };
  document.title = `${page === "post" ? post?.title || t("page.post.title") : pageTitles[page] || pageTitles.contact} — ${site.profile.name}`;
  const canonicalUrl = `${location.origin}${location.pathname}${page === "post" && post ? `?slug=${encodeURIComponent(post.slug)}` : ""}`;
  document.querySelector('link[rel="canonical"]')?.setAttribute("href", canonicalUrl);
  document.querySelector('meta[property="og:url"]')?.setAttribute("content", canonicalUrl);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", site.settings.accent);
  document.querySelector('meta[name="description"]')?.setAttribute("content", site.settings.description);
  if (post) document.querySelector('meta[name="description"]')?.setAttribute("content", post.excerpt);
  document.querySelector('meta[property="og:title"]')?.setAttribute("content", document.title);
  document.querySelector('meta[property="og:description"]')?.setAttribute("content", site.settings.description);
  $("#site-name").textContent = site.profile.name;
  const currentPath = location.pathname === "/index.html" ? "/" : location.pathname;
  const renderNavLink = (item) => {
    const href = escapeHtml(isSafeNavigationHref(item.href) ? item.href : "#");
    const current = item.href === currentPath ? ' aria-current="page"' : "";
    return `<a href="${href}"${current}>${escapeHtml(item.label)}</a>`;
  };
  $("#site-nav").innerHTML = site.navigation.map(renderNavLink).join("");
  const header = document.querySelector(".site-header");
  header.insertAdjacentHTML("beforeend", '<button class="icon-button menu-button" id="menu-toggle" aria-label="باز کردن منو" aria-expanded="false" aria-controls="mobile-nav">☰</button>');
  header.insertAdjacentHTML("afterend", `<nav class="mobile-nav glass" id="mobile-nav" aria-label="ناوبری موبایل" hidden>${site.navigation.map(renderNavLink).join("")}</nav>`);
  const menuToggle = $("#menu-toggle");
  const mobileNav = $("#mobile-nav");
  menuToggle.addEventListener("click", () => { const open = menuToggle.getAttribute("aria-expanded") === "true"; menuToggle.setAttribute("aria-expanded", String(!open)); menuToggle.setAttribute("aria-label", open ? t("menu.open") : t("menu.close")); mobileNav.hidden = open; });
  mobileNav.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => { menuToggle.setAttribute("aria-expanded", "false"); menuToggle.setAttribute("aria-label", t("menu.open")); mobileNav.hidden = true; }));
  $("#theme-toggle").insertAdjacentHTML("beforebegin", '<a class="icon-button" href="/search.html" aria-label="جستجو">⌕</a>');
  $("#page-title").textContent = page === "post" ? (post?.title || t("page.post.title")) : pageTitles[page] || pageTitles.contact;
  if (page === "work") $("#page-content").innerHTML = `<div class="page-grid">${site.profile.projects.map((project, index) => `<article class="project-card ${escapeHtml(project.accent)}"><div class="project-visual"><span>0${index + 1}</span><div class="project-shape"></div></div><div class="project-meta"><div><h3>${escapeHtml(project.title)}</h3><span>${escapeHtml(project.type)}</span></div><span class="project-tag">${escapeHtml(project.tag)}</span></div><p>${escapeHtml(project.description)}</p></article>`).join("")}</div>`;
  if (page === "about") $("#page-content").innerHTML = `<div class="editorial-grid"><div><p class="large-copy">${escapeHtml(site.profile.bio)}</p><h2>خدمات</h2><ul class="service-list">${site.services.map((service) => `<li>${escapeHtml(service)} <span>↗</span></li>`).join("")}</ul></div><div class="quote-card glass">“${escapeHtml(site.testimonials[0]?.quote || "")}”<strong>${escapeHtml(site.testimonials[0]?.author || "")}</strong><small>${escapeHtml(site.testimonials[0]?.role || "")}</small></div></div>`;
  if (page === "journal") {
    const perPage = 4;
    const requestedPage = Math.max(1, Number(new URLSearchParams(location.search).get("page") || 1) || 1);
    const totalPages = Math.max(1, Math.ceil(site.posts.length / perPage));
    const currentPage = Math.min(requestedPage, totalPages);
    const visiblePosts = site.posts.slice((currentPage - 1) * perPage, currentPage * perPage);
    const pagination = totalPages > 1
      ? `<nav class="pagination" aria-label="صفحه‌بندی یادداشت‌ها">${Array.from({ length: totalPages }, (_, index) => `<a href="/journal.html?page=${index + 1}"${index + 1 === currentPage ? ' aria-current="page"' : ""}>${index + 1}</a>`).join("")}</nav>`
      : "";
    $("#page-content").innerHTML = `<div class="journal-list">${visiblePosts.map((post) => `<article class="journal-item"><span>${escapeHtml(post.date)} · ${escapeHtml(post.readTime)}</span><div><h2>${escapeHtml(post.title)}</h2><p>${escapeHtml(post.excerpt)}</p><a href="/post.html?slug=${encodeURIComponent(post.slug)}">ادامه مطلب ↗</a></div></article>`).join("")}</div>${pagination}`;
  }
  if (page === "post") $("#page-content").innerHTML = post ? `<article class="post-article"><span class="kicker">${escapeHtml(post.date)} · ${escapeHtml(post.readTime)}</span><h2>${escapeHtml(post.title)}</h2><p class="large-copy">${escapeHtml(post.content || post.excerpt)}</p><a class="button button-accent" href="/journal.html">بازگشت به یادداشت‌ها ↗</a></article>` : `<p class="muted">این یادداشت پیدا نشد.</p>`;
  if (page === "contact") $("#page-content").innerHTML = `<div class="contact-layout"><div><p class="large-copy">${escapeHtml(t("contact.intro"))}</p><p class="muted">${escapeHtml(t("form.submit"))} · 24h</p></div><form id="contact-form" class="glass page-form"><div class="honeypot" aria-hidden="true"><label>website<input name="website" tabindex="-1" autocomplete="off"></label></div><label>${escapeHtml(t("form.name"))}<input name="name" autocomplete="name" required></label><label>${escapeHtml(t("form.email"))}<input name="email" type="email" autocomplete="email" required></label><label>${escapeHtml(t("form.message"))}<textarea name="message" rows="7" required></textarea></label><button class="button button-accent" type="submit">${escapeHtml(t("form.submit"))} ↗</button><output class="form-status" role="status" aria-live="polite"></output></form></div>`;
  if (page === "search") {
    const params = new URLSearchParams(location.search);
    const query = (params.get("q") || "").trim();
    const requestedPage = Math.max(1, Number(params.get("page") || 1) || 1);
    $("#page-content").innerHTML = `<form class="glass page-form search-form" id="search-form" role="search"><label>${escapeHtml(t("search.label"))}<input name="q" type="search" value="${escapeHtml(query)}" placeholder="${escapeHtml(t("search.placeholder"))}" autofocus></label><button class="button button-accent" type="submit">${escapeHtml(t("search.submit"))} ↗</button></form><div id="search-results" aria-live="polite"></div>`;
    $("#search-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const value = String(new FormData(event.currentTarget).get("q") || "").trim();
      location.href = `/search.html?q=${encodeURIComponent(value)}`;
    });
    if (query) {
      const results = $("#search-results");
      results.innerHTML = '<p class="muted">در حال جستجو...</p>';
      try {
        const searchResponse = await fetchWithTimeout(`/api/search?q=${encodeURIComponent(query)}&page=${requestedPage}&limit=8`);
        if (!searchResponse.ok) throw new Error("search_failed");
        const data = await searchResponse.json();
        const typeLabels = { project: "پروژه", post: "یادداشت", service: "خدمت", experience: "تجربه", stat: "آمار" };
        const items = data.items.map((item) => `<article class="search-result"><span>${typeLabels[item.type] || escapeHtml(item.type)}</span><h2><a href="${escapeHtml(item.href)}">${escapeHtml(item.title)}</a></h2>${item.excerpt ? `<p>${escapeHtml(item.excerpt)}</p>` : ""}${item.meta ? `<small>${escapeHtml(item.meta)}</small>` : ""}</article>`).join("");
        const pagination = data.pages > 1
          ? `<nav class="pagination" aria-label="صفحه‌بندی نتایج">${Array.from({ length: data.pages }, (_, index) => `<a href="/search.html?q=${encodeURIComponent(query)}&page=${index + 1}"${index + 1 === data.page ? ' aria-current="page"' : ""}>${index + 1}</a>`).join("")}</nav>`
          : "";
        results.innerHTML = data.items.length
          ? `<p class="muted">${data.total} ${escapeHtml(t("search.results"))} «${escapeHtml(query)}»</p>${items}${pagination}`
          : `<p class="muted">${escapeHtml(t("search.empty"))}</p>`;
      } catch {
        results.innerHTML = `<p class="muted" role="alert">${escapeHtml(t("search.error"))}</p>`;
      }
    }
  }
  $("#year").textContent = new Intl.DateTimeFormat("fa-IR", { year: "numeric" }).format(new Date());
  const footer = document.querySelector("footer");
  if (footer && !footer.querySelector('a[href="/account.html"]')) {
    footer.insertAdjacentHTML("beforeend", '<a class="account-link" href="/account.html">حساب کاربری</a>');
  }
  applyTheme(getPreferredTheme(site.settings.defaultTheme));
  $("#theme-toggle").addEventListener("click", () => { const theme = document.body.classList.contains("light") ? "dark" : "light"; safeStorageSet("theme", theme); applyTheme(theme); });
  $("#contact-form")?.addEventListener("submit", async (event) => { event.preventDefault(); const form = event.currentTarget; const status = $(".form-status"); const button = form.querySelector("button"); button.disabled = true; status.textContent = t("form.sending"); try { const response = await fetchWithTimeout("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(form))) }); const data = await response.json(); if (!response.ok) throw new Error(data.error); status.textContent = t("form.success"); form.reset(); } catch (error) { status.textContent = error.name === "AbortError" ? t("form.timeout") : (error.message || t("form.error")); } finally { button.disabled = false; } });
} catch {
  showLoadError();
}
