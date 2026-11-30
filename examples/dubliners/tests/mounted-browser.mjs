import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {readFile,readdir,writeFile,mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';

const root=fileURLToPath(new URL('../',import.meta.url));
const load=file=>readFile(path.join(root,file));
const pw=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const book=JSON.parse(await load('edition/book.json'));
const mount='/dubliners/', out=process.env.REVIEW_OUTPUT;
if(out)await mkdir(out,{recursive:true});
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const files=await Promise.all((await readdir(path.join(root,'dist'))).sort().map(async name=>{
  const bytes=await load('dist/'+name);
  return {path:name,bytes:bytes.length,sha256:sha(bytes)};
}));
const worker=(await load('dist/sw.js')).toString();
const version=/^const VERSION = "([a-f0-9]{16})";/.exec(worker)?.[1];
assert.ok(version);
const listed=new Map(files.map(f=>[mount+f.path,f.path]));
const mime={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.json':'application/json',
  '.css':'text/css','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.png':'image/png','.txt':'text/plain'};
const policy=JSON.parse(await load('vercel.json')).headers;
const requests=[],browsers=[],phones=[];
const answer={version,files,views:[],journeys:[],offline:[],issues:[],browsers:{},footer:[],isolation:[]};
const sizes={narrow:[320,568],phone:[390,844],tablet:[820,1180],desktop:[1440,900]};
let origin,entry,server,port=0;
async function start() {
  server=createServer(async(req,res)=>{
    try{
      const url=new URL(req.url,'http://127.0.0.1'),p=url.pathname;
      requests.push({path:p,method:req.method});
      if(p==='/neighbor/worker.js'){
        res.writeHead(200,{'Content-Type':'application/javascript'});
        res.end(`self.addEventListener('install',e=>e.waitUntil((async()=>{
  for(const name of ['newreading-neighbor-a','newreading-dubliners-cache-fixture','newreading-dubliners-cache-0000000000000000']){
    const cache=await caches.open(name);await cache.add('/neighbor/marker');
  }
  await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));`);return;
      }
      if(p==='/neighbor/marker'){res.writeHead(200,{'Content-Type':'text/plain'});res.end('neighbor');return;}
      if(['/library/','/privacy/','/neighbor/'].includes(p)){
        res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
        res.end('<!doctype html><title>Local destination</title><link rel="icon" href="data:,"><h1>'+p+'</h1>');return;
      }
      const name=p===mount?'index.html':listed.get(p);
      if(!name){res.writeHead(404);res.end();return;}
      const bytes=await load('dist/'+name);
      const headers={'Content-Type':mime[path.extname(name)],'Cache-Control':'no-store'};
      for(const item of policy)if(item.source==='/(.*)' || item.source===p)for(const h of item.headers)headers[h.key]=h.value;
      res.writeHead(200,headers);res.end(bytes);
    }catch{res.writeHead(500);res.end();}
  });
  await new Promise((ok,no)=>{server.once('error',no);server.listen(port,'127.0.0.1',ok);});
  port=server.address().port;origin='http://127.0.0.1:'+port;entry=origin+mount;
}
async function stop() {
  if(!server)return;
  const instance=server;server=null;
  await new Promise((ok,no)=>{instance.close(e=>e?no(e):ok());instance.closeAllConnections();});
}
async function downloadBytes(download) {
  const chunks=[];
  for await(const bytes of await download.createReadStream())chunks.push(bytes);
  return Buffer.concat(chunks);
}
const shot=(p,name)=>out?p.screenshot({path:path.join(out,name+'.png'),animations:'disabled'}):undefined;
const data=p=>p.evaluate(async()=>(await import('/dubliners/db.mjs')).loadState());
const ready=async (p,id)=>{await p.locator('#reading-text[data-position-ready="true"]'+(id?'[data-section="'+id+'"]':'')).waitFor();await p.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});};
const atContents=p=>p.locator('.contents-list li').first().waitFor();
async function hit(p,loc,mode) {
  await loc.waitFor();const b=await loc.boundingBox();assert.ok(b);
  const x=b.x+b.width/2,y=b.y+b.height/2;
  assert.ok(await loc.evaluate((node,point)=>node.contains(document.elementFromPoint(point.x,point.y)),{x,y}),'Control is outside the interactive viewport');
  if(mode==='touch'||(!mode && await p.evaluate(()=>navigator.maxTouchPoints>0)))await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);
}
const close=async p=>{await hit(p,p.getByRole('button',{name:'Close',exact:true}));await p.locator('#dialog').waitFor({state:'hidden'});};

