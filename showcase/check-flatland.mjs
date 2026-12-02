import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {mkdir} from 'node:fs/promises';
import {serve} from './serve.mjs';

const pw = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const live = process.env.REVIEW_LIVE === '1';
const edition = '/flatland/';
const editionSha = '315e275b3c04b9b654cffd31c6775f057c6e47542a0e29863b8eaef1b98d3989';
const stop = server => new Promise(resolve => {
  server.close(resolve);
  server.closeAllConnections();
});

for (const [engine, executablePath, width] of [
  ['chromium', process.env.CHROME_PATH, 1420],
  ['webkit', process.env.WEBKIT_PATH, 390],
]) {
  const local = live ? null : await serve();
  const base = live ? 'https://newreading.app' : 'http://127.0.0.1:' + local.address().port;
  const browser = await pw[engine].launch({executablePath: executablePath || undefined});
  try {
    const page = await browser.newPage({viewport:{width,height:844}, hasTouch:engine==='webkit'});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(base + '/library/');
    await page.locator('#search').fill('Edwin Abbott Abbott');
    const card = page.locator('[data-edition="flatland"]');
    assert.deepEqual(await page.locator('#results article:visible').evaluateAll(nodes=>nodes.map(node=>node.dataset.edition)),['flatland']);
    await card.getByRole('link',{name:'About this edition'}).click();
    const listing = page.getByRole('dialog',{name:'Flatland'});
    await listing.getByText('Seeing in fog',{exact:true}).waitFor();
    await listing.getByRole('link',{name:'Read this edition',exact:true}).click();
    await page.waitForURL(base + edition);
    await page.getByRole('button',{name:'Continue to Flatland',exact:true}).click();
    await page.getByRole('heading',{name:'Flatland',exact:true}).waitFor();
    const raw = await (await page.request.get(base+edition+'edition.json')).body();
    assert.equal(createHash('sha256').update(raw).digest('hex'),editionSha);
    const manifest = await (await page.request.get(base+edition+'manifest.webmanifest')).json();
    assert.equal(manifest.id,edition);
    assert.equal(manifest.start_url,edition);
    assert.equal(manifest.scope,edition);
    assert.ok(manifest.icons.every(icon=>icon.src.startsWith(edition)));
    const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
    assert.equal(scope,base+edition);
    await page.evaluate(() => {location.hash='#read/c6';});
    await page.locator('.study-invite').getByRole('button',{name:'Try it'}).click();
    await page.getByRole('heading',{name:'Seeing in fog',exact:true}).waitFor();
    assert.match(await page.locator('#metric-3').innerText(),/28%/);
    await page.getByRole('button',{name:'Clear air',exact:true}).click();
    assert.match(await page.locator('#metric-3').innerText(),/end 100%/);
    assert.match(await page.locator('#metric-5').innerText(),/end 100%/);
    await page.getByRole('button',{name:'In fog',exact:true}).click();
    await page.locator('#turn').press('End');
    assert.match(await page.locator('#metric-3').innerText(),/34\.1°/);
    assert.match(await page.locator('#metric-5').innerText(),/34\.1°/);
    await page.getByRole('button',{name:'Show the view from above'}).click();
    await page.locator('.overhead-grid').waitFor();
    if(process.env.REVIEW_OUTPUT){
      await mkdir(process.env.REVIEW_OUTPUT,{recursive:true});
      await page.screenshot({path:process.env.REVIEW_OUTPUT+'/'+engine+'-flatland.png'});
    }
    await page.getByRole('button',{name:'Return to § 6'}).click();
    await page.locator('#modal').waitFor({state:'hidden'});
    const quote = await page.locator('#reading-text .paragraph').first().evaluate(block=>{
      block.scrollIntoView({block:'center'});
      const text = document.createTreeWalker(block,NodeFilter.SHOW_TEXT).nextNode();
      const range = new Range();
      range.setStart(text,0);
      range.setEnd(text,Math.min(text.length,26));
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      document.dispatchEvent(new Event('selectionchange'));
      return range.toString();
    });
    assert.ok(quote.length>0);
    await page.getByRole('button',{name:'Keep selection & add a note'}).click();
    await page.locator('#note-text').fill('Isolated Flatland release verification');
    await page.locator('#note-form button[type=submit]').click();
    await page.locator('#modal').waitFor({state:'hidden'});
    if (local) {
      await page.waitForFunction(()=>navigator.serviceWorker.controller);
      await stop(local);
      await assert.rejects(fetch(base+edition));
      await page.reload();
      await page.locator('#reading-text').waitFor();
    }
    await page.getByRole('button',{name:'Notes',exact:true}).click();
    assert.equal(await page.locator('#modal blockquote').textContent(),quote);
    assert.equal(await page.getByText('Isolated Flatland release verification',{exact:true}).count(),1);
    assert.deepEqual(errors,[]);
    console.log(`${engine} ${width}px: catalog, exact edition, scoped worker, fog, geometry and notes${live?'':' after stopping the origin'} passed`);
  } finally {
    await browser.close();
    if (local?.listening) await stop(local);
  }
}
