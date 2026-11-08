import { extname, join, normalize, relative } from "node:path";

/**
 * Serve public assets after API routes have had a chance to respond.
 * Filesystem and response helpers are injected to keep the boundary testable.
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

  if (url.pathname.startsWith("/api/")) {
    sendJson(res, 404, { error: "مسیر API پیدا نشد." });
    return true;
  }

  const requested = url.pathname === "/" ? "/index.html" : url.pathname;
  const filePath = normalize(join(publicDir, requested));
  if (relative(publicDir, filePath).startsWith("..") || !existsSync(filePath)) {
    const notFound = await new Promise((resolve) => {
      readFile(join(publicDir, "404.html"), "utf8", (_, content) => resolve(content));
    });
    res.writeHead(404, { ...headers, "Content-Type": "text/html; charset=utf-8" });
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
      const cacheControl = url.pathname.startsWith("/admin")
        ? "no-store"
        : extname(filePath) === ".html"
          ? "no-cache"
          : "public, max-age=86400";
      res.writeHead(200, {
        ...headers,
        "Content-Type": contentTypes[extname(filePath)] || "application/octet-stream",
        "Cache-Control": cacheControl
      });
      res.end(req.method === "HEAD" ? undefined : content);
      resolve();
    });
  });
  return true;
}