async function scanRendered(p,s) {
  const result=await p.locator('#reading-text').evaluate((a,s)=>{
    const nodes=[...a.querySelectorAll('[data-block]')],failures=[];
    nodes.forEach((el,i)=>{
      const b=s.blocks[i],em=[...el.querySelectorAll('em')].map(n=>{
        const range=new Range();range.selectNodeContents(el);range.setEndBefore(n);
        const start=range.toString().length;
        return {kind:'em',start,end:start+n.textContent.length};
      });
      if(el.dataset.block!==b.id || b.text!==el.textContent || JSON.stringify(em)!==JSON.stringify(b.marks))failures.push(b.id);
    });
    return {failures,stream:a.textContent===s.blocks.map(b=>b.text+b.after).join(''),count:nodes.length,heading:a.parentNode.querySelector('h1').textContent,
      rules:[a.querySelectorAll('.story-rule').length,a.querySelectorAll('.card-rule').length],overflow:document.documentElement.scrollWidth>innerWidth};
  },s);
  assert.deepEqual(result.failures,[]);assert.ok(result.stream && !result.overflow,JSON.stringify(result));assert.equal(result.heading,s.title);assert.equal(result.count,s.blocks.length);
  assert.deepEqual(result.rules,[s.blocks.filter(b=>b.after.length===4).length,s.blocks.filter(b=>b.after.length===3).length]);
}
async function cache(p) {
  for(let i=0;i<45;i++){
    const status=await p.evaluate(async()=>{
      const sw=navigator.serviceWorker.controller;if(!sw)return null;
      return new Promise(resolve=>{const c=new MessageChannel(),t=setTimeout(()=>resolve(null),900);c.port1.onmessage=e=>{clearTimeout(t);c.port1.close();resolve(e.data);};sw.postMessage('CHECK_OFFLINE',[c.port2]);});
    });
    if(status?.ready && status.version===answer.version)return status;
    await delay(100);
  }
  throw Error('Incomplete or stale controlled offline cache');
}
async function goSection(p,s) {
  await hit(p,p.locator('.contents-link'));await atContents(p);
  await p.locator('.contents-list a[href="#read/'+s.id+'"]').click();await ready(p,s.id);
}
async function changeSize(p,size) {
  await hit(p,p.getByRole('button',{name:'Reading settings'}));
  const slider=p.locator('#size');await slider.focus();await slider.press('Home');
  for(let n=17;n<size;n++)await slider.press('ArrowRight');
  assert.equal(await slider.inputValue(),String(size));
  await p.getByRole('button',{name:'Apply settings'}).click();await ready(p);
}
async function checkVerse(p,engine) {
  await goSection(p,book.sections[11]);
  const poem=p.locator('#reading-text [data-block="p218"]'),block=book.sections[11].blocks.find(b=>b.id==='p218');
  await poem.evaluate(el=>scrollTo(0,scrollY+el.getBoundingClientRect().top-document.querySelector('.masthead').offsetHeight-20));
  const lines=block.text.split('\n');assert.equal(await poem.locator('.verse-line').count(),lines.length);
  const layout=await poem.evaluate(el=>[...el.querySelectorAll('.verse-line')].slice(0,4).map(line=>{
    const start=new Map(),walker=document.createTreeWalker(line,NodeFilter.SHOW_TEXT);
    while(walker.nextNode()){
      const node=walker.currentNode;
      for(let i=0;i<node.length;i++){
        if(/\s/.test(node.data[i]))continue;
        const r=new Range();r.setStart(node,i);r.setEnd(node,i+1);const b=r.getBoundingClientRect();
        if(!start.has(b.top))start.set(b.top,Math.round(b.left));
      }
    }
    return {indented:line.classList.contains('indented'),left:[...start.values()]};
  }));
  for(const indented of [true,false])assert.ok(layout.some(line=>line.indented===indented && line.left[1]>line.left[0]+12),JSON.stringify(layout));
  await shot(p,engine+'-narrow-parnell-large');
  const offsets=await poem.evaluate(el=>{
    const lines=el.querySelectorAll('.verse-line'),begin=lines[0].firstChild,end=lines[5].firstChild,r=new Range();
    r.setStart(begin,3);r.setEnd(end,7);const sel=getSelection();sel.removeAllRanges();sel.addRange(r);document.dispatchEvent(new Event('selectionchange'));
    return r.toString();
  });
  const end=lines.slice(0,5).join('\n').length+1+7;
  assert.equal(offsets,block.text.slice(3,end));await hit(p,p.locator('#save-passage'));
  await p.getByRole('button',{name:'Save on this device'}).click();await p.locator('#dialog').waitFor({state:'hidden'});
  const n=(await data(p)).notes.find(n=>n.sectionId==='chap12');assert.deepEqual([n.segments[0].start,n.segments[0].end,n.quote],[3,end,offsets]);
  assert.equal(await poem.textContent(),block.text);assert.equal(await poem.locator('.verse-line').count(),lines.length);
  answer.journeys.push({engine,narrowVerse:{size:29,sourceLines:lines.length,layout,quoteOffsets:[3,end],blankStanza:true}});
}
async function move(p,blockId) {
  await ready(p);const target=await p.locator('#reading-text [data-block="'+blockId+'"]').evaluate(el=>{
    const ctl=document.body.classList.contains('focus')?document.querySelector('#quiet-exit'):document.querySelector('.masthead');
    scrollTo(0,scrollY+el.getBoundingClientRect().top-ctl.getBoundingClientRect().bottom-12+2);
    const box=el.getBoundingClientRect();return Math.max(0,Math.min(1,(ctl.getBoundingClientRect().bottom+12-box.top)/box.height));
  });
  for(let i=0;i<45;i++){const pos=(await data(p)).positions[book.id];if(pos?.blockId===blockId && Math.abs(pos.ratio-target)<.0001)return pos;await delay(70);}
  throw Error('Reading place did not reach '+blockId);
}
async function pointerNote(p,engine) {
  await ready(p,'chap03');const place=await move(p,'p010');
  const point=await p.locator('[data-block="p010"]').evaluate(el=>{
    const n=document.createTreeWalker(el,NodeFilter.SHOW_TEXT).nextNode(),r=new Range();
    r.setStart(n,0);r.setEnd(n,12);
    const rect=r.getClientRects()[0];return {left:rect.left+.4,right:rect.right-.2,y:rect.top+rect.height/2,quote:r.toString()};
  });
  await p.mouse.move(point.left,point.y);await p.mouse.down();await p.mouse.move(point.right,point.y,{steps:12});await p.mouse.up();
  await hit(p,p.locator('#save-passage'),'pointer');await p.locator('#note-text').fill('A desktop pointer selection.');
  await p.getByRole('button',{name:'Save on this device'}).click();await p.locator('#dialog').waitFor({state:'hidden'});
  const st=await data(p);assert.equal(st.notes[0].quote,point.quote);
  await hit(p,p.locator('.notes-link'),'pointer');await p.locator('.notes-page').waitFor();await hit(p,p.locator('.notes-link'),'pointer');await ready(p,'chap03');
  const after=(await data(p)).positions[book.id];assert.equal(after.blockId,place.blockId);assert.ok(Math.abs(place.ratio-after.ratio)<.015,JSON.stringify({engine,place,after}));
  (answer.pointer??=[]).push({engine,quoteLength:point.quote.length,block:after.blockId,ratioDelta:after.ratio-place.ratio});
}
async function checkView(browser,engine,name,[width,height]) {
  const phone=name!=='desktop',c=await browser.newContext({viewport:{width,height},hasTouch:phone,isMobile:phone,deviceScaleFactor:1,reducedMotion:'reduce'});
  const p=await c.newPage(),origins=new Set();
  c.on('request',r=>{if(r.url().startsWith('http')){
    const u=new URL(r.url());origins.add(u.origin);
    if(!u.pathname.startsWith(mount)&&!['/privacy/','/library/'].includes(u.pathname))answer.issues.push('Unexpected path '+u.pathname);
  }});
  p.on('pageerror',e=>answer.issues.push(e.message));
  await p.goto(entry);await atContents(p);
  assert.equal(await p.locator('.contents-list li').count(),15);
  if(name==='desktop'){
    let key='Tab';await p.keyboard.press(key);
    if(engine==='webkit' && !await p.locator('.skip-link').evaluate(el=>el===document.activeElement)){key='Alt+Tab';await p.keyboard.press(key);}
    assert.ok(await p.locator('.skip-link').evaluate(el=>el===document.activeElement));
    await p.keyboard.press('Enter');assert.equal(await p.evaluate(()=>document.activeElement.id),'main');
    await p.getByRole('button',{name:'Edition and license'}).focus();await p.keyboard.press('Enter');
    await p.locator('#dialog-heading').waitFor();await p.keyboard.press('Escape');await p.locator('#dialog').waitFor({state:'hidden'});
    assert.ok(await p.getByRole('button',{name:'Edition and license'}).evaluate(el=>el===document.activeElement));
    (answer.keyboard??={})[engine]={key,skip:true,returnFocus:true};
  }
  assert.equal(await p.locator('.ebook-notice').count(),0);
  await p.getByRole('button',{name:'Edition and license'}).click();
  await p.getByRole('button',{name:'Full ebook license'}).click();await p.locator('.license-text').waitFor();await close(p);
  await p.evaluate(()=>scrollTo(0,0));await shot(p,engine+'-'+name+'-contents');
  const geometry=await p.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,begin:document.querySelector('.begin').getBoundingClientRect().bottom,
    controls:[...document.querySelectorAll('.masthead a,.masthead button,.begin,.contents-list a')].filter(e=>e.offsetHeight).map(e=>[e.offsetWidth,e.offsetHeight])}));
  assert.ok(geometry.scrollWidth<=width && geometry.begin<height && geometry.controls.every(([w,h])=>w>=44&&h>=44),JSON.stringify(geometry));
  if(name==='narrow')await checkFooter(p,engine);
  if(engine==='chromium' && name==='phone'){
    answer.iconInk=await p.evaluate(async()=>{
      const result={};
      for(const name of ['icon.svg','apple-touch-icon.png','icon-192.png','icon-512.png']){
        const img=new Image();img.src='/dubliners/'+name;await img.decode();
        const canvas=document.createElement('canvas');canvas.width=canvas.height=60;
        const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0,60,60);
        const pixels=ctx.getImageData(0,0,60,60).data;let rust=0;
        for(let i=0;i<pixels.length;i+=4)if(pixels[i]>pixels[i+1]+40 && pixels[i+1]>pixels[i+2]+15)rust++;
        result[name]=rust;
      }
      return result;
    });assert.ok(Object.values(answer.iconInk).every(count=>count>=20),JSON.stringify(answer.iconInk));
  }
  await p.locator('.begin').click();await ready(p,'chap01');
  const required=book.context.find(c=>c.label==='Ebook notice').text;
  assert.equal(await p.locator('.ebook-notice p').textContent(),required);
  assert.ok(await p.locator('.ebook-notice').evaluate(el=>el.getBoundingClientRect().top>=document.querySelector('h1').getBoundingClientRect().bottom));
  await shot(p,engine+'-'+name+'-first-story');
  await p.getByRole('button',{name:'Dismiss',exact:true}).click();await p.locator('.ebook-notice').waitFor({state:'hidden'});await ready(p,'chap01');
  let count=0;
  for(const [i,s] of book.sections.entries()){
    if(i) {await p.locator('.story-turn [data-start]').click();await ready(p,s.id);}
    assert.ok(!await p.locator('.ebook-notice').isVisible());
    await scanRendered(p,s);count+=s.blocks.length;
    if(i===0)await shot(p,engine+'-'+name+'-opening');
    const features={chap01:[['card','p027-center']],chap07:[['song','p004']],chap10:[['clay','p023']],chap11:[['news','p017-letter']],chap12:[['election','p010-letter'],['poem','p218']],chap15:[['ending','p455']]};
    if((name==='phone'||name==='narrow'||name==='desktop') && features[s.id]){
      for(const [label,id] of features[s.id]){
        await p.locator('#reading-text [data-block="'+id+'"]').evaluate(el=>scrollTo(0,scrollY+el.getBoundingClientRect().top-document.querySelector('.masthead').offsetHeight-65));
        await shot(p,engine+'-'+name+'-'+label);
      }
    }
  }
  await p.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));await p.getByRole('button',{name:'About this edition',exact:true}).click();
  await p.getByRole('heading',{name:'About this edition'}).waitFor();await p.getByRole('button',{name:'Full ebook license'}).click();await p.locator('.license-text').waitFor();
  assert.deepEqual(await p.locator('.license-text p').allTextContents(),book.context.filter(c=>c.label.startsWith('License text ')).flatMap(c=>c.text.split('\n\n')));await close(p);
  await goSection(p,book.sections[2]);await move(p,'p010');
  await hit(p,p.locator('#quiet'));await p.locator('body.focus').waitFor();await p.locator('#quiet-exit').waitFor();await ready(p);
  assert.equal(await p.locator('h1').textContent(),book.sections[2].title);
  await p.keyboard.press('Escape');await p.waitForFunction(()=>!document.body.classList.contains('focus')&&document.activeElement.id==='quiet');await ready(p);
  await changeSize(p,29);
  const large=await p.locator('.reading-surface').evaluate(el=>[getComputedStyle(el).fontSize,document.documentElement.scrollWidth<=innerWidth]);assert.deepEqual(large,['29px',true]);
  if(name==='narrow'){
    await ready(p);await move(p,'p010');
    await p.waitForFunction(()=>{const top=document.querySelector('.masthead').getBoundingClientRect().bottom;
      return document.elementFromPoint(innerWidth/2,top+40)?.closest('#reading-text');});
    await shot(p,engine+'-'+name+'-large');await checkVerse(p,engine);await goSection(p,book.sections[2]);await move(p,'p010');}
  await changeSize(p,21);
  await hit(p,p.locator('.contents-link'));await atContents(p);assert.match(await p.locator('.begin').innerText(),/Continue reading/);
  assert.equal(await p.locator('.resume-title').innerText(),'Araby');await p.locator('.begin').click();await ready(p);
  await p.goto(entry);await ready(p);assert.equal(await p.locator('h1').textContent(),'ARABY');
  assert.ok(!await p.locator('.ebook-notice').isVisible());
  if(name==='desktop')await pointerNote(p,engine);
  await cache(p);assert.deepEqual([...origins],[origin]);
  answer.views.push({engine,name,width,height,geometry,paragraphsRead:count,allNextLinks:true,largePrint:large,quietReturn:true,rootResume:true});
  return {c,p};
}
async function notesJourney(p,engine) {
  // Capture an exact physical selection offset spanning an italic, multiline
  // stanza and the following prose, then visit it from a different story.
  await goSection(p,book.sections[9]);
  await p.locator('#reading-text [data-block="p023"]').evaluate(el=>el.scrollIntoView({block:'center'}));
  const quote=await p.evaluate(()=>{
    const a=document.querySelector('[data-block="p023"]'),b=a.nextElementSibling;
    const start=a.querySelector('.verse-line:last-child').lastChild,end=b.firstChild,r=new Range();
    r.setStart(start,start.length-20);r.setEnd(end,18);
    const sel=getSelection();sel.removeAllRanges();sel.addRange(r);document.dispatchEvent(new Event('selectionchange'));
    return start.textContent.slice(-20)+'\n\n'+end.textContent.slice(0,18);
  });
  await hit(p,p.locator('#save-passage'));await p.locator('#note-text').fill('A phrase carried from verse into prose.');
  await p.evaluate(()=>{window.originalPut=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(){throw new DOMException('Full','QuotaExceededError');};});
  await p.getByRole('button',{name:'Save on this device'}).click();await p.locator('#dialog-error:not(:empty)').waitFor();
  assert.match(await p.locator('#dialog-error').innerText(),/storage is full/);assert.ok(await p.locator('#note-text').inputValue());
  assert.ok(await p.locator('#note-form [type=submit]').evaluate(el=>el===document.activeElement));
  const draftEvent=p.waitForEvent('download');await p.getByRole('button',{name:'Export draft'}).click();
  const draft=JSON.parse(await downloadBytes(await draftEvent));assert.equal(draft.state.notes[0].quote,quote);
  assert.equal(await p.evaluate(async draft=>(await(await import('/dubliners/bundle.mjs')).validateBundle(draft)).books.length,draft),1);
  await shot(p,engine+'-draft-recovery');
  await p.evaluate(()=>{IDBObjectStore.prototype.put=window.originalPut;});
  await p.getByRole('button',{name:'Save on this device'}).click();await p.locator('#dialog').waitFor({state:'hidden'});
  const note=(await data(p)).notes[0];assert.equal(note.quote,quote);assert.equal(note.segments.length,2);assert.equal(note.sectionId,'chap10');
  await goSection(p,book.sections[11]);const pos=await move(p,'p075');await hit(p,p.locator('.notes-link'));await p.locator('.notes-page').waitFor();
  assert.equal(await p.locator('.note-source').innerText(),'Clay');
  await p.getByRole('button',{name:'Read in context'}).click();await p.locator('#context-text mark').first().waitFor();
  assert.equal(await p.locator('#context-text [data-block]').count(),3);assert.equal(await p.locator('#context-text mark').count(),2);
  assert.equal(await p.locator('.context-heading').innerText(),'Clay');
  await p.waitForFunction(()=>{const r=document.querySelector('#context-text mark')?.getBoundingClientRect(),d=document.querySelector('#dialog').getBoundingClientRect();
    return r && r.bottom>document.querySelector('.modal-head').getBoundingClientRect().bottom && r.top<d.bottom;});
  await shot(p,engine+'-note-context');await close(p);
  await hit(p,p.locator('.notes-link'));await ready(p);const after=(await data(p)).positions[book.id];assert.equal(after.blockId,pos.blockId);assert.equal(after.sectionId,pos.sectionId);assert.ok(Math.abs(after.ratio-pos.ratio)<.015);
  await hit(p,p.getByRole('button',{name:'Reading settings'}));await p.getByText('Saved place and backups',{exact:true}).click();
  const event=p.waitForEvent('download');await p.getByRole('button',{name:'Export private bundle'}).click();
  const file={name:'export.reader-bundle.json',mimeType:'application/json',buffer:await downloadBytes(await event)};await close(p);
  const bundle=JSON.parse(file.buffer);assert.equal(bundle.books[0].sections.length,15);assert.equal(bundle.state.notes[0].quote,quote);
  answer.journeys.push({engine,section:pos.sectionId,block:pos.blockId,ratioDelta:after.ratio-pos.ratio,quoteSection:note.sectionId,segments:note.segments.length,quotaDraft:true});
  return {p,engine,pos,note,file};
}
async function verifyOffline(item) {
  const {p,pos,note,engine}=item;await p.reload();await ready(p);await cache(p);
  const state=await data(p);assert.equal(state.notes[0].quote,note.quote);assert.equal(state.positions[book.id].sectionId,pos.sectionId);assert.equal(state.positions[book.id].blockId,pos.blockId);assert.ok(Math.abs(state.positions[book.id].ratio-pos.ratio)<.015);
  const geo=await p.locator('[data-block="'+pos.blockId+'"]').evaluate(n=>{const r=n.getBoundingClientRect(),edge=document.querySelector('.masthead').getBoundingClientRect().bottom+12;return {top:r.top,bottom:r.bottom,edge};});
  assert.ok(geo.top<=geo.edge+3 && geo.bottom>geo.edge,JSON.stringify(geo));
  await hit(p,p.locator('.notes-link'));await p.getByRole('button',{name:'Edit note'}).click();await p.locator('#note-text').fill('Edited offline.');
  await p.getByRole('button',{name:'Save on this device'}).click();await p.locator('#dialog').waitFor({state:'hidden'});assert.equal((await data(p)).notes[0].note,'Edited offline.');
  await hit(p,p.locator('.contents-link'));await atContents(p);await p.locator('.contents-list a').last().click();await ready(p);assert.equal(await p.locator('h1').textContent(),'THE DEAD');
  await hit(p,p.locator('.contents-link'));await atContents(p);await p.getByRole('button',{name:'Edition and license'}).click();
  await p.getByRole('button',{name:'Full ebook license'}).click();
  assert.deepEqual(await p.locator('.license-text p').allTextContents(),book.context.filter(c=>c.label.startsWith('License text ')).flatMap(c=>c.text.split('\n\n')));await close(p);
  const offline=p.locator('#offline');
  assert.equal(await offline.textContent(),'Available offline');
  await offline.evaluate(el=>{
    const observer=new MutationObserver(()=>{observer.disconnect();el.dataset.checked=el.textContent;});
    observer.observe(el,{childList:true,characterData:true,subtree:true});
  });
  await offline.scrollIntoViewIfNeeded();await hit(p,offline);
  await p.waitForFunction(()=>document.querySelector('#offline').dataset.checked);
  assert.equal(await offline.getAttribute('data-checked'),'Available offline');
  const offlineFiles=await p.evaluate(async files=>{
    const o={};for(const f of files){const r=await fetch('/dubliners/'+f.path);if(!r.ok)throw Error(f.path);const h=await crypto.subtle.digest('SHA-256',await r.arrayBuffer());o[f.path]=Array.from(new Uint8Array(h),b=>b.toString(16).padStart(2,'0')).join('');}return o;
  },answer.files.filter(f=>f.path!=='sw.js'));
  for(const f of answer.files.filter(f=>f.path!=='sw.js'))assert.equal(offlineFiles[f.path],f.sha256);
  answer.offline.push({engine,geo,allPrecachedBytes:Object.keys(offlineFiles).length,offlineEdit:true,unopenedStoryAvailable:true,offlineControl:true});
}
async function failureView(browser,engine) {
  const ctx=await browser.newContext({serviceWorkers:'block'}),p=await ctx.newPage();let release;
  const gate=new Promise(resolve=>{release=resolve;});
  await ctx.route('**/library.json',async route=>{await gate;await route.fulfill({status:503,body:''});});
  await p.goto(entry,{waitUntil:'commit'});await p.getByText('Opening Dubliners…',{exact:true}).waitFor();release();
  await p.getByText('The book is unavailable.',{exact:true}).waitFor();assert.match(await p.locator('#warning').innerText(),/Check your connection and reload/);
  await p.getByRole('button',{name:'Reading settings'}).click();await p.getByText('Saved place and backups',{exact:true}).click();
  const ev=p.waitForEvent('download');await p.getByRole('button',{name:'Export original recovery data'}).click();
  assert.ok('archives' in JSON.parse(await downloadBytes(await ev)));
  await ctx.unroute('**/library.json');await p.reload();await atContents(p);await hit(p,p.locator('.notes-link'));
  await p.getByText('Select words in a story',{exact:false}).waitFor();(answer.fallback??=[]).push({engine,loading:true,error:true,rawExport:true,emptyNotes:true});await ctx.close();
}
async function restoreBundle(browser,item) {
  const ctx=await browser.newContext(),p=await ctx.newPage();await p.goto(entry);await atContents(p);
  await hit(p,p.getByRole('button',{name:'Reading settings'}));await p.getByText('Saved place and backups',{exact:true}).click();
  await p.locator('#restore-bundle').setInputFiles(item.file);await p.getByRole('heading',{name:'Review this bundle'}).waitFor();
  assert.equal((await data(p)).notes.length,0);await p.getByRole('button',{name:'Restore on this device'}).click();await p.locator('#dialog').waitFor({state:'hidden'});
  assert.equal((await data(p)).notes[0].quote,item.note.quote);await p.locator('.begin').click();await ready(p);
  assert.equal((await data(p)).positions[book.id].blockId,item.pos.blockId);assert.ok(!await p.locator('.ebook-notice').isVisible());
  await goSection(p,book.sections[3]);assert.ok(await p.locator('.ebook-notice').isVisible());
  answer.journeys.find(j=>j.engine===item.engine && j.quoteSection).freshBundleRestore=true;await ctx.close();
}
async function checkFooter(page, engine) {
  const footer=page.locator('footer');
  await footer.scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>document.querySelector('#offline').textContent==='Available offline');
  const boxes=await footer.locator('a,button').evaluateAll(nodes=>nodes.map(node=>{
    const b=node.getBoundingClientRect();
    return {label:node.textContent,w:b.width,h:b.height,left:b.left,right:b.right,top:b.top,bottom:b.bottom};
  }));
  assert.equal(boxes.length,4);
  for(const box of boxes)assert.ok(box.w>=44 && box.h>=44 && box.left>=0 && box.right<=320,JSON.stringify(box));
  for(let i=0;i<boxes.length;i++)for(const other of boxes.slice(i+1)){
    const b=boxes[i];assert.ok(b.right<=other.left || b.left>=other.right || b.bottom<=other.top || b.top>=other.bottom);
  }
  await shot(page,engine+'-narrow-footer');
  for(const [name,destination] of [['Library','/library/'],['Privacy','/privacy/']]){
    const link=footer.getByRole('link',{name,exact:true});
    await link.scrollIntoViewIfNeeded();
    assert.equal(await link.getAttribute('href'),destination);
    await Promise.all([page.waitForURL(origin+destination),hit(page,link)]);
    assert.equal(await page.locator('h1').textContent(),destination);
    assert.equal(await page.evaluate(()=>navigator.serviceWorker.controller?.scriptURL || null),null);
    await page.goBack();await atContents(page);
  }
  await page.evaluate(()=>scrollTo(0,0));
  answer.footer.push({engine,width:320,boxes,followed:['/library/','/privacy/']});
}

