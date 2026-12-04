// The builder prepends the version and the reviewed paths and digests.
const mount = '/ancient-mariner/';
const scope = new URL(self.registration.scope);
if (scope.pathname !== mount || new URL(self.location.href).pathname !== mount + 'sw.js') {
  throw new Error('The Ancient Mariner requires its own mounted worker scope.');
}
const cachePrefix = 'newreading-ancient-mariner-cache-';
const cacheName = cachePrefix + VERSION;
const urls = new Map(FILES.map(([name, hash]) => [new URL(name, scope).href, hash]));

async function installEdition() {
  const responses = await Promise.all([...urls].map(async ([url, expected]) => {
    const response = await fetch(url, {cache: 'reload', credentials: 'same-origin'});
    if (!response.ok) throw new Error('An edition file is unavailable.');
    const digest = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer());
    const hex = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
    if (hex !== expected) throw new Error('The edition files changed during download.');
    return [url, response];
  }));
  const cache = await caches.open(cacheName);
  await Promise.all(responses.map(([url, response]) => cache.put(url, response)));
  await self.skipWaiting();
}
self.addEventListener('install', event => event.waitUntil(installEdition()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) {
    if (key.startsWith(cachePrefix) && /^[a-f0-9]{16}$/.test(key.slice(cachePrefix.length)) && key !== cacheName) {
      await caches.delete(key);
    }
  }
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== scope.origin) return;
  const key = request.mode === 'navigate' && url.pathname === mount
    ? new URL('index.html', scope).href
    : url.origin + url.pathname;
  if (!urls.has(key)) return;
  event.respondWith(caches.open(cacheName).then(async cache => (await cache.match(key)) || fetch(request)));
});
self.addEventListener('message', event => {
  if (event.data !== 'CHECK_OFFLINE' || !event.ports[0]) return;
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    const entries = await Promise.all([...urls.keys()].map(url => cache.match(url)));
    event.ports[0].postMessage({ready: entries.every(Boolean), version: VERSION});
  })());
});
