import { LOCALE_META, messagesFor, resolveLocale } from "/locales.js";

const params = new URLSearchParams(location.search);
const locale = resolveLocale(document.documentElement.lang, params.get("lang"));
const messages = messagesFor(locale);

export const localeInfo = LOCALE_META[locale];
export const currentLocale = locale;
export const dir = localeInfo.dir;

export function t(key, variables = {}) {
  const template = messages[key] ?? key;
  return String(template).replace(/\{(\w+)\}/g, (match, name) => (name in variables ? String(variables[name]) : match));
}

const SELECTOR_KEYS = [
  ["a.skip-link", "skip"],
  ["footer a[href='/terms.html']", "footer.terms"],
  ["footer a[href='/privacy.html']", "footer.privacy"]
];

function applyTranslations(root = document) {
  for (const element of root.querySelectorAll("[data-i18n]")) {
    const value = messages[element.dataset.i18n];
    if (value) element.textContent = value;
  }
  for (const element of root.querySelectorAll("[data-i18n-aria]")) {
    const value = messages[element.dataset.i18nAria];
    if (value) element.setAttribute("aria-label", value);
  }
  for (const element of root.querySelectorAll("[data-i18n-placeholder]")) {
    const value = messages[element.dataset.i18nPlaceholder];
    if (value) element.setAttribute("placeholder", value);
  }
  for (const [selector, key] of SELECTOR_KEYS) {
    document.querySelectorAll(selector).forEach((element) => { element.textContent = t(key); });
  }
  document.querySelectorAll(".lang-switch").forEach((link) => {
    const visibleLanguage = link.textContent.trim();
    link.setAttribute("aria-label", `${t("lang.switch")} (${visibleLanguage})`);
  });
}

applyTranslations();
