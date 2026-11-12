const safeStorageGet = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const safeStorageSet = (key, value) => { try { localStorage.setItem(key, value); } catch { /* storage may be unavailable */ } };
const safeCookieGet = (key) => {
  try {
    return document.cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith(key + "="))?.slice(key.length + 1) || null;
  } catch { return null; }
};
const safeCookieSet = (key, value) => {
  try {
    const secure = location.protocol === "https:" ? "; Secure" : "";
    document.cookie = key + "=" + value + "; Path=/; Max-Age=31536000; SameSite=Lax" + secure;
  } catch { /* theme remains functional without cookies */ }
};

export function initSiteControls(t) {
  const applyTheme = (theme) => {
    const light = theme === "light";
    document.documentElement.dataset.theme = light ? "light" : "dark";
    document.body.classList.toggle("light", light);
    document.body.classList.toggle("dark", !light);
    const toggle = document.querySelector("#theme-toggle");
    if (toggle) toggle.setAttribute("aria-label", light ? t("theme.dark") : t("theme.light"));
  };

  applyTheme(safeCookieGet("theme") || safeStorageGet("theme") || (
    document.documentElement.dataset.theme === "light" || document.body.classList.contains("light") ? "light" : "dark"
  ));

  document.querySelector("#theme-toggle")?.addEventListener("click", () => {
    const theme = document.body.classList.contains("light") ? "dark" : "light";
    safeStorageSet("theme", theme);
    safeCookieSet("theme", theme);
    applyTheme(theme);
  });

  const menuToggle = document.querySelector("#menu-toggle");
  const mobileNav = document.querySelector("#mobile-nav");
  if (!menuToggle || !mobileNav) return;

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
