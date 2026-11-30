import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {validateEntries,renderLibrary} from '../showcase/library/render.mjs';
import {readerPaths,readerRuntime} from '../showcase/readers.mjs';
const data=JSON.parse(await readFile(new URL('../showcase/library/entries.json',import.meta.url),'utf8'));

test('library admits reviewed discovery metadata without personal records or arbitrary hosts',()=>{
 assert.equal(validateEntries(structuredClone(data)).length,Object.keys(readerPaths).length);
 for(const mutate of [
  d=>{d.editions[0].notes=['private record'];},
  d=>{d.editions[0].id='unreviewed-reader';},
  d=>{d.editions[0].rightsPath='../private/permission.txt';},
  d=>{d.editions[0].sourceUrls=['javascript:alert(1)'];},
  d=>{d.editions[0].sourceLabels=[];},
  d=>{d.editions[0].sourceLabels=[''];},
  d=>{d.editions[0].sourceLabels=[{private:'record'}];},
  d=>{d.editions[1]=structuredClone(d.editions[0]);},
  d=>{d.editions[0].preparedBy.email='private@example.invalid';}
 ]){const changed=structuredClone(data);mutate(changed);assert.throws(()=>validateEntries(changed));}
});
test('source links use their edition labels rather than inferred author names',()=>{
 const changed=structuredClone(data),edition=changed.editions[0];
 edition.sourceUrls=['https://www.gutenberg.org/ebooks/5434','https://www.gutenberg.org/ebooks/10136','https://www.gutenberg.org/ebooks/18435'];
 edition.sourceLabels=['Brillat-Savarin source','Beeton source','Estes <source>'];
 const html=renderLibrary(changed);
 assert.ok(html.includes('href="https://www.gutenberg.org/ebooks/5434">Brillat-Savarin source</a>'));
 assert.ok(html.includes('href="https://www.gutenberg.org/ebooks/10136">Beeton source</a>'));
 assert.ok(html.includes('href="https://www.gutenberg.org/ebooks/18435">Estes &lt;source&gt;</a>'));
});
test('metadata cannot inject HTML into source details, titles or search attributes',()=>{
 const changed=structuredClone(data);changed.editions[0].title='<img src=x onerror="bad()"> & "title"';
 const html=renderLibrary(changed);
 assert.ok(!html.includes('<img src=x onerror='));
 assert.ok(html.includes('&lt;img src=x onerror=&quot;bad()&quot;&gt; &amp; &quot;title&quot;'));
 assert.equal((html.match(/class="book" data-edition=/g)||[]).length,Object.keys(readerPaths).length);
 assert.ok(!html.includes('fetch('));
});
test('static library retains read and contribution destinations without JavaScript',()=>{
 const html=renderLibrary(data);
 for(const b of data.editions){assert.ok(html.includes(`class="cover-button" href="/${b.id}/"`));assert.ok(html.includes(`id="edition-${b.id}"`));}
 assert.ok(html.includes('/issues/new?template=edition.yml'));
 assert.ok(html.includes('Opens a public GitHub form.'));
 assert.equal(renderLibrary(data),html);
});
test('library stays outside the original-sample starter and edition inventory',async()=>{
 const publication=JSON.parse(await readFile(new URL('../publication.json',import.meta.url),'utf8'));
 assert.ok(!publication.starterFiles.some(p=>p.startsWith('showcase/')||p==='docs/LIBRARY.md'));
 const originalExamples=['pride-and-prejudice','alice-in-wonderland','walden','schopenhauer-hegel','odyssey','dracula'];
 assert.equal(publication.reviewedEditionFiles.filter(f=>originalExamples.some(id=>f.path.startsWith('examples/'+id+'/'))).length,177);
 for(const b of data.editions){assert.ok(publication.files.includes(b.rightsPath));assert.ok((await readFile(new URL('../'+b.rightsPath,import.meta.url),'utf8')).trim());assert.ok(publication.reviewedEditionFiles.some(f=>f.path.startsWith('examples/'+b.exampleId+'/')));}
});
test('each reader keeps noindex and only offline readers advertise a worker',async()=>{
 const config=JSON.parse(await readFile(new URL('../showcase/vercel.json',import.meta.url),'utf8'));
 const catalog=JSON.parse(await readFile(new URL('../examples/catalog.json',import.meta.url),'utf8'));
 const worker=config.routes.find(r=>r.headers?.['Cache-Control']==='no-cache, no-store, must-revalidate');
 const noindex=config.routes.filter(r=>r.headers?.['X-Robots-Tag']==='noindex, nofollow, noarchive');
 const excluded=url=>noindex.some(route=>new RegExp(route.src).test(url));
 assert.ok(worker&&noindex.length);
 for(const entry of catalog.examples){
  const slug=readerPaths[entry.id];
  if(readerRuntime(entry)!=='writing-workroom-v1')assert.match('/'+slug+'/sw.js',new RegExp(worker.src));
  else{
   assert.ok(!entry.reviewedBuild.some(asset=>asset.path==='sw.js'),'The writing reader does not claim an offline worker');
   assert.doesNotMatch('/'+slug+'/sw.js',new RegExp(worker.src));
  }
  assert.ok(excluded('/'+slug+'/'),slug+' reading page is noindex');
 }
 assert.ok(excluded('/montaigne/'));
 for(const url of ['/','/library/','/learn/'])assert.equal(excluded(url),false);
});
test('runtime admission rejects unknown or misplaced custom contracts',()=>{
 assert.equal(readerRuntime({id:'writers-at-work',runtime:'writing-workroom-v1'}),'writing-workroom-v1');
 assert.throws(()=>readerRuntime({id:'writers-at-work'}));
 assert.throws(()=>readerRuntime({id:'walden',runtime:'writing-workroom-v1'}));
 assert.throws(()=>readerRuntime({id:'walden',runtime:'unknown-runtime'}));
 assert.equal(readerRuntime({id:'dubliners',runtime:'dubliners-v1'}),'dubliners-v1');
 assert.throws(()=>readerRuntime({id:'dubliners'}));
 assert.throws(()=>readerRuntime({id:'walden',runtime:'dubliners-v1'}));
});
