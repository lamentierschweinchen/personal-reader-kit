// Route-native releases retain their reviewed source inputs and scoped offline receipts.
import {createHash} from 'node:crypto';
import {lstat, mkdir, readFile, readdir, writeFile} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {injectAnalytics,appendAnalyticsLoader,readingAnalyticsPins,adaptStandardReadingAnalytics} from './analytics.mjs';

const sourceAssets = Object.freeze({
  aristotle: /^(?:library\.json|app\.mjs|plates\/[0-9]{3,4}\.png)$/,
  kant: /^(?:collection\.json|orrery\.jpg|moon\.jpg|shell\.jpg|waterfall\.jpg)$/,
  'world-english-bible': /^(?:data\/[0-9A-Za-z_-]+\.json|catalog\.json|publisher-notice\.json|folio(?:-print)?\.jpg)$/,
  quran: /^(?:library\.json|quran-data\.xml|herat\.jpg)$/,
  dhammapada: /^(?:library|dhammapada-(?:data|alignment))\.json$/,
  torah: /^(?:torah\.json|478r\.jpg)$/,
  blake: /^(?:library\.json|readings\.json|title\.jpg|plates\/y-(?:0[1-9]|[1-4]\d|5[0-4])\.jpg)$/,
  'notes-from-underground': /^(?:library\.json|gallery\.jpg)$/,
  'christmas-carol': /^(?:library\.json)$/,
  candide: /^(?:library\.json|candide-portrait\.jpg|candide-title\.png|lisbon-rijks\.jpg)$/
});
export const routeNativeReaders = Object.freeze({'world-english-bible':'bible', quran:'quran', dhammapada:'dhammapada', torah:'torah', aristotle:'aristotle',candide:'candide','christmas-carol':'christmas-carol','notes-from-underground':'notes-from-underground', blake:'blake', kant:'kant'});
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

export function routeNativeInput(id, name) {
  assert.ok(Object.hasOwn(sourceAssets,id),'Unknown route-native reader');
  assert.match(name,/^[A-Za-z0-9][A-Za-z0-9_.-]*(?:\/[A-Za-z0-9][A-Za-z0-9_.-]*)*$/);
  return `${sourceAssets[id].test(name) ? 'edition' : 'site'}/${name}`;
}

async function listFiles(directory, prefix = '') {
  const files = [];
  for (const entry of await readdir(directory, {withFileTypes:true})) {
    const name = prefix + entry.name;
    if (entry.isDirectory()) files.push(...await listFiles(path.join(directory, entry.name), name + '/'));
    else {
      assert.ok(entry.isFile(), `Non-regular route-native input: ${name}`);
      files.push(name);
    }
  }
  return files;
}

export async function readRouteNative(entry, source) {
  const expected = new Set(entry.reviewedBuild.map(file => file.path));
  assert.equal(expected.size, entry.reviewedBuild.length, `${entry.id}: duplicate reviewed asset`);
  for (const required of ['index.html','manifest.webmanifest','sw.js','apple-touch-icon.png']) assert.ok(expected.has(required), `${entry.id}: missing ${required}`);
  const actual = [];
  for (const folder of ['edition','site']) {
    const directory = path.join(source, folder);
    assert.ok((await lstat(directory)).isDirectory(), `${entry.id}: ${folder} must be a regular directory`);
    actual.push(...await listFiles(directory, folder + '/'));
  }
  assert.deepEqual(actual.sort(), [...expected].map(name => routeNativeInput(entry.id, name)).sort(), `${entry.id}: unreviewed route-native input`);
  const outputs = new Map();
  for (const file of entry.reviewedBuild) {
    const bytes = await readFile(path.join(source, routeNativeInput(entry.id,file.path)));
    assert.equal(bytes.length, file.bytes, `${entry.id}/${file.path}`);
    assert.equal(hash(bytes), file.sha256, `${entry.id}/${file.path}`);
    outputs.set(file.path, bytes);
  }
  return outputs;
}

// The sole runtime adaptation is for the hosted catalogue. The reviewed example
// inputs and all edition data remain pinned and untouched.
const nativeProfiles = Object.freeze({
  'world-english-bible': {module:'bible.mjs', fixed:true},
  quran: {module:'app.mjs', generic:true},
  dhammapada: {module:'app.mjs', generic:true},
  torah: {module:'reader.js', fixed:true},
  aristotle: {module:'app.mjs', generic:true},
  kant: {module:'reader.mjs', fixed:true},
  candide: {module:'app.mjs', generic:true},
  'christmas-carol': {module:'app.mjs', generic:true},
  'notes-from-underground': {module:'app.mjs', generic:true},
  blake: {module:'app.mjs', generic:true},
});
const canonicalJSON = value => JSON.stringify(value, (_key,item) => item && typeof item === 'object' && !Array.isArray(item)
  ? Object.fromEntries(Object.keys(item).sort().map(key => [key,item[key]])) : item);
