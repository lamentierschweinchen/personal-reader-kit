const VERSION="2c943d664424397a";
const FILES={"/dhammapada/index.html":"c0b1eaa90244897ee6443f6d90a24630bd896eccba39b4367c0d9100f1f6071f","/dhammapada/app.mjs":"c5290a9bddb3d5151c999b88f36a4688696db55486bed25d22c7da7e22199a35","/dhammapada/core.mjs":"15700c44e8fe1aaec87be7bea0614b8fb6d91db67079c0212412d10f5e82984c","/dhammapada/db.mjs":"15271cfc769fdfcfd749a6bc60c7af52f2a0a5b9bbe906ef30eb8623c77d5883","/dhammapada/bundle.mjs":"14dfd6b8dcecce836a5a18a830a3c986ec8e0193641e1a38110edeeee44673ea","/dhammapada/library.mjs":"0e3b0d5250f5bd881c68d4882df9a4d04d86c3ea4c087d8088918e1a44f1c186","/dhammapada/text.mjs":"9d54662d6cbe0bed57c64c8b4681940fe5c1b0252bdfd65f34547f33237b072c","/dhammapada/share.mjs":"d36eef065c7baf34c32696fbe1c0ec04876aecec7420802ab41b21ca2fef1f3f","/dhammapada/share-card.mjs":"f9a63736d6a513afb2876b716c71c842b920d3e7a8278e72130d1677d4957a5b","/dhammapada/share-card.css":"5eeab63b86e85fcab1f60241a50cd2616c171bbe675daecda2b4c49d9e86b188","/dhammapada/style.css":"7c5ce0c0a167b06fc8ae3f19c7614e91700ca7bbadfea9c2855f52556e4c9803","/dhammapada/manifest.webmanifest":"cbe76dc33d3a86f6add9ea15751f077cfd7dbd8c1eaae007ff80fead972137c0","/dhammapada/icon.svg":"f1681873c7f293705ab9ff8984812345d5eed1fe19f04744ab59edc4a0e6ebc9","/dhammapada/apple-touch-icon.png":"8c60b5cde0b6b9a934fabeae4e5d3b29e87baad6ae8e14247c0816b567adf66d","/dhammapada/icon-192.png":"acd7b75049ef754b797bfd815819e50d88aa7451b078f3267228ddce1dd365d4","/dhammapada/icon-512.png":"726e66ca5441ec6556eb9e7ee3e6c78e8191acb91f88476c0a3a25c821462152","/dhammapada/dhammapada-data.json":"4b0d7d320067001fc5d6a2362ac37a2471069d9fa957bdd3e57e219839ae4f9b","/dhammapada/dhammapada-alignment.json":"e9e434637236fca82be9074a65a0f5cb91f2ed5b471eda7c03831bf808f11914","/dhammapada/library.json":"646f6d1ee399f0be8fc57c16896884cf094a5d631d5080e61b336004af6cae1d"};

const BASE='/dhammapada/', PREFIX='newreading-dhammapada-';
const CACHE=PREFIX+VERSION;
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  try{
    await Promise.all(Object.entries(FILES).map(async([url,expected])=>{
      const response=await fetch(url,{cache:'reload',redirect:'error'});
      if(!response.ok)throw new Error('Offline response unavailable: '+url);
      const digest=await crypto.subtle.digest('SHA-256',await response.clone().arrayBuffer());
      const actual=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
      if(actual!==expected)throw new Error('Offline response changed: '+url);
      await cache.put(url,response);
    }));
  }catch(error){
    await caches.delete(CACHE);
    throw error;
  }
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith(PREFIX)&&name!==CACHE)await caches.delete(name);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=='GET'||url.origin!==self.location.origin||!url.pathname.startsWith(BASE))return;
  const key=event.request.mode==='navigate'&&url.pathname===BASE?BASE+'index.html':url.pathname;
  if(Object.hasOwn(FILES,key))event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    return await cache.match(key)||fetch(event.request);
  })());
});
self.addEventListener('message',event=>{
  if(event.data==='CHECK_OFFLINE')event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    const ready=(await Promise.all(Object.keys(FILES).map(url=>cache.match(url)))).every(Boolean);
    event.ports[0]?.postMessage({ready,version:VERSION});
  })());
});
