import { t } from "/i18n.js";

const $ = (selector) => document.querySelector(selector);
const safeStorageGet = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const safeStorageSet = (key, value) => { try { localStorage.setItem(key, value); } catch { /* storage may be unavailable */ } };
const fetchWithTimeout = (url, options = {}, timeoutMs = 8_000) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...options, signal: controller.signal }).finally(() => clearTimeout(timeout));
};

function applyTheme(theme) {
  const light = theme === "light";
  document.body.classList.toggle("light", light);
  const toggle = $("#theme-toggle");
  if (!toggle) return;
  toggle.textContent = light ? "☾" : "☼";
  toggle.setAttribute("aria-label", light ? t("theme.dark") : t("theme.light"));
}

// The server already rendered the default theme and content. Only the visitor's
// saved preference and the interactive behaviours are applied here.
applyTheme(safeStorageGet("theme") || (document.body.classList.contains("light") ? "light" : "dark"));
$("#theme-toggle")?.addEventListener("click", () => {
  const theme = document.body.classList.contains("light") ? "dark" : "light";
  safeStorageSet("theme", theme);
  applyTheme(theme);
});

const menuToggle = $("#menu-toggle");
const mobileNav = $("#mobile-nav");
if (menuToggle && mobileNav) {
  const closeMenu = () => {
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", t("menu.open"));
    mobileNav.hidden = true;
  };
  menuToggle.addEventListener("click", () => {
    const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
    menuToggle.setAttribute("aria-expanded", String(!isOpen));
    menuToggle.setAttribute("aria-label", isOpen ? t("menu.open") : t("menu.close"));
    mobileNav.hidden = isOpen;
  });
  mobileNav.querySelectorAll("a").forEach((link) => link.addEventListener("click", closeMenu));
}

$("#print-resume")?.addEventListener("click", () => window.print());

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
