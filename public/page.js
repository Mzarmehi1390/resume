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
const applyTheme = (theme) => { document.body.classList.toggle("light", theme === "light"); $("#theme-toggle").textContent = theme === "light" ? "☾" : "☼"; $("#theme-toggle").setAttribute("aria-label", theme === "light" ? "تغییر به تم تیره" : "تغییر به تم روشن"); };
const showLoadError = () => { $("#page-content").innerHTML = '<p class="muted" role="alert">بارگذاری اطلاعات ممکن نشد. لطفاً صفحه را دوباره بارگذاری کنید.</p>'; };

try {
  const response = await fetchWithTimeout("/api/site");
  if (!response.ok) throw new Error("site_load_failed");
  const site = await response.json();
  const post = page === "post" ? site.posts.find((item) => item.slug === new URLSearchParams(location.search).get("slug")) : null;
  document.documentElement.style.setProperty("--accent", site.settings.accent);
  document.title = `${page === "work" ? "پروژه‌ها" : page === "about" ? "درباره من" : page === "journal" ? "یادداشت‌ها" : page === "post" ? post?.title || "یادداشت" : "ارتباط"} — ${site.profile.name}`;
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
  menuToggle.addEventListener("click", () => { const open = menuToggle.getAttribute("aria-expanded") === "true"; menuToggle.setAttribute("aria-expanded", String(!open)); menuToggle.setAttribute("aria-label", open ? "باز کردن منو" : "بستن منو"); mobileNav.hidden = open; });
  mobileNav.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => { menuToggle.setAttribute("aria-expanded", "false"); menuToggle.setAttribute("aria-label", "باز کردن منو"); mobileNav.hidden = true; }));
  $("#page-title").textContent = page === "work" ? "کارهایی که اثر می‌گذارند." : page === "about" ? "یک نگاه دقیق به مسیر من." : page === "journal" ? "یادداشت‌هایی درباره ساختن." : page === "post" ? (post?.title || "یادداشت پیدا نشد.") : "بیایید درباره ایده شما حرف بزنیم.";
  if (page === "work") $("#page-content").innerHTML = `<div class="page-grid">${site.profile.projects.map((project, index) => `<article class="project-card ${escapeHtml(project.accent)}"><div class="project-visual"><span>0${index + 1}</span><div class="project-shape"></div></div><div class="project-meta"><div><h3>${escapeHtml(project.title)}</h3><span>${escapeHtml(project.type)}</span></div><span class="project-tag">${escapeHtml(project.tag)}</span></div><p>${escapeHtml(project.description)}</p></article>`).join("")}</div>`;
  if (page === "about") $("#page-content").innerHTML = `<div class="editorial-grid"><div><p class="large-copy">${escapeHtml(site.profile.bio)}</p><h2>خدمات</h2><ul class="service-list">${site.services.map((service) => `<li>${escapeHtml(service)} <span>↗</span></li>`).join("")}</ul></div><div class="quote-card glass">“${escapeHtml(site.testimonials[0]?.quote || "")}”<strong>${escapeHtml(site.testimonials[0]?.author || "")}</strong><small>${escapeHtml(site.testimonials[0]?.role || "")}</small></div></div>`;
  if (page === "journal") $("#page-content").innerHTML = `<div class="journal-list">${site.posts.map((post) => `<article class="journal-item"><span>${escapeHtml(post.date)} · ${escapeHtml(post.readTime)}</span><div><h2>${escapeHtml(post.title)}</h2><p>${escapeHtml(post.excerpt)}</p><a href="/post.html?slug=${encodeURIComponent(post.slug)}">ادامه مطلب ↗</a></div></article>`).join("")}</div>`;
  if (page === "post") $("#page-content").innerHTML = post ? `<article class="post-article"><span class="kicker">${escapeHtml(post.date)} · ${escapeHtml(post.readTime)}</span><h2>${escapeHtml(post.title)}</h2><p class="large-copy">${escapeHtml(post.content || post.excerpt)}</p><a class="button button-accent" href="/journal.html">بازگشت به یادداشت‌ها ↗</a></article>` : `<p class="muted">این یادداشت پیدا نشد.</p>`;
  if (page === "contact") $("#page-content").innerHTML = `<div class="contact-layout"><div><p class="large-copy">برای شروع یک همکاری خوب، چند خط درباره ایده یا چالش‌تان بنویسید.</p><p class="muted">پاسخ‌گویی معمولاً در کمتر از ۲۴ ساعت انجام می‌شود.</p></div><form id="contact-form" class="glass page-form"><div class="honeypot" aria-hidden="true"><label>وب‌سایت<input name="website" tabindex="-1" autocomplete="off"></label></div><label>نام شما<input name="name" autocomplete="name" required></label><label>ایمیل<input name="email" type="email" autocomplete="email" required></label><label>پیام شما<textarea name="message" rows="7" required></textarea></label><button class="button button-accent" type="submit">ارسال پیام ↗</button><output class="form-status" role="status" aria-live="polite"></output></form></div>`;
  $("#year").textContent = new Intl.DateTimeFormat("fa-IR", { year: "numeric" }).format(new Date());
  const footer = document.querySelector("footer");
  if (footer && !footer.querySelector('a[href="/account.html"]')) {
    footer.insertAdjacentHTML("beforeend", '<a class="account-link" href="/account.html">حساب کاربری</a>');
  }
  applyTheme(getPreferredTheme(site.settings.defaultTheme));
  $("#theme-toggle").addEventListener("click", () => { const theme = document.body.classList.contains("light") ? "dark" : "light"; safeStorageSet("theme", theme); applyTheme(theme); });
  $("#contact-form")?.addEventListener("submit", async (event) => { event.preventDefault(); const form = event.currentTarget; const status = $(".form-status"); const button = form.querySelector("button"); button.disabled = true; status.textContent = "در حال ارسال..."; try { const response = await fetchWithTimeout("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(form))) }); const data = await response.json(); if (!response.ok) throw new Error(data.error); status.textContent = data.message; form.reset(); } catch (error) { status.textContent = error.name === "AbortError" ? "پاسخ‌گویی سرور طول کشید. لطفاً دوباره تلاش کنید." : error.message || "ارسال پیام ناموفق بود."; } finally { button.disabled = false; } });
} catch {
  showLoadError();
}