async function seedNeighbor(page) {
  await page.goto(origin+'/neighbor/');
  await page.evaluate(async hash=>{
    await navigator.serviceWorker.register('/neighbor/worker.js',{scope:'/neighbor/'});
    await navigator.serviceWorker.ready;
    localStorage.setItem('dubliners-2814-notice-'+hash,'shown');
    await new Promise((resolve,reject)=>{
      const r=indexedDB.open('reading-kit-v1',1);
      r.onupgradeneeded=()=>r.result.createObjectStore('marker');
      r.onerror=()=>reject(r.error);
      r.onsuccess=()=>{
        const db=r.result,tx=db.transaction('marker','readwrite');
        tx.objectStore('marker').put('unchanged','record');
        tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(tx.error);
      };
    });
  },book.source.sha256);
  await page.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/neighbor/worker.js'));
}
async function verifyIsolation(page,engine) {
  await cache(page);
  const info=await page.evaluate(async hash=>{
    const names=await caches.keys(),reg=await navigator.serviceWorker.getRegistration(location.href);
    const marker=await new Promise((resolve,reject)=>{
      const r=indexedDB.open('reading-kit-v1');
      r.onsuccess=()=>{const db=r.result,get=db.transaction('marker').objectStore('marker').get('record');
        get.onsuccess=()=>{db.close();resolve(get.result);};get.onerror=()=>reject(get.error);};
      r.onerror=()=>reject(r.error);
    });
    const db=(await import('/dubliners/db.mjs')).openDB;
    const current=names.find(n=>/^newreading-dubliners-cache-[a-f0-9]{16}$/.test(n));
    return {script:navigator.serviceWorker.controller.scriptURL,scope:reg.scope,database:(await db()).name,
      rootScope:(await navigator.serviceWorker.getRegistration(location.origin+'/'))?.scope || null,
      marker,neighbor:await(await(await caches.open('newreading-neighbor-a')).match('/neighbor/marker')).text(),
      ownNotice:localStorage.getItem('newreading:dubliners:notice:'+hash),oldNotice:localStorage.getItem('dubliners-2814-notice-'+hash),
      caches:names.sort(),paths:(await(await caches.open(current)).keys()).map(r=>new URL(r.url).pathname).sort()};
  },book.source.sha256);
  assert.equal(info.script,entry+'sw.js');assert.equal(info.scope,entry);assert.equal(info.rootScope,null);
  assert.equal(info.database,'newreading-dubliners-v1');assert.equal(info.marker,'unchanged');assert.equal(info.neighbor,'neighbor');
  assert.equal(info.ownNotice,'shown');assert.equal(info.oldNotice,'shown');
  assert.deepEqual(info.caches,['newreading-dubliners-cache-'+version,'newreading-dubliners-cache-fixture','newreading-neighbor-a'].sort());
  assert.deepEqual(info.paths,files.filter(f=>f.path!=='sw.js').map(f=>mount+f.path).sort());
  answer.isolation.push({engine,...info});
}
async function freshPhone(browser,engine) {
  const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const p=await c.newPage();
  p.on('pageerror',e=>answer.issues.push(e.message));
  const neighbor=await c.newPage();await seedNeighbor(neighbor);
  await p.goto(entry);await atContents(p);
  await p.locator('.contents-list a[href="#read/chap10"]').click();await ready(p,'chap10');
  const notice=p.locator('.ebook-notice');
  assert.ok(await notice.isVisible());
  assert.equal(await notice.locator('p').textContent(),book.context.find(c=>c.label==='Ebook notice').text);
  await notice.getByRole('button',{name:'Full license'}).click();await p.locator('.license-text').waitFor();await close(p);
  await notice.getByRole('button',{name:'Dismiss'}).click();await notice.waitFor({state:'hidden'});
  const item=await notesJourney(p,engine);await verifyIsolation(p,engine);
  const sibling=await neighbor.evaluate(async()=>({
    script:navigator.serviceWorker.controller.scriptURL,
    marker:await(await(await caches.open('newreading-neighbor-a')).match('/neighbor/marker')).text()
  }));
  assert.deepEqual(sibling,{script:origin+'/neighbor/worker.js',marker:'neighbor'});
  return {...item,browser};
}
try {
  await start();
  for(const f of files){
    const response=await fetch(entry+f.path);assert.equal(response.status,200);
    assert.equal(sha(Buffer.from(await response.arrayBuffer())),f.sha256,f.path);
  }
  for(const engine of ['chromium','webkit']){
    const browser=await pw[engine].launch({headless:true});browsers.push(browser);
    answer.browsers[engine]=browser.version();await failureView(browser,engine);
    for(const [name,dimensions] of Object.entries(sizes)){
      const {c}=await checkView(browser,engine,name,dimensions);
      await c.close();
    }
    phones.push(await freshPhone(browser,engine));
  }
  await stop();
  await assert.rejects(fetch(entry),err=>err.cause?.code==='ECONNREFUSED');answer.serverStopped=true;
  for(const item of phones)await verifyOffline(item);
  await start();
  for(const item of phones)await restoreBundle(item.browser,item);
  const paths=[...new Set(requests.map(r=>r.path))].sort();
  assert.deepEqual(paths.filter(p=>!listed.has(p) && ![mount,'/library/','/privacy/','/neighbor/','/neighbor/worker.js','/neighbor/marker'].includes(p)),[]);
  answer.requestPaths=paths;assert.deepEqual(answer.issues,[]);answer.passed=true;
  console.log(JSON.stringify({version,views:answer.views.length,engines:answer.browsers,passed:true}));
} finally {
  if(out)await writeFile(path.join(out,'qa.json'),JSON.stringify(answer,null,2)+'\n');
  for(const browser of browsers)await browser.close();
  await stop();
}
