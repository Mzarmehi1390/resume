import { validCustomElementDefinition, validPageCollection, validDesignTokens } from "./page-schema.js";
const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const TRANSLATED_LOCALES = ["en"];

export function isSafeHref(value) {
  if (typeof value !== "string" || !value || /[\u0000-\u001f\u007f\\]/.test(value)) return false;
  if (value === "#") return true;
  if (value.startsWith("/") && !value.startsWith("//")) return true;
  try {
    const url = new URL(value);
    return ["http:", "https:", "mailto:"].includes(url.protocol);
  } catch {
    return false;
  }
}

export function isStringArray(value, maxItems = 50, maxLength = 500) {
  return Array.isArray(value)
    && value.length <= maxItems
    && value.every((item) => typeof item === "string" && item.trim().length > 0 && item.length <= maxLength);
}

/** Accept an uploaded media path or an absolute HTTPS image URL. */
export function isSafeImageUrl(value) {
  if (typeof value !== "string" || value.length === 0 || value.length > 300) return false;
  if (/^\/uploads\/[0-9a-f-]{36}\.(png|jpg|webp|gif)$/i.test(value)) return true;
  return /^https:\/\/[^\s]+$/i.test(value);
}

/** Validate the canonical (untranslated) profile document. */
function validProfileContent(value) {
  return isRecord(value)
    && ["name", "role", "location", "availability", "bio"].every(
      (key) => typeof value[key] === "string" && value[key].trim().length > 0 && value[key].length <= 2_000
    )
    && (value.avatar === undefined || value.avatar === "" || isSafeImageUrl(value.avatar))
    && isStringArray(value.skills, 30, 100)
    && Array.isArray(value.stats)
    && value.stats.length <= 20
    && value.stats.every((item) => isRecord(item)
      && typeof item.value === "string" && item.value.length <= 120
      && typeof item.label === "string" && item.label.trim().length > 0 && item.label.length <= 160)
    && Array.isArray(value.projects)
    && value.projects.length <= 50
    && value.projects.every((item) => isRecord(item)
      && ["title", "type", "description", "tag", "accent"].every(
        (key) => typeof item[key] === "string" && item[key].length <= 500
      )
      && (item.href === undefined || isSafeHref(item.href)))
    && Array.isArray(value.experience)
    && value.experience.length <= 50
    && value.experience.every((item) => isRecord(item)
      && ["period", "company", "role", "description"].every(
        (key) => typeof item[key] === "string" && item[key].length <= 500
      ))
    && Array.isArray(value.socials)
    && value.socials.length <= 20
    && value.socials.every((item) => isRecord(item)
      && typeof item.label === "string" && item.label.trim().length > 0 && item.label.length <= 80
      && isSafeHref(item.href));
}

/**
 * A profile plus optional per-locale overrides. Each override is merged over the
 * canonical document and must still satisfy the same schema, so a translation
 * cannot introduce unsafe links or unbounded fields.
 */
export function validProfile(value) {
  if (!validProfileContent(value)) return false;
  if (value.i18n === undefined) return true;
  if (!isRecord(value.i18n)) return false;
  return Object.entries(value.i18n).every(([locale, override]) => {
    if (!TRANSLATED_LOCALES.includes(locale) || !isRecord(override)) return false;
    return validProfileContent({ ...value, ...override });
  });
}

/** Validate the canonical (untranslated) site document. */
function validSiteContent(value) {
  return isRecord(value)
    && isRecord(value.settings)
    && ["siteName", "tagline", "description", "defaultTheme"].every(
      (key) => typeof value.settings[key] === "string" && value.settings[key].length <= 500
    )
    && typeof value.settings.accent === "string"
    && /^#[0-9a-f]{6}$/i.test(value.settings.accent)
    && ["dark", "light"].includes(value.settings.defaultTheme)
    && typeof value.settings.showAvailability === "boolean"
    && Array.isArray(value.navigation)
    && value.navigation.length <= 20
    && value.navigation.every((item) => isRecord(item)
      && typeof item.label === "string" && item.label.trim().length > 0 && item.label.length <= 100
      && isSafeHref(item.href))
    && isStringArray(value.services, 30, 300)
    && Array.isArray(value.posts)
    && value.posts.length <= 100
    && value.posts.every((item) => isRecord(item)
      && ["slug", "title", "excerpt", "content", "date", "readTime"].every(
        (key) => typeof item[key] === "string" && item[key].length <= 10_000
      )
      && /^[a-z0-9-]+$/i.test(item.slug))
    && (value.testimonials === undefined || (
      Array.isArray(value.testimonials)
      && value.testimonials.length <= 50
      && value.testimonials.every((item) => isRecord(item)
        && ["quote", "author", "role"].every((key) => typeof item[key] === "string" && item[key].length <= 2_000))
    ))
    && (value.customElements === undefined || (Array.isArray(value.customElements)
      && value.customElements.length <= 50
      && value.customElements.every(validCustomElementDefinition)
      && new Set(value.customElements.map((item) => item.id)).size === value.customElements.length))
    && (value.pages === undefined || validPageCollection(value.pages, value.customElements || []))
    && (value.design === undefined || validDesignTokens(value.design));
}

/** A site document plus optional per-locale overrides (settings merge deeply). */
export function validSite(value) {
  if (!validSiteContent(value)) return false;
  if (value.i18n === undefined) return true;
  if (!isRecord(value.i18n)) return false;
  return Object.entries(value.i18n).every(([locale, override]) => {
    if (!TRANSLATED_LOCALES.includes(locale) || !isRecord(override)) return false;
    const merged = {
      ...value,
      ...override,
      settings: override.settings ? { ...value.settings, ...override.settings } : value.settings
    };
    return validSiteContent(merged);
  });
}
