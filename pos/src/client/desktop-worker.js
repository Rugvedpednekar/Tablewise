const shellCache = "tablewise-shell-v1";

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(shellCache);
    await cache.add(new Request("/", { cache: "reload" }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith("tablewise-shell-") && name !== shellCache) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (event.request.mode !== "navigate" || url.origin !== self.location.origin || url.pathname !== "/") return;
  event.respondWith((async () => {
    const cache = await caches.open(shellCache);
    try {
      const response = await fetch(event.request, { signal: AbortSignal.timeout(3500) });
      if (response.ok) await cache.put("/", response.clone()).catch(() => {});
      if (response.status < 500) return response;
    } catch {}
    return await cache.match("/") || Response.error();
  })());
});
