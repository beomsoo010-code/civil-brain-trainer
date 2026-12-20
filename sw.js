const CACHE_NAME = "civil-cortex-v1.0.0";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./standalone.html",
  "./manifest.webmanifest",
  "./engine_manifest.json",
  "./css/styles.css",
  "./js/main.js",
  "./js/core/math.js",
  "./js/core/patchValidator.js",
  "./js/core/store.js",
  "./js/engines/omniDeck.js",
  "./js/engines/battleArena.js",
  "./js/engines/clueReversal.js",
  "./js/engines/trapBlitz.js",
  "./js/engines/feynmanLab.js",
  "./js/engines/codexPatcher.js",
  "./data/articles.json",
  "./data/principles.json",
  "./data/battles.json",
  "./data/reversals.json",
  "./data/traps.json",
  "./data/feynman.json",
  "./icons/icon-192.svg",
  "./icons/icon-512.svg",
  "./icons/icon-180.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((resp) => {
          if (resp && resp.status === 200 && resp.type === "basic") {
            const clone = resp.clone();
            caches.open(CACHE_NAME).then((c) => c.put(event.request, clone));
          }
          return resp;
        })
        .catch(() => caches.match("./index.html"));
    })
  );
});
