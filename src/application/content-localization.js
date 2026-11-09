import { DEFAULT_LOCALE, isLocale } from "../i18n/messages.js";

const PROFILE_FIELDS = ["name", "role", "location", "availability", "bio", "skills", "stats", "projects", "experience", "socials"];

function stripI18n(value) {
  const { i18n: _ignored, ...rest } = value;
  return rest;
}

/**
 * Resolve public content for a locale.
 *
 * Overrides are stored next to the default content (`profile.i18n.en`), so the
 * canonical Persian content stays the single source of truth and a missing
 * translation falls back field by field instead of producing an empty page.
 */
export function localizeProfile(profile, locale) {
  if (!profile || typeof profile !== "object") return profile;
  const base = stripI18n(profile);
  if (!isLocale(locale) || locale === DEFAULT_LOCALE) return base;
  const override = profile.i18n?.[locale];
  if (!override || typeof override !== "object") return base;
  const localized = { ...base };
  for (const field of PROFILE_FIELDS) {
    if (override[field] !== undefined) localized[field] = override[field];
  }
  return localized;
}

export function localizeSite(site, locale) {
  if (!site || typeof site !== "object") return site;
  const base = stripI18n(site);
  if (!isLocale(locale) || locale === DEFAULT_LOCALE) return base;
  const override = site.i18n?.[locale];
  if (!override || typeof override !== "object") return base;
  return {
    ...base,
    settings: override.settings ? { ...base.settings, ...override.settings } : base.settings,
    navigation: override.navigation ?? base.navigation,
    services: override.services ?? base.services,
    posts: override.posts ?? base.posts,
    testimonials: override.testimonials ?? base.testimonials
  };
}

export function localizeContent({ profile, site }, locale) {
  return {
    profile: localizeProfile(profile, locale),
    site: localizeSite(site, locale),
    locale: isLocale(locale) ? locale : DEFAULT_LOCALE
  };
}
