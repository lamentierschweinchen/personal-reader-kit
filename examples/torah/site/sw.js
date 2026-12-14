const cacheName="torah-16ebd335c2209ec87368fbb2aeb94bbc16129d24890279cfed6b1d73e486e655",assets=["478r.jpg","Licenses.txt","SILEOT.ttf","apple-touch-icon.png","icon-192.png","icon-512.png","icon.svg","index.html","manifest.webmanifest","reader.css","reader.js","torah.json"];
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(assets)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys()) if(k.startsWith('torah-')&&k!==cacheName) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url), base=self.registration.scope;
  const name=u.pathname.endsWith('/')?'index.html':u.pathname.split('/').pop();
  if(e.request.method==='GET'&&assets.includes(name)&&u.href.startsWith(base))
    e.respondWith(caches.open(cacheName).then(c=>c.match(name)).then(r=>r||fetch(e.request)));
});
