// Rebuild using only the files that the catalogue is allowed to send to Vercel.
import {readFile,writeFile,mkdir,mkdtemp,copyFile,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {readerPaths,readerRuntime} from './readers.mjs';
import {readRouteNative,routeNativeMountFiles} from './static-readers.mjs';
import {directScan} from './direct-scan.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const inputs=JSON.parse(await readFile(new URL('./inputs.json',import.meta.url),'utf8'));
const fixture=await mkdtemp(path.join(tmpdir(),'newreading-inputs-'));
try{
  for(const file of inputs.files){
    assert.match(file,/^(?:showcase|examples)\/[a-zA-Z0-9/_.-]+$/);assert.ok(!file.split('/').includes('..'));
    await mkdir(path.dirname(path.join(fixture,file)),{recursive:true});await copyFile(path.join(root,file),path.join(fixture,file));
  }
  execFileSync(process.execPath,['build.mjs'],{cwd:path.join(fixture,'showcase'),stdio:'pipe',maxBuffer:2*1024*1024});
  for(const snapshot of ['showcase/index.html','showcase/learn/index.html','showcase/library/index.html','showcase/privacy/index.html','showcase/shelf/covers.css']){
    const generated=await readFile(path.join(fixture,snapshot));
    assert.ok(generated.equals(await readFile(path.join(root,snapshot))),snapshot+' differs from its regenerated build input');
  }
  const output=path.join(fixture,'showcase/dist');
  const expected=JSON.parse(await readFile(path.join(root,'examples/catalog.json'))).examples;
  const nativeShellFiles={
    'world-english-bible':['index.html','bible.mjs','bible.css','sw.js','offline-manifest.json'],
    torah:['index.html','reader.js','reader.css','sw.js'],
    kant:['index.html','reader.mjs','sw.js'],
    quran:['index.html','app.mjs','sw.js'],
    dhammapada:['index.html','app.mjs','sw.js'],
    candide:['index.html','app.mjs','sw.js'],
    'christmas-carol':['index.html','app.mjs','sw.js'],
    'notes-from-underground':['index.html','app.mjs','sw.js'],
    blake:['index.html','app.mjs','sw.js'],
    aristotle:['index.html','app.mjs','sw.js']
  };
  for(const e of expected){
    const slug=readerPaths[e.id];
    if(readerRuntime(e)==='route-native-v1'){
      const source=path.join(root,e.directory);
      const approved=await readRouteNative(e,source);
      const mounted=await routeNativeMountFiles(e,source);
      assert.deepEqual([...mounted.keys()],[...approved.keys()],slug+' route-native inventory');
      const changed=[];
      for(const [file,bytes] of approved){
        const transformed=mounted.get(file);
        assert.ok((await readFile(path.join(output,slug,file))).equals(transformed),slug+' exact route-native output: '+file);
        if(!bytes.equals(transformed))changed.push(file);
      }
      assert.deepEqual(changed.sort(),nativeShellFiles[e.id].sort(),slug+' permitted mounted shell changes');
      continue;
    }
    const edition=['reader-kit-v1','dubliners-v1','ancient-mariner-v1','darwin-wallace-v1','sor-juana-v1','african-farm-v1'].includes(readerRuntime(e))?'library.json':'edition.json';
    assert.ok((await readFile(path.join(output,slug,edition))).equals(await readFile(path.join(root,e.directory,'dist',edition))),slug+' exact public edition');
  }
  const proof='google34f7ddfca7200d2b.html';
  assert.ok((await readFile(path.join(output,proof))).equals(await readFile(path.join(root,'showcase',proof))),'Exact site ownership verification file');
  const sitemap=(await readFile(path.join(output,'sitemap.xml'),'utf8'));
  const urls=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match=>match[1]);
  const paths=['/','/learn/','/library/','/privacy/',...expected.map(entry=>'/library/'+readerPaths[entry.id]+'/')];
  assert.deepEqual(urls.sort(),paths.map(route=>'https://newreading.app'+route).sort());
  assert.match(await readFile(path.join(output,'robots.txt'),'utf8'),/^Sitemap: https:\/\/newreading\.app\/sitemap\.xml$/m);
  assert.doesNotMatch(await readFile(path.join(output,'personal/robots.txt'),'utf8'),/Sitemap:/i);
  assert.equal((await readdir(output)).filter(x=>Object.values(readerPaths).includes(x)).length,expected.length);
  for(const asset of directScan.files)assert.ok((await readFile(path.join(output,'montaigne',asset.path))).equals(await readFile(asset.source?path.join(root,'showcase',asset.source):path.join(root,'showcase/direct/montaigne',asset.path))),'Exact direct scan output: '+asset.path);
  const receipt={checkedAt:new Date().toISOString(),passed:true,inputFiles:inputs.files.length,exactEditions:expected.length,exactDirectScanFiles:directScan.files.length,scope:'A fresh build with only the exact deployment inventory; no surrounding workspace, ignored inputs or arbitrary directories.'};
  await mkdir(new URL('../test-results/showcase/',import.meta.url),{recursive:true});await writeFile(new URL('../test-results/showcase/inputs.json',import.meta.url),JSON.stringify(receipt,null,2)+'\n');
  console.log(JSON.stringify(receipt));
}finally{await rm(fixture,{recursive:true,force:true});}
