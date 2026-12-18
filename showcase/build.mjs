import {mkdir,copyFile,rm,lstat,readFile,writeFile,realpath,readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {buildLibrary} from './library/render.mjs';
import {socialCards,validateSocialCards} from './social.mjs';
import {buildPages} from './pages.mjs';
import {discoveryFiles} from './discovery.mjs';
import {mountDirectScan} from './direct-scan.mjs';
import {injectAnalytics,appendAnalyticsLoader} from './analytics.mjs';
import {injectContinuation,adaptContinuationLibrary} from './continuation.mjs';

const root=fileURLToPath(new URL('./',import.meta.url));
// Exact public inputs only. Never recursively copy a working directory.
export const files=['google34f7ddfca7200d2b.html','privacy/index.html','analytics.mjs','continuation.mjs','shelf/app.mjs','shelf/style.css','shelf/covers.css','library/index.html','library/style.css','library/app.mjs','index.html','learn/index.html','style.css','home.mjs','learn.mjs','handoff.mjs','covers.mjs','start.txt','favicon.svg','personal/index.html','personal/style.css','personal/favicon.svg','personal/app.mjs','assets/book.webp','assets/fraunces-normal.woff2','assets/fraunces-italic.woff2','assets/OFL.txt','assets/austen-cover.jpg','assets/alice-rabbit.png','assets/walden-survey.jpg','assets/two-halls-portraits.webp','assets/read-share.jpg','assets/personal-share.jpg','assets/personal-canetti-map.png','assets/personal-opening-share.jpg','assets/play-homeward.jpg','assets/reader-keep.jpg','assets/favicon-32.png','assets/apple-touch-icon.png','assets/im-fell-normal.woff2','assets/im-fell-italic.woff2','assets/reenie-beanie.woff2','assets/martian-mono-normal.woff2','assets/piazzolla-normal.woff2','assets/piazzolla-italic.woff2','assets/OFL-IMFell.txt','assets/OFL-ReenieBeanie.txt','assets/OFL-MartianMono.txt','assets/OFL-Piazzolla.txt'];
// Compare destinations after resolving symlinked ancestors, so an alias of this
// checkout cannot reach the project, its parents or its sources. Ordinary
// aliases such as macOS /tmp -> /private/tmp keep working. Case-insensitive
// platforms compare conservatively.
const foldCase=['darwin','win32'].includes(process.platform);
const comparable=value=>foldCase?value.toLowerCase():value;
const within=(parent,child)=>{
  const a=comparable(parent),b=comparable(child);
  return b===a||b.startsWith(a.endsWith(path.sep)?a:a+path.sep);
};
async function canonical(target){
  const missing=[];let current=path.resolve(target);
  for(;;){
    try{return path.join(await realpath(current),...missing);}
    catch(error){
      if(error.code!=='ENOENT')throw error;
      // realpath also reports ENOENT for a dangling symlink; never build through one.
      try{await lstat(current);throw Error('Showcase output must not pass through a dangling symlink: '+current);}
      catch(inner){if(inner.code!=='ENOENT')throw inner;}
      const parent=path.dirname(current);
      if(parent===current)throw error;
      missing.unshift(path.basename(current));current=parent;
    }
  }
}
// A custom output (anything but the default showcase/dist) is replaced only when
// it is new, empty, or a completed earlier build recognized by its ownership
// marker. The marker is a sidecar beside the output, never inside it, so no
// artifact reaches a published directory. It is written only after a build
// completes, never over an unrelated file, and names the exact directory.
const MARKER='newreading-showcase-build';
const sidecarFor=target=>path.join(path.dirname(target),'.'+path.basename(target)+'.newreading-build.json');
async function readOwnMarker(target){
  const sidecar=sidecarFor(target);let entry;
  try{entry=await lstat(sidecar);}catch(error){if(error.code==='ENOENT')return null;throw error;}
  const foreign=Error('An unrelated file already occupies the showcase output marker path; it is left untouched: '+sidecar);
  let marker=null;
  if(entry.isFile())try{marker=JSON.parse(await readFile(sidecar,'utf8'));}catch{/* foreign below */}
  if(marker?.kind!==MARKER||marker.version!==1||typeof marker.output!=='string'||comparable(marker.output)!==comparable(target))throw foreign;
  return marker;
}
async function assertReplaceable(target){
  const marker=await readOwnMarker(target);
  let names;
  try{names=await readdir(target);}catch(error){if(error.code==='ENOENT')return;throw error;}
  if(!names.length)return;
  // Identity guards against a deleted build directory recreated with other content.
  const {dev,ino}=await lstat(target,{bigint:true});
  if(marker?.dev!==String(dev)||marker?.ino!==String(ino)){
    throw Error('Showcase output is a non-empty directory that is not a completed New reading build; refusing to erase it: '+target+'. Choose a new or empty directory, or remove it yourself.');
  }
}
async function markCompleted(target){
  const existing=await readOwnMarker(target),{dev,ino}=await lstat(target,{bigint:true});
  const marker={kind:MARKER,version:1,output:target,dev:String(dev),ino:String(ino)};
  await writeFile(sidecarFor(target),JSON.stringify(marker,null,2)+'\n',{flag:existing?'w':'wx'});
}
// The build replaces its output recursively. Only a real directory (or a new
// path) outside the checkout, its generated showcase/dist, or a path within its
// test-results directory may be replaced.
async function inspectOutput(output){
  if(output instanceof URL)output=fileURLToPath(output);
  if(typeof output!=='string'||!output.trim())throw Error('Name an explicit showcase output directory.');
  const requested=path.resolve(output);
  let entry=null;
  try{entry=await lstat(requested);}catch(error){if(error.code!=='ENOENT')throw error;}
  if(entry?.isSymbolicLink())throw Error('Showcase output must be a real directory, not a symlink: '+requested);
  if(entry&&!entry.isDirectory())throw Error('Showcase output must be a directory: '+requested);
  const [target,project,showcase]=await Promise.all([canonical(requested),canonical(path.join(root,'..')),canonical(root)]);
  const generated=path.join(showcase,'dist'),custom=comparable(target)!==comparable(generated);
  if(within(target,project))throw Error('Showcase output cannot replace the project or its parent: '+requested);
  const testResults=path.join(project,'test-results');
  if(within(project,target)&&custom&&(!within(testResults,target)||comparable(testResults)===comparable(target))){
    throw Error('Showcase output inside the project must be showcase/dist or use a subdirectory of test-results, away from its sources: '+requested);
  }
  if(custom)await assertReplaceable(target);
  return {target,custom};
}
export async function buildShowcase({readers=true,output=path.join(root,'dist')}={}) {
  // Refuse an unsafe destination before generating pages or touching any output.
  const {target,custom}=await inspectOutput(output);output=target;
  await validateSocialCards();
  const library=await buildLibrary();
  await buildPages();
  const publicFiles=[...files,...Object.values(socialCards).map(card=>card.file)];
  const discovery=discoveryFiles(library.pages);
  // Check every input before removing the previous build.
  for(const file of publicFiles)if(!(await lstat(path.join(root,file))).isFile())throw Error('Showcase inputs must be regular files: '+file);
  // Generators take time; re-check that a custom output is still ours to replace.
  if(custom)await assertReplaceable(output);
  await rm(output,{recursive:true,force:true});
  for(const file of publicFiles){
    const input=path.join(root,file);
    await mkdir(path.dirname(path.join(output,file)),{recursive:true});
    if(['index.html','learn/index.html','library/index.html'].includes(file))await writeFile(path.join(output,file),injectAnalytics(await readFile(input,'utf8')));
    else if(['home.mjs','learn.mjs','library/app.mjs'].includes(file)){
      let source=await readFile(input,'utf8');
      if(file==='library/app.mjs'&&readers)source=adaptContinuationLibrary(source);
      await writeFile(path.join(output,file),appendAnalyticsLoader(source));
    }
    else await copyFile(input,path.join(output,file));
  }
  for(const page of library.pages){
    await mkdir(path.dirname(path.join(output,page.path)),{recursive:true});
    // Static edition pages also use the existing optional, fail-closed analytics.
    const html=injectAnalytics(page.html,{libraryItem:page.path.split('/')[1]}).replace('</head>','<script type="module" async src="/analytics.mjs"></script></head>');
    await writeFile(path.join(output,page.path),html);
  }
  for(const [file,content] of discovery){
    await mkdir(path.dirname(path.join(output,file)),{recursive:true});
    await writeFile(path.join(output,file),content);
  }
  const {editions,continuationProfiles}=readers?await (await import('./readers.mjs')).buildReaders(output):{editions:[],continuationProfiles:[]};
  if(continuationProfiles.length){
    const library=path.join(output,'library/index.html');
    await writeFile(library,injectContinuation(await readFile(library,'utf8'),{profiles:continuationProfiles}));
  }
  const directRoutes=readers?[await mountDirectScan(output)]:[];
  if(custom)await markCompleted(output);
  const result={catalogueFiles:publicFiles.length+library.pages.length+discovery.size,readers:editions,directRoutes,personalBooksIncluded:false};
  console.log(JSON.stringify(result));return result;
}
if(process.argv[1]===fileURLToPath(import.meta.url))await buildShowcase();
