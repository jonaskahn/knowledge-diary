/* Service worker: study on a plane.
 *
 * Strategy, chosen so a deploy can never strand a visitor on a dead chunk:
 *   - hashed assets (/assets/*)  → cache-first, they are immutable by name
 *   - html / search.json / data  → stale-while-revalidate, so a new deploy is
 *     picked up on the next visit without ever blocking the current one
 *   - everything else            → network, falling back to cache
 *
 * On install it also precaches whatever `index.html` references, because the very
 * first visit is never controlled by this worker: without that, "go offline and
 * reload" would fail on the entry chunk.
 *
 * Bump CACHE when the shell contract changes.
 */
const CACHE = 'kd-v1';
const SHELL = ['./', './index.html', './manifest.webmanifest', './logo.svg', './search.json'];

async function precacheShell() {
  const cache = await caches.open(CACHE);
  await Promise.allSettled(SHELL.map((url) => cache.add(new Request(url, { cache: 'reload' }))));

  // the entry html names its own hashed chunks; cache them now, while online
  try {
    const response = await fetch('./index.html', { cache: 'reload' });
    const html = await response.text();
    const assets = [...html.matchAll(/(?:src|href)="([^"]*assets\/[^"]+)"/g)].map((match) => match[1]);
    await Promise.allSettled([...new Set(assets)].map((url) => cache.add(new Request(url, { cache: 'reload' }))));
  } catch {
    /* offline install: nothing else to do */
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(precacheShell().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // immutable, content-hashed: cache first
  if (url.pathname.includes('/assets/')) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ??
          fetch(request).then((response) => {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
            return response;
          }),
      ),
    );
    return;
  }

  // navigation: try the network, fall back to the cached shell when offline
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(async () => (await caches.match(request)) ?? (await caches.match('./index.html'))),
    );
    return;
  }

  // everything else (search index, manifest): stale-while-revalidate
  event.respondWith(
    caches.match(request).then((hit) => {
      const network = fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(() => hit);
      return hit ?? network;
    }),
  );
});
