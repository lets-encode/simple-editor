// The service worker that the gesture prototype published at the site's root until the editor
// took the root: the code spike/vite.config.js generated at commit c9cd990, word for word, with a
// short list of files. The tests install it and then deploy the present site over it.
const CACHE = 'spike-2026-12-03T15:20:11.123Z';
const FILES = ["./","index.html"];

self.addEventListener('install', (e) => {
  // addAll fails the install if any file is missing, so a half-cached build never activates.
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => hit ?? fetch(e.request)),
  );
});
