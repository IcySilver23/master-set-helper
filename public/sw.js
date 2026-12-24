// Offline copy of the site. Same-origin files are served from the cache, card
// images are saved as you look at them, and the card data updates in the
// background so new sets show on the next visit.
const VERSION = "msh-v11";
const SHELL = `${VERSION}-shell`;
const DATA = `${VERSION}-data`;
const IMAGES = `${VERSION}-images`;
const IMAGE_LIMIT = 500;

const appUrl = (path) => new URL(path, self.registration.scope).toString();

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL);
      // The page is enough to start; the built files and the card data follow
      // on the first visit, and the images as you browse.
      await Promise.all(["./", "favicon.svg", "manifest.webmanifest"].map((file) => cache.add(appUrl(file)).catch(() => {})));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((name) => !name.startsWith(VERSION)).map((name) => caches.delete(name)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  // Card art and set logos from the image hosts.
  if (url.origin !== self.location.origin) {
    const isImage = /\.(png|jpe?g|webp|avif|svg)$/i.test(url.pathname) || /logo|symbol|^\/pokemon\//.test(url.pathname);
    if (isImage) event.respondWith(cacheFirst(request, IMAGES, IMAGE_LIMIT));
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request, SHELL));
    return;
  }

  if (
    url.pathname.endsWith("/data/catalog.json") ||
    url.pathname.endsWith("/data/reverse.json") ||
    url.pathname.endsWith("/data/printings.json")
  ) {
    // Card data comes from the network first, so a new file shows at once.
    // The saved copy still covers an offline visit.
    event.respondWith(networkFirst(request, DATA));
    return;
  }

  if (
    url.pathname.includes("/data/prices/") ||
    url.pathname.includes("/data/links/") ||
    url.pathname.endsWith("/data/sold-prices.json")
  ) {
    event.respondWith(staleWhileRevalidate(request, DATA));
    return;
  }

  // Built file names carry a hash, so a saved copy always matches its page.
  if (url.pathname.includes("/assets/") || url.pathname.endsWith(".webmanifest") || url.pathname.endsWith(".svg")) {
    event.respondWith(cacheFirst(request, SHELL));
  }
});

// An image from another site arrives as an opaque response, which reports no
// status. Save it anyway, or the offline copy would hold no card art.
async function cacheFirst(request, cacheName, limit) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  const save = response.ok || response.type === "opaque";
  if (save) {
    await cache.put(request, response.clone());
    if (limit) void trim(cacheName, limit);
  }
  return response;
}

async function networkFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request);
    if (response.ok || response.type === "opaque") await cache.put(request, response.clone());
    return response;
  } catch {
    return (await cache.match(request)) || (await cache.match(appUrl("./"))) || Response.error();
  }
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  if (hit) {
    void refresh(cache, request);
    return hit;
  }
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch {
    return Response.error();
  }
}

async function refresh(cache, request) {
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
  } catch {
    // Offline. The saved copy stays.
  }
}

async function trim(cacheName, limit) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= limit) return;
  await Promise.all(keys.slice(0, keys.length - limit).map((key) => cache.delete(key)));
}
