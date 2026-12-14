import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {buildShowcase} from './build.mjs';
import {serve} from './serve.mjs';

if(!process.argv.includes('--skip-build'))await buildShowcase();
const playwright=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const captures=new URL('../test-results/scripture/',import.meta.url);
await mkdir(captures,{recursive:true});
const engines=process.env.QA_ENGINE?[process.env.QA_ENGINE]:['chromium','webkit'];
const routes={bible:'/bible/',quran:'/quran/#read/quran-uthmani-pickthall-1930/surah-1',dhammapada:'/dhammapada/#read/dhammapada-english/ch1',torah:'/torah/'};
const mounted=(page,slug)=>page.locator({bible:'#verse-1',quran:'[data-block="ar-1-1"]',dhammapada:'#reading-text[data-book="dhammapada-english"][data-position-ready="true"]',torah:'article [id="1.1.1"]'}[slug]).first();
const counts=[];
for(const engine of engines){
  const server=await serve();
  const base='http://127.0.0.1:'+server.address().port;
  const executablePath=engine==='chromium'?process.env.CHROME_PATH:process.env.WEBKIT_PATH;
  const browser=await playwright[engine].launch({headless:true,...(executablePath?{executablePath}:{})});
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  let stopped=false;
  async function stop(){if(!stopped){stopped=true;server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}}
  try{
    const library=await context.newPage();
    await library.goto(base+'/library/');
    await library.locator('[data-filter=sacred]').click();
    assert.deepEqual(await library.locator('[data-edition]:visible').evaluateAll(nodes=>nodes.map(node=>node.dataset.edition)),['bible','dhammapada','quran','torah']);
    await library.screenshot({path:new URL(`${engine}-shelf.png`,captures).pathname});
    const pages=new Map(),errors=[];
    for(const [slug,route] of Object.entries(routes)){
      const page=await context.newPage();pages.set(slug,page);
      page.on('pageerror',error=>errors.push(`${slug}: ${error.message}`));
      const escaped=[];
      page.on('request',request=>{
        const url=new URL(request.url());
        if(['http:','https:'].includes(url.protocol)&&!(url.origin===base&&url.pathname.startsWith(`/${slug}/`)))escaped.push(url.pathname);
      });
      const target=slug==='torah'?await library.getByRole('link',{name:'Read The Torah',exact:true}).getAttribute('href'):route;
      const response=await page.goto(base+target);
      assert.equal(response.status(),200);
      await mounted(page,slug).waitFor();
      await page.evaluate(()=>document.fonts.ready);
      if(slug==='bible'){
        await page.locator('#compare-open').click();
        await page.locator('#compare-tabs button').filter({hasText:'John'}).click();
        assert.match(await page.locator('#compare[open]').textContent(),/Philip/);
        await page.locator('#compare .close').click();
        await page.locator('#offline-open').click();
        await page.locator('#offline-save').click();
        await page.waitForFunction(()=>/verified|ready/i.test(document.querySelector('#offline-status').textContent)&&!/saving|not completed/i.test(document.querySelector('#offline-status').textContent),{},{timeout:30000});
        await page.locator('#offline .close').click();
      }else if(slug==='quran'){
        const toggle=page.getByRole('button',{name:'Arabic only'});
        await toggle.click();assert.equal(await toggle.getAttribute('aria-pressed'),'true');
        await toggle.click();assert.equal(await toggle.getAttribute('aria-pressed'),'false');
      }else if(slug==='torah'){
        assert.equal(await page.locator('html').getAttribute('dir'),'rtl');
        assert.ok(await page.evaluate(()=>document.fonts.check('28px Ezra')));
        await page.locator('#settings').click();
        await page.locator('dialog').getByRole('button',{name:/חומש רוטשילד/}).click();
        await page.locator('dialog[open] #leaf img').waitFor();
        await page.waitForFunction(()=>document.querySelector('#leaf img').naturalWidth===1200);
        await page.locator('dialog').getByRole('button',{name:'מסורה',exact:true}).click();
        assert.match(await page.locator('dialog #reading').innerText(),/ראשיכם/);
        await page.keyboard.press('Escape');
        await page.locator('dialog').waitFor({state:'hidden'});
      }else{
        await page.locator('[data-action=dhp-both]').click();
        await page.locator('#dhp-pi [data-block]').first().waitFor();
        await page.keyboard.press('Escape');
        await mounted(page,slug).waitFor();
      }
      await page.waitForFunction(slug=>navigator.serviceWorker.controller?.scriptURL.endsWith(`/${slug}/sw.js`),slug);
      for(const width of [390,1440]){
        await page.setViewportSize({width,height:900});
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${slug} overflows at ${width}px`);
        await page.screenshot({path:new URL(`${engine}-${slug}-${width}.png`,captures).pathname});
      }
      assert.deepEqual(escaped,[],`${slug} requested an asset outside its own route`);
    }
    const scopes=await library.evaluate(async()=>(await navigator.serviceWorker.getRegistrations()).map(reg=>new URL(reg.scope).pathname).sort());
    assert.deepEqual(scopes,['/bible/','/dhammapada/','/quran/','/torah/']);
    await stop();
    await assert.rejects(fetch(base+'/library/'));
    for(const [slug,page] of pages){
      await page.reload();await mounted(page,slug).waitFor();
      counts.push({engine,slug,stoppedOrigin:true});
    }
    assert.deepEqual(errors,[]);
  }finally{await stop();await browser.close();}
}
console.log(JSON.stringify({passed:true,counts}));
