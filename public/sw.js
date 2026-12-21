/* Service worker: precache the shell, network-first for pages, cache-first for images and fonts.
   Bump CACHE_VERSION when a deploy changes precached files. */
const CACHE_VERSION = "dsn-v21";
const SHELL = "dsn-shell-" + CACHE_VERSION;
const RUNTIME = "dsn-runtime-" + CACHE_VERSION;
const PRECACHE = [
  "/", "/index.html", "/offline.html", "/assets/site.css", "/assets/app.js", "/assets/data.js",
  "/manifest.webmanifest", "/images/logo.webp", "/images/icon-192.png", "/images/icon-512.png",
  "/images/building.webp", "/images/building-sm.webp"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== SHELL && k !== RUNTIME).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) {
    // Fonts: cache after first use. Maps, WhatsApp and other cross-origin links go to the network untouched.
    if (url.hostname === "fonts.gstatic.com" || url.hostname === "fonts.googleapis.com") {
      event.respondWith(cacheFirst(req, RUNTIME));
    }
    return;
  }
  if (req.mode === "navigate") {
    event.respondWith(networkFirstPage(req));
    return;
  }
  if (url.pathname.startsWith("/images/") || url.pathname.startsWith("/assets/")) {
    event.respondWith(cacheFirst(req, RUNTIME));
  }
});

async function cacheFirst(req, name) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  if (hit) return hit;
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (err) {
    return new Response("", { status: 504, statusText: "Offline" });
  }
}

async function networkFirstPage(req) {
  const cache = await caches.open(SHELL);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (err) {
    const cached = await cache.match(req) || await cache.match("/index.html");
    if (cached && new URL(req.url).pathname === "/") return cached;
    return (await cache.match("/offline.html")) || new Response("Offline", { status: 503 });
  }
}