const sourcePin = value => hash(Buffer.from(canonicalJSON(value)));
const replaceOnce = (text,oldValue,newValue) => {
  assert.equal(text.split(oldValue).length,2,'Native mount assumption changed: '+oldValue.slice(0,120));
  return text.replace(oldValue,()=>newValue);
};

// Fixed readers don't have the generic reader's hash routes or book import model.
// Admit only their exact, pinned source content and the actual restored reading
// node. No source objects, hashes, positions or IDs pass into the analytics module.
const fixedProof = `
const __nrFixedProof=new WeakMap();let __nrFixedGeneration=0;
function __nrFixedInvalidate(){
  ++__nrFixedGeneration;
  document.querySelector('[data-public-native-reading]')?.removeAttribute('data-public-native-reading');
}
function __nrFixedAdmit(node,data,pin,stillCurrent){
  if(location.origin!=='https://newreading.app'||!node||!data||!pin)return;
  const generation=__nrFixedGeneration;
  const current=()=>generation===__nrFixedGeneration&&node.isConnected&&stillCurrent();
  if(!current())return;
  setTimeout(()=>{void (async()=>{
    if(!current()||!crypto?.subtle)return;
    const serialize=value=>JSON.stringify(value,(_key,item)=>item&&typeof item==='object'&&!Array.isArray(item)?Object.fromEntries(Object.keys(item).sort().map(key=>[key,item[key]])):item);
    if(__nrFixedProof.get(data)!==pin){
      const text=serialize(data);
      const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
      const digest=[...new Uint8Array(bytes)].map(value=>value.toString(16).padStart(2,'0')).join('');
      if(digest!==pin||!current()||serialize(data)!==text)return;
      // These fixed source objects are closure-owned, with no import or mutation path.
      __nrFixedProof.set(data,pin);
    }
    if(current())node.dataset.publicNativeReading='verified';
  })().catch(()=>{});},0);
}
`;

function fixedAdapter(id,files,source){
  const data = name => JSON.parse(files.get(name).toString());
  if(id==='world-english-bible'){
    const pins=Object.fromEntries(data('catalog.json').map(({id,file})=>[id,sourcePin(data('data/'+file))]));
    const declaration=`const __nrBiblePins=${JSON.stringify(pins)};let __nrBibleRendered=null;
function __nrBibleAdmission(){
  const view=__nrBibleRendered,node=$('#text');
  if(restoring||!view||!node.querySelector('[id^="verse-"]'))return;
  __nrFixedAdmit(node,view.data,__nrBiblePins[view.id],()=>__nrBibleRendered===view&&!restoring&&book===view.id&&chapter===view.chapter&&node===$('#text'));
}
`;
    source=replaceOnce(source,'async function openChapter(id,chapterId,requestedVerse,{save=true}={}) {','async function openChapter(id,chapterId,requestedVerse,{save=true}={}) {\n  __nrFixedInvalidate();__nrBibleRendered=null;');
    source=replaceOnce(source,'  book = id;\n  chapter = selected?.id', '  __nrFixedInvalidate();__nrBibleRendered=null;\n  book = id;\n  chapter = selected?.id');
    source=replaceOnce(source,'  if (save) writePosition({id,chapter,verse:requestedVerse || null,top:null});','  if (save) writePosition({id,chapter,verse:requestedVerse || null,top:null});\n  if(selected&&book===id&&chapter===selected.id){__nrBibleRendered={data,id,chapter};__nrBibleAdmission();}');
    source=replaceOnce(source,'finally {restoring=false;}','finally {restoring=false;__nrBibleAdmission();}');
    return fixedProof+declaration+source;
  }
  if(id==='torah'){
    const declaration=`const __nrTorahPin=${JSON.stringify(sourcePin(data('torah.json')))};let __nrTorahData;\n`;
    source=replaceOnce(source,"  ({verses,portions}=await (await fetch('torah.json')).json());","  __nrTorahData=await (await fetch('torah.json')).json();({verses,portions}=__nrTorahData);");
    source=replaceOnce(source,'function render(id){','function render(id){\n  __nrFixedInvalidate();');
    source=replaceOnce(source,"  landed={id,y:scrollY};save('place',id);","  landed={id,y:scrollY};save('place',id);\n  __nrFixedAdmit(article,__nrTorahData,__nrTorahPin,()=>current===key&&article.isConnected&&article.querySelector('.verse'));");
    return fixedProof+declaration+source;
  }
  if(id==='kant'){
    const pins=Object.fromEntries(Object.entries(data('collection.json').books).map(([id,book])=>[id,sourcePin(book)]));
    source=replaceOnce(source,'function shelf(){','function shelf(){\n __nrFixedInvalidate();');
    source=replaceOnce(source,'function render(target,s,pos){','function render(target,s,pos){\n __nrFixedInvalidate();');
    source=replaceOnce(source,' move(pos);position=capture();remember()',' move(pos);position=capture();remember();\n const admittedBook=id,admittedSection=sec;\n __nrFixedAdmit(root,book,__nrKantPins[admittedBook],()=>id===admittedBook&&sec===admittedSection&&root===$(\'#text\'));');
    return fixedProof+`const __nrKantPins=${JSON.stringify(pins)};\n`+source;
  }
  throw Error('Unknown fixed native reader: '+id);
}

