import { currentLocale, t } from "/i18n.js";

const $ = (selector) => document.querySelector(selector);
const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[character]);
const safeStorageGet = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const safeStorageSet = (key, value) => { try { localStorage.setItem(key, value); } catch { /* storage may be unavailable */ } };
const fetchWithTimeout = (url, options = {}, timeoutMs = 8_000) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...options, signal: controller.signal }).finally(() => clearTimeout(timeout));
};

const THEME_ICONS = {
  light: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M20.5 15.2A8.5 8.5 0 0 1 8.8 3.5 8.7 8.7 0 1 0 20.5 15.2Z"/></svg>',
  dark: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>'
};

function applyTheme(theme) {
  const light = theme === "light";
  document.body.classList.toggle("light", light);
  document.body.classList.toggle("dark", !light);
  const toggle = $("#theme-toggle");
  if (!toggle) return;
  toggle.innerHTML = light ? THEME_ICONS.light : THEME_ICONS.dark;
  toggle.setAttribute("aria-label", light ? t("theme.dark") : t("theme.light"));
}

// Page bodies are rendered by the server from the same templates used by the
// client, so this module only wires interactions.
applyTheme(safeStorageGet("theme") || (document.body.classList.contains("light") ? "light" : "dark"));
$("#theme-toggle")?.addEventListener("click", () => {
  const theme = document.body.classList.contains("light") ? "dark" : "light";
  safeStorageSet("theme", theme);
  applyTheme(theme);
});

// Secondary-page shells share the same accessible mobile navigation as the home page.
if (!$("#menu-toggle") && $(".site-header") && $("#site-nav")) {
  const desktopNav = $("#site-nav");
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.id = "menu-toggle";
  toggle.className = "icon-button menu-toggle";
  toggle.setAttribute("aria-expanded", "false");
  toggle.setAttribute("aria-controls", "mobile-nav");
  toggle.setAttribute("aria-label", t("menu.open"));
  toggle.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
  const mobile = document.createElement("nav");
  mobile.id = "mobile-nav";
  mobile.className = "mobile-nav";
  mobile.setAttribute("aria-label", t("menu.open"));
  mobile.hidden = true;
  desktopNav.querySelectorAll("a").forEach((link) => mobile.append(link.cloneNode(true)));
  $(".site-header").append(toggle, mobile);
}

const menuToggle = $("#menu-toggle");
const mobileNav = $("#mobile-nav");
if (menuToggle && mobileNav) {
  const closeMenu = () => {
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", t("menu.open"));
    mobileNav.hidden = true;
  };
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") closeMenu(); });
  menuToggle.addEventListener("click", () => {
    const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
    menuToggle.setAttribute("aria-expanded", String(!isOpen));
    menuToggle.setAttribute("aria-label", isOpen ? t("menu.open") : t("menu.close"));
    mobileNav.hidden = isOpen;
  });
  mobileNav.querySelectorAll("a").forEach((link) => link.addEventListener("click", closeMenu));
}

$("#contact-form")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const status = $(".form-status");
  const button = form.querySelector("button");
  button.disabled = true;
  status.textContent = t("form.sending");
  try {
    const response = await fetchWithTimeout("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(new FormData(form)))
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    status.textContent = t("form.success");
    form.reset();
  } catch (error) {
    status.textContent = error.name === "AbortError" ? t("form.timeout") : (error.message || t("form.error"));
  } finally {
    button.disabled = false;
  }
});

const searchPath = currentLocale === "en" ? "/en/search.html" : "/search.html";
const searchForm = $("#search-form");
if (searchForm) {
  searchForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const value = String(new FormData(searchForm).get("q") || "").trim();
    location.href = `${searchPath}?q=${encodeURIComponent(value)}`;
  });

  const params = new URLSearchParams(location.search);
  const query = (params.get("q") || "").trim();
  const requestedPage = Math.max(1, Number(params.get("page") || 1) || 1);
  if (query) {
    const results = $("#search-results");
    const typeLabels = currentLocale === "en"
      ? { project: "Project", post: "Journal", service: "Service", experience: "Experience", stat: "Stat" }
      : { project: "پروژه", post: "یادداشت", service: "خدمت", experience: "تجربه", stat: "آمار" };
    results.innerHTML = `<p class="muted">${escapeHtml(t("search.label"))}…</p>`;
    try {
      const response = await fetchWithTimeout(`/api/search?q=${encodeURIComponent(query)}&page=${requestedPage}&limit=8`);
      if (!response.ok) throw new Error("search_failed");
      const data = await response.json();
      const items = data.items.map((item) => `<article class="search-result"><span>${escapeHtml(typeLabels[item.type] || item.type)}</span><h2><a href="${escapeHtml(item.href)}">${escapeHtml(item.title)}</a></h2>${item.excerpt ? `<p>${escapeHtml(item.excerpt)}</p>` : ""}${item.meta ? `<small>${escapeHtml(item.meta)}</small>` : ""}</article>`).join("");
      const pagination = data.pages > 1
        ? `<nav class="pagination" aria-label="${escapeHtml(t("search.pagination"))}">${Array.from({ length: data.pages }, (_, index) => `<a href="${searchPath}?q=${encodeURIComponent(query)}&page=${index + 1}"${index + 1 === data.page ? ' aria-current="page"' : ""}>${index + 1}</a>`).join("")}</nav>`
        : "";
      results.innerHTML = data.items.length
        ? `<p class="muted">${data.total} ${escapeHtml(t("search.results"))} «${escapeHtml(query)}»</p>${items}${pagination}`
        : `<p class="muted">${escapeHtml(t("search.empty"))}</p>`;
    } catch {
      results.innerHTML = `<p class="muted" role="alert">${escapeHtml(t("search.error"))}</p>`;
    }
  }
}
