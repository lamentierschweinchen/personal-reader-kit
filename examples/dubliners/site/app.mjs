import {newState,validateBook,anchorStatus,passagesOverlap,extendPassage,excerptSection} from './core.mjs';
import {renderText,renderPassage,readSelection} from './text.mjs';
import {loadState,loadBooks,rawState,rawBooks,recoveryArchives,updateState,librarySnapshot,restoreBundle} from './db.mjs';
import {createBundle,validateBundle,planBundleRestore,snapshotToken,BUNDLE_LIMIT} from './bundle.mjs';
import {mergeLibrary} from './library.mjs';
import {BOOK_ID,esc,readLink,license,noteForm,contentsData,entrance,storyPage,styleSource,notesPage,about,settings} from './views.mjs';

const $ = selector => document.querySelector(selector);
const mount = '/dubliners/';
const main=$('#main'),dialog=$('#dialog'),saveButton=$('#save-passage');
const frames=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
let state=newState(),book,supplied,entries=[],library=[],view='loading',section=null,ready=false;
let scrollTimer,routeQueue=Promise.resolve(),selection=null,touch=null,editing=null,overlap=null;
let dialogOrigin=null,restorePlan=null,noticeOffered=false;
const notify=text=>{$('#status').textContent=text;};
function warn(text) {$('#warning').textContent=text;$('#warning').hidden=false;}
function fail(error) {
  let message=error.message || 'This action could not be saved.';
  if(error.name==='QuotaExceededError')message=editing ? 'Browser storage is full. Your draft is still here. Export it before closing.' : 'Browser storage is full. Export your reading bundle from Settings.';
  if(dialog.open){$('#dialog-error').textContent=message;$('#dialog-error').scrollIntoView({block:'nearest'});}
  else warn(message);
}
const bookNotes=()=>state.notes.filter(n=>n.bookId===BOOK_ID);
const saved=()=>state.positions[BOOK_ID]?.revision===book?.source.sha256 ? state.positions[BOOK_ID] : null;
const quiet=()=>view==='read' && state.prefs.focus;
function applyPrefs() {
  const p=state.prefs,root=document.documentElement;
  root.dataset.theme=p.theme;root.style.setProperty('--size',p.size+'px');root.style.setProperty('--leading',String(p.leading));
  root.style.setProperty('--measure',p.measure==='wide'?'44rem':'36rem');
  document.body.classList.toggle('focus',quiet());$('#quiet-exit').hidden=!quiet();$('#quiet').hidden=view!=='read';
}
function edge() {return (quiet()?$('#quiet-exit'):$('.masthead')).getBoundingClientRect().bottom+12;}
function position() {
  if(!ready || view!=='read' || !section || !book)return null;
  const nodes=main.querySelectorAll('#reading-text [data-block]'),y=edge();
  const node=[...nodes].find(el=>el.getBoundingClientRect().bottom>y)||nodes[nodes.length-1];
  if(!node)return null;
  const box=node.getBoundingClientRect();
  return {sectionId:section.id,blockId:scrollY<5?null:node.dataset.block,ratio:scrollY<5?0:Math.max(0,Math.min(1,(y-box.top)/Math.max(1,box.height))),revision:book.source.sha256};
}
async function storePosition(pos) {
  clearTimeout(scrollTimer);
  if(!pos)return;
  try {state=await updateState(s=>{s.positions[BOOK_ID]=pos;s.lastBook=BOOK_ID;return s;});}
  catch {warn('Your reading place could not be saved. Keep this tab open and export your records from Settings.');}
}
async function restore(pos) {
  ready=false;
  await document.fonts.ready;await frames();
  const match=pos?.sectionId===section?.id && pos?.revision===book?.source.sha256 && pos.blockId;
  const anchor=match && main.querySelector('[data-block="'+CSS.escape(pos.blockId)+'"]');
  if(anchor){
    for(let i=0;i<2;i++){const b=anchor.getBoundingClientRect();scrollTo(0,Math.max(0,scrollY+b.top+pos.ratio*b.height-edge()));}
  }else scrollTo(0,0);
  ready=true;
  $('#reading-text')?.setAttribute('data-position-ready','true');
}
function firstNotice(atBeginning) {
  const aside=main.querySelector('.ebook-notice');
  if(!atBeginning || !aside || quiet() || noticeOffered || !book)return;
  const key='newreading:dubliners:notice:'+book.source.sha256;
  try {if(localStorage.getItem(key)==='shown')return;}catch{}
  const item=book.context.find(c=>c.label==='Ebook notice');if(!item)return;
  aside.querySelector('p').textContent=item.text;aside.hidden=false;noticeOffered=true;
  try {localStorage.setItem(key,'shown');}catch{}
}
function quoteIn(el,n) {
  if(anchorStatus(n,book).valid){renderPassage(el,n,book);styleSource(el,excerptSection(n,book));}
  else el.textContent=n.quote;
}
function paintText() {
  const article=$('#reading-text');
  renderText(article,section,bookNotes().filter(n=>n.sectionId===section.id && anchorStatus(n,book).valid));
  styleSource(article,section);
}
function paintNotes() {
  const notes=bookNotes().sort((a,b)=>b.updated-a.updated);
  main.innerHTML=notesPage(notes,book,entries,saved(),anchorStatus);
  for(const el of main.querySelectorAll('[data-quote]'))quoteIn(el,notes.find(n=>n.id===el.dataset.quote));
}
function clearSelection() {selection=null;touch=null;saveButton.hidden=true;}
function decodeRoute(hash) {
  if(hash==='#notes')return {view:'notes'};
  const match=entries.find(e=>readLink(e.id)===hash);
  return match?{view:'read',id:match.id}:{view:'contents'};
}
async function display(hash,{start=false,focus=true,historyMode='none'}={}) {
  if(!book)return;
  if(dialog.open && view!=='loading' && !closeDialog())return;
  const leaving=position();ready=false;
  $('#reading-text')?.setAttribute('data-position-ready','false');
  await storePosition(leaving);clearSelection();
  if(historyMode==='push' && location.hash!==hash)history.pushState(null,'',hash);
  if(historyMode==='replace')history.replaceState(null,'',hash);
  const dest=decodeRoute(hash);view=dest.view;section=book.sections.find(s=>s.id===dest.id) || null;
  applyPrefs();
  for(const [selector,name] of [['.contents-link','contents'],['.notes-link','notes']]){
    const el=$(selector);if(view===name)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');
  }
  const recordsLink=$('.notes-link');
  recordsLink.lastChild.textContent=view==='notes'?'Read':'Notes';
  recordsLink.href=view==='notes'?readLink(saved()?.sectionId || entries[0].id):'#notes';
  if(view==='notes') {recordsLink.removeAttribute('aria-current');recordsLink.setAttribute('aria-label','Return to your reading place');}
  else recordsLink.removeAttribute('aria-label');
  if(view==='read') {
    const destination=start?null:saved();
    main.innerHTML=storyPage(section,entries);paintText();firstNotice(!destination?.blockId || destination.sectionId!==section.id);
    document.title=entries.find(e=>e.id===section.id).title+' · Dubliners';
    await restore(destination);
    // Merely opening another story records its beginning, even before scrolling.
    await storePosition(position());
  }else{
    if(view==='notes')paintNotes();else main.innerHTML=entrance(book,entries,saved());
    document.title=view==='notes'?'Notes · Dubliners':'Dubliners · James Joyce';scrollTo(0,0);ready=true;
  }
  if(focus && !dialog.open)main.focus({preventScroll:true});
}
function navigate(hash,options) {
  routeQueue=routeQueue.then(()=>display(hash,options)).catch(fail);
  return routeQueue;
}
function openDialog(title,body) {
  if(!dialog.open)dialogOrigin={opener:document.activeElement,scroll:scrollY,pos:position()};
  $('#dialog-content').innerHTML=`<div class="modal-head"><h2 id="dialog-heading" tabindex="-1">${esc(title)}</h2><button data-action="close">Close</button></div>
    <div class="modal-body">${body}<p id="dialog-error" role="alert"></p></div>`;
  if(!dialog.open)dialog.showModal();dialog.scrollTop=0;
  $('#dialog-heading').focus({preventScroll:true});saveButton.hidden=true;
}
function dirty() {return editing && $('#note-text') && (editing.rangeChanged || $('#note-text').value!==(editing.original?.note || ''));}
function closeDialog(committed=false) {
  if(!dialog.open)return true;
  if(!committed && dirty() && !confirm('Discard this unsaved note? Choose Cancel to keep editing or export the draft.'))return false;
  const origin=dialogOrigin;dialog.close();dialogOrigin=null;editing=null;overlap=null;restorePlan=null;
  if(origin){origin.opener?.isConnected && origin.opener.focus({preventScroll:true});scrollTo(0,origin.scroll);}
  return true;
}
function repaintRecords() {
  if(view==='read'){const y=scrollY;paintText();scrollTo(0,y);}
  if(view==='notes'){const y=scrollY;paintNotes();scrollTo(0,y);}
}
function edit(passage,original=null,rangeChanged=false) {
  editing={passage:structuredClone(passage),original:original&&structuredClone(original),rangeChanged};
  openDialog(original?'Edit note':'Save passage',noteForm(passage));quoteIn($('.dialog-quote'),passage);
}
function choosePassage(passage) {
  if(!passage)return;
  const matches=bookNotes().filter(n=>anchorStatus(n,book).valid && passagesOverlap(n,passage));
  if(!matches.length){edit(passage);return;}
  overlap={passage,matches};
  openDialog('Overlapping passages',`<p>Your selection overlaps a saved highlight.</p><button class="primary" data-action="new-note">Save as a separate passage</button>
    ${matches.map((n,i)=>`<blockquote class="dialog-quote">${esc(n.quote)}</blockquote><div class="dialog-actions"><button data-action="extend" data-index="${i}">Extend this highlight</button><button data-action="edit" data-id="${esc(n.id)}">Edit existing note</button></div>`).join('')}`);
}
async function saveNote() {
  if(!editing)return;
  const {passage,original}=editing;
  if(!original && !anchorStatus(passage,book).valid)throw Error('The source has changed. Export this draft before closing.');
  const n={...passage,id:original?.id || crypto.randomUUID(),updated:Date.now(),note:$('#note-text').value};
  state=await updateState(s=>{
    const old=s.notes.find(note=>note.id===n.id);
    if(original && old?.updated!==original.updated)throw Error('This note changed in another tab. Export your draft before reopening it.');
    n.updated=Math.max(n.updated,(old?.updated||0)+1);s.notes=[...s.notes.filter(note=>note.id!==n.id),n];return s;
  });
  closeDialog(true);repaintRecords();notify('Passage saved on this device.');
}
function contextOf(n) {
  if(!n || !anchorStatus(n,book).valid)return;
  const source=book.sections.find(s=>s.id===n.sectionId),blocks=source.blocks;
  const first=blocks.findIndex(b=>b.id===n.segments[0].blockId),last=blocks.findIndex(b=>b.id===n.segments.at(-1).blockId);
  const excerpt={...source,blocks:blocks.slice(Math.max(0,first-1),last+2)};
  openDialog('Passage in context',`<p class="context-heading">${esc(entries.find(e=>e.id===source.id).title)}</p><article class="reading-surface" id="context-text"></article>`);
  const el=$('#context-text');renderText(el,excerpt,[n]);styleSource(el,excerpt);
  const mark=el.querySelector('mark');
  if(mark)void frames().then(()=>{
    if(dialog.open && mark.isConnected)dialog.scrollTop+=mark.getBoundingClientRect().top-dialog.getBoundingClientRect().top-dialog.clientHeight*.45;
  });
}
function download(value,name) {
  const url=URL.createObjectURL(new Blob([JSON.stringify(value)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),20000);
}
async function reviewBundle(file) {
  if(!file)return;
  if(file.size>BUNDLE_LIMIT)throw Error('This reading bundle exceeds 64 MB.');
  const bundle=await validateBundle(JSON.parse(await file.text())),snapshot=await librarySnapshot();
  const suppliedBooks=supplied?[supplied]:[],plan=planBundleRestore(bundle,snapshot,suppliedBooks);
  restorePlan={bundle,token:snapshotToken(snapshot),suppliedBooks};
  const other=bundle.books.some(b=>b.id!==BOOK_ID)||bundle.state.notes.some(n=>n.bookId!==BOOK_ID);
  const count=(n,noun)=>n+' '+noun+(n===1?'':'s');
  openDialog('Review this bundle',`<p>This file contains ${count(bundle.books.length,'full edition')} and ${count(bundle.state.notes.length,'saved passage')}.</p>
    <p>Restoring adds ${count(plan.addedNotes,'passage')} and fills in missing reading places. You keep your existing places.</p>
    ${other?'<p>This reader displays Dubliners. A subsequent bundle export includes the other records as well.</p>':''}
    ${plan.unresolved?'<p>Some saved quotations have no matching edition. Their original words will be retained.</p>':''}
    ${plan.conflicts.length?'<p>Two editions use the same book ID with different content. Keep both files for recovery.</p>':''}
    <button class="primary" data-action="apply-bundle" ${plan.conflicts.length?'disabled':''}>Restore on this device</button>`);
}
async function offline() {
  try {
    const registration=await navigator.serviceWorker.register(mount+'sw.js',{scope:mount,updateViaCache:'none'});
    const worker=registration.active || registration.waiting || registration.installing;
    if(!worker)throw Error('Offline worker unavailable');
    if(worker.state!=='activated')await new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>finish(false),15000);
      const changed=()=>{
        if(worker.state==='activated')finish(true);
        if(worker.state==='redundant')finish(false);
      };
      function finish(ready){
        clearTimeout(timeout);worker.removeEventListener('statechange',changed);
        if(ready)resolve();else reject(Error('Offline worker unavailable'));
      }
      worker.addEventListener('statechange',changed);changed();
    });
    const result=await new Promise((resolve,reject)=>{
      const channel=new MessageChannel(),timer=setTimeout(()=>{channel.port1.close();reject(Error());},4000);
      channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();resolve(e.data);};
      worker.postMessage('CHECK_OFFLINE',[channel.port2]);
    });
    $('#offline').textContent=result.ready?'Available offline':'Offline copy incomplete';
  }catch{$('#offline').textContent='Offline copy not verified';}
}
async function act(control) {
  const action=control.dataset.action;
  if(action==='close'){closeDialog();return;}
  if(action==='offline'){await offline();return;}
  if(action==='settings'){openDialog('Reading settings',settings(state.prefs));return;}
  if(action==='raw-export'){download({state:await rawState(),books:await rawBooks(),archives:await recoveryArchives()},'dubliners-recovery.json');return;}
  if(!book)return;
  const note=state.notes.find(n=>n.id===control.dataset.id);
  switch(action) {
    case 'about':openDialog('About this edition',about(book));break;
    case 'license':openDialog('Ebook license',license(book));break;
    case 'dismiss':{
      const pos=position();main.querySelector('.ebook-notice').hidden=true;
      if(view==='read')await restore(pos);main.focus({preventScroll:true});break;
    }
    case 'quiet':{
      const pos=position();state=await updateState(s=>{s.prefs.focus=!s.prefs.focus;return s;});applyPrefs();firstNotice(!pos?.blockId);
      await restore(pos);(quiet()?main:$('#quiet')).focus({preventScroll:true});break;
    }
    case 'edit':if(note)edit(note,note);break;
    case 'context':contextOf(note);break;
    case 'new-note':edit(overlap.passage);break;
    case 'extend':{
      const existing=overlap.matches[Number(control.dataset.index)];
      edit({...existing,...extendPassage(existing,overlap.passage,book)},existing,true);break;
    }
    case 'export-draft':{
      const s=newState();s.notes=[{...editing.passage,id:editing.original?.id || crypto.randomUUID(),updated:Date.now(),note:$('#note-text').value}];
      download(await createBundle({books:[book],state:s}),'dubliners-draft.reader-bundle.json');notify('Draft exported in a private reading bundle.');break;
    }
    case 'delete-note':{
      const n=editing?.original;if(!n || !confirm('Remove this passage and its note from this device?'))break;
      state=await updateState(s=>{if(s.notes.find(x=>x.id===n.id)?.updated!==n.updated)throw Error('This note has changed. Reopen it before removing it.');s.notes=s.notes.filter(x=>x.id!==n.id);return s;});
      closeDialog(true);repaintRecords();break;
    }
    case 'export-bundle':{
      await storePosition(dialogOrigin?.pos || position());
      const snapshot=await librarySnapshot();const books=mergeLibrary(supplied?[supplied]:[],snapshot.books).books;
      download(await createBundle({...snapshot,books}),'dubliners.reader-bundle.json');notify('Private reading bundle downloaded.');break;
    }
    case 'apply-bundle':{
      const p=restorePlan;if(!p)return;
      const restored=await restoreBundle(p.bundle,p.token,p.suppliedBooks);state=restored.state;closeDialog(true);
      const y=scrollY;applyPrefs();if(view==='contents'){main.innerHTML=entrance(book,entries,saved());scrollTo(0,y);}else repaintRecords();notify('Bundle restored on this device.');break;
    }
  }
}
document.addEventListener('click',event=>{
  if(event.target.closest('.skip-link')){event.preventDefault();main.focus();return;}
  if(event.target.closest('#save-passage')){
    const passage=touch?.passage || selection;if(!passage)return;clearSelection();getSelection()?.removeAllRanges();choosePassage(passage);return;
  }
  const control=event.target.closest('[data-action]');
  if(control){event.preventDefault();act(control).catch(fail);return;}
  const link=event.target.closest('a[href^="#"]');if(link){event.preventDefault();navigate(link.hash,{start:link.hasAttribute('data-start'),historyMode:'push'});return;}
  const mark=event.target.closest('#reading-text mark[data-note]');
  if(mark && getSelection()?.isCollapsed){const n=bookNotes().find(n=>n.id===mark.dataset.note);if(n)edit(n,n);}
});
document.addEventListener('selectionchange',()=>{
  if(view!=='read'||!ready||dialog.open)return;
  selection=readSelection($('#reading-text'),book,section);saveButton.hidden=!(touch || selection);
});
// Preserve the native touch click even when WebKit collapses the range on tap.
saveButton.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='touch'){e.preventDefault();return;}
  if(e.isPrimary && selection)touch={id:e.pointerId,passage:structuredClone(selection),x:e.clientX,y:e.clientY};
});
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#save-passage'))touch=null;},true);
document.addEventListener('pointermove',e=>{if(touch?.id===e.pointerId && Math.hypot(e.clientX-touch.x,e.clientY-touch.y)>12)clearSelection();},{passive:true});
document.addEventListener('pointercancel',()=>{if(touch)clearSelection();});
dialog.addEventListener('cancel',e=>{e.preventDefault();closeDialog();});
dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)closeDialog();});
document.addEventListener('keydown',e=>{if(e.key==='Escape' && quiet() && !dialog.open){e.preventDefault();act($('#quiet-exit')).catch(fail);}});
document.addEventListener('submit',async e=>{
  e.preventDefault();const form=e.target,submit=form.querySelector('[type="submit"]');if(submit)submit.disabled=true;
  try {
    if(form.id==='note-form')await saveNote();
    if(form.id==='settings-form'){
      const pos=dialogOrigin?.pos,prefs={theme:form.elements.theme.value,size:Number($('#size').value),leading:Number($('#leading').value),measure:$('#measure').value};
      state=await updateState(s=>{s.prefs={...s.prefs,...prefs};return s;});closeDialog(true);applyPrefs();if(view==='read')await restore(pos);
    }
  }catch(error){
    if(submit?.isConnected){submit.disabled=false;submit.focus({preventScroll:true});}
    fail(error);
  }finally{if(submit?.isConnected)submit.disabled=false;}
});
document.addEventListener('input',e=>{if(e.target.id==='size')$('#size-value').textContent=e.target.value+' px';});
document.addEventListener('change',e=>{if(e.target.id==='restore-bundle')reviewBundle(e.target.files[0]).catch(fail);});
window.addEventListener('scroll',()=>{if(!ready||view!=='read'||dialog.open)return;clearTimeout(scrollTimer);scrollTimer=setTimeout(()=>storePosition(position()),180);},{passive:true});
window.addEventListener('hashchange',()=>navigate(location.hash));
window.addEventListener('pagehide',()=>{if(!dialog.open)void storePosition(position());});
window.addEventListener('beforeunload',e=>{if(dirty()){e.preventDefault();e.returnValue='';}});
history.scrollRestoration='manual';
try {state=await loadState();}catch{warn('Saved records could not be opened. Use Settings to export the original recovery data.');}
try {library=(await loadBooks()).books;}catch{warn('Local books could not be opened. Keep your original files and browser records.');}
try {
  const response=await fetch(mount+'library.json');if(!response.ok)throw Error('Edition unavailable');
  const raw=await response.json();
  if(!Array.isArray(raw) || raw.length!==1 || raw[0]?.id!==BOOK_ID)throw Error('Unexpected collection');
  supplied=validateBook(raw[0]);
}catch{warn('Dubliners could not be opened from this address. Check your connection and reload.');}
const merged=mergeLibrary(supplied?[supplied]:[],library);book=merged.books.find(b=>b.id===BOOK_ID);
if(merged.conflicts.length)warn('The supplied edition differs from the saved edition. This browser is using its saved copy. Export your records before reconciling the editions.');
if(book) {
  entries=contentsData(book);
  const initial=location.hash || (saved()?readLink(saved().sectionId):'#contents');
  await display(initial,{focus:false,historyMode:location.hash?'none':'replace'});
}else main.innerHTML='<p class="loading">The book is unavailable.</p>';
void offline();
