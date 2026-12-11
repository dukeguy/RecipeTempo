// RecipeTempo service worker.
//
// This app is already localStorage-only for everything except two things:
// the initial page load (HTML/JS/CSS) and the "import recipe from URL"
// feature (which genuinely needs the network). This worker exists purely so
// the app shell can still open with no signal, by opportunistically caching
// what gets fetched while online and serving that back when a fetch fails.
//
// It deliberately does NOT try to precache a hashed build manifest (there's
// no build-time plugin wiring that up here) - it just caches things as the
// app actually requests them, and falls back to the cache on network
// failure. Bump CACHE_VERSION whenever you want to force everyone's cached
// shell to be discarded on their next online visit.
const CACHE_VERSION = "recipetempo-v1";

const SHELL_URLS = [
  "/",
  "/manifest.webmanifest",
  "/favicon.svg",
  "/icon-192.png",
  "/icon-512.png",
  "/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) => cache.addAll(SHELL_URLS))
      .catch(() => {
        // Best-effort - a missing shell file shouldn't block install.
      })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_VERSION).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache the API - recipe-import-from-URL needs a real, live request.
  if (url.pathname.startsWith("/api/")) return;

  // Navigations (typing/opening a URL, or a refresh): try the network so
  // people online always get the latest build, but fall back to the cached
  // app shell when there's no connection - the router then takes over
  // client-side, same as the Vercel rewrite does when online.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          caches.open(CACHE_VERSION).then((cache) => cache.put("/", response.clone()));
          return response;
        })
        .catch(() => caches.match("/", { ignoreSearch: true }))
    );
    return;
  }

  // Everything else same-origin (hashed JS/CSS chunks, fonts, images):
  // cache-first, filling the cache in the background as things are used.
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);
    })
  );
});
