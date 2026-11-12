import { currentLocale, t } from "/i18n.js";

const $ = (selector) => document.querySelector(selector);
const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[character]);
const safeStorageGet = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const safeStorageSet = (key, value) => { try { localStorage.setItem(key, value); } catch { /* storage may be unavailable */ } };
const safeCookieGet = (key) => document.cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith(key + "="))?.slice(key.length + 1) || null;
const safeCookieSet = (key, value) => { document.cookie = `${key}=${value}; Path=/; Max-Age=31536000; SameSite=Lax`; };
const fetchWithTimeout = (url, options = {}, timeoutMs = 8_000) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...options, signal: controller.signal }).finally(() => clearTimeout(timeout));
};

function applyTheme(theme) {
  const light = theme === "light";
  document.documentElement.dataset.theme = light ? "light" : "dark";
  document.body.classList.toggle("light", light);
  document.body.classList.toggle("dark", !light);
  const toggle = $("#theme-toggle");
  if (toggle) toggle.setAttribute("aria-label", light ? t("theme.dark") : t("theme.light"));
}

// Page bodies are rendered by the server from the same templates used by the
// client, so this module only wires interactions.
applyTheme(safeCookieGet("theme") || safeStorageGet("theme") || (document.documentElement.dataset.theme === "light" || document.body.classList.contains("light") ? "light" : "dark"));
$("#theme-toggle")?.addEventListener("click", () => {
  const theme = document.body.classList.contains("light") ? "dark" : "light";
  safeStorageSet("theme", theme);
  safeCookieSet("theme", theme);
  applyTheme(theme);
});

const menuToggle = $("#menu-toggle");
const mobileNav = $("#mobile-nav");
if (menuToggle && mobileNav) {
  const closeMenu = ({ returnFocus = false } = {}) => {
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", t("menu.open"));
    mobileNav.hidden = true;
    if (returnFocus) menuToggle.focus();
  };
  menuToggle.addEventListener("click", () => {
    const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
    menuToggle.setAttribute("aria-expanded", String(!isOpen));
    menuToggle.setAttribute("aria-label", isOpen ? t("menu.open") : t("menu.close"));
    mobileNav.hidden = isOpen;
    if (!isOpen) mobileNav.querySelector("a")?.focus();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menuToggle.getAttribute("aria-expanded") === "true") closeMenu({ returnFocus: true });
  });
  document.addEventListener("click", (event) => {
    if (!mobileNav.hidden && !mobileNav.contains(event.target) && !menuToggle.contains(event.target)) closeMenu();
  });
  mobileNav.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => closeMenu()));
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
