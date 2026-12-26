// Only the public offline page is kept. Private pages and API answers always come from the network.
const CACHE = "imajilearn-offline-v3";
const OFFLINE = "/app/offline.html";

self.addEventListener("install", (event) => event.waitUntil(caches.open(CACHE).then((cache) => cache.add(OFFLINE))));

self.addEventListener("activate", (event) =>
  event.waitUntil(
    caches.keys().then((names) => Promise.all(names.filter((name) => name.startsWith("imajilearn-offline-") && name !== CACHE).map((name) => caches.delete(name)))),
  ),
);

// A new version waits until the teacher asks for it, so that it never replaces a page with unsaved work.
self.addEventListener("message", (event) => {
  if (event.data?.type === "ACTIVATE_UPDATE") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  // Files are downloaded by navigation as well, and must not turn into the offline page.
  const page = request.method === "GET" && request.mode === "navigate" && url.origin === location.origin && url.pathname.startsWith("/app/") && !url.pathname.startsWith("/app/api/");
  if (page) event.respondWith(fetch(request).catch(() => caches.open(CACHE).then((cache) => cache.match(OFFLINE))));
});
