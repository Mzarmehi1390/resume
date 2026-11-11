import { join } from "node:path";

const MODULES = Object.freeze({
  "/locales.js": { file: join("src", "i18n", "messages.js"), maxAge: 3600 }
});

/**
 * Serve the shared, dependency-free i18n catalogue as a browser ES module.
 *
 * The same source file is imported by the server, so the catalogue cannot drift
 * between server-rendered metadata and client-rendered UI.
 */
export async function handlePublicModuleRoute(req, res, url, {
  readFile,
  rootDirectory,
  headers
}) {  if (!["GET", "HEAD"].includes(req.method)) return false;
  const module = MODULES[url.pathname];
  if (!module) return false;
  try {
    const body = await readFile(join(rootDirectory, module.file), "utf8");
    res.writeHead(200, {
      ...headers,
      "Content-Type": "text/javascript; charset=utf-8",
      "Cache-Control": `public, max-age=${module.maxAge}`
    });
    res.end(req.method === "HEAD" ? undefined : body);
  } catch {
    return false;
  }
  return true;
}

/**
 * Serve validated design tokens and shared block styles without inline CSS.
 */
export function handleThemeRoute(req, res, url, {
  getSite, getDraftSite = getSite, authorize = () => false, headers
}) {
  if (!["GET", "HEAD"].includes(req.method) || url.pathname !== "/theme.css") return false;
  const preview = (url.searchParams?.get("preview") ?? new URLSearchParams(url.search || "").get("preview")) === "1";
  if (preview && !authorize(req, "content:read")) {
    res.writeHead(403, {
      ...headers,
      "Content-Type": "text/css; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow"
    });
    res.end();
    return true;
  }
  const site = preview ? getDraftSite() : getSite();
  const design = site?.design && typeof site.design === "object" ? site.design : {};
  const validColor = (value, fallback) => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
  const radius = ({ small: "8px", medium: "16px", large: "24px" })[design.radius] || "16px";
  const font = ({ system: "system-ui, sans-serif", vazirmatn: "Vazirmatn, system-ui, sans-serif", inter: "Inter, system-ui, sans-serif" })[design.font] || "system-ui, sans-serif";
  const accent = validColor(design.accent, validColor(site?.settings?.accent, "#6d5dfc"));
  const vars = [
    ":root{--accent:" + accent + ";--cms-surface:" + validColor(design.surface, "#ffffff") + ";--cms-surface-muted:" + validColor(design.surfaceMuted, "#f5f5f5") + ";--cms-text:" + validColor(design.text, "#171717") + ";--cms-muted:" + validColor(design.muted, "#737373") + ";--cms-radius:" + radius + ";--cms-font:" + font + "}",
    ".cms-page{font-family:var(--cms-font);color:var(--cms-text)}",
    ".cms-block{margin-inline:auto;max-width:72rem;padding:clamp(1rem,4vw,3rem)}",
    ".cms-align-center{text-align:center}.cms-align-end{text-align:end}",
    ".cms-bg-surface{background:var(--cms-surface);border-radius:var(--cms-radius)}",
    ".cms-bg-accent{background:color-mix(in srgb,var(--accent) 12%,transparent);border-radius:var(--cms-radius)}",
    ".cms-space-compact{padding-block:1rem}.cms-space-spacious{padding-block:4rem}",
    ".cms-columns{display:grid;grid-template-columns:repeat(var(--cms-column-count,2),minmax(0,1fr));gap:1.5rem}",
    ".cms-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr));gap:1.5rem}",
    ".cms-card{padding:1.25rem;background:var(--cms-surface);border-radius:var(--cms-radius)}",
    ".cms-custom-element{display:block;width:100%;min-height:4rem;border:0}.cms-image{display:block;max-width:100%;height:auto;border-radius:var(--cms-radius)}",
    ".cms-spacer{padding:0!important}",
    ...Array.from({length:30},(_,index)=>".cms-spacer--"+((index+1)*8)+"{height:"+((index+1)*8)+"px}")
  ].join("\n");
  res.writeHead(200, {
    ...headers,
    "Content-Type": "text/css; charset=utf-8",
    "Cache-Control": preview ? "no-store" : "no-cache",
    ...(preview ? {"X-Robots-Tag":"noindex, nofollow"} : {})
  });
  res.end(req.method === "HEAD" ? undefined : vars);
  return true;
}
