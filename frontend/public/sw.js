// Only the public connection notice goes into Cache Storage.
const cacheName = "tumo-offline-v1";
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      await cache.addAll(
        ["/offline.html", "/retry.js"].map(
          (path) => new Request(path, { credentials: "omit" }),
        ),
      );
      await self.skipWaiting();
    })(),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith("tumo-offline-") && key !== cacheName)
          await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.url === self.location.origin + "/retry.js" && req.method === "GET") {
    event.respondWith(
      caches.match(req, { cacheName }).then((asset) => asset || fetch(req)),
    );
    return;
  }
  if (req.mode !== "navigate" || req.method !== "GET") return;
  const url = new URL(req.url);
  if (
    url.origin !== self.location.origin ||
    !["/", "/parent"].includes(url.pathname)
  )
    return;
  event.respondWith(
    fetch(req).catch(
      async () =>
        (await caches.match("/offline.html", { cacheName })) ||
        Response.error(),
    ),
  );
});
