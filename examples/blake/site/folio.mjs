import {edition, imageURL, matches} from './portfolio.mjs';
import {readings, openReading, studyAction, referenceAt} from './readings.mjs';
export {edition, matches, register, recover, pack, unpack, checkRecords} from './portfolio.mjs';

const page=n=>edition.book.sections[n-1];
const url=n=>'#read/'+edition.book.id+'/'+page(n).id;
const number=n=>String(n).padStart(2,'0');
const part=n=>n===1?'Title page':n<28?'Innocence':'Experience';
const plate=n=>edition.images[n-1];
const label=n=>part(n)+' · '+number(n);
const photo=(n,esc,attrs='')=>{
  const item=plate(n);
  return `<img ${attrs} src="${imageURL(item)}" alt="${esc(item.alt)}" width="${item.width}" height="${item.height}">`;
};
// Frame the design in the spread. Zoom always opens the complete sheet.
const full=(n,esc,cls='')=>{
  const {width,height,frame,alt}=plate(n),[l,t,r,b]=frame;
  const ratio=width*(r-l)/(height*(b-t));
  const style=`width:${10000/(r-l)}%;left:${-100*l/(r-l)}%;top:${-100*t/(b-t)}%`;
  return `<button class="reproduction ${cls}" data-action="folio-zoom" data-n="${n}" aria-label="Enlarge plate ${n}. ${esc(alt)}" style="--ratio:${ratio}"><span class="mat">${photo(n,esc,'style="'+style+'"')}</span></button>`;
};
export function shelf(books,state,loading,esc,arrow){
  const book=books.find(matches);
  document.querySelectorAll('.masthead [data-action^="folio-"],.site-footer [data-action^="folio-"]').forEach(button=>button.disabled=!book);
  if(!book)return `<section class="waiting"><h1>Songs of Innocence<br><i>and of Experience</i></h1>${loading?'<p role="status" id="library-loading">Opening the book…</p>':'<p>The plates could not be opened. Reload to try again, or restore your private bundle in Settings.</p><button class="primary" data-action="settings">Reading settings</button>'}</section>`;
  const position=state.positions[book.id],i=book.sections.findIndex(s=>s.id===position?.sectionId);
  return `<section class="jacket">
    <div class="opening"><div class="imprint">William Blake</div>
    <h1>Songs <i>of</i><br>Innocence<br><i>and of</i><br>Experience</h1>
    <p class="copy-id">Copy Y &nbsp; · &nbsp; ca. 1825</p>
    <button class="primary" data-action="resume" data-book="${book.id}">${i>=0?'Continue · Plate '+(i+1):'Begin reading'} ${arrow('right')}</button>
    <div class="volumes"><a data-section-start href="${url(2)}">Innocence</a><a data-section-start href="${url(28)}">Experience</a></div></div>
    ${full(2,esc,'first-front')}${full(28,esc,'second-front')}
    <button class="invitation" data-action="folio-letter"><span>${esc(readings.title)} ${arrow('right')}</span>${esc(readings.invitation)}</button></section>`;
}
export function reader(section,esc,arrow){
  const n=edition.book.sections.findIndex(s=>s.id===section.id)+1;
  const wordless=!section.blocks[0].text,continuation=section.blocks[0].kind==='verse'&&!wordless;
  const cited=referenceAt(n);
  const title=continuation?section.title.split(' / ')[0]:section.title;
  const link=(k,prev)=>`<a data-section-start href="${url(k)}"><span class="small">${prev?arrow('left')+' Previous':'Next '+arrow('right')} · ${number(k)}</span>${esc(page(k).title)}</a>`;
  return `<section class="reading folio ${wordless?'front':''} ${[1,3,29].includes(n)?'title-leaf':''}">
    <div class="reader-tools"><span>${label(n)} / 54</span>
      ${cited?`<button data-action="folio-cited" data-n="${n}">On this plate ${arrow()}</button>`:''}
      <button data-action="focus" aria-describedby="focus-help">Focus ${arrow()}</button></div>
    <div class="spread">
      <figure>${full(n,esc)}<figcaption><button data-action="folio-zoom" data-n="${n}">Enlarge plate ${n} ${arrow()}</button></figcaption></figure>
      <div class="lettering">
      <h1 class="${wordless||continuation?'continuation':'visually-hidden'}">${esc(title)}</h1>
      <article id="reading-text" data-book="${edition.book.id}" data-section="${section.id}" class="reading-surface song" lang="en" aria-label="Plate ${n}"></article>
      ${plate(n).note?`<button class="letter-note" data-action="folio-note" data-n="${n}">Notes on the lettering</button>`:''}</div>
    </div>
    <nav class="chapter-links" aria-label="Turn the page">${n===1?'<a href="#shelf">Title page</a>':link(n-1,true)}${n<54?link(n+1,false):`<a href="#shelf">Back to the beginning ${arrow('right')}</a>`}</nav>
  </section>`;
}
function lineation(container,n) {
  if(container.dataset.lined||!container.querySelector('[data-block]'))return;
  container.dataset.lined='true';
  container.classList.add('song');
  const blocks=page(n).blocks;
  for(const node of container.querySelectorAll('[data-block]')){
    const i=blocks.findIndex(b=>b.id===node.dataset.block);
    const gap=blocks[i-1]?.after.length||0;
    if(gap>1)node.style.setProperty('--gap',String(gap-1));
    if(i===blocks.length-1&&plate(n).catchword){
      node.classList.add('catchword');node.setAttribute('aria-description','Catchword for the next plate');
    }
    if(n===52&&blocks[i].kind==='note')node.classList.add('robe');
    if([12,19,22,23,43,51].includes(n)&&node.textContent.startsWith('      '))node.classList.add('turned');
    if(n===40&&i===13)node.classList.add('column-two');
  }
}
export function copy(root){
  if(edition)document.querySelectorAll('.masthead [data-action^="folio-"],.site-footer [data-action^="folio-"]').forEach(button=>button.disabled=false);
  const text=root.querySelector('#reading-text,#context-text');
  if(text&&edition&&text.dataset.book===edition.book.id)lineation(text,Number(text.dataset.section.slice(1)));
  const save=document.querySelector('#selection-save');
  if(save.firstChild.nodeValue)save.firstChild.nodeValue='Keep passage ';
  const head=root.querySelector('.page-head');
  if(head){
    head.querySelector('.eyebrow')?.remove();head.querySelector('h1').textContent='Notes';
    head.querySelector('p').textContent='Passages saved in this browser.';
    const empty=root.querySelector('.empty');if(empty)empty.textContent='Select words in a song and choose “Keep passage.”';
  }
  const button=root.querySelector('.close-dialog');if(button)button.textContent='Close';
  const note=root.querySelector('#note-text');if(note)note.placeholder='';
  if(root.querySelector('#bundle-export-form')){
    root.querySelector('#dialog-title').textContent='Private reading bundle';
    root.querySelector('.dialog-inner>p').textContent='Leave the book checked to include all 54 plates. Your notes and quotations are always included. Keep this unencrypted file private.';
    root.querySelector('form .small:last-of-type:is(p)').textContent='Up to 64 MB. Export drafts and damaged records separately.';
  }
  if(root.querySelector('#bundle-appearance')){
    root.querySelector('#dialog-title').textContent='Review your bundle';
    const intro=root.querySelector('.dialog-inner>p');
    intro.textContent=intro.textContent.replace(/, (.+) and 0 connections\.$/,' and $1.');
    for(const row of root.querySelectorAll('li'))row.textContent=row.textContent.replace(' and 0 connections to add',' to add').replace(' to add; ',' to add. ');
    root.querySelector('p.small').textContent='Your existing notes stay here. Conflicting edits are kept separately. Restoring this file twice won’t duplicate your notes.';
    root.querySelector('li:last-child').textContent='Your current reading place takes priority. If you haven’t started yet, you’ll return to the place saved in the bundle.';
  }
  const form=root.querySelector('#import-form');
  if(form){
    root.querySelector('#dialog-title').textContent='Restore the edition';
    root.querySelector('.dialog-inner>p').textContent='Choose the illustrated edition (.json) you exported from this reader. It contains the songs and plates. Restore a private bundle instead if you also want your notes and place.';
    form.querySelector('#book-file').accept='.json';
    root.querySelectorAll('.preset-note').forEach(el=>el.remove());
    form.querySelector('button').textContent='Restore on this device';
    form.querySelectorAll('label:not([for="book-file"]),#book-title,#book-form').forEach(el=>el.hidden=true);
  }
  if(form)form.querySelector('label').textContent='Illustrated edition · up to 64 MB';
}
export function settings(dialog,migration){
  dialog.querySelector('.dialog-inner>p').textContent='Adjust the type in songs, excerpts and notes.';
  const [,records,device]=dialog.querySelectorAll('.settings-group');
  records.querySelector('h3').textContent='Notes and progress';
  records.querySelector('p').textContent='This smaller backup contains your quotations, notes and reading place. Keep it private. To include the plates, choose the bundle above.';
  records.querySelector('p:last-child').textContent='Restoring a backup adds missing notes and keeps conflicting edits separately. Your reading place and settings here stay as they are.';
  device.querySelector('h3').textContent='Offline reading';
  migration.querySelector('h3').textContent='Other downloads';
  migration.querySelector('p:nth-of-type(2)').textContent='The edition file contains the songs and all 54 plates. It leaves out your notes and your place.';
  const group=dialog.querySelector('.settings-group');
  group.querySelector('h3').textContent='Private reading bundle';
  group.querySelector('p').textContent='Save the songs, all 54 plates, your notes and your reading place in one file. Restore it in the same version of this reader. The file is unencrypted. Keep it private.';
  group.querySelector('.small').textContent='Review the contents before you restore. Export drafts and damaged records separately.';
  group.insertAdjacentHTML('beforeend','<button class="text" data-action="import">Restore an illustrated edition</button>');
}
function contents({openDialog,esc,section}){
  const list=(a,b)=>edition.book.sections.slice(a-1,b).map((s,i)=>`<a href="${url(a+i)}" data-section-start ${section?.id===s.id?'aria-current="location"':''}><span>${number(a+i)}</span>${esc(s.title)}</a>`).join('');
  openDialog('Contents',`<div class="contents"><div class="jump"><button data-action="folio-jump" data-n="2">Innocence</button><button data-action="folio-jump" data-n="28">Experience</button></div>${list(1,1)}<h3 id="part2">Songs of Innocence</h3>${list(2,27)}<h3 id="part28">Songs of Experience</h3>${list(28,54)}</div>`);
}
function sources({openDialog,esc}){
  const names={'www.gutenberg.org':'1901 edition at Project Gutenberg','wellcomecollection.org':'1789 sermon at Wellcome Collection'};
  const name=c=>names[new URL(c.url).hostname]||(c.url.endsWith('/open-access')?'Open Access at The Met':'Copy Y at The Met');
  openDialog('About this edition',`<div class="about">${edition.book.context.map(c=>`<section><h3>${esc(c.label)}</h3><p>${esc(c.text)}</p>${c.url?`<a href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">${esc(name(c))}</a>`:''}</section>`).join('')}<a href="/blake/OFL.txt" target="_blank" rel="noopener">Font license</a></div>`);
}
export function action(target,api){
  const n=+target.dataset.n;
  if(!edition)throw Error('The illustrated book is unavailable. Try reloading or restore a private bundle.');
  const context={...api,full,label,lineation,page,url};
  switch(target.dataset.action){
    case 'folio-contents':return contents(api);
    case 'folio-jump':document.querySelector('#part'+n).scrollIntoView();document.querySelector('#part'+n).nextElementSibling.focus({preventScroll:true});break;
    case 'folio-sources':return sources(api);
    case 'folio-note':return api.openDialog('Plate '+n,`<div class="about"><p>${api.esc(plate(n).note)}</p>${full(n,api.esc)}</div>`);
    case 'folio-zoom':return zoom(n,api.esc);
    case 'folio-readings':return openReading(context);
    case 'folio-letter':return openReading(context,null,true);
    case 'folio-cited':return openReading(context,n);
    default:return studyAction(target,context);
  }
}

