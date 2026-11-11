import { localizeProfile, localizeSite } from "./content-localization.js";
import { isLocale, localePath } from "../i18n/messages.js";

/**
 * In-memory search over published content.
 *
 * The content snapshot is small (bounded by the domain schema), so a scanned
 * search is simpler and safer than maintaining a second index that could drift.
 * Persian/Arabic normalization makes queries tolerant of ZWNJ, diacritics, and
 * the Arabic/Persian variants of yeh and kaf.
 */
const CONTROL_CHARACTERS = /[\u200b-\u200f\u202a-\u202e]/g;
const DIACRITICS = /[\u064b-\u0652]/g;

export function normalizeSearchText(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(CONTROL_CHARACTERS, "")
    .replace(/[ىي]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(DIACRITICS, "")
    .replace(/\s+/g, " ")
    .trim();
}

function excerptOf(text, terms, maxLength = 180) {
  const source = String(text ?? "").replace(/\s+/g, " ").trim();
  if (source.length <= maxLength) return source;
  const normalized = normalizeSearchText(source);
  let index = -1;
  for (const term of terms) {
    index = normalized.indexOf(term);
    if (index >= 0) break;
  }
  if (index < 0) return `${source.slice(0, maxLength).trim()}…`;
  const start = Math.max(0, index - 40);
  const end = Math.min(source.length, start + maxLength);
  return `${start > 0 ? "…" : ""}${source.slice(start, end).trim()}${end < source.length ? "…" : ""}`;
}

function pageText(blocks) {
  const values = [];
  for (const block of blocks || []) {
    if (block.type === "columns") {
      for (const column of block.data.columns || []) values.push(pageText(column));
      continue;
    }
    if (block.type === "customElement") continue;
    for (const key of ["eyebrow", "title", "heading", "body", "caption", "label"]) {
      if (typeof block.data?.[key] === "string") values.push(block.data[key]);
    }
    if (Array.isArray(block.data?.paragraphs)) values.push(...block.data.paragraphs.filter((item) => typeof item === "string"));
  }
  return values.join(" ");
}

function collectEntries(profile, site, locale) {
  const entries = [];
  for (const [index, project] of (profile.projects || []).entries()) {
    entries.push({
      type: "project",
      title: project.title,
      excerpt: project.description,
      meta: project.type,
      tags: [project.tag].filter(Boolean),
      href: localePath(`/work.html#project-${index + 1}`, locale)
    });
  }
  for (const post of site.posts || []) {
    entries.push({
      type: "post",
      title: post.title,
      excerpt: post.excerpt,
      meta: [post.date, post.readTime].filter(Boolean).join(" · "),
      tags: [],
      href: localePath(`/post.html?slug=${encodeURIComponent(post.slug)}`, locale),
      body: post.content
    });
  }
  for (const page of (site.pages || []).filter((item) => item.locale === locale)) {
    entries.push({
      type: "page",
      title: page.title,
      excerpt: page.description,
      meta: "",
      tags: [],
      href: localePath(page.path, locale),
      body: pageText(page.blocks)
    });
  }
  for (const [index, service] of (site.services || []).entries()) {
    entries.push({
      type: "service",
      title: service,
      excerpt: "",
      meta: "",
      tags: [],
      href: localePath(`/about.html#service-${index + 1}`, locale)
    });
  }
  for (const [index, item] of (profile.experience || []).entries()) {
    entries.push({
      type: "experience",
      title: `${item.role} — ${item.company}`,
      excerpt: item.description,
      meta: item.period,
      tags: [],
      href: localePath(`/#experience-${index + 1}`, locale)
    });
  }
  for (const [index, stat] of (profile.stats || []).entries()) {
    entries.push({
      type: "stat",
      title: `${stat.value} ${stat.label}`,
      excerpt: "",
      meta: "",
      tags: [],
      href: localePath("/#stats", locale)
    });
  }
  return entries;
}

export function createSearchService({ getProfile, getSite }) {
  if (typeof getProfile !== "function" || typeof getSite !== "function") {
    throw new TypeError("Search service requires profile and site getters");
  }

  return Object.freeze({
    search({ query = "", type = "all", page = 1, limit = 10, locale = "fa" } = {}) {
      if (typeof query !== "string" || query.length > 200) throw new TypeError("Search query is invalid");
      if (!Number.isInteger(page) || page < 1) throw new TypeError("Search page must be a positive integer");
      if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw new TypeError("Search limit must be between 1 and 50");
      if (!["all", "project", "post", "page", "service", "experience", "stat"].includes(type)) {
        throw new TypeError("Search type is invalid");
      }

      const terms = normalizeSearchText(query).split(" ").filter(Boolean).slice(0, 8);
      const normalizedQuery = terms.join(" ");
      if (!terms.length) {
        return { query: "", type, page, limit, total: 0, pages: 0, items: [] };
      }

      const resolvedLocale = isLocale(locale) ? locale : "fa";
      const localizedProfile = localizeProfile(getProfile(), resolvedLocale);
      const localizedSite = localizeSite(getSite(), resolvedLocale);
      const entries = collectEntries(localizedProfile, localizedSite, resolvedLocale)
        .filter((entry) => type === "all" || entry.type === type);

      const scored = [];
      for (const entry of entries) {
        const title = normalizeSearchText(entry.title);
        const meta = normalizeSearchText(entry.meta);
        const excerpt = normalizeSearchText(entry.excerpt);
        const tags = normalizeSearchText((entry.tags || []).join(" "));
        const body = normalizeSearchText(entry.body);
        const haystack = `${title} ${meta} ${excerpt} ${tags} ${body}`;
        if (!terms.every((term) => haystack.includes(term))) continue;
        let score = 0;
        for (const term of terms) {
          if (title.includes(term)) score += title === term ? 8 : 5;
          if (tags.includes(term)) score += 3;
          if (meta.includes(term)) score += 2;
          if (excerpt.includes(term)) score += 1;
          if (body.includes(term)) score += 1;
        }
        if (normalizedQuery && title.includes(normalizedQuery)) score += 4;
        scored.push({
          type: entry.type,
          title: entry.title,
          excerpt: excerptOf(entry.excerpt || entry.body, terms),
          meta: entry.meta || "",
          href: entry.href,
          score
        });
      }

      scored.sort((left, right) => right.score - left.score || left.title.localeCompare(right.title, "fa"));
      const total = scored.length;
      const pages = total === 0 ? 0 : Math.ceil(total / limit);
      const offset = (page - 1) * limit;
      return {
        query,
        type,
        page,
        limit,
        total,
        pages,
        items: scored.slice(offset, offset + limit)
      };
    }
  });
}
