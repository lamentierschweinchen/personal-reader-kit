const VERSION = 'caf818edf71be5460cd9dee2';
const PAYLOAD_SHA256 = 'eca086593b20174016e615fa012e1df0b3df334a4d796e1623714237c5383eb4';
const SCOPE = new URL(self.registration.scope);
const CACHE_PREFIX = 'newreading:bible:engwebu:';
const CACHE = CACHE_PREFIX + VERSION;
const RECEIPT = new URL('_offline_receipt_', SCOPE).href;
const INVENTORY = new URL('offline-manifest.json', SCOPE).href;
let pendingSave;

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  const prior = await previousCopy();
  if (prior) await removeObsolete(prior.name);
  await self.clients.claim();
})()));

function inScope(url) {
  return url.origin === SCOPE.origin && url.pathname.startsWith(SCOPE.pathname);
}

async function openSaved(name) {
  if (!(await caches.has(name))) return null;
  const cache = await caches.open(name);
  const response = await cache.match(RECEIPT);
  if (!response) return null;
  try {
    const receipt = await response.json();
    if (name !== CACHE_PREFIX + receipt.version || !Array.isArray(receipt.paths) ||
      receipt.paths.length !== receipt.count || !Number.isFinite(Date.parse(receipt.savedAt))) return null;
    return {name, cache, receipt};
  } catch {
    return null;
  }
}

async function completeCopy(name) {
  const copy = await openSaved(name);
  if (!copy) return null;
  const cached = new Set((await copy.cache.keys()).map(request => request.url));
  return copy.receipt.paths.every(path => cached.has(new URL(path, SCOPE.origin).href)) ? copy : null;
}

async function previousCopy() {
  const names = (await caches.keys()).filter(name => name !== CACHE && name.startsWith(CACHE_PREFIX));
  const copies = await Promise.all(names.map(completeCopy));
  return copies.filter(Boolean).sort((a, b) => Date.parse(b.receipt.savedAt) - Date.parse(a.receipt.savedAt))[0];
}

async function removeObsolete(keep) {
  for (const name of await caches.keys()) {
    if (name !== CACHE && name !== keep && name.startsWith(CACHE_PREFIX)) await caches.delete(name);
  }
}

async function status() {
  const current = await completeCopy(CACHE);
  if (current) return current.receipt;
  const prior = await previousCopy();
  return prior ? {...prior.receipt, outdated:true} : null;
}

async function hash(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map(n => n.toString(16).padStart(2, '0')).join('');
}

async function verifiedPaths(manifest) {
  if (manifest.version !== VERSION || !Array.isArray(manifest.files)) {
    throw Error('Offline inventory does not match this reader.');
  }
  const paths = new Set();
  for (const entry of manifest.files) {
    if (!entry || typeof entry.path !== 'string' || typeof entry.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(entry.sha256)) {
      throw Error('Invalid offline inventory entry.');
    }
    const url = new URL(entry.path, SCOPE.origin);
    if (!inScope(url) || entry.path !== url.pathname || url.search || url.hash || paths.has(entry.path)) {
      throw Error('Invalid offline inventory path.');
    }
    paths.add(entry.path);
  }
  const workerPath = new URL('sw.js', SCOPE).pathname;
  const payload = manifest.files.filter(entry => entry.path !== workerPath);
  const digest = await hash(new TextEncoder().encode(JSON.stringify(payload)));
  if (!paths.has(workerPath) || digest !== PAYLOAD_SHA256) throw Error('Offline inventory is incomplete or changed.');
  return [...paths];
}

async function prepare(client) {
  const existing = await completeCopy(CACHE);
  if (existing) return existing.receipt;
  const response = await fetch(INVENTORY, {cache:'no-store', redirect:'error'});
  if (!response.ok) throw Error('Could not load the offline inventory.');
  const manifest = await response.json();
  const paths = await verifiedPaths(manifest);
  const cache = await caches.open(CACHE);
  // Only an edition saved in full may leave a ready receipt.
  await cache.delete(RECEIPT);
  for (const [index, item] of manifest.files.entries()) {
    const resource = await fetch(item.path, {cache:'no-store', redirect:'error'});
    if (!resource.ok) throw Error(`Could not save ${item.path}.`);
    const bytes = await resource.clone().arrayBuffer();
    if (await hash(bytes) !== item.sha256) throw Error(`The downloaded file did not match its receipt: ${item.path}.`);
    await cache.put(item.path, resource);
    if (index % 10 === 0) client?.postMessage({type:'OFFLINE_PROGRESS', done:index+1, total:manifest.files.length});
  }
  await cache.put(INVENTORY, new Response(JSON.stringify(manifest), {headers:{'Content-Type':'application/json'}}));
  const receipt = {version:VERSION, paths, count:paths.length, savedAt:new Date().toISOString()};
  await cache.put(RECEIPT, new Response(JSON.stringify(receipt), {headers:{'Content-Type':'application/json'}}));
  if (!await completeCopy(CACHE)) {
    await cache.delete(RECEIPT);
    throw Error('This browser did not retain the complete verified copy.');
  }
  await removeObsolete();
  return receipt;
}

self.addEventListener('message', event => {
  if (!event.source?.url || !inScope(new URL(event.source.url))) return;
  if (event.data === 'OFFLINE_STATUS') {
    event.waitUntil(status().then(receipt => event.ports[0]?.postMessage({receipt})));
  }
  if (event.data === 'PREPARE_OFFLINE') {
    pendingSave ??= prepare(event.source)
      .catch(async error => {
        if (!await openSaved(CACHE)) await caches.delete(CACHE);
        throw error;
      })
      .finally(() => {pendingSave = undefined;});
    event.waitUntil(pendingSave
      .then(receipt => event.source.postMessage({type:'OFFLINE_DONE', receipt}))
      .catch(error => event.source.postMessage({type:'OFFLINE_ERROR', message:error.message})));
  }
});

async function savedResponse(path) {
  const current = await openSaved(CACHE);
  if (current) return current.cache.match(path);
  // A new worker can arrive after the previous edition was saved. Keep that
  // complete offline copy available until a replacement is explicitly saved.
  const older = (await caches.keys()).filter(name => name !== CACHE && name.startsWith(CACHE_PREFIX));
  for (const name of older.reverse()) {
    const prior = await openSaved(name);
    if (prior) return prior.cache.match(path);
  }
}

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || !inScope(url)) return;
  event.respondWith((async () => {
    let online;
    try {
      online = await fetch(event.request);
      if (online.ok) return online;
    } catch { /* The origin may be stopped; try the verified offline copy. */ }
    const path = url.pathname === SCOPE.pathname + 'index.html' ? SCOPE.pathname : url.pathname;
    return await savedResponse(path) || online || new Response('This file is unavailable.', {status:503});
  })());
});
