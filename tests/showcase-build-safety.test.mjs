import assert from 'node:assert/strict';
import {after,before,test} from 'node:test';
import {copyFile,lstat,mkdir,mkdtemp,readFile,readdir,realpath,rm,symlink,writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

// The real showcase/build.mjs runs inside a disposable sandbox checkout with stub
// generators. Every refused target, including the "parent" and the unrelated
// external directories, lies inside that sandbox, and the stubs throw if a build
// step starts before the refusal, so a regressed guard cannot reach this checkout
// or the temporary directory itself.
const source=fileURLToPath(new URL('../showcase/build.mjs',import.meta.url));
const probe=globalThis.showcaseBuildProbe={calls:[],trap:false,hook:null,step(name){
  this.calls.push(name);
  if(this.trap)throw Error('TRAP: '+name+' ran before the output was refused');
  return this.hook?.(name);
}};
const stubs={
  'social.mjs':"export const socialCards={sample:{file:'assets/social-sample.jpg'}};\nexport async function validateSocialCards(){globalThis.showcaseBuildProbe.step('validateSocialCards');}\n",
  'library/render.mjs':"export async function buildLibrary(){globalThis.showcaseBuildProbe.step('buildLibrary');return {editions:1,pages:[{path:'library/sample/index.html',html:'<p>sample</p>'}]};}\n",
  'pages.mjs':"export async function buildPages(){await globalThis.showcaseBuildProbe.step('buildPages');}\n",
  'direct-scan.mjs':"export async function mountDirectScan(){globalThis.showcaseBuildProbe.step('mountDirectScan');return {};}\n",
  'analytics.mjs':'export const injectAnalytics=html=>html;\nexport const appendAnalyticsLoader=source=>source;\n',
  'continuation.mjs':'export const injectContinuation=html=>html;\nexport const adaptContinuationLibrary=source=>source;\n'
};
const inProject=/must be showcase\/dist or use a subdirectory of test-results/;
const notOurs=/non-empty directory that is not a completed New reading build/;
const exists=async file=>{try{await lstat(file);return true;}catch(error){if(error.code==='ENOENT')return false;throw error;}};
const sidecar=output=>path.join(path.dirname(output),'.'+path.basename(output)+'.newreading-build.json');
let sandbox,outer,project,showcase,buildShowcase,files;

before(async()=>{
  sandbox=await mkdtemp(path.join(os.tmpdir(),'showcase-build-safety-'));
  outer=path.join(sandbox,'outer');project=path.join(outer,'project');showcase=path.join(project,'showcase');
  for(const [file,text] of Object.entries(stubs)){
    await mkdir(path.dirname(path.join(showcase,file)),{recursive:true});
    await writeFile(path.join(showcase,file),text);
  }
  await copyFile(source,path.join(showcase,'build.mjs'));
  await copyFile(fileURLToPath(new URL('../showcase/discovery.mjs',import.meta.url)),path.join(showcase,'discovery.mjs'));
  ({buildShowcase,files}=await import(pathToFileURL(path.join(showcase,'build.mjs')).href));
  for(const file of [...files,'assets/social-sample.jpg']){
    const target=path.join(showcase,file);
    await mkdir(path.dirname(target),{recursive:true});
    await writeFile(target,'placeholder '+file,{flag:'wx'}).catch(error=>{if(error.code!=='EEXIST')throw error;});
  }
  await mkdir(path.join(project,'examples/sample'),{recursive:true});
  await writeFile(path.join(project,'examples/sample/book.txt'),'example source');
  await writeFile(path.join(outer,'keep.txt'),'parent content');
  // An unrelated project beside the checkout, as a mistyped SHOWCASE_INPUT might name.
  await mkdir(path.join(sandbox,'sibling-project/src'),{recursive:true});
  await writeFile(path.join(sandbox,'sibling-project/src/main.txt'),'unrelated work');
  await writeFile(path.join(sandbox,'sibling-note.txt'),'sibling sentinel');
  await symlink(project,path.join(sandbox,'project-alias'),'dir');
  await symlink(outer,path.join(sandbox,'outer-alias'),'dir');
});

after(async()=>{
  delete globalThis.showcaseBuildProbe;
  if(sandbox)await rm(sandbox,{recursive:true,force:true});
});

async function assertSourcesIntact() {
  assert.equal(await readFile(path.join(outer,'keep.txt'),'utf8'),'parent content');
  assert.equal(await readFile(path.join(project,'examples/sample/book.txt'),'utf8'),'example source');
  assert.equal(await readFile(path.join(showcase,'index.html'),'utf8'),'placeholder index.html');
  assert.equal(await readFile(path.join(showcase,'assets/social-sample.jpg'),'utf8'),'placeholder assets/social-sample.jpg');
  assert.ok((await lstat(path.join(showcase,'build.mjs'))).isFile());
  assert.ok((await lstat(path.join(sandbox,'project-alias'))).isSymbolicLink());
  assert.equal(await readFile(path.join(sandbox,'sibling-project/src/main.txt'),'utf8'),'unrelated work');
  assert.equal(await readFile(path.join(sandbox,'sibling-note.txt'),'utf8'),'sibling sentinel');
  assert.equal(await exists(sidecar(path.join(sandbox,'sibling-project'))),false,'A refused output is never claimed');
}

async function assertRefused(output,message) {
  probe.calls=[];probe.trap=true;
  try{
    await assert.rejects(buildShowcase({readers:false,output}),message,String(output));
    assert.deepEqual(probe.calls,[],'No build step may run for '+output);
  }finally{probe.trap=false;}
  await assertSourcesIntact();
}

test('refuses the project, its parents, sources, unrelated directories and aliases before any build step',async()=>{
  const refused=[
    [project,/cannot replace the project or its parent/],
    [outer,/cannot replace the project or its parent/],
    [path.join(sandbox,'outer-alias','project'),/cannot replace the project or its parent/],
    [path.join(sandbox,'outer-alias'),/not a symlink/],
    [path.join(sandbox,'project-alias'),/not a symlink/],
    [path.join(sandbox,'project-alias','showcase'),inProject],
    [path.join(sandbox,'project-alias','showcase','library'),inProject],
    [showcase,inProject],
    [path.join(showcase,'library'),inProject],
    [path.join(showcase,'assets'),inProject],
    [path.join(showcase,'dist','nested'),inProject],
    [path.join(project,'examples'),inProject],
    [path.join(project,'examples','sample'),inProject],
    [path.join(project,'SHOWCASE'),inProject],
    [path.join(project,'test-results'),/subdirectory of test-results/],
    [path.join(project,'new-output'),inProject],
    [path.join(showcase,'index.html'),/must be a directory/],
    // Outside the checkout: an existing non-empty directory that no build produced.
    [path.join(sandbox,'sibling-project'),notOurs],
    [pathToFileURL(path.join(sandbox,'sibling-project')),notOurs],
    [path.join(sandbox,'sibling-project','src'),notOurs]
  ];
  // On a case-insensitive file system this names the existing checkout.
  if(await exists(path.join(outer,'PROJECT')))refused.push([path.join(outer,'PROJECT'),/cannot replace the project or its parent/]);
  for(const [output,message] of refused)await assertRefused(output,message);
});

test('never overwrites an unrelated file at the marker path',async()=>{
  const output=path.join(sandbox,'claimed-elsewhere');
  await mkdir(output);
  await writeFile(sidecar(output),'someone else’s file');
  await assertRefused(output,/unrelated file already occupies the showcase output marker path/);
  assert.equal(await readFile(sidecar(output),'utf8'),'someone else’s file');
  assert.deepEqual(await readdir(output),[]);
});

test('re-checks a custom output after the generators, before removing anything',async()=>{
  const output=path.join(sandbox,'filled-during-build');
  probe.hook=name=>{if(name==='buildPages')return mkdir(output).then(()=>writeFile(path.join(output,'arrived.txt'),'arrived while generating'));};
  try{await assert.rejects(buildShowcase({readers:false,output}),notOurs);}
  finally{probe.hook=null;}
  assert.equal(await readFile(path.join(output,'arrived.txt'),'utf8'),'arrived while generating');
  assert.equal(await exists(sidecar(output)),false);
  await assertSourcesIntact();
});

test('keeps the default unchanged and new, empty or own-marked outside destinations working',async()=>{
  const dist=path.join(showcase,'dist');
  await mkdir(dist,{recursive:true});await writeFile(path.join(dist,'stale.txt'),'previous build');
  probe.calls=[];
  const result=await buildShowcase({readers:false});
  assert.deepEqual(probe.calls,['validateSocialCards','buildLibrary','buildPages']);
  assert.equal(result.catalogueFiles,files.length+5);
  assert.equal(await exists(path.join(dist,'stale.txt')),false,'The previous generated build is replaced');
  assert.equal(await readFile(path.join(dist,'start.txt'),'utf8'),'placeholder start.txt');
  assert.equal(await readFile(path.join(dist,'library/sample/index.html'),'utf8'),'<p>sample</p>');
  const published=(await readdir(dist)).sort();
  assert.equal(await exists(sidecar(dist)),false,'The default output gets no marker');
  assert.ok(!published.some(name=>name.includes('newreading-build')),'Published output contains no marker');

  const realOutput=path.join(sandbox,'real-output');
  await mkdir(realOutput);await symlink(realOutput,path.join(sandbox,'output-alias'),'dir');
  const empty=path.join(sandbox,'empty-existing');await mkdir(empty);
  await mkdir(path.join(sandbox,'elsewhere'));await writeFile(path.join(sandbox,'elsewhere','sibling.txt'),'beside the output');
  const accepted=[
    [path.join(sandbox,'project-alias','showcase','dist'),dist,false],
    [path.join(project,'test-results','showcase'),path.join(project,'test-results','showcase'),true],
    [path.join(sandbox,'elsewhere','showcase'),path.join(sandbox,'elsewhere','showcase'),true],
    [empty,empty,true],
    [path.join(sandbox,'output-alias','build'),path.join(realOutput,'build'),true],
    [pathToFileURL(path.join(sandbox,'from-url')),path.join(sandbox,'from-url'),true]
  ];
  // Build every destination twice: repeated explicit same-output builds keep working.
  for(const round of [1,2])for(const [output,written,marked] of accepted){
    await buildShowcase({readers:false,output});
    assert.equal(await readFile(path.join(written,'start.txt'),'utf8'),'placeholder start.txt',`${output} (build ${round})`);
    assert.deepEqual((await readdir(written)).sort(),published,'The same files, and no marker, inside every output');
    assert.equal(await exists(sidecar(written)),marked);
    if(marked){
      const marker=JSON.parse(await readFile(sidecar(written),'utf8'));
      assert.equal(marker.kind,'newreading-showcase-build');assert.equal(marker.version,1);
      assert.equal(marker.output,await realpath(written),'The marker names exactly this output');
    }
  }
  assert.equal(await readFile(path.join(sandbox,'elsewhere','sibling.txt'),'utf8'),'beside the output');
  assert.ok((await lstat(path.join(sandbox,'output-alias'))).isSymbolicLink(),'An aliased ancestor is followed, not replaced');
  await assertSourcesIntact();
});
