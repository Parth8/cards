// Offline support: serve the app from the cache, refresh the cache in the background.
// Bump VERSION with every release, so phones swap the whole cache at once.
// tests/sw.test.mjs checks that FILES lists every script and stylesheet.

const VERSION = "cards-v4";
const FILES = [
  "./",
  "index.html",
  "css/app.css",
  "js/app.js",
  "js/theme.js",
  "js/cards/calc.js",
  "js/cards/deck.js",
  "js/cards/odds.js",
  "js/cards/picker.js",
  "js/cards/sim.js",
  "js/cards/worker.js",
  "js/core/dom.js",
  "js/core/install-guide.js",
  "js/core/install.js",
  "js/core/sheet.js",
  "js/core/store.js",
  "js/poker/engine.js",
  "js/poker/preflop.js",
  "js/poker/ui.js",
  "js/screens/install.js",
  "js/teenpatti/engine.js",
  "js/teenpatti/ui.js",
  "favicon.svg",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/apple-touch-icon.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  const scope = new URL(self.registration.scope);
  const navigate = e.request.mode === "navigate";
  // the app page is served from the cached index.html; any other page opened directly goes to
  // the network and is never saved as the app
  const isApp = navigate && (url.pathname === scope.pathname || url.pathname === `${scope.pathname}index.html`);
  if (navigate && !isApp) return;
  const key = isApp ? "index.html" : e.request;
  e.respondWith(
    caches.open(VERSION).then(async (cache) => {
      const hit = await cache.match(key, { ignoreSearch: isApp });
      const fresh = fetch(e.request, { cache: "no-cache" })
        .then((res) => {
          const page = !isApp || (res.headers.get("content-type") || "").includes("text/html");
          if (res.ok && res.type === "basic" && page) cache.put(key, res.clone());
          return res;
        })
        .catch(() => hit);
      if (hit) {
        e.waitUntil(fresh);
        return hit;
      }
      return fresh;
    })
  );
});
