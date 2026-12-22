const cacheName = "trainrung-offline-__OFFLINE_REVISION__";
const offlineAssets = ["/offline.html", "/offline.css", "/favicon.svg"];
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) =>
        cache.addAll(
          offlineAssets.map((url) => new Request(url, { cache: "reload" })),
        ),
      )
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) =>
                key.startsWith("trainrung-offline-") && key !== cacheName,
            )
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});
self.addEventListener("fetch", (event) => {
  if (
    event.request.method !== "GET" ||
    new URL(event.request.url).origin !== self.location.origin
  )
    return;
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).catch(
        async () =>
          (await (await caches.open(cacheName)).match("/offline.html")) ||
          Response.error(),
      ),
    );
    return;
  }
  if (offlineAssets.includes(new URL(event.request.url).pathname)) {
    event.respondWith(
      fetch(event.request).catch(
        async () =>
          (await (await caches.open(cacheName)).match(event.request)) ||
          Response.error(),
      ),
    );
  }
});
