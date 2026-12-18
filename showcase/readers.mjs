// Mount the exact reviewed builds. Never copy another library or workspace.
import {readFile,writeFile,mkdir,lstat,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import {PUBLIC_EDITIONS,injectAnalytics,appendAnalyticsLoader,readingAnalyticsPins,adaptStandardReadingAnalytics} from './analytics.mjs';
import {injectSocialMetadata,socialMetadata} from './social.mjs';
import {createContinuationProfile,injectContinuation,adaptContinuationApp} from './continuation.mjs';

import {mountRouteNative,routeNativeReaders} from './static-readers.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
export const readerPaths=Object.freeze({'pride-and-prejudice':'austen','alice-in-wonderland':'alice',walden:'walden','schopenhauer-hegel':'two-halls',odyssey:'odyssey',dracula:'dracula','at-table':'at-table','inward-life':'inward-life','beside-the-bed':'beside-the-bed','learning-to-see':'learning-to-see','music-and-feeling':'music-and-feeling','nietzsche-in-company':'nietzsche','mountains-and-heights':'mountains','war-and-peace':'war-and-peace','douglass-narrative':'douglass','fall-of-the-house-of-usher':'poe','ballads-and-a-play':'ballads','kingdom-for-a-stage':'shakespeare','pictures-after-dark':'pictures-after-dark','caesar-and-the-emperors':'rome',antigone:'antigone','a-dolls-house':'a-dolls-house','book-of-tea':'book-of-tea','writers-at-work':'writers','the-awakening':'awakening','little-clay-cart':'clay-cart',beowulf:'beowulf','dickinson-poems-1890':'dickinson',bartleby:'bartleby','the-yellow-wall-paper':'yellow-wall-paper','the-open-boat':'open-boat','a-room-of-ones-own':'woolf','goblin-market':'goblin-market',dubliners:'dubliners',flatland:'flatland','ancient-mariner':'ancient-mariner','darwin-wallace':'darwin-wallace','sor-juana':'sor-juana','african-farm':'african-farm',...routeNativeReaders});
// Capabilities are explicit. A missing standard file must never silently select
// another runtime, nor admit an unreviewed application through a generic fallback.
export function readerRuntime(entry){
  const runtime=entry.runtime??'reader-kit-v1';
  assert.ok(['reader-kit-v1','writing-workroom-v1','goblin-market-v1','dubliners-v1','flatland-v1','ancient-mariner-v1','darwin-wallace-v1','sor-juana-v1','african-farm-v1','route-native-v1'].includes(runtime),'Unknown reader runtime: '+runtime);
  assert.ok(Object.hasOwn(readerPaths,entry.id),'Unknown reviewed reader: '+entry.id);
  assert.equal(runtime==='writing-workroom-v1',entry.id==='writers-at-work','The writing runtime is admitted only for its exact reviewed example');
  assert.equal(runtime==='goblin-market-v1',entry.id==='goblin-market','The illustrated poem runtime is admitted only for its exact reviewed example');
  assert.equal(runtime==='dubliners-v1',entry.id==='dubliners','The collection runtime is admitted only for its exact reviewed example');
  assert.equal(runtime==='flatland-v1',entry.id==='flatland','The sight runtime is admitted only for its exact reviewed example');
  assert.equal(runtime==='ancient-mariner-v1',entry.id==='ancient-mariner','The gloss runtime is admitted only for its exact reviewed example');
  assert.equal(runtime==='darwin-wallace-v1',entry.id==='darwin-wallace','The journal runtime is admitted only for its exact reviewed example');
  assert.equal(runtime==='sor-juana-v1',entry.id==='sor-juana','The bilingual correspondence runtime is admitted only for its exact reviewed example');
  assert.equal(runtime==='african-farm-v1',entry.id==='african-farm','The African Farm runtime is admitted only for its exact reviewed example');
  assert.equal(runtime==='route-native-v1',Object.hasOwn(routeNativeReaders,entry.id),'The exact route-native runtime is admitted only for its explicitly reviewed examples');
  return runtime;
}
function replace(text,from,to,count=1){
  assert.equal(text.split(from).length-1,count,'Reader mount assumption changed: '+from);
  return text.replaceAll(from,to);
}

async function mountWritingReader(entry,source,destination,base){
  const expected=['app.mjs','apple-touch-icon.png','build.json','core.mjs','edition.json','icon-192.png','icon-512.png','icon.svg','index.html','manifest.webmanifest','style.css'];
  assert.deepEqual(entry.reviewedBuild.map(asset=>asset.path).sort(),expected,'Writing runtime output contract changed');
  const changed=[],unchanged=[];
  for(const asset of entry.reviewedBuild){
    const input=path.join(source,'dist',asset.path);
    assert.ok((await lstat(input)).isFile());
    const original=await readFile(input);
    assert.equal(original.length,asset.bytes,entry.id+'/'+asset.path);
    assert.equal(sha(original),asset.sha256,entry.id+'/'+asset.path);
    let bytes=original;
    if(asset.path==='index.html'){
      let html=original.toString();
      assert.ok(!html.includes('href="/privacy/"'),'Writing privacy link is already present');
      html=replace(html,'</footer>','<a class="catalogue-return" href="/privacy/">Privacy</a></footer>');
      html=injectSocialMetadata(html,socialMetadata('writers'));
      // No public book IDs: this runtime offers only a bounded pageview, never
      // the standard reader's verified-text event or access to notebook data.
      bytes=Buffer.from(injectAnalytics(html,{edition:'writers',publicBooks:[]}));
    }
    if(asset.path==='app.mjs')bytes=Buffer.from(appendAnalyticsLoader(original.toString()));
    if(asset.path==='manifest.webmanifest'){
      const manifest=JSON.parse(original);manifest.id=base;manifest.start_url=base;manifest.scope=base;
      assert.ok(Array.isArray(manifest.icons)&&manifest.icons.length);
      for(const icon of manifest.icons){
        const name=icon.src.replace(/^\.\//,'').replace(/^\//,'');
        assert.ok(['icon-192.png','icon-512.png'].includes(name),'Unreviewed writing install icon');icon.src=base+name;
      }
      bytes=Buffer.from(JSON.stringify(manifest)+'\n');
    }
    await writeFile(path.join(destination,asset.path),bytes);
    (bytes.equals(original)?unchanged:changed).push(asset.path);
  }
  assert.ok(unchanged.includes('edition.json'),'The complete writing edition must remain unchanged');
  const {validateEdition}=await import(pathToFileURL(path.join(source,'site/core.mjs')));
  validateEdition(JSON.parse(await readFile(path.join(destination,'edition.json'))));
  const build=JSON.parse(await readFile(path.join(destination,'build.json')));
  return {id:entry.id,path:base,runtime:'writing-workroom-v1',outputs:expected.length,version:build.revision??build.version,changed,unchanged:unchanged.length,exactEdition:true,offline:false,sharedContinuation:false,storage:'localStorage'};
}

export async function buildReaders(output){
  const catalog=JSON.parse(await readFile(path.join(root,'examples/catalog.json'),'utf8'));
  assert.equal(catalog.schema,1);
  assert.deepEqual(catalog.examples.map(e=>e.id).sort(),Object.keys(readerPaths).sort(),'Only the explicitly reviewed examples may be mounted');
  assert.deepEqual([...PUBLIC_EDITIONS].sort(),Object.values(readerPaths).sort(),'Public analytics and admitted library editions must match exactly');
  const receipt=[],continuationProfiles=[];
  for(const entry of catalog.examples){
    assert.equal(entry.directory,'examples/'+entry.id);
    const runtime=readerRuntime(entry);
    const slug=readerPaths[entry.id],base='/'+slug+'/',source=path.join(root,entry.directory),destination=path.join(output,slug);
    await mkdir(destination,{recursive:false});
    if(runtime==='route-native-v1'){
      receipt.push(await mountRouteNative(entry,source,destination,base));
      continue;
    }
    const builder=await import(pathToFileURL(path.join(source,'scripts/build.mjs'))),built=await builder.build();
    assert.deepEqual([...built.files].sort(),entry.reviewedBuild.map(a=>a.path).sort(),'Reviewed output list changed: '+entry.id);
    const list=async(dir,prefix='')=>(await Promise.all((await readdir(dir,{withFileTypes:true})).map(async e=>e.isDirectory()?list(path.join(dir,e.name),prefix+e.name+'/'):[prefix+e.name]))).flat();
    assert.deepEqual((await list(path.join(source,'dist'))).sort(),entry.reviewedBuild.map(a=>a.path).sort());
    if(runtime==='writing-workroom-v1'){
      receipt.push(await mountWritingReader(entry,source,destination,base));
      continue;
    }
    if(['goblin-market-v1','dubliners-v1','flatland-v1','ancient-mariner-v1','darwin-wallace-v1','sor-juana-v1','african-farm-v1'].includes(runtime)){
      const outputs=new Map();
      for(const asset of entry.reviewedBuild){
        assert.match(asset.path,/^[a-zA-Z0-9][a-zA-Z0-9_.-]+$/);
        const input=path.join(source,'dist',asset.path);
        assert.ok((await lstat(input)).isFile());
        const original=await readFile(input);
        assert.equal(original.length,asset.bytes,asset.path);
        assert.equal(sha(original),asset.sha256,asset.path);
        if(asset.path==='sw.js')continue;
        let bytes=original;
        if(asset.path==='index.html')bytes=Buffer.from(injectSocialMetadata(original.toString(),socialMetadata(slug)));
        if(asset.path==='manifest.webmanifest'){
          const manifest=JSON.parse(original);
          manifest.id=base;manifest.start_url=base;manifest.scope=base;
          for(const icon of manifest.icons){
            const file=icon.src.startsWith(base)?icon.src.slice(base.length):icon.src.replace(/^\.\//,'');
            const expectedIcons=runtime!=='goblin-market-v1'?['icon.svg','icon-192.png','icon-512.png']:['icon-192.png','icon-512.png'];
            assert.ok(expectedIcons.includes(file),'Unreviewed install icon: '+entry.id);
            icon.src=base+file;
          }
          bytes=Buffer.from(JSON.stringify(manifest)+'\n');
        }
        outputs.set(asset.path,bytes);
      }
      if(runtime==='dubliners-v1'){
        const {validateBook}=await import(pathToFileURL(path.join(source,'site/core.mjs')));
        const books=JSON.parse(outputs.get('library.json'));
        assert.equal(books.length,1,'Dubliners mounts one exact collection');
        const book=validateBook(books[0]);
        assert.equal(book.id,'dubliners-2814');
        assert.deepEqual(book.sections.map(section=>section.id),Array.from({length:15},(_,i)=>'chap'+String(i+1).padStart(2,'0')));
      }
      if(runtime==='flatland-v1'){
        const book=JSON.parse(outputs.get('edition.json'));
        assert.equal(book.profile,'flatland/illustrated-first@1');
        assert.equal(book.id,'flatland-first-1884-pg45506-2014');
      }
      if(runtime==='ancient-mariner-v1'){
        const {validateBook}=await import(pathToFileURL(path.join(source,'site/core.mjs')));
        const books=JSON.parse(outputs.get('library.json'));
        assert.equal(books.length,1);
        assert.equal(validateBook(books[0]).id,'ancient-mariner-oxford-1912');
      }
      if(runtime==='darwin-wallace-v1'){
        const {validateBook}=await import(pathToFileURL(path.join(source,'site/core.mjs')));
        const books=JSON.parse(outputs.get('library.json'));
        assert.equal(books.length,1);
        assert.equal(validateBook(books[0]).id,'darwin-wallace-1858');
      }
      if(runtime==='sor-juana-v1'){
        const {validateBook}=await import(pathToFileURL(path.join(source,'site/core.mjs')));
        const books=JSON.parse(outputs.get('library.json')).map(validateBook);
        assert.deepEqual(books.map(book=>book.id),['sor-juana-madrid-es','sor-juana-madrid-en']);
      }
      if(runtime==='african-farm-v1'){
        const {validateBook}=await import(pathToFileURL(path.join(source,'site/core.mjs')));
        const books=JSON.parse(outputs.get('library.json')).map(validateBook);
        assert.deepEqual(books.map(book=>book.id),['african-farm']);
      }
      // These independently built readers have no shared continuation profile.
      // All receive the same entrance analytics; only known compatible restored
      // reading views receive the additional exact-edition admission marker.
      const standardReading=['ancient-mariner-v1','darwin-wallace-v1','sor-juana-v1','african-farm-v1'].includes(runtime);
      const scriptPath=runtime==='goblin-market-v1'?'reader.mjs':'app.mjs';
      let publicBooks=[],app=outputs.get(scriptPath).toString();
      if(standardReading){
        const {validateBook}=await import(pathToFileURL(path.join(source,'site/core.mjs')));
        const books=JSON.parse(outputs.get('library.json')).map(validateBook);
        const pins=await readingAnalyticsPins(books);publicBooks=pins.map(pin=>pin.id);
        app=adaptStandardReadingAnalytics(app,pins);
      }
      outputs.set(scriptPath,Buffer.from(appendAnalyticsLoader(app,{originOnly:true})));
      let html=outputs.get('index.html').toString();
      if(!html.includes('href="/privacy/"')&&!html.includes('href="https://newreading.app/privacy/"')){
        html=replace(html,'</footer>','<a class="analytics-privacy" href="/privacy/">Privacy</a></footer>');
        const stylePath=runtime==='flatland-v1'?'reader.css':'style.css';
        const css=outputs.get(stylePath).toString();
        outputs.set(stylePath,Buffer.from(css+'\n.analytics-privacy{display:inline-flex;align-items:center;min-height:44px;min-width:44px;color:inherit;text-decoration:underline;text-underline-offset:.2em}\n'));
      }
      outputs.set('index.html',Buffer.from(injectAnalytics(html,{edition:slug,publicBooks})));
      const worker=builder.workerFor(outputs);
      outputs.set('sw.js',worker.bytes);
      const changed=entry.reviewedBuild.filter(asset=>sha(outputs.get(asset.path))!==asset.sha256).map(asset=>asset.path);
      for(const [name,bytes] of outputs)await writeFile(path.join(destination,name),bytes);
      receipt.push({id:entry.id,path:base,runtime,outputs:outputs.size,version:worker.version,changed,unchanged:outputs.size-changed.length,exactEdition:true,offline:true,sharedContinuation:false,storage:runtime==='flatland-v1'?'localStorage':'IndexedDB'});
      continue;
    }
    const changed=[],unchanged=[];
    // IDs are admitted from the same hash-checked public edition used by this mount.
    const libraryAsset=entry.reviewedBuild.find(asset=>asset.path==='library.json');
    const libraryBytes=await readFile(path.join(source,'dist/library.json'));
    assert.equal(sha(libraryBytes),libraryAsset.sha256);
    const {validateBook}=await import(pathToFileURL(path.join(source,'site/core.mjs')));
    const books=JSON.parse(libraryBytes).map(book=>validateBook(book));
    const publicBooks=books.map(book=>book.id);
    const profile=await createContinuationProfile({edition:slug,title:entry.title,books});
    continuationProfiles.push(profile);
    for(const asset of entry.reviewedBuild){
      assert.match(asset.path,/^(?:play\/)?[a-zA-Z0-9_./-]+$/);
      assert.ok(!asset.path.split('/').some(p=>!p||p==='.'||p==='..'));
      const input=path.join(source,'dist',asset.path);
      assert.ok((await lstat(input)).isFile());
      const original=await readFile(input);
      assert.equal(original.length,asset.bytes,entry.id+'/'+asset.path);
      assert.equal(sha(original),asset.sha256,entry.id+'/'+asset.path);
      if(asset.path==='sw.js')continue;
      let bytes=original;
      if(asset.path==='index.html')bytes=Buffer.from(original.toString().replaceAll('href="/','href="'+base).replaceAll('src="/','src="'+base));
      if(asset.path==='index.html'){
        let html=bytes.toString();
        const maker='<p class="maker-credit">Made with <a href="https://newreading.app/">newreading.app</a></p>';
        if(html.includes(maker))html=replace(html,maker,'<p class="maker-credit">Made with <a href="https://newreading.app/">newreading.app</a> · <a href="/privacy/">Privacy</a></p>');
        else {assert.equal(html.split('<footer class="site-footer">').length,2);html=replace(html,'</footer>','<a class="catalogue-return" href="/privacy/">Privacy</a></footer>');}
        bytes=Buffer.from(html);
      }
      if(asset.path==='index.html')bytes=Buffer.from(injectSocialMetadata(bytes.toString(),socialMetadata(slug)));
      if(asset.path==='play/index.html'){
        const metadata=socialMetadata(slug),title=bytes.toString().match(/<title>([^<]+)<\/title>/)?.[1];
        bytes=Buffer.from(injectSocialMetadata(bytes.toString(),{...metadata,title:title||metadata.title,url:metadata.url+'play/'}));
      }
      if(['index.html','play/index.html'].includes(asset.path))bytes=Buffer.from(injectAnalytics(bytes.toString(),{edition:slug,publicBooks}));
      if(asset.path==='index.html')bytes=Buffer.from(injectContinuation(bytes.toString(),{profiles:[profile],reader:slug}));
      if(asset.path==='app.mjs'){
        let text=replace(original.toString(),"register('/sw.js'",`register('${base}sw.js'`);
        text=replace(text,"fetch('/library.json'",`fetch('${base}library.json'`);
        if(slug==='austen')text=replace(text,'src="/austen-peacock-1894.png"',`src="${base}austen-peacock-1894.png"`);
        if(slug==='ballads')text=replace(text,'href="/sources/#iphigenie-en"',`href="${base}sources/#iphigenie-en"`);
        bytes=Buffer.from(text);
      }
      if(asset.path==='db.mjs'){
        const prior=slug==='woolf'?'woolf-room-v1':slug==='a-dolls-house'?'dolls-house-reader-v1':slug==='douglass'?'douglass-narrative-v1':slug==='poe'?'usher-reader-v1':slug==='odyssey'?'odyssey-reader-v1':slug==='dracula'?'dracula-reader-v1':['at-table','inward-life','beside-the-bed','learning-to-see','music-and-feeling','war-and-peace'].includes(slug)?slug+'-v1':'reading-kit-v1';
        bytes=Buffer.from(replace(original.toString(),`indexedDB.open('${prior}',1)`,`indexedDB.open('newreading-${slug}-v1',1)`));
      }
      if(asset.path==='folio.mjs'&&slug==='pictures-after-dark'){
        let text=replace(original.toString(),"fetch('/folio.json'",`fetch('${base}folio.json'`);
        text=replace(text,'src="/${esc(folio.cover.src)}"','src="'+base+'${esc(folio.cover.src)}"');
        text=replace(text,'src="/${esc(folio.callot.src)}"','src="'+base+'${esc(folio.callot.src)}"');
        text=replace(text,"'/'+button.dataset.folioImage",JSON.stringify(base)+"+button.dataset.folioImage");bytes=Buffer.from(text);
      }
      if(asset.path==='app.mjs'&&slug==='clay-cart'){
        let text=bytes.toString();
        for(const file of ['commons-mathura-panel.jpg','met-ear-ornament.jpg','met-gaming-die.jpg'])text=replace(text,`src="/${file}"`,`src="${base}${file}"`);
        text=replace(text,"fetch('/scholar-'+id+'-reader.json'",`fetch('${base}scholar-'+id+'-reader.json'`);
        text=replace(text,"fetch('/scholar-'+name+'-reader.json'",`fetch('${base}scholar-'+name+'-reader.json'`);
        bytes=Buffer.from(text);
      }
      if(asset.path==='app.mjs'&&slug==='open-boat'){
        let text=replace(bytes.toString(),'src="/cover.webp"',`src="${base}cover.webp"`);
        text=replace(text,'src="/icon.svg"',`src="${base}icon.svg"`);
        text=replace(text,'<span>New reading</span><button id="offline-status"','<span><a href="/library/">Library</a> · <a href="/privacy/">Privacy</a></span><button id="offline-status"');
        bytes=Buffer.from(text);
      }
      if(asset.path==='app.mjs'&&slug==='book-of-tea')bytes=Buffer.from(replace(bytes.toString(),'src="/context-harunobu.jpg"',`src="${base}context-harunobu.jpg"`));
      if(asset.path==='edition.css'&&slug==='book-of-tea'){
        let text=bytes.toString();
        for(const font of ['source-serif-regular.woff2','source-serif-italic.woff2','source-sans-regular.woff2','source-sans-semibold.woff2'])text=replace(text,`url('/${font}')`,`url('${base}${font}')`);
        bytes=Buffer.from(text);
      }
      if(asset.path==='app.mjs'&&slug==='nietzsche')bytes=Buffer.from(replace(bytes.toString(),"fetch('/company.json'",`fetch('${base}company.json'`));
      if(slug==='poe'){
        if(asset.path==='app.mjs'){
          let text=replace(bytes.toString(),"fetch('/build.json?network=1'",`fetch('${base}build.json?network=1'`);
          text=replace(text,'src="/${work.image}"','src="'+base+'${work.image}"');bytes=Buffer.from(text);
        }
        if(asset.path==='usher.mjs'){
          let text=replace(original.toString(),'src="/beardsley.jpg"',`src="${base}beardsley.jpg"`);
          text=replace(text,'src="/${w.image}"','src="'+base+'${w.image}"');
          text=replace(text,'href="/OFL-IMFell.txt"',`href="${base}OFL-IMFell.txt"`);bytes=Buffer.from(text);
        }
        if(asset.path==='usher.css'){
          let text=original.toString();
          for(const font of ['im-fell-normal.woff2','im-fell-italic.woff2'])text=replace(text,`url('/${font}')`,`url('${base}${font}')`);
          bytes=Buffer.from(text);
        }
      }
      if(asset.path==='app.mjs'&&slug==='mountains')bytes=Buffer.from(replace(bytes.toString(),"fetch('/experience.json')",`fetch('${base}experience.json')`));
      if(asset.path==='edition.mjs'&&slug==='war-and-peace'){
        let text=replace(original.toString(),"['/structure.json','/companion.json']",`['${base}structure.json','${base}companion.json']`);
        text=replace(text,'src="/${esc(p.file)}"','src="'+base+'${esc(p.file)}"');
        text=replace(text,'href="/Literata-OFL.txt"',`href="${base}Literata-OFL.txt"`);
        bytes=Buffer.from(text);
      }
      if(asset.path==='app.mjs'&&slug==='dracula')bytes=Buffer.from(replace(bytes.toString(),"fetch('/source-notices.json')",`fetch('${base}source-notices.json')`));
      if(asset.path==='collection.mjs'&&slug==='inward-life')bytes=Buffer.from(replace(original.toString(),'src="/collection-art.svg"',`src="${base}collection-art.svg"`));
      if(asset.path==='table.mjs'&&slug==='at-table')bytes=Buffer.from(replace(original.toString(),'src="/table.svg"',`src="${base}table.svg"`));
      if(asset.path==='app.mjs'&&slug==='learning-to-see')bytes=Buffer.from(replace(bytes.toString(),'src="/cover.svg"',`src="${base}cover.svg"`));
      if(asset.path==='studio.mjs'&&slug==='learning-to-see')bytes=Buffer.from(replace(original.toString(),"fetch('/study-data.json')",`fetch('${base}study-data.json')`));
      if(asset.path==='app.mjs'&&slug==='beside-the-bed'){
        let text=replace(bytes.toString(),'src="/cover.svg"',`src="${base}cover.svg"`);
        for(const file of ['studies.json','sources.json','notices.json'])text=replace(text,`fetch('/${file}'`,`fetch('${base}${file}'`);
        text=replace(text,'href="/OFL.txt"',`href="${base}OFL.txt"`);
        bytes=Buffer.from(text);
      }
      if(asset.path==='collection.mjs'&&slug==='music-and-feeling'){
        let text=replace(original.toString(),'src="/cover.svg"',`src="${base}cover.svg"`);
        text=replace(text,'href="/GentiumPlus-OFL.txt"',`href="${base}GentiumPlus-OFL.txt"`);bytes=Buffer.from(text);
      }
      if(asset.path==='edition.mjs'&&slug==='music-and-feeling')bytes=Buffer.from(replace(original.toString(),"fetch('/'+asset.file)","fetch(new URL(asset.file,import.meta.url))"));
      if(asset.path==='app.mjs'&&slug==='music-and-feeling'){
        let text=replace(bytes.toString(),"fetch('/studies.json')",`fetch('${base}studies.json')`);
        const privateStudy="if(['127.0.0.1','localhost'].includes(location.hostname)){try{const response=await fetch('/review-studies.json');if(response.ok)privateStudiesData=await response.json();}catch{/* Private studies remain separate from production. */}}";
        text=replace(text,privateStudy,'');bytes=Buffer.from(text);
      }
      if(asset.path==='text.mjs'&&slug==='austen'){
        let text=replace(original.toString(),'img.src=f.src','img.src=new URL(f.src.slice(1),import.meta.url).href');
        text=replace(text,'a.href=f.src','a.href=new URL(f.src.slice(1),import.meta.url).href');
        bytes=Buffer.from(text);
      }
      if(asset.path==='manifest.webmanifest'){
        const manifest=JSON.parse(original);manifest.id=base;manifest.start_url=base;manifest.scope=base;
        for(const icon of manifest.icons)icon.src=base+icon.src.replace(/^\//,'');
        bytes=Buffer.from(JSON.stringify(manifest)+'\n');
      }
      if(asset.path==='app.mjs')bytes=Buffer.from(adaptContinuationApp(bytes.toString(),profile));
      if(asset.path==='app.mjs'||asset.path===(slug==='dracula'?'play/app.mjs':'play/game.mjs'))bytes=Buffer.from(appendAnalyticsLoader(bytes.toString()));
      await mkdir(path.dirname(path.join(destination,asset.path)),{recursive:true});
      await writeFile(path.join(destination,asset.path),bytes);
      (bytes.equals(original)?unchanged:changed).push(asset.path);
    }
    // Namespaced workers cannot evict another reader's offline copy on activation.
    const files=entry.reviewedBuild.filter(a=>a.path!=='sw.js').map(a=>a.path),hash=createHash('sha256');
    const recoverableShell=slug==='beside-the-bed';
    if(recoverableShell)hash.update('optional-data-cache@3');
    for(const file of files)hash.update(file).update(await readFile(path.join(destination,file)));
    // The optional pointer also works offline. Each reader keeps its own cached copy.
    hash.update('/continuation.mjs').update(await readFile(path.join(output,'continuation.mjs')));
    const version=hash.digest('hex').slice(0,16),prefix='newreading-'+slug+'-';
    // Poe compares the live receipt with its cached worker version. Both must
    // describe the mounted application, rather than its standalone input build.
    if(slug==='poe'){
      const receiptPath=path.join(destination,'build.json'),buildReceipt=JSON.parse(await readFile(receiptPath));
      buildReceipt.version=version;await writeFile(receiptPath,JSON.stringify(buildReceipt)+'\n');
      unchanged.splice(unchanged.indexOf('build.json'),1);changed.push('build.json');
    }
    const install=recoverableShell?`const SHELL=${JSON.stringify([...builder.assets.map(f=>base+f),'/continuation.mjs'])};
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(async c=>{await c.addAll(SHELL);await Promise.all(FILES.filter(f=>!SHELL.includes(f)).map(async f=>{const r=await fetch(f,{cache:'reload'});if(r.ok)await c.put(f,r);else{await r.arrayBuffer();if(![404,410].includes(r.status))throw new Error('Offline source unavailable: '+f);}}));}).then(()=>self.skipWaiting())));`:`self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));`;
    const network=recoverableShell?"fetch(e.request).catch(error=>{if(!SHELL.includes(key))return new Response('Source data unavailable',{status:503});throw error;})":"fetch(e.request)";
    await writeFile(path.join(destination,'sw.js'),`const PREFIX=${JSON.stringify(prefix)},CACHE=PREFIX+${JSON.stringify(version)},BASE=${JSON.stringify(base)};
const FILES=${JSON.stringify([...files.map(f=>base+f),'/continuation.mjs'])};
${install}
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith(PREFIX)&&k!==CACHE)await caches.delete(k);await self.clients.claim();})()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==self.location.origin)return;${slug==='poe'?"if(u.pathname===BASE+'build.json'&&u.searchParams.has('network')){e.respondWith(fetch(e.request).catch(()=>new Response('Network unavailable',{status:503})));return;}":''}const key=e.request.mode==='navigate'&&[BASE,BASE+'index.html'].includes(u.pathname)?BASE+'index.html':e.request.mode==='navigate'&&u.pathname===BASE+'play/'?BASE+'play/index.html':e.request.mode==='navigate'&&u.pathname===BASE+'sources/'?BASE+'sources/index.html':u.pathname;if(FILES.includes(key))e.respondWith(caches.open(CACHE).then(async c=>(await c.match(key))||${network}));});
self.addEventListener('message',e=>{if(e.data==='CHECK_OFFLINE')e.waitUntil(caches.open(CACHE).then(async c=>e.ports[0]?.postMessage({ready:(await Promise.all(FILES.map(f=>c.match(f)))).every(Boolean),version:${JSON.stringify(version)}})));});
`);
    assert.ok(unchanged.includes('library.json'),'The complete edition must remain unchanged');
    receipt.push({id:entry.id,path:base,outputs:files.length+1,version,changed:[...changed,'sw.js'],unchanged:unchanged.length,exactEdition:true});
  }
  return {editions:receipt,continuationProfiles};
}
