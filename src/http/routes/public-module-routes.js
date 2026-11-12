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
 * Accent colour as a cacheable CSS file.
 * Serving the theme as a stylesheet avoids inline styles (blocked by our CSP)
 * while keeping the brand colour available before JavaScript runs.
 */
export function handleThemeRoute(req, res, url, { getSite, headers }) {
  if (!["GET", "HEAD"].includes(req.method) || url.pathname !== "/theme.css") return false;
  const accent = getSite()?.settings?.accent;
  if (typeof accent !== "string" || !/^#[0-9a-f]{6}$/i.test(accent)) return false;
  res.writeHead(200, {
    ...headers,
    "Content-Type": "text/css; charset=utf-8",
    "Cache-Control": "no-cache"
  });
  res.end(req.method === "HEAD" ? undefined : `:root{--accent:${accent};--color-accent:${accent}}\n:root[data-theme="dark"]{--color-accent:color-mix(in srgb,var(--accent) 65%,#fff)}\n`);
  return true;
}
