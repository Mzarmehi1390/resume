import { localizeProfile, localizeSite } from "../../application/content-localization.js";
import { resolveLocale } from "../../i18n/messages.js";

/**
 * Read-only public content API.
 * `?lang=en` returns the English overrides merged over the canonical content.
 */
export function handlePublicContentRoute(req, res, url, { sendJson, getProfile, getSite }) {
  if (req.method !== "GET") return false;

  const locale = resolveLocale(url.searchParams?.get?.("lang"));
  const isVersioned = url.pathname.startsWith("/api/v1/");
  const pathname = isVersioned ? url.pathname.replace("/api/v1/", "/api/") : url.pathname;

  if (pathname === "/api/profile") {
    sendJson(res, 200, localizeProfile(getProfile(), locale));
    return true;
  }

  if (pathname === "/api/site") {
    sendJson(res, 200, {
      ...localizeSite(getSite(), locale),
      profile: localizeProfile(getProfile(), locale),
      locale
    });
    return true;
  }

  return false;
}
