/*
 * Foursight's service worker. It keeps the app quick to open and shows a proper page when
 * the phone is offline. What it stores is only what every visitor gets the same: the
 * offline page, icons, fonts and the built JavaScript and CSS (whose file names change
 * with every build).
 *
 * It never stores pages, API answers or anything to do with signing in. Pages always come
 * from the network (the offline page stands in when there is none), and requests to the
 * API, which lives on another origin, are never touched.
 *
 * Bump VERSION to drop every old cache on the next visit.
 */
const VERSION = "v1";
const STATIC = `foursight-static-${VERSION}`;
const OFFLINE_URL = "/offline.html";
const PRECACHE = [
  OFFLINE_URL,
  "/icon.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/maskable-192.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC)
      // cache: "reload" skips the HTTP cache, so the copy stored is the current one.
      .then((cache) => cache.addAll(PRECACHE.map((url) => new Request(url, { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith("foursight-") && k !== STATIC).map((k) => caches.delete(k)));
      // Lets a page load faster while the worker starts up.
      if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
      await self.clients.claim();
    })(),
  );
});

/** Files that are the same for everyone and safe to keep. */
function isStaticAsset(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/splash/") ||
    url.pathname === "/icon.svg" ||
    url.pathname === "/favicon.ico" ||
    url.pathname === "/apple-icon.png"
  );
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // The API and every other site: straight to the network, untouched.
  if (url.origin !== self.location.origin) return;
  // Anything that carries a sign-in is left alone.
  if (req.headers.has("authorization")) return;

  if (req.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const preloaded = await event.preloadResponse;
          return preloaded || (await fetch(req));
        } catch {
          return (await caches.match(OFFLINE_URL)) || Response.error();
        }
      })(),
    );
    return;
  }

  if (isStaticAsset(url)) {
    // Cache first: these file names change whenever their content does.
    event.respondWith(
      (async () => {
        const cached = await caches.match(req);
        if (cached) return cached;
        const res = await fetch(req);
        if (res.ok && res.type === "basic") {
          const copy = res.clone();
          caches.open(STATIC).then((cache) => cache.put(req, copy));
        }
        return res;
      })(),
    );
  }
  // Everything else (page data, images of stocks, the sitemap): the network, as normal.
});
