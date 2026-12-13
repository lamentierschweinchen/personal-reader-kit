import {readFile,readdir,lstat,mkdir,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {tmpdir} from 'node:os';

const root=fileURLToPath(new URL('../',import.meta.url));
const publication=JSON.parse(await readFile(path.join(root,'publication.json'),'utf8'));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const receipt=path.join(root,'.reader/examples-review.json');
await mkdir(path.dirname(receipt),{recursive:true});
await writeFile(receipt,JSON.stringify({passed:false,reason:'Example verification has not completed.'})+'\n');
let catalogue;
try {catalogue=JSON.parse(await readFile(path.join(root,'examples/catalog.json'),'utf8'));}
catch(error) {
  if(error.code!=='ENOENT'||publication.files.includes('examples/catalog.json'))throw error;
  await writeFile(receipt,JSON.stringify({passed:null,skipped:true,reason:'Optional examples are excluded from this starter.'})+'\n');
  console.log('This starter does not include the optional example collection.');
  process.exit(0);
}
if(catalogue.schema!==1||!Array.isArray(catalogue.examples)||!catalogue.examples.length)throw Error('Invalid example catalogue.');
const run=(command,args,cwd)=>{
  const result=spawnSync(command,args,{cwd,encoding:'utf8',maxBuffer:8*1024*1024});
  if(result.error)throw result.error;
  if(result.status!==0)throw Error([command,...args].join(' ')+' failed:\n'+result.stdout+'\n'+result.stderr);
  return result.stdout;
};
const list=async(directory,prefix='')=>{
  const files=[];
  for(const entry of await readdir(path.join(directory,prefix),{withFileTypes:true})){
    const name=path.posix.join(prefix,entry.name);
    if(entry.isDirectory())files.push(...await list(directory,name));
    else if(entry.isFile())files.push(name);
    else throw Error('Non-regular build output: '+name);
  }
  return files.sort();
};
const reports=[];
// Git-based Vercel deployments evaluate a selected app's ignore rules against
// repository-root paths. Check both scopes and actual exclusion behavior.
async function checkDeploymentInputs(directory){
  const rules=await readFile(path.join(root,directory,'.vercelignore'),'utf8');
  const included=rules.split('\n').filter(x=>x.startsWith('!')&&!x.endsWith('/')).map(x=>x.slice(1));
  const prefix=directory+'/',local=included.filter(x=>!x.startsWith(prefix));
  if(directory==='showcase'){
    const inputs=JSON.parse(await readFile(path.join(root,directory,'inputs.json'),'utf8'));
    const expected=[...new Set([...inputs.files,...inputs.files.filter(f=>f.startsWith(prefix)).map(f=>f.slice(prefix.length))])].sort();
    if(inputs.schema!==1||JSON.stringify([...included].sort())!==JSON.stringify(expected))throw Error('Showcase upload rules differ from the exact combined-site input inventory.');
    for(const file of inputs.files)if(!publication.files.includes(file)||!(await lstat(path.join(root,file))).isFile())throw Error('Unreviewed showcase input: '+file);
  }else if(JSON.stringify(included.filter(x=>x.startsWith(prefix)).sort())!==JSON.stringify(local.map(x=>prefix+x).sort()))throw Error(directory+': standalone and Git deployment allowlists differ.');
  const denied=['private/sentinel.txt','.reader/INTAKE.md','.env','site/unreviewed.txt',prefix+'.reader/private.txt',prefix+'.env',prefix+'site/unreviewed.txt',prefix+'assets/unreviewed.webp',prefix+'edition/unreviewed.json','examples/unrelated/edition/library.json'];
  const fixture=await mkdtemp(path.join(tmpdir(),'reader-deployment-inputs-'));
  try{
    run('git',['init','--quiet'],fixture);await writeFile(path.join(fixture,'.gitignore'),rules);
    const result=spawnSync('git',['check-ignore','--no-index','--stdin','-z'],{cwd:fixture,input:[...included,...denied].join('\0')+'\0',encoding:'utf8'});
    if(result.error||![0,1].includes(result.status))throw Error(directory+': ignore-rule inspection failed.');
    const ignored=new Set(result.stdout.split('\0'));
    if(included.some(x=>ignored.has(x))||denied.some(x=>!ignored.has(x)))throw Error(directory+': required input missing or private/unreviewed path admitted.');
  }finally{await rm(fixture,{recursive:true,force:true});}
  return true;
}
if(publication.files.includes('showcase/.vercelignore'))await checkDeploymentInputs('showcase');
for(const example of catalogue.examples){
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(example.id)||example.directory!=='examples/'+example.id||!(/^[a-f0-9]{40}$/).test(example.sourceCommit))throw Error('Unsafe example entry.');
  if(example.runtime==='route-native-v1'){
    const {readerRuntime}=await import('../showcase/readers.mjs');
    const {readRouteNative,routeNativeInput}=await import('../showcase/static-readers.mjs');
    readerRuntime(example);
    const files=await readRouteNative(example,path.join(root,example.directory));
    for(const name of files.keys())if(!publication.files.includes(example.directory+'/'+routeNativeInput(example.id,name)))throw Error(example.id+': route-native output is missing from the public inventory.');
    const manifest=JSON.parse(files.get('manifest.webmanifest'));
    const base=new URL(example.url).pathname;
    if([manifest.id,manifest.start_url,manifest.scope].some(value=>value!==base))throw Error(example.id+': wrong installables scope.');
    const report={id:example.id,outputs:files.size,sourceCommit:example.sourceCommit,exactReviewedBuild:true,deploymentInputs:true};
    reports.push(report);console.log(JSON.stringify(report));
    continue;
  }
  const cwd=path.join(root,example.directory);
  if(!(await lstat(cwd)).isDirectory()||!publication.files.includes(example.directory+'/package.json'))throw Error('Example is not in the publication inventory.');
  const pkg=JSON.parse(await readFile(path.join(cwd,'package.json'),'utf8'));
  for(const command of example.browserCommands){
    const entry=pkg.scripts[command]?.match(/^node (tests\/[a-zA-Z0-9.-]+\.mjs)$/)?.[1];
    if(!entry||!(await lstat(path.join(cwd,entry))).isFile())throw Error(example.id+': missing browser entry point '+command);
  }
  const deploymentInputs=await checkDeploymentInputs(example.directory);
  const tests=run('npm',['test'],cwd),matches=tests.match(/(?:#|ℹ) tests (\d+)/g);
  if(!matches)throw Error(example.id+': successful test command did not report its test count.');
  run('npm',['run','build'],cwd);
  const actual=await list(path.join(cwd,'dist'));
  if(JSON.stringify(actual)!==JSON.stringify(example.reviewedBuild.map(f=>f.path).sort()))throw Error(example.id+': build output inventory changed.');
  for(const file of example.reviewedBuild){
    if(!actual.includes(file.path)||file.path.split('/').includes('..'))throw Error('Unsafe reviewed output.');
    const bytes=await readFile(path.join(cwd,'dist',file.path));
    if(bytes.length!==file.bytes||sha(bytes)!==file.sha256)throw Error(example.id+': output differs from reviewed reader: '+file.path);
  }
  const report={id:example.id,nodeTests:Number(matches?.at(-1)?.split(' ').at(-1)),outputs:actual.length,sourceCommit:example.sourceCommit,exactReviewedBuild:true,deploymentInputs};
  reports.push(report);console.log(JSON.stringify(report));
}
await writeFile(receipt,JSON.stringify({checkedAt:new Date().toISOString(),passed:true,examples:reports,limits:'Node checks and byte-identical builds. Browser, physical-device, editorial and rights evidence are separate; no live deployment is implied.'},null,2)+'\n');
