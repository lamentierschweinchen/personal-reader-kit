import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {serve} from './serve.mjs';

const playwright=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const live=process.env.REVIEW_LIVE==='1';
const destination='/dubliners/';
const ids=Array.from({length:15},(_,i)=>'chap'+String(i+1).padStart(2,'0'));
const views=[
 {engine:'chromium',executablePath:process.env.CHROME_PATH,width:1440,height:1000},
 {engine:'webkit',executablePath:process.env.WEBKIT_PATH,width:390,height:844}
];
const stop=server=>new Promise(resolve=>{server.closeAllConnections();server.close(resolve);});
const reading=page=>page.locator('#reading-text[data-position-ready="true"]');
const dialog=page=>page.locator('#dialog[open]');
const noOverflow=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
const notes=page=>page.evaluate(async()=> (await (await import('/dubliners/db.mjs')).loadState()).notes);
async function shot(page,engine,name){
 const folder=process.env.REVIEW_OUTPUT;
 if(!folder)return;
 await mkdir(folder,{recursive:true});
 await page.screenshot({path:folder+'/'+engine+'-'+name+'.png',animations:'disabled'});
}

async function openCollection(page,base,engine){
 await page.goto(base+'/library/');
 await page.locator('#search').fill('James Joyce');
 const card=page.locator('[data-edition="dubliners"]');
 assert.deepEqual(await page.locator('#results article:visible').evaluateAll(es=>es.map(e=>e.dataset.edition)),['dubliners']);
 await card.getByRole('link',{name:'About this edition',exact:true}).click();
 const preview=page.getByRole('dialog',{name:'Dubliners'});
 await preview.waitFor();
 assert.match(await preview.innerText(),/All fifteen stories in Joyce’s original order/);
 await shot(page,engine,'catalog');
 await preview.getByRole('link',{name:'Read this edition',exact:true}).click();
 await page.waitForURL(url=>url.origin===base&&url.pathname===destination);
 await page.getByRole('heading',{name:/^Dubliners$/i}).waitFor();
 const links=page.locator('.contents-list a');
 assert.deepEqual((await links.evaluateAll(es=>es.map(a=>a.hash))).map(h=>h.split('/').at(-1)),ids);
 assert.match(await links.first().innerText(),/The Sisters/);
 assert.match(await links.last().innerText(),/The Dead/);
 assert.equal(await page.locator('.ebook-notice:visible').count(),0);
 await page.evaluate(()=>document.fonts.ready);
 assert.ok(await noOverflow(page));
 await shot(page,engine,'contents');
}

async function readingJourney(page,base,engine){
 await page.locator('.begin').click();
 await reading(page).waitFor();
 assert.equal(await reading(page).getAttribute('data-section'),'chap01');
 const notice=page.getByRole('complementary',{name:'Ebook notice'});
 await notice.waitFor();
 await notice.getByRole('button',{name:'Dismiss',exact:true}).click();
 await notice.waitFor({state:'hidden'});
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))));
 const block=reading(page).locator('[data-block="p030"]');
 const exact=await block.evaluate(node=>{
  node.scrollIntoView({block:'center'});
  const first=document.createTreeWalker(node,NodeFilter.SHOW_TEXT).nextNode();
  const range=document.createRange();
  range.setStart(first,0);range.setEnd(first,Math.min(29,first.length));
  getSelection().removeAllRanges();getSelection().addRange(range);
  document.dispatchEvent(new Event('selectionchange'));
  return range.toString();
 });
 assert.ok(exact.length>12);
 await page.getByRole('button',{name:'Save passage',exact:true}).click();
 await dialog(page).waitFor();
 await page.locator('#note-text').fill('Isolated mounted-reader verification.');
 await page.getByRole('button',{name:'Save on this device',exact:true}).click();
 await dialog(page).waitFor({state:'hidden'});
 assert.equal(await block.locator('mark').textContent(),exact);
 assert.equal((await notes(page))[0].quote,exact);
 await page.locator('.notes-link').click();
 await page.getByRole('button',{name:'Read in context',exact:true}).click();
 await dialog(page).waitFor();
 assert.equal(await dialog(page).locator('mark').textContent(),exact);
 await page.mouse.click(2,2);
 await dialog(page).waitFor({state:'hidden'});
 await page.locator('main').getByRole('link',{name:'Return to your reading place'}).click();
 await block.locator('mark').waitFor();
 await page.getByRole('button',{name:'Quiet',exact:true}).click();
 await page.getByRole('button',{name:'Exit quiet',exact:true}).click();
 await page.locator('.contents-link').click();
 await page.locator('.contents-list a').filter({hasText:'Ivy Day'}).click();
 await page.locator('#reading-text[data-section="chap12"][data-position-ready="true"]').waitFor();
 assert.equal(await reading(page).locator('.card-rule').count(),3);
 const verse=reading(page).locator('.verse-line').nth(8);
 await verse.evaluate(node=>node.scrollIntoView({block:'center'}));
 assert.ok(await noOverflow(page));
 assert.equal(await page.locator('.ebook-notice:visible').count(),0);
 await shot(page,engine,'verse');
 const scope=await page.evaluate(async()=> (await navigator.serviceWorker.ready).scope);
 assert.equal(scope,base+destination);
 return exact;
}

for(const {engine,executablePath,width,height} of views){
 const server=live?null:await serve();
 const base=live?'https://newreading.app':'http://127.0.0.1:'+server.address().port;
 const browser=await playwright[engine].launch({headless:true,...(executablePath?{executablePath}:{})});
 try{
  const context=await browser.newContext({viewport:{width,height},hasTouch:width<500,reducedMotion:'reduce'});
  await context.route('**/_vercel/insights/**',route=>route.abort());
  const page=await context.newPage(),errors=[],localRequests=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',request=>{const u=new URL(request.url());if(u.origin===base)localRequests.push(u.pathname);});
  await openCollection(page,base,engine);
  const manifest=await (await context.request.get(base+destination+'manifest.webmanifest')).json();
  for(const key of ['id','start_url','scope'])assert.equal(manifest[key],destination);
  assert.ok(manifest.icons.length>=2 && manifest.icons.every(icon=>icon.src.startsWith(destination)));
  const exact=await readingJourney(page,base,engine);
  assert.ok(!localRequests.some(name=>['/sw.js','/db.mjs','/app.mjs','/library.json'].includes(name)),JSON.stringify(localRequests));
  const isolated=await page.evaluate(async()=> (await (await import('/austen/db.mjs')).loadState()).notes);
  assert.deepEqual(isolated,[],'Another reader cannot see Dubliners notes');
  if(!live){
   await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);
   await page.getByRole('button',{name:'Available offline',exact:true}).waitFor();
   await stop(server);
   await assert.rejects(fetch(base+destination));
   await page.reload();
   await page.locator('#reading-text[data-section="chap12"][data-position-ready="true"]').waitFor();
   assert.equal((await notes(page))[0].quote,exact);
   await page.locator('.notes-link').click();
   await page.getByText('Isolated mounted-reader verification.').waitFor();
  }
  assert.deepEqual(errors,[]);
  await context.close();
  console.log(`${engine} ${width} · catalog, contents, license, notes, Quiet, verse and scoped storage${live?'':' with offline reload'} passed`);
 }finally{
  await browser.close();
  if(server?.listening)await stop(server);
 }
}
