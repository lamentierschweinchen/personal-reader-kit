// Rebuild using only the files that the catalogue is allowed to send to Vercel.
import {readFile,writeFile,mkdir,mkdtemp,copyFile,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {readerPaths,readerRuntime} from './readers.mjs';
import {readRouteNative} from './static-readers.mjs';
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
  for(const snapshot of ['showcase/index.html','showcase/learn/index.html','showcase/library/index.html','showcase/shelf/covers.css']){
    const generated=await readFile(path.join(fixture,snapshot));
    assert.ok(generated.equals(await readFile(path.join(root,snapshot))),snapshot+' differs from its regenerated build input');
  }
  const output=path.join(fixture,'showcase/dist');
  const expected=JSON.parse(await readFile(path.join(root,'examples/catalog.json'))).examples;
  for(const e of expected){const slug=readerPaths[e.id];if(readerRuntime(e)==='route-native-v1'){const approved=await readRouteNative(e,path.join(root,e.directory));for(const [file,bytes] of approved)assert.ok((await readFile(path.join(output,slug,file))).equals(bytes),slug+' exact route-native output: '+file);continue;}const edition=['reader-kit-v1','dubliners-v1','ancient-mariner-v1','darwin-wallace-v1','sor-juana-v1','african-farm-v1'].includes(readerRuntime(e))?'library.json':'edition.json';assert.ok((await readFile(path.join(output,slug,edition))).equals(await readFile(path.join(root,e.directory,'dist',edition))),slug+' exact public edition');}
  assert.equal((await readdir(output)).filter(x=>Object.values(readerPaths).includes(x)).length,expected.length);
  for(const asset of directScan.files)assert.ok((await readFile(path.join(output,'montaigne',asset.path))).equals(await readFile(asset.source?path.join(root,'showcase',asset.source):path.join(root,'showcase/direct/montaigne',asset.path))),'Exact direct scan output: '+asset.path);
  const receipt={checkedAt:new Date().toISOString(),passed:true,inputFiles:inputs.files.length,exactEditions:expected.length,exactDirectScanFiles:directScan.files.length,scope:'A fresh build with only the exact deployment inventory; no surrounding workspace, ignored inputs or arbitrary directories.'};
  await mkdir(new URL('../test-results/showcase/',import.meta.url),{recursive:true});await writeFile(new URL('../test-results/showcase/inputs.json',import.meta.url),JSON.stringify(receipt,null,2)+'\n');
  console.log(JSON.stringify(receipt));
}finally{await rm(fixture,{recursive:true,force:true});}
