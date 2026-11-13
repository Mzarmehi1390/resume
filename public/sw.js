const CACHE_NAME = "portfolio-shell-v12";
const APP_SHELL = ["/", "/work.html", "/about.html", "/journal.html", "/contact.html", "/post.html", "/search.html", "/privacy.html", "/terms.html", "/404.html", "/styles.css", "/styles/legacy.css", "/styles/tokens.css", "/styles/base.css", "/styles/layout.css", "/styles/components.css", "/styles/editorial.css", "/page.css", "/app.js", "/page.js", "/site-ui.js", "/i18n.js", "/theme-init.js", "/sw-register.js", "/favicon.svg", "/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin ||
      url.pathname.startsWith("/admin") || url.pathname.startsWith("/account") ||
      url.pathname.startsWith("/api/") || url.pathname.startsWith("/uploads/")) return;
  event.respondWith(
    fetch(event.request).then((response) => {
      if (response.ok && response.headers.get("cache-control") !== "no-store" && !response.headers.has("set-cookie")) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
      }
      return response;
    }    ).catch(() => caches.match(event.request).then((cached) => {
      if (cached) return cached;
      if (event.request.mode === "navigate") {
        const fallbackPath = url.pathname === "/post.html"
          ? "/post.html"
          : ["/", "/work.html", "/about.html", "/journal.html", "/contact.html", "/search.html", "/privacy.html", "/terms.html"].includes(url.pathname)
            ? url.pathname
            : "/404.html";
        return caches.match(fallbackPath);
      }
      return new Response("", { status: 503, statusText: "Offline" });
    }))
  );
});
