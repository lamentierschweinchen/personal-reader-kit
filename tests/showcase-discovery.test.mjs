import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {discoveryFiles,catalogueOrigin} from '../showcase/discovery.mjs';
import {renderLibrary,renderEditionPage} from '../showcase/library/render.mjs';
import {socialMetadata} from '../showcase/social.mjs';

const data=JSON.parse(await readFile(new URL('../showcase/library/entries.json',import.meta.url),'utf8'));
const routes=JSON.parse(await readFile(new URL('../showcase/vercel.json',import.meta.url),'utf8')).routes;
const editionPages=data.editions.map(b=>({path:`library/${b.id}/index.html`}));
const schema=html=>JSON.parse(html.match(/<script type="application\/ld\+json">([^<]*)<\/script>/)[1]);
const matching=(route,host,path)=>new RegExp(route.src).test(path)&&(!route.has||route.has.every(condition=>condition.type==='host'&&condition.value===host));

test('canonical sitemap reflects every static edition page, excluding the reader applications and personal entrance',()=>{
  const files=discoveryFiles(editionPages),sitemap=files.get('sitemap.xml');
  const urls=[...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(match=>match[1]);
  const expected=['/','/learn/','/library/','/privacy/',...data.editions.map(b=>`/library/${b.id}/`)].map(route=>catalogueOrigin+route);
  assert.deepEqual(urls,expected);
  assert.ok(files.get('robots.txt').includes('Sitemap: '+catalogueOrigin+'/sitemap.xml'));
  assert.equal(files.get('personal/robots.txt'),'User-agent: *\nDisallow:\n');
  assert.throws(()=>discoveryFiles([{path:'personal/index.html'}]),/only static catalogue items/);
  assert.throws(()=>discoveryFiles([editionPages[0],editionPages[0]]),/Duplicate sitemap/);
});

test('schema and search metadata come from each visible catalog entry',()=>{
  for(const b of data.editions){
    const html=renderEditionPage(b),structured=schema(html),metadata=socialMetadata(b.id,{listing:true});
    assert.equal(structured['@type'],'WebPage');
    assert.equal(structured.url,`${catalogueOrigin}/library/${b.id}/`);
    assert.equal(structured.name,metadata.title);
    assert.equal(structured.mainEntity.name,b.title);
    assert.equal(structured.mainEntity.creditText,b.author);
    assert.equal(structured.mainEntity.description,b.description);
    assert.deepEqual(structured.mainEntity.citation,b.sourceUrls);
    assert.ok(html.includes(`href="/${b.id}/"`));
    assert.ok(!html.includes('noindex'),'The static landing page is discoverable');
    assert.ok(metadata.description.includes(b.language));
  }
  const html=renderLibrary(data),structured=schema(html);
  assert.equal(structured['@type'],'CollectionPage');
  assert.equal(structured.mainEntity.numberOfItems,data.editions.length);
  const links=structured.mainEntity.itemListElement.map(item=>item.url);
  const ids=[...html.matchAll(/<article class="book" data-edition="([a-z0-9-]+)"/g)].map(match=>match[1]);
  assert.deepEqual(links,ids.map(id=>`${catalogueOrigin}/library/${id}/`));
  for(const id of ids)assert.ok(html.includes(`href="/library/${id}/"`));
});

test('host routing separates the personal entrance and its robots response from the public discovery pages',()=>{
  const personal='read.lookatseel.com',publicHost='newreading.app';
  const roots=routes.filter(route=>route.src&&matching(route,personal,'/'));
  assert.equal(roots.find(route=>route.dest)?.dest,'/personal/index.html');
  assert.ok(roots.every(route=>!route.headers?.['X-Robots-Tag']),'Preserve personal root indexing behavior');
  assert.ok(routes.some(route=>route.src&&matching(route,personal,'/robots.txt')&&route.dest==='/personal/robots.txt'));
  assert.ok(routes.some(route=>route.src&&matching(route,personal,'/sitemap.xml')&&route.status===404));
  for(const routePath of ['/index.html','/learn/','/learn/index.html','/library/','/library/index.html','/library/candide/','/library/candide/index.html','/privacy/','/privacy/index.html']){
    assert.ok(routes.some(route=>route.src&&matching(route,personal,routePath)&&route.headers?.['X-Robots-Tag']==='noindex'),routePath);
    assert.ok(!routes.some(route=>route.src&&matching(route,publicHost,routePath)&&route.headers?.['X-Robots-Tag']?.includes('noindex')),routePath);
  }
  for(const b of data.editions)assert.ok(routes.some(route=>route.src&&matching(route,publicHost,`/${b.id}/`)&&route.headers?.['X-Robots-Tag']?.includes('noindex')),b.id);
  assert.ok(routes.some(route=>route.src&&matching(route,publicHost,'/personal/')&&route.headers?.['X-Robots-Tag']==='noindex'));
});

// The downloaded Google file verifies only the canonical catalog host.
test('website ownership proof is scoped to the canonical host and omitted from the sitemap',async()=>{
  const proof='/google34f7ddfca7200d2b.html';
  const destinations=host=>routes.filter(route=>route.src&&matching(route,host,proof)&&(route.dest||route.status));
  const main=destinations('newreading.app');
  assert.equal(main[0].dest,proof);
  assert.equal(main[0].headers['X-Robots-Tag'],'noindex');
  for(const host of ['read.lookatseel.com','example.vercel.app'])assert.equal(destinations(host)[0].status,404);
  assert.ok(!discoveryFiles(editionPages).get('sitemap.xml').includes(proof));
  const text=await readFile(new URL('../showcase'+proof,import.meta.url),'utf8');
  assert.equal(text.trim(),'google-site-verification: '+proof.slice(1));
});
