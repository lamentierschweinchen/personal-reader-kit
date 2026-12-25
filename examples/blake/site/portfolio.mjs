import {sha256,validateBook} from './core.mjs';
import {canonical,BUNDLE_LIMIT} from './bundle.mjs';

// The kit keeps text and anchors. An outer envelope carries the exact
// illuminated edition and images, checked before the restore review.
const pin=document.documentElement.dataset.illuminated;
const cacheName='plate-recovery-'+pin;
const check=(ok,message)=>{if(!ok)throw Error(message);};
export let edition;
const restored=new Map();
export function imageURL(item){return restored.get(item.file)||'/blake/'+item.file;}
export function matches(book){return !!edition&&book?.id===edition.book.id&&canonical(book)===canonical(edition.book);}
async function verify(value){
  check(value?.profile==='illuminated-songs@1'&&await sha256(new TextEncoder().encode(canonical(value)))===pin,
    'This illustrated edition needs its matching reader. Keep the original file.');
  return validateBook(value.book);
}
export async function register(value){
  const book=await verify(value);
  edition=value;return [book];
}
async function verifiedBytes(item,response){
  check(response?.ok,'A plate is missing. Reconnect and try again.');
  const bytes=new Uint8Array(await response.arrayBuffer());
  check(bytes.length<2**21&&bytes[0]===255&&bytes[1]===216&&await sha256(bytes)===item.sha256,'A plate differs from the original.');
  return bytes;
}
export async function recover(local){
  if(!local.length||!window.caches)return;
  const cache=await caches.open(cacheName),copy=await cache.match('/blake/recovered.json');
  if(!copy)return;
  const value=await copy.json(),book=await verify(value);
  if(!local.some(b=>canonical(b)===canonical(book)))return;
  for(const image of value.images){
    const bytes=await verifiedBytes(image,await cache.match('/blake/'+image.file));
    if(!restored.has(image.file))restored.set(image.file,URL.createObjectURL(new Blob([bytes],{type:'image/jpeg'})));
  }
  edition=value;
}
const encode=bytes=>{
  let binary='';
  for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384));
  return btoa(binary);
};
export async function pack(value){
  const book=value.books?.find(matches)??(matches(value)?value:null);
  if(!book)return value;
  const plates=[];
  for(const image of edition.images){
    plates.push(encode(await verifiedBytes(image,await fetch(imageURL(image)))));
  }
  const envelope={profile:'illuminated-package@1',edition,plates,records:value};
  check(new Blob([JSON.stringify(envelope)]).size<=BUNDLE_LIMIT,'This illustrated file exceeds 64 MB. Export fewer books at once.');
  return envelope;
}
// Text-only backups have no illustrated envelope to identify the impression.
export function checkRecords(state){
  const ids=[...Object.keys(state.positions),...Object.keys(state.boundaries),state.lastBook].filter(Boolean);
  const passages=[...state.notes,...state.connections.flatMap(connection=>connection.passages)];
  const revisions=[...Object.values(state.positions),...passages];
  check(ids.every(id=>id==='songs-y')&&passages.every(p=>p.bookId==='songs-y')&&
    revisions.every(p=>p.revision==='c42254eeb3d1f8f40316823cc6958d6e31982c6f19809a26b85c684c0291f142'),
    'These records belong to another edition. Open them in the reader you used to save them.');
}
export async function unpack(input){
  if(input?.profile!=='illuminated-package@1'){
    check(!input?.books?.some(matches)&&!matches(input),'Use the illustrated file with its plates.');
    return {value:input};
  }
  const {edition:value,plates,records}=input;
  const book=await verify(value);
  check(Object.keys(input).sort().join(',')==='edition,plates,profile,records'&&Array.isArray(plates)&&plates.length===value.images.length&&
    (records?.books??[records]).some(b=>canonical(b)===canonical(book)),'The images and the reading file do not match.');
  const photos=[];
  for(const [i,image] of value.images.entries()){
    check(typeof plates[i]==='string'&&plates[i].length<3e6,'Invalid plate data.');
    const bytes=Uint8Array.from(atob(plates[i]),c=>c.charCodeAt(0));
    photos.push(await verifiedBytes(image,new Response(bytes)));
  }
  return {value:records,save:async()=>{
    const cache=await caches.open(cacheName);
    for(const [i,image] of value.images.entries()){
      await cache.put('/blake/'+image.file,new Response(photos[i],{headers:{'Content-Type':'image/jpeg'}}));
    }
    await cache.put('/blake/recovered.json',new Response(JSON.stringify(value)));
    await recover([book]);
  }};
}
