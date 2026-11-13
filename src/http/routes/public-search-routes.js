import { resolveLocale } from "../../i18n/messages.js";

export function handlePublicSearchRoute(req, res, url, { sendJson, searchService }) {
  if (!["/api/search", "/api/v1/search"].includes(url.pathname) || req.method !== "GET") return false;

  const query = url.searchParams.get("q") || "";
  const type = url.searchParams.get("type") || "all";
  const page = Number(url.searchParams.get("page") || "1");
  const limit = Number(url.searchParams.get("limit") || "10");
  const locale = resolveLocale(url.searchParams.get("lang"));

  try {
    const result = searchService.search({ query, type, page, limit, locale });
    sendJson(res, 200, result);
  } catch {
    sendJson(res, 400, { error: "عبارت جستجو یا فیلترهای آن معتبر نیست." });
  }
  return true;
}
