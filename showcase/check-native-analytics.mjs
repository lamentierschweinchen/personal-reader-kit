// Real-provider interception and scoped offline restoration for the reviewed native builds.
// This check never contacts a production host or sends analytics to the provider.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {buildShowcase} from './build.mjs';
import {serve} from './serve.mjs';
import {PROVIDER_INTEGRITY} from './analytics.mjs';

const require=createRequire(import.meta.url),playwright=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const vendor=await readFile(process.env.ANALYTICS_VENDOR_SCRIPT||new URL('../.reader/analytics-2026-10-22/vendor-script.js',import.meta.url));
assert.equal(PROVIDER_INTEGRITY,'sha256-'+createHash('sha256').update(vendor).digest('base64'));
if(!process.argv.includes('--skip-build'))await buildShowcase();
const paths=[
  {slug:'bible',hash:'',fixed:true,text:'#text [id^="verse-"]',ready:'#offline-status',receipt:'Offline copy ready'},
  {slug:'quran',hash:'#read/quran-uthmani-pickthall-1930/surah-1'},
  {slug:'dhammapada',hash:'#read/dhammapada-english/ch1'},
  {slug:'torah',hash:'#1.1.1',fixed:true,text:'article .verse'},
  {slug:'candide',hash:'#read/candide-1918/front-matter'},
  {slug:'christmas-carol',hash:'#read/christmas-carol-pg46/stave-1'},
  {slug:'notes-from-underground',hash:'#read/underground/p1-1'},
  {slug:'blake',hash:'#read/songs-y/p42'},
  {slug:'kant',hash:'#ground-en/formulae',fixed:true,text:'#text [data-block]',ready:'#offline',receipt:'Offline copy ready'},
  {slug:'aristotle',hash:'#read/ethics-en/b1-c1',receipt:'Reader and texts available offline'},
];
const routeOf=entry=>'/'+entry.slug+'/';
const marker=entry=>entry.fixed?'[data-public-native-reading="verified"]':'#reading-text[data-position-ready="true"][data-public-edition="verified"]';
const text=entry=>(entry.text||'#reading-text[data-position-ready="true"] [data-block]')+':visible';
const engines=process.env.BROWSERS?.split(',')||['chromium','webkit'];
const selected=paths.filter(entry=>!process.env.NATIVE_READER||process.env.NATIVE_READER===entry.slug);
assert.ok(selected.length,'Known native reader');
const server=await serve(),base='http://127.0.0.1:'+server.address().port,origin='https://newreading.app';
const settings={viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'};
const sentinel='NATIVE_QA_PRIVATE_NOTE_DO_NOT_SEND';
const receipts=[];

async function dismiss(page,entry){
  if(entry.slug==='candide'){
    const notice=page.locator('#pg-notice-close');
    if(await notice.isVisible())await notice.click();
  }
}
async function production(browser,entry,optOut=false){
  const context=await browser.newContext({...settings,serviceWorkers:'block',userAgent:'Mozilla/5.0 AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36'});
  const page=await context.newPage(),bodies=[],resources=[],errors=[];
  page.on('pageerror',error=>errors.push(String(error)));
  try{
    await context.addInitScript(optOut=>{
      Object.defineProperty(navigator,'webdriver',{configurable:true,value:false});
      Object.defineProperty(navigator,'doNotTrack',{configurable:true,value:optOut?'1':null});
      Object.defineProperty(navigator,'globalPrivacyControl',{configurable:true,value:false});
    },optOut);
    await context.route('**/*',async route=>{
      const request=route.request(),url=new URL(request.url());
      assert.equal(url.origin,origin,'Unexpected external request in intercepted native check');
      resources.push(url.pathname);
      if(url.pathname==='/_vercel/insights/script.js')return route.fulfill({body:vendor,contentType:'text/javascript'});
      if(url.pathname.startsWith('/_vercel/insights/')){
        assert.equal(request.method(),'POST');bodies.push(JSON.parse(request.postData()));
        return route.fulfill({status:200,contentType:'application/json',body:'{}'});
      }
      const response=await fetch(base+url.pathname+url.search),headers=Object.fromEntries(response.headers);
      for(const key of ['connection','content-length','transfer-encoding','content-encoding'])delete headers[key];
      return route.fulfill({status:response.status,headers,body:Buffer.from(await response.arrayBuffer())});
    });
    await page.clock.install();
    await page.goto(origin+routeOf(entry)+entry.hash);
    await page.locator(marker(entry)).waitFor({timeout:45000});
    await dismiss(page,entry);
    await page.locator(text(entry)).first().scrollIntoViewIfNeeded();
    // Ensure the visible reading interval starts in the actual reading view.
    if(!optOut)await page.waitForFunction(()=>window.vai===true,null,{timeout:15000});
    await page.evaluate(()=>window.dispatchEvent(new Event('scroll')));
    await page.clock.fastForward(31000);
    if(optOut){
      assert.ok(resources.includes('/analytics.mjs'));
      assert.equal(resources.some(name=>name.startsWith('/_vercel/insights/')),false);
      assert.deepEqual(bodies,[]);
    }else{
      await page.waitForFunction(()=>window.vai===true);
      for(let attempt=0;attempt<50&&bodies.length<2;attempt++)await new Promise(resolve=>setTimeout(resolve,20));
      assert.deepEqual(bodies.map(body=>body.en||'pageview'),['pageview','reading_visible_30s']);
      for(const body of bodies){
        assert.equal(body.o,origin+routeOf(entry));
        assert.ok(Object.keys(body).every(key=>['o','sv','r','en','ed'].includes(key)));
        if(body.ed)assert.deepEqual(body.ed,{page:'reader',edition:entry.slug});
      }
      await noteSmoke(page,entry);
      await assertSavedNote(page,entry);
      if(entry.slug==='aristotle'){
        await page.evaluate(()=>{location.hash='#read/ethics-grc/b1-c1';});
        await page.locator('#reading-text[data-book="ethics-grc"][data-position-ready="true"]').waitFor();
        assert.equal(await page.locator(marker(entry)).count(),0,'Facsimile placeholder must not prove visible text');
      }
      if(entry.slug==='kant'){
        await page.evaluate(()=>{location.hash='#books';});
        await page.locator('#text').waitFor({state:'detached'});
        assert.equal(await page.locator(marker(entry)).count(),0);
      }
      if(entry.slug==='bible'||entry.slug==='torah'){
        if(entry.slug==='bible')await page.locator('#next').click();
        else await page.evaluate(()=>{location.hash='#1.2.1';});
        await page.locator(marker(entry)).waitFor();
        if(entry.slug==='bible')assert.match(await page.locator('#chapter-title').innerText(),/Chapter 2/);
        else await page.locator('article [id="1.2.1"]').waitFor();
      }
      assert.ok(!JSON.stringify(bodies).includes(sentinel));
      assert.deepEqual(bodies.map(body=>body.en||'pageview'),['pageview','reading_visible_30s']);
    }
    assert.deepEqual(errors,[]);
  }finally{await context.unrouteAll({behavior:'wait'});await context.close();}
}

// Exercise a local note in each fixed native runtime where analytics adds a
// source verification adapter. The source remains pristine and the note stays local.
async function noteSmoke(page,entry){
  if(!entry.fixed)return;
  const selection=entry.slug==='bible'?'#text [data-verse]':entry.slug==='torah'?'article .verse':'#text [data-block]';
  await page.evaluate(selection=>{
    const root=document.querySelector(selection),walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    let node;while((node=walker.nextNode())&&!node.textContent.trim()){}
    const range=document.createRange();range.setStart(node,0);range.setEnd(node,Math.min(node.length,5));
    const selected=getSelection();selected.removeAllRanges();selected.addRange(range);
    document.dispatchEvent(new Event('selectionchange'));
  },selection);
  if(entry.slug==='bible'){
    await page.locator('#notes-open').click();await page.locator('#keep-selection').click();
    await page.locator('#annotation').fill(sentinel);await page.locator('#save-passage').click();
    await page.locator('#edit-passage').waitFor({state:'hidden'});
    await page.locator('#passage-list').getByText(sentinel,{exact:true}).waitFor();
    await page.locator('#passages .close').click();
  }else if(entry.slug==='torah'){
    await page.locator('#keep').click();await page.locator('dialog textarea').fill(sentinel);
    await page.locator('dialog button').filter({hasText:'שמירה'}).click();await page.locator('dialog').waitFor({state:'hidden'});
  }else{
    await page.locator('#save').click();await page.locator('#memo').fill(sentinel);await page.locator('[data-a="commit"]').click();
    await page.locator('dialog').waitFor({state:'hidden'});
  }
}
async function assertSavedNote(page,entry){
  if(!entry.fixed)return;
  if(entry.slug==='bible')await page.locator('#notes-open').click();
  else if(entry.slug==='torah')await page.locator('#notes').click();
  else await page.locator('[data-a="notes"]').click();
  await page.locator('dialog[open]').getByText(sentinel,{exact:false}).first().waitFor();
  if(entry.slug==='bible')await page.locator('#passages .close').click();
  else await page.keyboard.press('Escape');
  await page.locator('dialog[open]').waitFor({state:'detached'});
}
async function offline(browser,entry){
  const offlineServer=await serve(),offlineBase='http://127.0.0.1:'+offlineServer.address().port;
  let stopped=false;
  async function stopOrigin(){
    if(stopped)return;
    stopped=true;offlineServer.closeAllConnections();await new Promise(resolve=>offlineServer.close(resolve));
  }
  const context=await browser.newContext(settings),page=await context.newPage(),resources=[],errors=[];
  page.on('request',req=>resources.push(req.url()));page.on('pageerror',error=>errors.push(String(error)));
  try{
    await page.goto(offlineBase+routeOf(entry)+entry.hash);await page.locator(text(entry)).first().waitFor({timeout:45000});
    await dismiss(page,entry);
    if(entry.slug==='bible'){
      await page.locator('#offline-open').click();await page.locator('#offline-save').click();
    }
    if(entry.slug!=='torah'){
      await page.waitForFunction(({selector,receipt})=>document.querySelector(selector)?.textContent.includes(receipt),{selector:entry.ready||'#offline-status',receipt:entry.receipt||'Available offline'},{timeout:90000});
    }
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:90000});
    if(entry.slug==='bible')await page.locator('#offline .close').click();
    await noteSmoke(page,entry);
    const before=await page.locator(text(entry)).first().innerText();
    const scope=await page.evaluate(async()=>new URL((await navigator.serviceWorker.getRegistration()).scope).pathname);
    assert.equal(scope,routeOf(entry));
    await stopOrigin();await assert.rejects(fetch(offlineBase+routeOf(entry)));await page.reload();
    await page.locator(text(entry)).first().waitFor({timeout:45000});await dismiss(page,entry);
    assert.equal(await page.locator(text(entry)).first().innerText(),before);
    await assertSavedNote(page,entry);
    assert.equal(await page.locator(marker(entry)).count(),0);
    assert.ok(resources.every(url=>url.startsWith(offlineBase+routeOf(entry))),'No analytics/root dependency for local offline reading');
    assert.deepEqual(errors,[]);
  }finally{await context.close();await stopOrigin();}
}
try{
  for(const engine of engines){
    const browser=await playwright[engine].launch({headless:true});
    try{for(const entry of selected){
      if(!process.argv.includes('--offline-only')){
        await production(browser,entry);await production(browser,entry,true);
        receipts.push({engine,reader:entry.slug,canonicalPageview:true,verifiedReading:true,doNotTrack:true});
      }
      if(!process.argv.includes('--admission-only')){
        await offline(browser,entry);receipts.push({engine,reader:entry.slug,scopedOffline:true,exactVisibleText:true,localNote:!!entry.fixed});
      }
      console.log(JSON.stringify(receipts.slice(-2)));
    }}finally{await browser.close();}
  }
}finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
console.log(JSON.stringify({passed:true,receipts}));
