import {createRequire} from 'node:module';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {buildShowcase} from './build.mjs';
import {serve} from './serve.mjs';
if(!process.argv.includes('--skip-build'))await buildShowcase();
const require=createRequire(import.meta.url),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const out=new URL('../test-results/library/',import.meta.url);await mkdir(out,{recursive:true});
const server=await serve(),base='http://127.0.0.1:'+server.address().port,receipts=[];
const editions=JSON.parse(await readFile(new URL('./library/entries.json',import.meta.url))).editions;
const editionCount=editions.length;
const titleOrder=[...editions].sort((a,b)=>a.title.localeCompare(b.title,'en')).map(entry=>entry.id);
const sizes=[{width:320,height:740},{width:390,height:844},{width:874,height:402},{width:768,height:1024},{width:1024,height:768},{width:1280,height:900},{width:1440,height:1000}];
async function settle(page){await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()));await Promise.allSettled(document.getAnimations().filter(a=>Number.isFinite(a.effect?.getComputedTiming().endTime)).map(a=>a.finished));});}
async function layout(page,label){
 const result=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,targets:[...document.querySelectorAll('a:not(.skip),button,input,select,summary')].filter(e=>!e.closest('p')&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('details:not([open]) :not(summary)')).map(e=>{const r=e.getBoundingClientRect();return {label:e.getAttribute('aria-label')||e.textContent.trim().slice(0,40),w:r.width,h:r.height};})}));
 assert.ok(result.scroll<=result.width,label+' overflow');assert.ok(result.targets.every(t=>t.w>=44&&t.h>=44),label+' small targets: '+JSON.stringify(result.targets.filter(t=>t.w<44||t.h<44)));
}
// Neighboring cards align their text rows without clipping longer entries.
async function alignedCards(page,label){
 const cards=await page.locator('.book').evaluateAll(books=>books.filter(b=>b.getClientRects().length).map(b=>({
  id:b.dataset.edition,top:b.getBoundingClientRect().top,
  fields:['.book-author','h2','.book-feature','.credit','.edition-link'].map(selector=>{const r=b.querySelector(selector).getBoundingClientRect();return {selector,top:r.top,bottom:r.bottom};})
 })));
 const rows=[];
 for(const card of cards){
  let row=rows.find(r=>Math.abs(r[0].top-card.top)<1);if(!row)rows.push(row=[]);row.push(card);
  card.fields.slice(1).forEach((field,i)=>assert.ok(field.top>=card.fields[i].bottom-.5,`${label}: ${card.id} overlapping ${field.selector}`));
 }
 for(const row of rows)for(let i=0;i<row[0].fields.length;i++){
  const tops=row.map(card=>card.fields[i].top);
  assert.ok(Math.max(...tops)-Math.min(...tops)<1,`${label}: ${row[0].fields[i].selector} misaligned in ${row.map(c=>c.id).join(', ')}`);
 }
}
// Compare the jacket with the actual entrance, rather than accepting five
// family declarations which can still flatten the readers into one template.
async function collectionTypography(browser,page){
 const titles={'at-table':'.table-title h1','inward-life':'.cover-copy h1','music-and-feeling':'.cover-copy h1','learning-to-see':'.cover-copy h1','beside-the-bed':'.cover-copy h1'};
 const interior=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'}),pairs=[];
 const type=selector=>{const element=document.querySelector(selector),s=getComputedStyle(element);return {text:element.textContent.replace(/\s/gu,''),family:s.fontFamily.split(',')[0].replace(/["']/g,'').trim(),emphasis:[...element.querySelectorAll('em')].map(e=>e.textContent),weight:s.fontWeight};};
 try{
  for(const [id,selector]of Object.entries(titles)){
   const jacket=await page.evaluate(type,`.book[data-edition="${id}"] .cover strong`);
   await interior.goto(base+'/'+id+'/');await interior.locator(selector).waitFor();await interior.evaluate(()=>document.fonts.ready);
   // Status updates can replace the entrance node; read the current element
   // and its computed style together instead of retaining a detached handle.
   const entrance=await interior.evaluate(type,selector);
   assert.equal(jacket.family,entrance.family,id+' jacket uses its entrance face');
   assert.equal(jacket.text,entrance.text,id+' jacket keeps its title case and punctuation');
   assert.deepEqual(jacket.emphasis,entrance.emphasis,id+' jacket keeps deliberate emphasis');
   if(!jacket.family.startsWith('-'))assert.equal(await page.evaluate(({family,weight})=>[...document.fonts].some(f=>f.family.replace(/["']/g,'')===family&&f.status==='loaded')&&document.fonts.check(`${weight} 32px "${family}"`),jacket),true,id+' actual jacket face loaded');
   pairs.push({id,jacket,entrance});
  }
 }finally{await interior.close();}
 return pairs;
}
// Keep the established lettering-test scope by identity when shelf order changes.
async function jacketFit(page,label,selector='.book .cover'){
 const result=await page.locator(selector).evaluateAll(covers=>covers.filter(cover=>!['austen','alice','walden','two-halls','odyssey','dracula'].includes(cover.closest('.book')?.dataset.edition)).map(cover=>{
  const title=cover.querySelector('strong'),box=cover.getBoundingClientRect(),words=[];
  const walker=document.createTreeWalker(title,NodeFilter.SHOW_TEXT);let node;
  while(node=walker.nextNode())for(const match of node.textContent.matchAll(/\S+/gu)){
   const range=document.createRange();range.setStart(node,match.index);range.setEnd(node,match.index+match[0].length);
   const rects=[...range.getClientRects()].filter(r=>r.width&&r.height);
   words.push({text:match[0],lines:rects.length,inside:rects.every(r=>r.left>=box.left&&r.right<=box.right),bounds:rects.map(r=>({left:r.left,right:r.right}))});
  }
  return {id:cover.className,words,bounds:{left:box.left,right:box.right},font:getComputedStyle(title).font};
 }));
 for(const cover of result)assert.ok(cover.words.every(w=>w.lines===1&&w.inside),label+' jacket lettering clips or splits a word: '+JSON.stringify(cover));
}
try{
 for(const engine of ['chromium','webkit']){
  const executablePath=engine==='chromium'?process.env.CHROME_PATH:process.env.WEBKIT_PATH;
  const browser=await pw[engine].launch({headless:true,...(executablePath?{executablePath}:{})});
  try{
   for(const viewport of sizes){
    const context=await browser.newContext({viewport,hasTouch:viewport.width<600,reducedMotion:'reduce'}),page=await context.newPage(),errors=[],unexpected=[];
    page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith(base+'/')&&!r.url().startsWith('data:'))unexpected.push(r.url());});
    await page.goto(base+'/library/');await page.waitForFunction(()=>document.body.dataset.libraryReady==='true');await settle(page);await layout(page,'Library');await alignedCards(page,'Library');await jacketFit(page,`${engine}/${viewport.width} normal`);
    for(const id of ['antigone','a-dolls-house','book-of-tea']){await page.locator(`[data-preview="${id}"]`).click();await page.locator('dialog[open]').waitFor();await settle(page);await jacketFit(page,`${engine}/${viewport.width} ${id} preview`,'#edition-dialog .cover');if(viewport.width===1280)await page.locator('dialog').screenshot({path:fileURLToPath(new URL(`${engine}-${id}-preview-1280.png`,out)),animations:'disabled'});await page.locator('.close-dialog').click();await page.waitForURL(base+'/library/');}
    // A wide system face guards the jacket when the preferred serif is absent.
    // This is a fallback-width control, not a simulation of a particular OS.
    if(viewport.width===320){
     const cover=page.locator('.book[data-edition="douglass"] .cover');await cover.screenshot({path:fileURLToPath(new URL(`${engine}-douglass-jacket.png`,out))});
     const title=page.locator('.book[data-edition="douglass"] .cover strong');await title.evaluate(e=>e.style.fontFamily='Courier New,monospace');
     try{await settle(page);await cover.screenshot({path:fileURLToPath(new URL(`${engine}-douglass-wide-fallback.png`,out))});await jacketFit(page,`${engine}/${viewport.width} wide system fallback`);}
     finally{await title.evaluate(e=>e.style.removeProperty('font-family'));}
    }
    const typography=viewport.width===320?await collectionTypography(browser,page):null;
    assert.equal(await page.locator('.book:not([hidden])').count(),editionCount);
    const cardWidth=await page.locator('.book[data-edition="alice"]').evaluate(e=>e.getBoundingClientRect().width);await page.locator('[data-filter="game"]').click();assert.equal(await page.locator('.book[data-edition="alice"]').evaluate(e=>e.getBoundingClientRect().width),cardWidth);assert.equal(await page.locator('.book:not([hidden])').count(),3);await alignedCards(page,'Filtered shelf');
    await page.locator('[data-filter="all"]').click();await page.locator('#search').fill('Haldane');assert.equal(await page.locator('.book:not([hidden])').getAttribute('data-edition'),'two-halls');
    await page.locator('#search').fill('not on this shelf');assert.equal(await page.locator('.empty').isVisible(),true);await page.locator('#reset').click();assert.equal(await page.locator('#search').evaluate(e=>e===document.activeElement),true);
    await page.locator('#sort').selectOption('title');assert.deepEqual(await page.locator('.book').evaluateAll(nodes=>nodes.map(node=>node.dataset.edition)),titleOrder,'Title sort covers the entire current catalog');await alignedCards(page,'Sorted shelf');await page.locator('#sort').selectOption('shelf');
    // Native macOS WebKit Tab skips buttons; Option-Tab traversal is checked separately.
    // Native selection keeps a visible keyboard baseline without a large focus box.
    await page.locator('[data-filter="game"]').focus();await page.keyboard.press('Tab');
    const nextFilterTarget=await page.evaluate(()=>document.activeElement.dataset.filter||document.activeElement.id);assert.ok(engine==='webkit'?['stage','sort'].includes(nextFilterTarget):nextFilterTarget==='stage','Native filter navigation');await page.locator('[data-filter=sacred]').focus();await page.keyboard.press('Tab');assert.equal(await page.locator('#sort').evaluate(e=>document.activeElement===e),true);
    const focus=await page.locator('#sort').evaluate(e=>({outline:getComputedStyle(e).outlineStyle,line:getComputedStyle(e.parentElement).borderBottomColor,width:getComputedStyle(e.parentElement).borderBottomWidth}));
    assert.equal(focus.outline,'none');assert.equal(focus.line,'rgb(173, 53, 37)');assert.equal(focus.width,'2px');
    await page.keyboard.press('ArrowDown');await page.keyboard.press('Enter');await page.locator('#sort').selectOption('shelf');
    await page.locator('[data-preview="alice"]').click();await page.locator('dialog[open]').waitFor();assert.equal(new URL(page.url()).pathname,'/library/alice/');assert.equal(await page.locator('#edition-title').textContent(),'Alice’s Adventures in Wonderland');
    await page.locator('dialog .source-details summary').click();await layout(page,'Edition source');
    // The exit stays available after scrolling a long phone/landscape preview.
    await page.locator('dialog').evaluate(e=>e.scrollTop=e.scrollHeight);const close=await page.locator('.close-dialog').boundingBox();assert.ok(close&&close.y>=0&&close.y+close.height<=viewport.height);
    await page.keyboard.press('Escape');await page.waitForURL(base+'/library/');assert.equal(new URL(page.url()).pathname,'/library/');assert.equal(await page.locator('[data-preview="alice"]').evaluate(e=>e===document.activeElement),true);
    await page.locator('[data-preview="dracula"]').click();assert.equal(await page.locator('dialog').evaluate(e=>e.scrollTop),0,'A different edition starts at the top');await page.locator('.close-dialog').click();await page.locator('#contribute .button-dark').focus();assert.match(await page.locator('#contribute .button-dark').getAttribute('href'),/issues\/new\?template=edition.yml$/);
    // Browser reading storage is unaffected by catalogue actions.
    assert.deepEqual(await page.evaluate(async()=>({dbs:(await indexedDB.databases()).map(d=>d.name),local:localStorage.length,session:sessionStorage.length})),{dbs:[],local:0,session:0});
    // Capture both ends without depending on the browser's maximum bitmap height.
    // The layout assertions above still inspect every card in the catalogue.
    await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
    const captureName=`${engine}-${viewport.width}x${viewport.height}`;
    await page.screenshot({path:fileURLToPath(new URL(`${captureName}.png`,out)),animations:'disabled'});
    await page.evaluate(()=>window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));
    await page.screenshot({path:fileURLToPath(new URL(`${captureName}-end.png`,out)),animations:'disabled'});
    const originalSize=await page.locator('.book-feature').first().evaluate(e=>parseFloat(getComputedStyle(e).fontSize));await page.evaluate(()=>document.documentElement.style.fontSize='200%');assert.ok(await page.locator('.book-feature').first().evaluate(e=>parseFloat(getComputedStyle(e).fontSize))>=originalSize*1.9);await layout(page,'200% text');await alignedCards(page,'200% text');await jacketFit(page,`${engine}/${viewport.width} enlarged`);
    assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);receipts.push({engine,viewport,search:true,filter:true,sort:true,dialogExit:true,focusReturn:true,previewReopen:true,stableFilterWidth:true,noReadingStorage:true,...(typography?{typography}:{})});await context.close();
   }
   const plainContext=await browser.newContext({javaScriptEnabled:false,reducedMotion:'reduce',viewport:{width:390,height:844}}),plain=await plainContext.newPage();await plain.goto(base+'/library/');await settle(plain);assert.equal(await plain.locator('.cover-button').count(),editionCount);assert.equal(await plain.locator('.browse-tools').isVisible(),false);await plain.locator('[data-preview="alice"]').click();assert.equal(new URL(plain.url()).pathname,'/library/alice/');assert.equal(await plain.locator('h1').textContent(),'Alice’s Adventures in Wonderland');assert.equal(await plain.locator('.edition-description .button-dark').getAttribute('href'),'/alice/');await plain.locator('.source-details summary').click();assert.equal(await plain.locator('.source-details[open]').count(),1);await plainContext.close();
   const deepContext=await browser.newContext(),deep=await deepContext.newPage();await deep.goto(base+'/library/#edition-two-halls');await deep.waitForFunction(()=>document.body.dataset.libraryReady==='true');assert.equal(await deep.locator('#edition-two-halls').getAttribute('open'),'');await deepContext.close();
  }finally{await browser.close();}
 }
 await writeFile(new URL('receipt.json',out),JSON.stringify({checkedAt:new Date().toISOString(),passed:true,receipts,limits:'Chromium/WebKit emulation and automated checks; physical devices, screen-reader acceptance and contributor sessions remain unverified.'},null,2)+'\n');console.log(JSON.stringify({passed:true,layouts:receipts.length}));
}finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
