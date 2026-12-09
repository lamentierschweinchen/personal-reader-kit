import {anchorStatus} from './core.mjs';

// Deliberately project only the chosen source words and their attribution.
// Never serialize the note, library, device URL, or private edition fingerprint.
export function passageShareData(passage,book) {
  const status=anchorStatus(passage,book);
  if(!status.valid)throw new Error('Restore this passage’s exact edition before sharing it with attribution.');
  const madrid = book.source.sha256 === 'b60075491c14480c715f212338c71cb16dc3e6f5d4096c4ccc9cb5a457dcb413';
  const credits = madrid && book.id === 'sor-juana-madrid-es'
    ? ['Transcripción de Forage, adaptada por New reading · CC BY-SA 4.0']
    : madrid && book.id === 'sor-juana-madrid-en'
      ? ['Forage translation revised by New reading · CC BY-SA 4.0']
      : [];
  if (credits.length) credits.push('https://forage.com/sor-juana/reply-to-sor-filotea/', 'https://creativecommons.org/licenses/by-sa/4.0/');
  const attribution=[book.author?`${book.author} · ${book.title}`:book.title,status.section.title,book.edition,...credits].filter(Boolean).join('\n');
  return {title:book.title,text:`${passage.quote}\n\n— ${attribution}`};
}

export async function sharePassage(data,device=globalThis.navigator) {
  if(typeof device?.share!=='function')return 'unavailable';
  try {
    if(typeof device.canShare==='function'&&!device.canShare(data))return 'unavailable';
    // Invoke synchronously within the originating click's user activation.
    await device.share(data);
    return 'opened'; // A resolved share promise does not prove delivery.
  } catch(error) {return error?.name==='AbortError'?'cancelled':'unavailable';}
}

export async function copyPassage(data,device=globalThis.navigator) {
  if(typeof device?.clipboard?.writeText!=='function')return false;
  try {await device.clipboard.writeText(data.text);return true;}catch{return false;}
}
