import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import path from 'node:path';
import {serve} from './serve.mjs';

const pw=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const live=process.env.REVIEW_LIVE==='1';
const root='/african-farm/';
const reviewUrl='https://archive.org/details/saturdayreviewof5518unse/page/n514/mode/1up';
const useReply='The review and Schreiner’s reply';
const title='The Story of an African Farm';
const editionHash='d823457d9efebbc34b339d9b65b6ce8c68473c11eeb5425b791cc50c8d3fa6e7';
const bookshelf='[data-edition="african-farm"]';
const chapter='#read/african-farm/part-1-01';
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const renderOutput=process.env.REVIEW_OUTPUT;
if(renderOutput)await mkdir(renderOutput,{recursive:true});

for(const [engine,executablePath] of [['chromium',process.env.CHROME_PATH],['webkit',process.env.WEBKIT_PATH]]){
  const server=live?null:await serve();
  const origin=live?'https://newreading.app':`http://127.0.0.1:${server.address().port}`;
  const close=async()=>{
    if(!server?.listening)return;
    const closed=new Promise(resolve=>server.close(resolve));
    server.closeAllConnections();
    await closed;
  };
  const browser=await pw[engine].launch({executablePath:executablePath||undefined});
  try{
    const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
    const page=await context.newPage();
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    const capture=label=>renderOutput&&page.screenshot({path:path.join(renderOutput,`${engine}-${label}.png`),animations:'disabled'});
    const modal=page.locator('#dialog[open]');
    const text=page.locator('#reading-text[data-position-ready="true"]');
    const focusBack=opener=>page.waitForFunction(action=>document.activeElement?.dataset.action===action,opener);
    const compare=async prepared=>{
      await modal.getByRole('heading',{name:'Review and reply',exact:true}).waitFor();
      assert.match(await modal.locator('.farm-reference-intro').innerText(),/“without leaving a trace of their influence”/);
      const link=modal.getByRole('link',{name:/Read the review.*Plot spoilers/i});
      assert.equal(await link.getAttribute('href'),reviewUrl);
      assert.equal(await link.getAttribute('target'),'_blank');
      assert.match(await link.getAttribute('rel'),/noopener/);
      const [visible,overflow]=await link.evaluate(node=>{
        const bounds=node.getBoundingClientRect(), viewport=node.closest('dialog').getBoundingClientRect();
        return [bounds.top>=viewport.top&&bounds.bottom<=viewport.bottom,document.documentElement.scrollWidth>innerWidth];
      });
      assert.ok(visible,'The period review link is visible before a phone viewer scrolls');
      assert.equal(overflow,false);
      const source=modal.locator('.farm-reference');
      assert.equal(await source.textContent(),prepared.sections.find(s=>s.id==='preface').blocks.map(b=>b.text+b.after).join(''));
      assert.equal(await link.evaluate(node=>Boolean(node.compareDocumentPosition(node.closest('dialog').querySelector('.farm-reference'))&Node.DOCUMENT_POSITION_FOLLOWING)),true);
    };

    await page.goto(origin+'/library/');
    await page.locator('#search').fill('Schreiner');
    const card=page.locator(bookshelf);
    await card.getByRole('link',{name:'About this edition'}).click();
    const listing=page.getByRole('dialog',{name:title});
    await listing.getByText('A critic wanted lions',{exact:true}).waitFor();
    await capture('listing-390');
    await listing.getByRole('link',{name:'Read this edition',exact:true}).click();
    await page.waitForURL(origin+root);
    await page.getByRole('heading',{name:title,exact:true}).waitFor();
    const response=await page.request.get(origin+root+'library.json');
    assert.equal(response.status(),200);
    assert.equal(digest(await response.body()),editionHash);
    const [prepared]=await response.json();
    assert.equal(prepared.id,'african-farm');
    assert.equal(prepared.sections.filter(s=>/^part-[12]-\d\d$/.test(s.id)).length,27);
    const manifest=await (await page.request.get(origin+root+'manifest.webmanifest')).json();
    assert.equal(manifest.id,root);
    assert.equal(manifest.start_url,root);
    assert.equal(manifest.scope,root);
    assert.ok(manifest.icons.every(icon=>icon.src.startsWith(root)));
    await page.locator('.farm-night img').evaluate(img=>img.decode());
    await capture('cover-390');
    await page.getByRole('button',{name:useReply,exact:true}).tap();
    await compare(prepared);
    await capture('review-390');
    await page.keyboard.press('Escape');
    await modal.waitFor({state:'hidden'});
    await focusBack('farm-reference');

    await page.getByRole('button',{name:'Read the novel',exact:true}).tap();
    await page.waitForURL(origin+root+chapter);
    await text.waitFor();
    const firstSection=prepared.sections.find(s=>s.id==='part-1-01');
    assert.equal(await text.textContent(),firstSection.blocks.map(b=>b.text+b.after).join(''));
    const block=text.locator(`[data-block="${firstSection.blocks[20].id}"]`);
    const quote=await block.evaluate(node=>{
      node.scrollIntoView({block:'center'});
      const leaf=document.createTreeWalker(node,NodeFilter.SHOW_TEXT).nextNode();
      const range=document.createRange();range.setStart(leaf,0);range.setEnd(leaf,Math.min(24,leaf.length));
      getSelection().removeAllRanges();getSelection().addRange(range);
      document.dispatchEvent(new Event('selectionchange'));
      return range.toString();
    });
    await page.locator('#selection-save').click();
    await modal.locator('#note-text').fill('An original test note.');
    await modal.locator('#note-form button[type=submit]').click();
    await modal.waitFor({state:'hidden'});
    const sources=page.locator('.reader-tools [data-action="farm-sources"]');
    const point=await sources.boundingBox();
    const before=await page.evaluate(()=>scrollY);
    await page.touchscreen.tap(point.x+point.width/2,point.y+point.height/2);
    await modal.getByRole('button',{name:useReply,exact:true}).click();
    await compare(prepared);
    await modal.getByRole('button',{name:'Back to Sources',exact:true}).click();
    await modal.getByRole('button',{name:'Glossary',exact:true}).click();
    assert.match(await modal.locator('.farm-reference').textContent(),/Kopje/i);
    await page.keyboard.press('Escape');
    await modal.waitFor({state:'hidden'});
    await focusBack('farm-sources');
    assert.equal(await page.evaluate(()=>scrollY),before);

    await page.setViewportSize({width:1440,height:950});
    await page.goto(origin+root);
    await page.getByRole('heading',{name:title,exact:true}).waitFor();
    await page.locator('.farm-night img').evaluate(img=>img.decode());
    await capture('cover-1440');
    await page.getByRole('button',{name:useReply,exact:true}).click();
    await compare(prepared);
    await capture('review-1440');
    await page.keyboard.press('Escape');
    await page.waitForFunction(async()=>{
      const worker=(await navigator.serviceWorker.getRegistration())?.active;
      if(!worker||!navigator.serviceWorker.controller)return false;
      return new Promise(resolve=>{
        const channel=new MessageChannel();
        channel.port1.onmessage=event=>{channel.port1.close();resolve(Boolean(event.data?.ready));};
        worker.postMessage('CHECK_OFFLINE',[channel.port2]);
      });
    },null,{timeout:15000});
    assert.equal(await page.evaluate(async ()=>(await navigator.serviceWorker.ready).scope),origin+root);
    if(!live){
      await close();
      await assert.rejects(page.request.get(origin+root+'network-negative-control'));
      await page.reload();
      await page.getByRole('button',{name:'Continue reading',exact:true}).click();
      await text.waitFor();
      const {notes,positions}=await page.evaluate(async()=>(await import('./db.mjs')).loadState());
      assert.ok(notes.some(n=>n.note==='An original test note.'&&n.quote===quote));
      assert.equal(positions['african-farm'].sectionId,'part-1-01');
    }
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({engine,live,exactEdition:true,mobileFirstScreenReview:true,readingPlaceAndFocus:true,notes:true,scope:root,stoppedOriginReload:!live}));
  }finally{await browser.close();await close();}
}