// Preserve the original cache prefixes and worker logic. Some workers pin each
// payload digest, the Bible also pins the complete manifest and the worker itself.
function updateWorker(id,base,original,files){
  let worker=original.get('sw.js').toString();
  const changed=[...files].filter(([name,bytes])=>!bytes.equals(original.get(name))).map(([name])=>name);
  assert.ok(changed.length,'A mounted analytics reader must change its shell');
  const version=length=>hash(Buffer.from(JSON.stringify([...files].filter(([name])=>name!=='sw.js'&&name!=='offline-manifest.json').map(([name,bytes])=>[name,hash(bytes)])))).slice(0,length);
  function replaceVersion(pattern){
    const match=worker.match(pattern);assert.ok(match,'Native cache identity assumption changed: '+id);
    worker=worker.replaceAll(match[1],version(match[1].length));
  }
  function updatedPinMap(pattern,indexKey){
    const match=worker.match(pattern);assert.ok(match,'Native worker hash inventory assumption changed: '+id);
    const pinned=JSON.parse(match[1]);
    for(const name of changed){
      const key=name==='index.html'?indexKey:base+name;
      assert.equal(pinned[key],hash(original.get(name)),id+' offline receipt: '+name);
      pinned[key]=hash(files.get(name));
    }
    worker=replaceOnce(worker,match[1],JSON.stringify(pinned));
  }
  if(id==='world-english-bible'){
    const manifest=JSON.parse(original.get('offline-manifest.json'));
    const payloadSha=worker.match(/^const PAYLOAD_SHA256 = '([a-f0-9]{64})';$/m)?.[1];
    const workerAsset=manifest.files.find(item=>item.path===base+'sw.js');
    assert.equal(workerAsset.sha256,hash(original.get('sw.js')));
    const payload=manifest.files.filter(item=>item!==workerAsset);
    assert.equal(hash(Buffer.from(JSON.stringify(payload))),payloadSha,'Bible original offline manifest payload');
    for(const name of changed){
      const entry=payload.find(item=>item.path===(name==='index.html'?base:base+name));
      assert.equal(entry?.sha256,hash(original.get(name)),'Bible offline receipt: '+name);
      entry.sha256=hash(files.get(name));
    }
    const oldVersion=worker.match(/^const VERSION = '([a-f0-9]+)';$/m)?.[1];
    assert.ok(oldVersion&&manifest.version===oldVersion,'Bible original worker version');
    manifest.version=version(oldVersion.length);
    worker=replaceOnce(worker,oldVersion,manifest.version);
    worker=replaceOnce(worker,payloadSha,hash(Buffer.from(JSON.stringify(payload))));
    workerAsset.sha256=hash(Buffer.from(worker));
    files.set('offline-manifest.json',Buffer.from(JSON.stringify(manifest,null,2)+'\n'));
  }else if(id==='quran')replaceVersion(/^const VERSION = '([a-f0-9]+)';$/m);
  else if(id==='torah')replaceVersion(/^const cacheName="torah-([a-f0-9]+)"/m);
  else if(id==='blake'){
    updatedPinMap(/^const version="[a-f0-9]+", inventory=(\{[^\n]+\});$/m,base+'index.html');
    replaceVersion(/^const version="([a-f0-9]+)"/m);
  }
  else if(id==='notes-from-underground')replaceVersion(/^const CACHE='notes-from-underground-reader-([a-f0-9]+)';$/m);
  else if(id==='christmas-carol')replaceVersion(/^const CACHE='christmas-carol-reader-([a-f0-9]+)';$/m);
  else if(id==='candide')replaceVersion(/^const CACHE='candide-reader-([a-f0-9]+)';$/m);
  else if(id==='dhammapada'){
    updatedPinMap(/^const FILES=(\{[^\n]+\});$/m,base+'index.html');
    replaceVersion(/^const VERSION="([a-f0-9]+)";$/m);
  }else if(id==='kant'){
    updatedPinMap(/^const revision="[a-f0-9]+",manifest=(\{[^\n]+\})$/m,base+'index.html');
    replaceVersion(/^const revision="([a-f0-9]+)"/m);
  }else if(id==='aristotle'){
    updatedPinMap(/^const IMAGES='reading-aristotle-plates-[a-f0-9]+', CACHE='reading-aristotle-[a-f0-9]+', SHA256=(\{[^\n]+\});$/m,base);
    replaceVersion(/\bCACHE='reading-aristotle-([a-f0-9]+)'/);
  }else throw Error('Unknown native worker: '+id);
  files.set('sw.js',Buffer.from(worker));
}

