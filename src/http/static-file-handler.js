import { extname, join, normalize, relative } from "node:path";
import { encodeBody, etagFor, isNotModified } from "./content-encoding.js";

const CACHE_POLICIES = Object.freeze({
  ".css": "no-cache",
  ".js": "no-cache",
  ".html": "no-cache",
  ".json": "no-cache",
  ".webmanifest": "no-cache",
  ".svg": "public, max-age=604800",
  ".png": "public, max-age=604800",
  ".jpg": "public, max-age=604800",
  ".jpeg": "public, max-age=604800",
  ".webp": "public, max-age=604800",
  ".ico": "public, max-age=604800",
  ".txt": "public, max-age=3600",
  ".xml": "public, max-age=3600"
});

function cachePolicy(pathname, extension) {
  if (pathname.startsWith("/admin") || pathname.startsWith("/account")) return "no-store";
  return CACHE_POLICIES[extension] || "public, max-age=86400";
}

/**
 * Serve public assets after API routes have had a chance to respond.
 *
 * Responses carry a content ETag and support conditional requests (304) and
 * gzip, so repeat navigation stays cheap without letting stale CSS/JS linger:
 * documents and scripts revalidate, while images are cached for a week.
 */
export async function handleStaticFile(req, res, url, {
  publicDir,
  headers,
  contentTypes,
  existsSync,
  readFile,
  sendJson
}) {
  if (!["GET", "HEAD"].includes(req.method)) {
    sendJson(res, 405, { error: "Method not allowed" });
    return true;
  }

  if (url.pathname === "/account.html" || url.pathname === "/en/account.html") {
    sendJson(res, 404, { error: "این مسیر دیگر در دسترس نیست." });
    return true;
  }

  if (url.pathname.startsWith("/api/")) {
    sendJson(res, 404, { error: "مسیر API پیدا نشد." });
    return true;
  }

  const requested = url.pathname === "/" ? "/index.html" : url.pathname;
  let filePath;
  try {
    filePath = normalize(join(publicDir, requested));
  } catch {
    sendJson(res, 400, { error: "مسیر درخواست معتبر نیست." });
    return true;
  }
  if (requested.includes("\0") || relative(publicDir, filePath).startsWith("..") || !existsSync(filePath)) {
    const notFound = await new Promise((resolve) => {
      readFile(join(publicDir, "404.html"), "utf8", (_, content) => resolve(content));
    });
    res.writeHead(404, { ...headers, "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" });
    res.end(notFound || "Not found");
    return true;
  }

  await new Promise((resolve) => {
    readFile(filePath, (error, content) => {
      if (error) {
        sendJson(res, 500, { error: "Could not read file" });
        resolve();
        return;
      }
      const extension = extname(filePath);
      const contentType = contentTypes[extension] || "application/octet-stream";
      const cacheControl = cachePolicy(url.pathname, extension);
      const etag = etagFor(content);

      if (isNotModified(req, etag)) {
        res.writeHead(304, {
          ...headers,
          "ETag": etag,
          "Cache-Control": cacheControl,
          "Vary": "Accept-Encoding"
        });
        res.end();
        resolve();
        return;
      }

      const encoded = cacheControl === "no-store" || extension === ".ico"
        ? { body: content, encoding: null }
        : encodeBody(req, content, contentType);
      const responseHeaders = {
        ...headers,
        "Content-Type": contentType,
        "Cache-Control": cacheControl,
        "ETag": etag,
        "Vary": "Accept-Encoding"
      };
      if (encoded.encoding) responseHeaders["Content-Encoding"] = encoded.encoding;
      res.writeHead(200, responseHeaders);
      res.end(req.method === "HEAD" ? undefined : encoded.body);
      resolve();
    });
  });
  return true;
}
