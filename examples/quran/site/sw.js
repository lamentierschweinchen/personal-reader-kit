const SCOPE = new URL(self.registration.scope);
const PREFIX = `new-reading-quran:${SCOPE.pathname}:`;
const VERSION = 'dca3d76beab5d10ce0c4';
const CACHE = PREFIX + VERSION;
const FILES = ["AmiriQuran-OFL.txt","AmiriQuran-Regular.ttf","app.mjs","apple-touch-icon.png","bundle.mjs","core.mjs","db.mjs","herat.jpg","icon-192.png","icon-512.png","icon.svg","index.html","library.json","library.mjs","manifest.webmanifest","quran-data.xml","share-card.css","share-card.mjs","share.mjs","style.css","text.mjs"].map(file => new URL(file, SCOPE).href);
const PATHS = new Map(FILES.map(url => [new URL(url).pathname, url]));
const INDEX = new URL('index.html', SCOPE).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(FILES.map(url => new Request(url, {cache: 'reload'})));
    // A previous tab can keep using its exact build until it is closed.
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== SCOPE.origin) return;
  const key = event.request.mode === 'navigate' && url.pathname === SCOPE.pathname
    ? INDEX
    : PATHS.get(url.pathname);
  if (!key) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    return (await cache.match(key)) ?? fetch(event.request);
  })());
});

self.addEventListener('message', event => {
  if (event.data !== 'CHECK_OFFLINE' || !event.ports[0]) return;
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const entries = await Promise.all(FILES.map(file => cache.match(file)));
    event.ports[0].postMessage({ready: entries.every(Boolean), version: VERSION});
  })());
});