const privacyLink='<a href="/privacy/">Privacy</a>';
const privacyStyle='\n.native-privacy{display:inline-flex;align-items:center;min-height:44px;min-width:44px}\n';
export async function routeNativeMountFiles(entry,source){
  const original=await readRouteNative(entry,source),files=new Map(original);
  const slug=routeNativeReaders[entry.id],profile=nativeProfiles[entry.id];
  assert.ok(profile,'No explicit native analytics profile: '+entry.id);
  let html=files.get('index.html').toString(),app=files.get(profile.module).toString();
  // Use one quiet disclosure opportunity in each reading experience.
  if(!html.includes('href="/privacy/"')){
    const maker='<p class="maker-credit">Made with <a href="https://newreading.app/">newreading.app</a></p>';
    if(html.includes(maker))html=replaceOnce(html,maker,maker.replace('</p>',' · '+privacyLink+'</p>'));
    else if(entry.id==='kant')html=replaceOnce(html,'</footer>',privacyLink+'</footer>');
    else if(entry.id==='world-english-bible'){
      const sourceDialog=html.match(/<dialog id="sources">[^]*?<\/dialog>/)?.[0];
      assert.ok(sourceDialog);
      html=replaceOnce(html,sourceDialog,sourceDialog.replace('</dialog>','<p><a class="native-privacy" href="/privacy/">Privacy</a></p></dialog>'));
      files.set('bible.css',Buffer.concat([files.get('bible.css'),Buffer.from(privacyStyle)]));
    }else if(entry.id==='torah'){
      app=replaceOnce(app,"<p dir=\"ltr\" lang=\"en\">Ezra SIL 2.51 · <a href=\"Licenses.txt\">Font licenses</a></p>","<p dir=\"ltr\" lang=\"en\">Ezra SIL 2.51 · <a href=\"Licenses.txt\">Font licenses</a></p><p><a class=\"native-privacy\" href=\"/privacy/\">פרטיות · Privacy</a></p>");
      files.set('reader.css',Buffer.concat([files.get('reader.css'),Buffer.from(privacyStyle)]));
    }else throw Error('Missing native privacy placement: '+entry.id);
  }
  let publicBooks=[];
  if(profile.generic){
    const {validateBook}=await import(pathToFileURL(path.join(source,'site/core.mjs')));
    const library=JSON.parse(files.get('library.json'));
    // Blake's restore format stores the book together with its plate manifest.
    let books=entry.id==='blake' ? [validateBook(library.book)] : library.map(validateBook);
    if(entry.id==='aristotle'){
      // These originals are facsimiles. Their placeholder page labels are not a
      // restored text view, and viewing an illustration isn't a text-read signal.
      const facsimiles=new Set(['ethics-grc','politics-grc','poetics-grc','soul-grc','metaphysics-grc']);
      books=books.filter(book=>!facsimiles.has(book.id));
    }
    const pins=await readingAnalyticsPins(books);publicBooks=books.map(book=>book.id);
    app=adaptStandardReadingAnalytics(app,pins);
  }else app=fixedAdapter(entry.id,files,app);
  app=appendAnalyticsLoader(app,{originOnly:true});
  html=injectAnalytics(html,{edition:slug,publicBooks,nativeReading:!!profile.fixed});
  files.set(profile.module,Buffer.from(app));files.set('index.html',Buffer.from(html));
  updateWorker(entry.id,'/'+slug+'/',original,files);
  assert.deepEqual([...files.keys()],[...original.keys()]);
  return files;
}

export async function mountRouteNative(entry, source, destination, base) {
  assert.equal(base, `/${routeNativeReaders[entry.id]}/`);
  const original = await readRouteNative(entry,source);
  const files = await routeNativeMountFiles(entry,source);
  const changed=[];
  for (const [name,bytes] of files) {
    if(!bytes.equals(original.get(name)))changed.push(name);
    const target = path.join(destination,name);
    await mkdir(path.dirname(target), {recursive:true});
    await writeFile(target,bytes);
  }
  return {id:entry.id,path:base,runtime:entry.runtime,outputs:files.size,changed,unchanged:files.size-changed.length,exactEdition:true,offline:true,sharedContinuation:false};
}
