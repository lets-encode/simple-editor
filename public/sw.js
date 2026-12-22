// Retires the service worker that the gesture prototype registered at this address.
//
// Until the editor took the site's root, the prototype was published here and registered
// ./sw.js, which serves its files from a cache before asking the network. A phone that had the
// prototype installed would go on showing it at this address for good: the old worker stays
// registered, and it answers from its cache.
//
// A browser does check this file for changes, though. Finding this one, it installs it in the
// old worker's place. This worker then deletes the old prototype's caches, removes its own
// registration, and loads the open pages again, now from the network.
//
// Nothing registers this file. It serves only those who had the old one. The prototype now
// lives under spike/, with a worker and caches of its own, which this one leaves alone.

// The old prototype named its cache "spike-" and the time of its build: spike-2026-12-03T15:20:11.123Z
const OLD_CACHE = /^spike-\d{4}-\d{2}-\d{2}T/;

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (OLD_CACHE.test(name)) await caches.delete(name);
      }
      await self.registration.unregister();
      // The pages this worker took over were drawn from the old cache.
      const spike = new URL('spike/', self.registration.scope).href;
      for (const client of await self.clients.matchAll({ type: 'window' })) {
        if (!client.url.startsWith(spike)) client.navigate(client.url).catch(() => {});
      }
    })(),
  );
});
