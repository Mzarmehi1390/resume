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

function escapeSearchHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function initHeaderSearch(t) {
  const toggle = document.querySelector("#search-toggle");
  const panel = document.querySelector("#header-search");
  const form = document.querySelector("#header-search-form");
  const input = document.querySelector("#header-search-input");
  const results = document.querySelector("#header-search-results");
  if (!toggle || !panel || !form || !input || !results) return;

  let activeRequest = null;
  const locale = document.documentElement.lang === "en" ? "en" : "fa";
  const localePrefix = locale === "en" ? "/en" : "";
  const typeLabels = locale === "en"
    ? { project: "Project", post: "Journal", service: "Service", experience: "Experience", stat: "Stat" }
    : { project: "پروژه", post: "یادداشت", service: "خدمت", experience: "تجربه", stat: "آمار" };

  const close = ({ returnFocus = false } = {}) => {
    panel.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
    activeRequest?.abort();
    activeRequest = null;
    results.setAttribute("aria-busy", "false");
    if (returnFocus) toggle.focus();
  };

  toggle.addEventListener("click", () => {
    if (!panel.hidden) {
      close();
      return;
    }
    panel.hidden = false;
    toggle.setAttribute("aria-expanded", "true");
    input.focus();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const query = String(new FormData(form).get("q") || "").trim();
    if (!query) {
      input.focus();
      results.textContent = t("search.placeholder");
      return;
    }

    activeRequest?.abort();
    const controller = new AbortController();
    activeRequest = controller;
    results.setAttribute("aria-busy", "true");
    results.textContent = t("search.loading");

    try {
      const response = await fetch("/api/search?q=" + encodeURIComponent(query) + "&limit=5&lang=" + locale, {
        signal: controller.signal,
        cache: "no-store"
      });
      if (!response.ok) throw new Error("search_failed");
      const data = await response.json();
      if (activeRequest !== controller) return;
      const items = Array.isArray(data.items) ? data.items : [];
      const cards = items.map((item) => {
        const href = localePrefix + (String(item.href || "/").startsWith("/") ? item.href : "/");
        return '<a class="header-search-result" href="' + escapeSearchHtml(href) + '">' +
          '<span>' + escapeSearchHtml(typeLabels[item.type] || item.type) + '</span>' +
          '<strong>' + escapeSearchHtml(item.title) + '</strong>' +
          (item.excerpt ? '<small>' + escapeSearchHtml(item.excerpt) + '</small>' : '') +
          '</a>';
      }).join("");
      const allHref = localePrefix + "/search.html?q=" + encodeURIComponent(query);
      const summary = '<p class="header-search-summary">' + escapeSearchHtml(data.total) + ' ' +
        escapeSearchHtml(t("search.results")) + ' «' + escapeSearchHtml(query) + '»</p>';
      const more = data.total > 0
        ? '<a class="header-search-all" href="' + escapeSearchHtml(allHref) + '">' + escapeSearchHtml(t("search.viewAll")) + '</a>'
        : "";
      results.innerHTML = items.length
        ? summary + cards + more
        : '<p class="header-search-empty">' + escapeSearchHtml(t("search.empty")) + '</p>';
    } catch (error) {
      if (error.name !== "AbortError" && activeRequest === controller) {
        results.innerHTML = '<p class="header-search-error" role="alert">' + escapeSearchHtml(t("search.error")) + '</p>';
      }
    } finally {
      if (activeRequest === controller) {
        activeRequest = null;
        results.setAttribute("aria-busy", "false");
      }
    }
  });

  input.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown") {
      const firstResult = results.querySelector("a");
      if (firstResult) {
        event.preventDefault();
        firstResult.focus();
      }
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) close({ returnFocus: true });
  });
  document.addEventListener("click", (event) => {
    if (!panel.hidden && !panel.contains(event.target) && !toggle.contains(event.target)) close();
  });
}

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
    document.documentElement.dataset.theme === "dark" || document.body.classList.contains("dark") ? "dark" : "light"
  ));

  initHeaderSearch(t);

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
