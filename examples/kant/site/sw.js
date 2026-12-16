const revision="e2aeb82521ed740757dd",manifest={"/kant/collection.json":"d65fc589e0eda614eb2c9949846d06ef7fffefc376332d56103b3a0ad3fb143d","/kant/orrery.jpg":"d5b4834d81df118af02edf4aaf84cd02f3b4e63fcfc8c4cb8dcaa43a4b3e4a7d","/kant/shell.jpg":"51a6877766fe4fff2cd3dd2a17609dc39bad37ccf2d30f814862eb3a243637c8","/kant/moon.jpg":"6f7912ce7808ea7347cd9e4a9a04100fc5917de1eba4d0c7d95b6d398f23e34e","/kant/waterfall.jpg":"9b9e16ee9f3148f1f5e004159da891cff8cb9ed37160e25d2b19450b59cd946a","/kant/core.mjs":"15700c44e8fe1aaec87be7bea0614b8fb6d91db67079c0212412d10f5e82984c","/kant/text.mjs":"0d8f19406b7c0e9e635ecffc1067e4578fc92df0a7a5939f698e7aff2b8a9fe5","/kant/bundle.mjs":"14dfd6b8dcecce836a5a18a830a3c986ec8e0193641e1a38110edeeee44673ea","/kant/reader.css":"4f4d0dff738be22dd6d81a58e0755836a3985026fa7fc335f6b8c3c969f17263","/kant/studies.mjs":"2e55b5cce82f681e6f56bec76a7fd787f5fe45f73aa227acfae94415e5b466e7","/kant/map.mjs":"9f9954187cce35affbf2ab971ef12aa3a8b1a485fb52900a79cf0e77649d37ab","/kant/kant-import.mjs":"2a01fc59b4f302ccf4e3c2f5968ea7065212736f1b5c5a121c742581fb4e41d1","/kant/db.mjs":"45e58a0e5107ba21115965fa855247cc158c488acd3ce7da838bd8dc62d3ac5e","/kant/gallery.mjs":"335780fd5f1f3ad8f0ea6c7339daff07a6e31f1c9be768692cd1a62f2cbdd2f5","/kant/apple-touch-icon.png":"a9b884ed90aa6d458a9cccd33cfe09e012d2d90427c5677eae9eff20d2c27cd1","/kant/icon-192.png":"96ffe3bfb4f01e1c5baecd4a86d80a8ed2ebcf4b7dbcfda2cdb0e1a367b6a84a","/kant/icon-512.png":"16f2109151e310fb93a6946624c7ef04dc58b81750bd88f9e1191507b0a7a895","/kant/manifest.webmanifest":"7ffb92e26d5939b4fa0412cb0f330ec830702aad27732b6b6d3acdfbc562b173","/kant/index.html":"7dde4257ed81e65581d5526cab3a82588d8b1efc1c0b6c2f3ba0d406ab234fc7","/kant/LICENSE.txt":"4a524722276a36b2438093c03dd8961f8afd65987eb603d91c5cf549e446650e","/kant/reader.mjs":"5942b24817ea8f44ada78b82f0514517bde756815f1ccc9a7d487eed113ac82b"}
// The exporter prepends a revision and a digest for every resource.
const base=self.registration.scope
const prefix='kant-shelf:'+base+':'
const cacheName=prefix+revision
const files=new Map(Object.entries(manifest).map(([file,hash])=>[new URL(file==='/kant/index.html'?'./':file,base).href,hash]))
self.addEventListener('message',event=>{
 if(event.data==='kant-version')event.ports[0]?.postMessage(revision)
})
async function verified(url){
 const r=await fetch(url,{cache:'no-store',redirect:'error'})
 if(!r.ok)throw Error('Missing file')
 const bytes=await r.clone().arrayBuffer()
 const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('')
 if(hash!==files.get(url))throw Error('Edition changed')
 return r
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const responses=await Promise.all([...files.keys()].map(async url=>[url,await verified(url)]))
 const cache=await caches.open(cacheName)
 await Promise.all(responses.map(([url,r])=>cache.put(url,r)))
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==cacheName)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET')return
 const url=new URL(event.request.url)
 url.hash=''
 if(url.href.startsWith(base)&&event.request.mode==='navigate'){
  url.search=''
  if(url.pathname==='/kant/index.html')url.pathname='/kant/'
 }
 if(!files.has(url.href))return
 event.respondWith((async()=>{
  const cache=await caches.open(cacheName)
  const hit=await cache.match(url.href)
  if(hit)return hit
  const response=await verified(url.href)
  await cache.put(url.href,response.clone())
  return response
 })())
})
