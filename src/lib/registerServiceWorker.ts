// Registers the offline app-shell cache (public/sw.js). Only in production -
// in dev, Vite's own module graph changes constantly and a stale cached
// response would be confusing.
export function registerServiceWorker() {
  if (!import.meta.env.PROD) return;
  if (!("serviceWorker" in navigator)) return;

  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Offline support is a nice-to-have, not a requirement - if
      // registration fails for any reason, the app still works online.
    });
  });
}
