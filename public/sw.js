const CACHE_NAME = "portfolio-shell-v5";
const APP_SHELL = ["/", "/work.html", "/about.html", "/journal.html", "/contact.html", "/post.html", "/search.html", "/privacy.html", "/terms.html", "/404.html", "/styles.css", "/page.css", "/app.js", "/page.js", "/sw-register.js", "/favicon.svg", "/manifest.webmanifest"];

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
  if (event.request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/admin")) return;
  if (url.pathname === "/api/site" || url.pathname === "/api/profile") {
    event.respondWith(
      fetch(event.request).then((response) => {
        if (response.ok && response.headers.get("cache-control") !== "no-store" && !response.headers.has("set-cookie")) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      }).catch(() => caches.match(event.request).then((cached) => cached || new Response(JSON.stringify({ error: "offline" }), {
        status: 503,
        headers: { "Content-Type": "application/json" }
      })))
    );
    return;
  }
  if (url.pathname.startsWith("/api/")) return;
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