export function dismissZoom(){
  document.querySelector('#enlargement')?.close();
  document.querySelector('#consult')?.close();
}
function zoom(n,esc){
  const origin=document.activeElement,dlg=document.createElement('dialog');
  dlg.id='enlargement';dlg.setAttribute('aria-label','Plate '+n);
  dlg.innerHTML=`<div class="zoom-tools">
    <a class="met-record" href="https://www.metmuseum.org/art/collection/search/${plate(n).record}" target="_blank" rel="noopener noreferrer" aria-label="Plate ${n} at The Met, ${plate(n).accession} (opens in a new tab)">Plate ${n} at The Met</a>
    <button aria-label="Zoom out" data-step="-1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16"/></svg></button>
    <button data-scale="fit">Fit</button>
    <button aria-label="Zoom in" data-step="1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M12 4v16"/></svg></button>
    <button data-close>Close</button></div><div class="canvas" tabindex="0">${photo(n,esc,'draggable="false"')}</div>`;
  document.body.append(dlg);dlg.showModal();
  const viewport=dlg.querySelector('.canvas'),img=viewport.querySelector('img');
  const controls=dlg.querySelector('.zoom-tools');
  let magnification=1,drag,initial,previousTap=0;
  const touches=new Map();
  function scale(level,x,y){
    const bounds=viewport.getBoundingClientRect(),old=img.getBoundingClientRect();
    const cx=x??bounds.left+bounds.width/2,cy=y??bounds.top+bounds.height/2;
    const px=(cx-old.left)/old.width,py=(cy-old.top)/old.height;
    magnification=Math.min(8,Math.max(1,level));
    const fit=Math.min(viewport.clientWidth,viewport.clientHeight*plate(n).width/plate(n).height);
    img.style.width=Math.floor(fit*magnification)+'px';
    const next=img.getBoundingClientRect();
    viewport.scrollBy(next.left+next.width*px-cx,next.top+next.height*py-cy);
    dlg.querySelector('[data-step="-1"]').disabled=magnification===1;
    dlg.querySelector('[data-step="1"]').disabled=magnification===8;
  }
  const resize=()=>scale(magnification);
  window.addEventListener('resize',resize);
  controls.onclick=e=>{
    const button=e.target.closest('button');
    if(!button)return;
    if(button.hasAttribute('data-close'))return dlg.close();
    scale(button.dataset.step?magnification*2**(+button.dataset.step):1);
  };
  dlg.onkeydown=e=>{
    e.stopPropagation();
    if(e.key==='+'||e.key==='=')scale(magnification*2);
    if(e.key==='-')scale(magnification/2);
    if(e.key==='0')scale(1);
  };
  dlg.onclick=e=>{if(e.target===dlg)dlg.close();};
  const span=()=>{
    const [a,b]=touches.values();
    return {length:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),x:(a.x+b.x)/2,y:(a.y+b.y)/2};
  };
  viewport.onpointerdown=e=>{
    viewport.setPointerCapture(e.pointerId);
    touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
    drag={x:e.clientX,y:e.clientY,moved:touches.size>1};
    if(touches.size===2)initial={...span(),scale:magnification};
  };
  viewport.onpointermove=e=>{
    const point=touches.get(e.pointerId);if(!point)return;
    if(Math.hypot(drag.x-e.clientX,drag.y-e.clientY)>5)drag.moved=true;
    touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(touches.size===2){
      const current=span();
      scale(initial.scale*current.length/initial.length,current.x,current.y);
    }else if(drag.moved)viewport.scrollBy(point.x-e.clientX,point.y-e.clientY);
  };
  viewport.onpointerup=e=>{
    touches.delete(e.pointerId);
    if(drag&&!drag.moved&&performance.now()-previousTap<350){
      scale(magnification===1?2.75:1,e.clientX,e.clientY);previousTap=0;
    }else previousTap=drag?.moved?0:performance.now();
  };
  viewport.onpointercancel=e=>touches.delete(e.pointerId);
  dlg.onclose=()=>{window.removeEventListener('resize',resize);dlg.remove();origin?.focus({preventScroll:true});};
  scale(1);viewport.focus({preventScroll:true});
}

const masthead=document.querySelector('.masthead');
new ResizeObserver(()=>document.documentElement.style.setProperty('--header-height',masthead.offsetHeight+'px')).observe(masthead);
