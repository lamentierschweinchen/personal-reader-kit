import {validateBook,validateState,newState,fromText,anchorStatus,visibleThrough,mergeBackup,passageAt,passagesOverlap,extendPassage,findOccurrences,sha256,LIMIT} from './core.mjs';
import {loadState,loadBooks,saveBook,updateState,rawState,rawBooks,removeBook,recoverState,recoveryArchives,librarySnapshot,restoreBundle} from './db.mjs';
import {createBundle,validateBundle,planBundleRestore,snapshotToken,canonical,BUNDLE_LIMIT} from './bundle.mjs';
import {renderText,readSelection,renderPassage} from './text.mjs';
import {passageShareData,sharePassage,copyPassage} from './share.mjs';
import {mountPassageCard} from './share-card.mjs';
import {mergeLibrary} from './library.mjs';
import {correspondenceId,madridIds,isCorrespondence,editionTitle,editionStamp,editionCopy,languageName,languageOfMadrid,localePath,pairedSections,letterById,correspondenceShelf,letterHeader,letterEnd,letterContents} from './correspondence.mjs';
import {spanish,setEditionChrome} from './spanish.mjs';
const $ = selector => document.querySelector(selector);
const esc = value => String(value).replace(/[&<>"']/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const amount=(number,label)=>`${number} ${label}${number===1?'':'s'}`;
const cantidad=(number,singular,plural)=>`${number} ${number===1?singular:plural}`;
const arrow = (direction='up-right') => `<svg class="ui-icon ui-icon--${direction}" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><use href="#ui-arrow"></use></svg>`;
const main = $('#main'), dialog = $('#dialog');
let libraryLoading = true, shelfRefreshPending = false;
let correspondenceMode = document.documentElement.dataset.localEdition === 'correspondence';
let state = newState(), books = [], samples = [], editionConflicts = [], route = {view:'shelf'}, activeBook, activeSection;
let locale='es',offlineLabel='Checking offline copy…';
let selection, editing, selectionChoice, editingRangeChanged=false, dialogOrigin, restored = true, requestedPosition, pendingScroll, statusTimer;
let focusControls=false,focusPointer=null,focusTap=null,focusRecallPosition={x:0,y:0};
let experiment = 'walk', stop = 0, echo = 'room', offlineReady = false, storageError = false;
let reflectionDraft = null, reflectionBase = '', facingPair=null, facingId=null, fragments=[], contextPassages=[], recoveryCandidate=null, stateDamaged=false, bundleCandidate=null;
const sampleIds=new Set(['bell','rain']);
const spanishUI = () => correspondenceMode&&locale==='es';
const tt = text => spanishUI() ? spanish(text) : text;
const edited = (es,en) => editionCopy(locale,es,en);
const dirtyNote = () => dialog.open && editing && $('#note-text') && (editingRangeChanged || $('#note-text').value !== (editing.note || ''));
const dirtyReflection = () => reflectionDraft && reflectionDraft.text !== reflectionDraft.base;
const bookById = id => books.find(b => b.id === id);
const otherLocale = () => locale==='en'?'es':'en';
const correspondencePair = () => pairedSections(activeBook,bookById(madridIds[otherLocale()]),activeSection?.id);
function bookForQuotation(passage) {
  const book=bookById(passage.bookId);
  const letter=isCorrespondence(book)&&letterById(passage.sectionId);
  return letter ? {...book,author:letter.writer} : book;
}
const suppliedForRestore=()=>samples.filter(book=>!editionConflicts.some(conflict=>conflict.supplied.id===book.id));
const removable=book=>!samples.some(s=>s.id===book.id)||editionConflicts.some(conflict=>conflict.stored===book);
function conflictNotice() {
  if(!editionConflicts.length)return '';
  const titles=editionConflicts.map(({stored})=>`“${stored.title}”`).join(', ');
  return spanishUI()
    ? `La edición incluida de ${titles} difiere de tu copia. Tu copia y sus notas siguen abiertas. Exporta ambas ediciones en Ajustes antes de reemplazarla.`
    : `The supplied edition differs from your saved copy of ${titles}. You are reading the saved edition. Your notes are unchanged. Export both editions from Settings before reconciling them.`;
}
function mergeAvailable(local) {
  const merged=mergeLibrary(samples,local);books=merged.books;editionConflicts=merged.conflicts;
  let notice=$('#edition-warning');
  if(!notice){notice=document.createElement('div');notice.id='edition-warning';notice.className='warning';notice.setAttribute('role','status');$('#storage-warning').after(notice);}
  notice.textContent=conflictNotice();notice.hidden=!editionConflicts.length;
}
const path = (book,section) => `#read/${encodeURIComponent(book)}/${encodeURIComponent(section)}`;
const returnLink = () => state.lastBook && bookById(state.lastBook) ? `<button class="text" data-action="resume" data-book="${esc(state.lastBook)}">${tt('Return to your book')} ${arrow()}</button>` : '';
function say(message) {clearTimeout(statusTimer);$('#status').textContent = tt(message);statusTimer = setTimeout(() => {$('#status').textContent = '';},5000);}
function showWarning(message,storage=true) {if(storage)storageError=true;$('#storage-warning').hidden=false;$('#storage-warning').textContent=[$('#storage-warning').textContent,tt(message)].filter(Boolean).join(' ');}
function applyPrefs() {
  const p = state.prefs;document.documentElement.dataset.theme = p.theme;
  document.documentElement.style.setProperty('--size',`${p.size}px`);document.documentElement.style.setProperty('--leading',p.leading);
  document.documentElement.style.setProperty('--measure',p.measure === 'wide' ? '44rem' : '34rem');
  const focused=p.focus && route.view === 'read';document.body.classList.toggle('focus',focused);if(!focused)focusControls=false;$('#focus-tools').hidden=!(focused&&focusControls);$('#focus-exit').hidden=!focused;$('#focus-reveal').hidden=!focused||focusControls;$('#focus-reveal').setAttribute('aria-expanded',String(focusControls));main.toggleAttribute('aria-describedby',focused);if(focused)main.setAttribute('aria-describedby','focus-help');
}
async function commit(change) {const next = await updateState(change);state = next;applyPrefs();return next;}
function parseRoute() {
  try {
    const [view='shelf',book,section] = location.hash.slice(1).split('/').map(decodeURIComponent);
    if(correspondenceMode&&view==='companion'){history.replaceState(null,'','#shelf');return {view:'shelf'};}
    return ['shelf','read','companion','passages'].includes(view) ? {view,book,section} : {view:'shelf'};
  }
  catch {return {view:'shelf'};}
}
function setCorrespondenceLanguage() {
  if(!correspondenceMode)return;
  locale=(route.view==='read'?languageOfMadrid(route.book):route.book)==='en'?'en':'es';
  setEditionChrome(locale,localePath('shelf',locale),localePath('passages',locale));
  $('#offline-status').textContent=tt(offlineLabel);
  if(editionConflicts.length&&$('#edition-warning'))$('#edition-warning').textContent=conflictNotice();
}
function readingEdge() {return state.prefs.focus ? 12 : Math.max(0,...[...document.querySelectorAll('.masthead,.reader-tools')].map(node=>node.getBoundingClientRect()).filter(rect=>rect.width>0&&rect.height>0&&rect.top<innerHeight&&rect.bottom>0).map(rect=>Math.min(innerHeight,rect.bottom))) + 20;}
function currentPosition() {
  if (route.view !== 'read' || !activeBook || !activeSection || !restored) return null;
  const nodes = [...main.querySelectorAll('.reading-surface [data-block]')], edge = readingEdge();
  const node = nodes.find(n => n.getBoundingClientRect().bottom > edge) || nodes.at(-1);
  if (!node) return null;
  const rect = node.getBoundingClientRect();
  return {sectionId:activeSection.id,blockId:scrollY < 5 ? null : node.dataset.block,ratio:scrollY < 5 ? 0 : Math.min(1,Math.max(0,(edge-rect.top)/Math.max(1,rect.height))),revision:activeBook.source.sha256};
}
async function savePosition() {
  clearTimeout(pendingScroll);if(dialog.open)return;const pos = currentPosition(), book = activeBook;
  if (!pos || !book) return;
  try {await commit(s => {s.positions[book.id] = pos;s.lastBook = book.id;return s;});}
  catch {if (!storageError) showWarning('Your reading position could not be saved. Keep this tab open; export your passages from Settings.');}
}
async function restorePosition(pos) {
  restored = false;
  $('#reading-text')?.setAttribute('data-position-ready','false');
  if(correspondenceMode)await document.fonts.load('400 1rem Piazzolla').catch(()=>{});
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const el = pos?.revision === activeBook?.source.sha256 && pos.sectionId === activeSection?.id && pos.blockId ? [...main.querySelectorAll('[data-block]')].find(x => x.dataset.block === pos.blockId) : null;
  if (el) {
    const rect = el.getBoundingClientRect();scrollTo(0,Math.max(0,scrollY + rect.top + pos.ratio*rect.height - readingEdge()));
    // Sticky controls may settle at a different height after the first movement.
    const settled=el.getBoundingClientRect();scrollTo(0,Math.max(0,scrollY + settled.top + pos.ratio*settled.height - readingEdge()));
  }
  else scrollTo(0,0);
  restored = true;
  $('#reading-text')?.setAttribute('data-position-ready','true');
}
function progressLabel(book) {
  const pos = state.positions[book.id];
  if (!pos || pos.revision !== book.source.sha256) return tt('Not started');
  const index = book.sections.findIndex(s => s.id === pos.sectionId);
  return `Section ${Math.max(1,index+1)} of ${book.sections.length}`;
}
function bookRows(collection) {
  return collection.map((book,index) => `<article class="book-row"><span class="book-number">${String(index+1).padStart(2,'0')}</span><div><h2><button class="book-title" data-action="resume" data-book="${esc(book.id)}">${esc(book.title)}</button></h2><p class="small">${esc(book.author)}</p></div><div class="book-actions"><button class="text" data-action="resume" data-book="${esc(book.id)}">${tt(state.positions[book.id] ? 'Continue reading' : 'Open the book')} ${arrow()}</button><span class="small">${esc(progressLabel(book))}</span>${removable(book) ? `<button class="small" data-action="remove-book" data-book="${esc(book.id)}">${tt('Remove from device')}</button>` : ''}</div></article>`).join('');
}
function shelf() {
  const quito = bookById(correspondenceId);
  const english = bookById(madridIds.en);
  const edition = bookById(madridIds[locale]) || quito;
  if (correspondenceMode && isCorrespondence(edition)) {
    const others = books.filter(book => !isCorrespondence(book));
    return correspondenceShelf(edition,state.positions[edition.id],locale, {
      path,arrow,hasEnglish:!!english,quito,quitoPosition:state.positions[correspondenceId],
      shelf: () => others.length ? `<section class="shelf other-books"><h2>${edited('Otros libros','Other books')}</h2><div class="shelf-list">${bookRows(others)}</div></section>` : '',
    });
  }
  if(correspondenceMode) {
    return libraryLoading
      ? `<p id="library-loading" class="loading" role="status">${edited('Abriendo las cartas…','Opening the letters…')}</p>`
      : `<section class="page"><h1>${editionTitle(locale)}</h1><p>${edited('No se pudieron abrir las cartas.','The letters could not be opened.')}</p><a class="text-link" href="./">${edited('Volver a cargar','Reload')}</a>${books.length?`<div class="shelf-list">${bookRows(books)}</div>`:''}</section>`;
  }
  return `<section class="shelf"><div class="shelf-intro"><div><p class="eyebrow">A personal reader · yours to make</p><h1>In good<br><em>company.</em></h1></div><div class="intro-note"><p>Read, mark, annotate.<br>Keep a passage.<br>Take your books offline.</p><button class="primary" data-action="import">Bring a book ${arrow()}</button></div></div><div class="shelf-list">${libraryLoading&&!books.length?'<p id="library-loading" class="small" role="status">Loading the library…</p>':''}${bookRows(books)}</div><div class="shelf-bottom"><p>${hasReviewedSamples()?'The two opening works are original sample writing. ':''}Books you add stay in this browser, along with your notes.</p><a class="text-link" href="#companion">${hasReviewedSamples()?'Try three ways of exploring':'Explore your passages'} ${arrow()}</a></div></section>`;
}
function reader() {
  activeBook = bookById(route.book);
  if (!activeBook) {route = {view:'shelf'};return shelf();}
  const saved = state.positions[activeBook.id];
  activeSection = activeBook.sections.find(s => s.id === route.section) || activeBook.sections.find(s => s.id === saved?.sectionId && saved?.revision === activeBook.source.sha256) || activeBook.sections[0];
  const i = activeBook.sections.indexOf(activeSection), previous = activeBook.sections[i-1], next = activeBook.sections[i+1], unlocked = visibleThrough(state,activeBook) >= i;
  const letter = correspondenceMode && isCorrespondence(activeBook) && letterById(activeSection.id,locale);
  const pair=letter&&correspondencePair();
  const alternate=otherLocale();
  const languageTools=pair?`<div class="letter-language-tools"><p class="letter-edition">${editionStamp(activeBook,locale)}</p>
    <nav class="edition-languages edition-languages--reading" aria-label="${edited('Idioma de lectura','Reading language')}">
      <span lang="${locale}" aria-current="true">${languageName(locale)}</span>
      <button data-action="letter-language" data-book="${madridIds[alternate]}" lang="${alternate}">${languageName(alternate)}</button>
      <button class="letter-parallel" data-action="letter-parallel">${edited('En paralelo','Read in parallel')}</button>
    </nav></div>`:'';
  const boundary = `<button class="boundary-button" data-action="boundary">${tt(unlocked ? '✓ Read through here · update companion boundary' : 'I’ve read through here · allow this in Companion')}</button>`;
  const defaultEnd = `<div class="chapter-end">${boundary}<nav class="chapter-links" aria-label="${tt('Sections')}">${previous ? `<a href="${path(activeBook.id,previous.id)}" data-section-start><span class="small">${arrow('left')} ${tt('Previous')}</span><span class="nav-title">${esc(previous.title)}</span></a>` : '<span></span>'}${next ? `<a href="${path(activeBook.id,next.id)}" data-section-start><span class="small">${tt('Next')} ${arrow('right')}</span><span class="nav-title">${esc(next.title)}</span></a>` : `<a href="#shelf"><span class="small">${tt('End of this work')}</span>${tt('Return to your shelf')} ${arrow('right')}</a>`}</nav></div>`;
  return `<section class="reading${letter?' letter-reading':''}">
    <div class="reader-tools">
      <div class="tool-group"><button data-action="contents">${tt('Contents')}</button><button data-action="background">${letter?edited('Fuentes','Sources'):tt('About this work')}</button>${pair?`<button data-action="letter-languages">${edited('Idioma','Language')}</button>`:''}</div>
      <span class="progress-label">${letter ? `${i+1} ${edited('de','of')} 2` : `Section ${i+1} of ${activeBook.sections.length}`}</span>
      <button data-action="focus" aria-describedby="focus-help">${tt('Focus')} ${arrow()}</button>
    </div>
    ${letter ? letterHeader(letter,activeBook,locale,languageTools) : `<header class="reader-heading"><p class="eyebrow">${esc(activeBook.title)} · ${esc(activeBook.author)}</p><h1>${esc(activeSection.title)}</h1></header>`}
    <article id="reading-text" data-book="${esc(activeBook.id)}" data-section="${esc(activeSection.id)}" class="reading-surface" lang="${esc(activeBook.language)}" aria-label="${tt('Book text')}"></article>
    ${letter ? letterEnd(activeBook,activeSection,locale,{path,arrow}) : defaultEnd}
    <p class="reader-hint">${tt('Select words to keep or share a passage. Your reading place is saved in this browser.')}</p>
  </section>`;
}
function passages() {
  return `<section class="page"><header class="page-head">${correspondenceMode ? `<h1>${edited('Pasajes guardados','Saved passages')}</h1>` : '<p class="eyebrow">Your marginalia</p><h1>Words you<br>wanted to keep.</h1>'}<p>${tt('Saved passages and connections, stored in this browser.')}</p>${returnLink()}</header>${state.notes.length ? `<ul class="passage-list">${[...state.notes].sort((a,b)=>b.updated-a.updated).map(n => {
    const b = bookById(n.bookId), valid = anchorStatus(n,b);
    return `<li class="passage"><div class="passage-meta"><p class="eyebrow">${esc(b?.title || tt('A personal book'))}</p><span class="small">${esc(b?.sections.find(s=>s.id===n.sectionId)?.title || n.sectionId)}</span>${isCorrespondence(b)?`<span class="small">${editionStamp(b,languageOfMadrid(b.id)||'es')}</span>`:''}</div><div><blockquote lang="${esc(b?.language||document.documentElement.lang)}">${esc(n.quote)}</blockquote>${n.note ? `<p class="passage-note">${esc(n.note)}</p>` : ''}${!valid.valid ? `<p class="recovery">${esc(tt(valid.reason))}</p>` : ''}<div class="passage-actions">${valid.valid ? `<button class="text" data-action="note-context" data-note="${n.id}">${tt('Read in context')} ${arrow()}</button>` : ''}<button class="text" data-action="edit-note" data-note="${n.id}">${tt('Edit note')}</button></div></div></li>`;
  }).join('')}</ul>` : `<p class="empty">${tt('Select words in a book, then choose “Keep or share passage”.')}</p>`}${state.connections.map(c=>`<section class="saved-connection context-item"><p class="eyebrow">${tt('Your connection')}</p><div class="facing-pages">${c.passages.map(p=>`<div><p class="small">${esc(bookById(p.bookId)?.title||p.bookId)} · ${esc(p.sectionId)}</p>${fragment(p)}</div>`).join('')}</div><p class="passage-note">${esc(c.note)}</p></section>`).join('')}${Object.entries(state.reflections).filter(([k])=>k!=='prototype-choice').map(([key,text]) => `<div class="context-item"><p class="eyebrow">${tt(key === 'facing-pages' ? 'Facing pages · your connection' : 'Preserved reflection')}</p><p class="passage-note">${esc(text)}</p></div>`).join('')}</section>`;
}
const stops = [
  {title:'A threshold',number:'01',prompt:'Listen for a sound whose source you cannot see.',book:'bell',section:'arrival',block:'bell-1',note:'Listen before looking. Then find what made the sound. Which details could you tell by ear?'},
  {title:'A crossing',number:'02',prompt:'Follow one moving thing until it passes the same point twice.',book:'bell',section:'crossing',block:'bell-6',note:'A leaf in an eddy, a swinging branch, a turning wheel: compare its motion with what moves past it.'},
  {title:'A return',number:'03',prompt:'Listen to the same sound from two distances.',book:'bell',section:'return',block:'bell-15',note:'At each distance, listen for the end of the sound as well as its beginning. Does the pause become easier to hear?'}
];
function allowed(bookId,sectionId) {const b = bookById(bookId);const index=b?.sections.findIndex(s=>s.id===sectionId);return b && index>=0 && index<=visibleThrough(state,b);}
function passageButton(book,section,block,label='Open the passage',passage=null) {const ref=passage&&allowed(book,section)?contextPassages.push(passage)-1:null;return allowed(book,section) ? `<button class="text" data-action="context" data-context-passage="${ref??''}" data-book="${book}" data-section="${section}" data-block="${block}">${esc(label)} ${arrow()}</button>` : '<p class="small">Passage hidden until you allow this section in Companion.</p>';}
function walk() {
  const s = stops[stop];
  return `<div class="experiment"><p class="eyebrow">01 / Reading with your feet</p><h2>A listening walk.</h2><p class="experiment-lead">Three invitations from a fictional town. Try them anywhere, or stay in your chair.</p><div class="walk-stage"><div class="walk-stops" role="group" aria-label="Listening stops">${stops.map((x,i)=>`<button data-action="stop" data-stop="${i}" aria-pressed="${i===stop}"><span>${x.number}</span>${x.title}</button>`).join('')}</div><div><p class="walk-prompt">${s.prompt}</p><p class="experiment-lead">${s.note}</p>${passageButton(s.book,s.section,s.block)}</div></div><p class="sample-notice">Fictional setting; no mapped route.</p></div>`;
}
function fragment(passage,hit) {
  const book=bookById(passage.bookId),valid=anchorStatus(passage,book);
  if(!valid.valid)return `<blockquote>${esc(passage.quote)}</blockquote><p class="recovery">${esc(tt(valid.reason))}</p>`;
  const index=fragments.push({passage,book,hit})-1;
  return `<blockquote class="reading-surface fragment-surface" data-fragment="${index}" lang="${esc(book.language)}"></blockquote>`;
}
function echoes() {
  const {hits,count}=findOccurrences(books,state,echo);
  return `<div class="experiment"><p class="eyebrow">02 / A word changes rooms</p><h2>An echo index.</h2><form id="echo-form" class="echo-search"><label for="echo-term">Text to follow through your permitted sections</label><div><input id="echo-term" name="term" value="${esc(echo)}" maxlength="100" required><button type="submit" class="secondary">Find occurrences</button></div></form><p class="small">Exact spelling and capitalization; matches may occur within longer words. ${count} found${count>hits.length?`; showing the first ${hits.length}. Narrow the text to see others`:''}.</p>${hits.length?`<ol class="echo-list">${hits.map((h,i)=>{const p=h.passage,b=bookById(p.bookId),section=b.sections.find(s=>s.id===p.sectionId);return `<li><div><span class="eyebrow">${esc(b.title)}</span><span class="small">${esc(section.title)} · occurrence ${i+1}</span></div><div>${fragment(p,h)}${passageButton(b.id,section.id,p.segments[0].blockId,'Read around this occurrence',passageAt(b,section,section.blocks.find(x=>x.id===p.segments[0].blockId),h.offset,h.offset+echo.length))}</div></li>`;}).join('')}</ol>`:'<p class="empty">No matches in the sections you have allowed. Try different text or review your boundary.</p>'}</div>`;
}
function defaultPair() {
  if(!hasReviewedSamples())return [null,null];
  return [{book:'bell',section:'crossing',block:'bell-8'},{book:'rain',section:'table',block:'rain-4'}].map(p=>{const b=bookById(p.book),s=b?.sections.find(s=>s.id===p.section),block=s?.blocks.find(b=>b.id===p.block);return block?passageAt(b,s,block):null;});
}
const pairKey=pair=>JSON.stringify(pair);
function facingChoices() {
  return [...defaultPair().filter(Boolean),...state.notes.map(({bookId,sectionId,revision,quote,segments})=>({bookId,sectionId,revision,quote,segments}))].filter(p=>allowed(p.bookId,p.sectionId)&&anchorStatus(p,bookById(p.bookId)).valid).filter((p,i,a)=>a.findIndex(other=>pairKey(other)===pairKey(p))===i);
}
function facing() {
  if(!facingPair||facingPair.every(p=>!p))facingPair=defaultPair();
  const existing=state.connections.find(c=>pairKey(c.passages)===pairKey(facingPair));
  if(!reflectionDraft){reflectionBase=existing?.note||'';facingId=existing?.id||null;}
  const choices=facingChoices(),ready=facingPair.every(p=>p&&allowed(p.bookId,p.sectionId)&&anchorStatus(p,bookById(p.bookId)).valid);
  return `<div class="experiment"><p class="eyebrow">03 / Two passages, a space between</p><h2>Facing pages.</h2><p class="small">${hasReviewedSamples()?'Choose from your kept passages, or try the sample pair.':'Choose two kept passages to read together.'}</p><div class="facing-pages">${facingPair.map((p,i)=>{const b=p&&bookById(p.bookId);return `<div><label for="facing-${i}">${i===0?'Left':'Right'} passage</label><select id="facing-${i}" data-facing="${i}"><option value="">${b?esc(b.title):'Choose a kept passage'}</option>${choices.map((choice,j)=>`<option value="${j}" ${pairKey(choice)===pairKey(p)?'selected':''}>${esc(bookById(choice.bookId).title)} · ${esc(choice.quote.slice(0,70))}</option>`).join('')}</select>${p&&allowed(p.bookId,p.sectionId)?fragment(p):'<p class="empty">Allow this section, or choose a kept passage you have allowed.</p>'}${p?passageButton(p.bookId,p.sectionId,p.segments[0].blockId,'Read around it',p):''}</div>`;}).join('')}</div><div class="reflection"><label for="reflection">Your connection · or a reason to leave them apart</label><textarea id="reflection" maxlength="50000" aria-describedby="reflection-status" placeholder="What do you notice?">${esc(reflectionDraft?.text??reflectionBase)}</textarea><p id="reflection-status" class="small" role="status">${dirtyReflection()?'Unsaved draft · kept in this tab while you explore.':'Find saved connections in Passages.'}</p><button class="text" data-action="save-reflection" ${ready?'':'disabled'}>Keep this connection ${arrow()}</button> <button class="text" data-action="export-reflection">Export connection draft</button></div></div>`;
}
function companion() {
  const sampleWalk=hasReviewedSample('bell'),selected=currentExperiment();
  return `<section class="page${selected==='walk'?'':' companion-compact'}"><header class="page-head companion-heading"><p class="eyebrow">An optional companion</p><h1>${selected==='walk'?'A little further.':'Companion'}</h1><p>${sampleWalk?'A fictional listening walk, an index across your books, and a place to compare passages.':'Follow a word across your books, or compare passages you have kept.'}</p></header><div class="companion-top"><p class="small">Unread passages stay hidden. Set a boundary explicitly; opening an experiment never advances your reading place.</p><button class="secondary" data-action="boundaries">Choose what I’ve read</button></div>${returnLink()}<div class="experiment-tabs" role="group" aria-label="Experience prototypes">${sampleWalk?`<button data-action="experiment" data-experiment="walk" aria-pressed="${selected==='walk'}">01 &nbsp; A listening walk</button>`:''}<button data-action="experiment" data-experiment="echo" aria-pressed="${selected==='echo'}">02 &nbsp; An echo index</button><button data-action="experiment" data-experiment="facing" aria-pressed="${selected==='facing'}">03 &nbsp; Facing pages</button></div>${selected==='walk' ? walk() : selected==='echo' ? echoes() : facing()}<div class="prototype-choice"><p>Save a preference to discuss with your agent.</p><button class="secondary" data-action="choose-prototype">${state.reflections['prototype-choice']===selected ? '✓ Your preferred direction' : 'Keep this direction'}</button></div></section>`;
}
async function render({keepScroll=false}={}) {
  if(route.view==='shelf')shelfRefreshPending=false;
  const y = scrollY;hideFocusControls();fragments=[];contextPassages=[];selection = null;$('#selection-save').hidden = true;
  setCorrespondenceLanguage();
  main.innerHTML = route.view === 'read' ? reader() : route.view === 'passages' ? passages() : route.view === 'companion' ? companion() : shelf();
  document.querySelectorAll('[data-nav]').forEach(a => a.toggleAttribute('aria-current',false));
  document.querySelector(`[data-nav="${route.view==='read'?'shelf':route.view}"]`)?.setAttribute('aria-current','page');
  applyPrefs();
  const letter=correspondenceMode&&isCorrespondence(activeBook)&&letterById(activeSection?.id,locale);
  const readingTitle=correspondenceMode?editionTitle(locale):'Reading';
  document.title=route.view==='read'&&activeBook
    ? `${letter?.title||activeSection.title} · ${readingTitle}`
    : correspondenceMode
      ? route.view==='passages'?`${edited('Pasajes guardados','Saved passages')} · ${readingTitle}`:readingTitle
      : 'Reading · in good company';
  if (route.view === 'read') {
    const valid = state.notes.filter(n => n.sectionId === activeSection.id && anchorStatus(n,activeBook).valid);
    renderText($('#reading-text'),activeSection,valid);
    if (!keepScroll) {const pos = requestedPosition === null ? null : requestedPosition || state.positions[activeBook.id];requestedPosition = undefined;await restorePosition(pos);}
    $('#reading-text').dataset.positionReady='true';
  }
  for(const node of main.querySelectorAll('[data-fragment]')){const f=fragments[Number(node.dataset.fragment)];renderPassage(node,f.passage,f.book,f.hit);}
  if (keepScroll) scrollTo(0,y);else if(route.view!=='read') scrollTo(0,0);
}
let disposePassageCard=()=>{};
function dialogReadingLayout() {
  const text=route.view==='read'&&$('#reading-text');
  if(!text)return null;
  const rect=text.getBoundingClientRect();return [rect.width,rect.height,readingEdge()].join(':');
}
// A modal keeps a transient source character, without changing saved progress records.
function sourceCharacterRect(block,offset) {
  const walker=document.createTreeWalker(block,NodeFilter.SHOW_TEXT);let node,left=offset;
  while((node=walker.nextNode())){
    if(left<node.length){const range=document.createRange();range.setStart(node,left);range.setEnd(node,left+1);return range.getBoundingClientRect();}
    left-=node.length;
  }
  return null;
}
function dialogTextAnchor(position) {
  if(!position?.blockId)return null;
  const block=[...main.querySelectorAll('#reading-text [data-block]')].find(node=>node.dataset.block===position.blockId);
  const source=activeSection?.blocks.find(item=>item.id===position.blockId);
  if(!block||!source||block.textContent!==source.text)return null;
  const offsets=[];for(let i=0;i<source.text.length;i++)if(!/\s/u.test(source.text[i]))offsets.push(i);
  if(!offsets.length)return null;
  const edge=readingEdge();let lo=0,hi=offsets.length-1;
  while(lo<hi){const mid=Math.floor((lo+hi)/2),rect=sourceCharacterRect(block,offsets[mid]);if(rect&&rect.top>=edge)hi=mid;else lo=mid+1;}
  const offset=offsets[lo],rect=sourceCharacterRect(block,offset);
  if(!rect||rect.bottom<=edge||rect.top>=innerHeight)return null;
  return {blockId:position.blockId,offset,character:source.text[offset],inset:Math.max(0,rect.top-edge)};
}
function restoreDialogTextAnchor(origin) {
  const anchor=origin.textAnchor;if(!anchor)return false;
  const block=[...main.querySelectorAll('#reading-text [data-block]')].find(node=>node.dataset.block===anchor.blockId);
  const source=activeSection?.blocks.find(item=>item.id===anchor.blockId);
  if(!block||!source||block.textContent!==source.text||source.text[anchor.offset]!==anchor.character)return false;
  for(let pass=0;pass<2;pass++){
    const rect=sourceCharacterRect(block,anchor.offset);if(!rect)return false;
    const edge=readingEdge(),inset=Math.min(anchor.inset,Math.max(0,innerHeight-edge-rect.height));
    scrollTo(0,Math.max(0,scrollY+rect.top-edge-inset));
  }
  return true;
}
function restoreDialogScroll(origin) {
  if(location.hash!==origin.hash)return;
  const pos=origin.position;
  if(pos&&(route.view!=='read'||origin.bookId!==activeBook?.id||pos.revision!==activeBook?.source.sha256||pos.sectionId!==activeSection?.id))return;
  if(pos?.blockId&&origin.layout!==dialogReadingLayout()){
    if(restoreDialogTextAnchor(origin))return;
    const el=[...main.querySelectorAll('#reading-text [data-block]')].find(node=>node.dataset.block===pos.blockId);
    if(!el)return;
    // Reflow changes pixels; keep the existing source block and ratio instead.
    for(let pass=0;pass<2;pass++){
      const rect=el.getBoundingClientRect();scrollTo(0,Math.max(0,scrollY+rect.top+pos.ratio*rect.height-readingEdge()));
    }
  }else scrollTo(0,origin.scroll);
}
const dialogPosition=()=>dialogOrigin?.hash===location.hash&&dialogOrigin.position?dialogOrigin.position:currentPosition();
function focusOpener(target) {
  if(!dialog.open)target.focus({preventScroll:true});
}
function jumpWithinDialog(target) {
  const edge=$('.dialog-header').getBoundingClientRect().bottom;
  dialog.scrollTop+=target.getBoundingClientRect().top-edge-12;
  target.tabIndex=-1;
  target.focus({preventScroll:true});
}
function openDialog(title,html) {
  disposePassageCard();disposePassageCard=()=>{};
  if (!dialog.open) {void savePosition();dialogOrigin = {element:document.activeElement,scroll:scrollY,hash:location.hash,bookId:activeBook?.id,position:currentPosition(),textAnchor:dialogTextAnchor(currentPosition()),layout:dialogReadingLayout()};}
  $('#dialog-content').innerHTML = `<div class="dialog-inner"><header class="dialog-header"><h2 id="dialog-title">${esc(tt(title))}</h2><button class="close-dialog" data-action="close">${tt('Close ×')}</button></header>${html}<p id="dialog-error" class="dialog-error" role="alert"></p></div>`;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop=0;
  $('#selection-save').hidden = true;
}
function finishDialog() {
  disposePassageCard();disposePassageCard=()=>{};
  const origin=dialogOrigin;dialogOrigin=null;
  const refreshShelf=shelfRefreshPending&&route.view==='shelf';
  if(refreshShelf){shelfRefreshPending=false;void render({keepScroll:true});}
  const action=origin?.element?.dataset.action;
  const focusTarget=origin?.element?.isConnected?origin.element:refreshShelf&&action?main.querySelector(`[data-action="${CSS.escape(action)}"]`):null;
  focusTarget?.focus({preventScroll:true});
  if(origin)restoreDialogScroll(origin);
  editing=null;selection=null;selectionChoice=null;editingRangeChanged=false;bundleCandidate=null;
}
function closeDialog(saved=false) {
  if (!saved && dirtyNote() && !confirm(tt('Discard this unsaved note? Choose Cancel to keep editing or export the draft.'))) return false;
  dialog.close();getSelection()?.removeAllRanges();finishDialog();return true;
}
dialog.addEventListener('cancel',event=>{event.preventDefault();closeDialog();});
// Dismiss only a completed gesture that began on an already-open backdrop.
function enableBackdropDismissal(){
  let press=null,released=null;const pointers=new Set();
  const reset=()=>{press=null;released=null;};
  const outside=(modal,event)=>{const r=modal.getBoundingClientRect();return r.width>0&&r.height>0&&(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom);};
  const eligible=(modal,event)=>modal.open&&modal.matches(':modal')&&document.elementFromPoint(event.clientX,event.clientY)?.closest('dialog')===modal&&outside(modal,event);
  document.addEventListener('pointerdown',event=>{
    reset();pointers.add(event.pointerId);const modal=event.target instanceof Element?event.target.closest('dialog'):null;
    if(pointers.size===1&&event.isPrimary&&event.button===0&&modal instanceof HTMLDialogElement&&eligible(modal,event))press={modal,id:event.pointerId,type:event.pointerType,x:event.clientX,y:event.clientY};
  },true);
  document.addEventListener('pointermove',event=>{if(press&&event.pointerId===press.id&&(Math.hypot(event.clientX-press.x,event.clientY-press.y)>8||!eligible(press.modal,event)))reset();},true);
  document.addEventListener('pointerup',event=>{
    const start=press,single=pointers.size===1;reset();pointers.delete(event.pointerId);
    if(start&&single&&start.id===event.pointerId&&event.button===0&&eligible(start.modal,event)&&Math.hypot(event.clientX-start.x,event.clientY-start.y)<=8)released=start;
  },true);
  document.addEventListener('pointercancel',event=>{pointers.delete(event.pointerId);reset();},true);
  document.addEventListener('lostpointercapture',event=>{if(press?.id===event.pointerId)reset();},true);
  for(const type of ['scroll','wheel','contextmenu','keydown','close'])document.addEventListener(type,reset,{capture:true,passive:true});
  window.addEventListener('blur',()=>{pointers.clear();reset();});
  new MutationObserver(records=>{if(records.some(record=>record.target instanceof HTMLDialogElement))reset();}).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
  document.addEventListener('click',event=>{
    const start=released;reset();
    if(!start||event.detail===0||event.button!==0||!start.modal.open||!start.modal.matches(':modal')||event.target.closest?.('dialog')!==start.modal||(event.pointerType===start.type&&event.pointerId!==start.id))return;
    // Touch hit adjustment may move the click inside; physical down/up already proved the backdrop gesture.
    event.preventDefault();event.stopImmediatePropagation();
    // Existing cancel handlers retain draft checks, source anchors and focus return.
    // A dialog without a cancel override retains its native close-event behavior.
    if(start.modal.dispatchEvent(new Event('cancel',{cancelable:true}))&&start.modal.open)start.modal.close();
  },true);
}
enableBackdropDismissal();
dialog.addEventListener('close',()=>{if(!dialog.open&&dialogOrigin)finishDialog();});
function fail(error) {
  const alert=dialog.open && $('#dialog-error');
  if(!alert){say(error.message || 'This action could not be saved.');return;}
  alert.textContent=tt(error.message || 'Could not save on this device. Your draft is still here.');
  const bounds=dialog.getBoundingClientRect(),message=alert.getBoundingClientRect();
  const top=Math.max(bounds.top+dialog.clientTop,dialog.querySelector('.dialog-header')?.getBoundingClientRect().bottom||0)+8;
  const bottom=bounds.top+dialog.clientTop+dialog.clientHeight-8;
  // Scroll only the modal, retaining the draft, keyboard focus and reading place.
  if(message.height>bottom-top || message.top<top)dialog.scrollTop+=message.top-top;
  else if(message.bottom>bottom)dialog.scrollTop+=message.bottom-bottom;
}
function download(value,name,compact=false) {const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,compact?undefined:2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),20000);}
function settings() {
  const p=state.prefs;
  openDialog('Reading settings',`<p class="small">${tt('Type size and spacing apply to books, passage context, quotations, notes and companion readings. Navigation labels stay compact.')}</p><div class="settings-presets"><button data-action="preset" data-preset="paper">${tt('Paper')}</button><button data-action="preset" data-preset="dusk">${tt('Dusk')}</button><button data-action="preset" data-preset="large">${tt('Large print')}</button></div><form id="settings-form"><label for="size">${tt('Type size')} · <output id="size-value">${p.size}</output> px</label><input id="size" name="size" type="range" min="17" max="36" value="${p.size}"><label for="leading">${tt('Line spacing')}</label><input id="leading" name="leading" type="range" min="1.3" max="2.2" step="0.1" value="${p.leading}"><div class="form-row"><div><label for="theme">${tt('Page')}</label><select id="theme" name="theme">${['paper','dusk','ink'].map(t=>`<option value="${t}" ${p.theme===t?'selected':''}>${tt(t[0].toUpperCase()+t.slice(1))}</option>`).join('')}</select></div><div><label for="measure">${tt('Line length')}</label><select id="measure" name="measure"><option value="book" ${p.measure==='book'?'selected':''}>${tt('Book')}</option><option value="wide" ${p.measure==='wide'?'selected':''}>${tt('Wide')}</option></select></div></div><div class="dialog-actions"><button class="primary" type="submit">${tt('Apply to my reader')}</button></div></form><div class="settings-group"><h3>${tt('Take your reading with you.')}</h3><p>${tt('One private file can carry exact editions, saved passages, connections and reading places to another browser or address. It contains full books and notes, without encryption. Keep it somewhere private.')}</p><button class="text" data-action="bundle-export">${tt('Export a private reading bundle')}</button><label for="bundle-file">${tt('Restore a reading bundle')}</label><input id="bundle-file" type="file" accept=".json"><p class="small">${tt('Review what will be added before saving. Unsaved drafts and damaged recovery records are not included; use their separate exports.')}</p></div><div class="settings-group"><h3>${tt('Separate record backups.')}</h3><p>${tt('Export includes quotations and personal notes. Keep the file private. Book files are not included. For another device or site address, also export your exact editions below.')}</p><button class="text" data-action="export">${tt('Export passages & progress')} ${arrow()}</button><label for="restore-file">${tt('Restore a backup')}</label><input id="restore-file" type="file" accept=".json"><p>${tt('Restore adds missing passages and preserves conflicting edits as separate notes. It keeps this device’s progress, appearance and spoiler boundaries.')}</p></div><div class="settings-group"><h3>${tt('On this device.')}</h3><p id="offline-detail">${tt(offlineReady ? 'The application and supplied library have been checked in the offline cache.' : 'The offline application copy is not verified yet. Reconnect and check again.')} ${tt('Imported books and notes use browser storage. Storage can be cleared or evicted; keep your originals and exported notes.')}</p><button class="text" data-action="persist">${tt('Ask browser to retain local storage')}</button><button class="text" data-action="check-offline">${tt('Check offline copy')}</button></div>`);
  const migration=document.createElement('section');migration.className='settings-group';
  migration.innerHTML=`<h3>${tt('Move to another device or address.')}</h3><p>${spanishUI() ? `Tus datos se guardan en <strong>${esc(location.origin)}</strong> en este navegador.` : `Your library belongs to <strong>${esc(location.origin)}</strong> in this browser. A new domain, preview URL or browser starts with a separate library.`}</p><p>${tt('Export a private reading bundle above, restore it at the new address, and verify quotations and reading places before retiring this address. Separate edition and record exports remain available below. Re-converting an EPUB or PDF may produce different anchors. These downloads contain full books; keep them private.')}</p>${books.filter(b=>!sampleIds.has(b.id)).map(b=>`<button class="text" data-action="export-edition" data-book="${esc(b.id)}">${tt('Export exact edition')}: ${esc(b.title)}</button>`).join('')||`<p class="small">${tt('No personal editions on this device yet.')}</p>`}<p class="small">${tt('Future software served at this address can read its local books. Use a host and update process you trust.')}</p><button class="text" data-action="raw-export">${tt('Export original recovery data')}</button>${stateDamaged?`<button class="secondary" data-action="repair">${tt('Repair unreadable state')}</button>`:''}`;
  dialog.querySelector('.dialog-inner').append(migration);
  if(editionConflicts.length){
    const recovery=document.createElement('section');recovery.className='settings-group';recovery.innerHTML=`<h3>${tt('Different editions.')}</h3><p>${esc(conflictNotice())}</p>${editionConflicts.map(({stored,supplied})=>`<button class="text" data-action="export-edition" data-book="${esc(stored.id)}">${tt('Export saved edition')}: ${esc(stored.title)}</button><button class="text" data-action="export-supplied-edition" data-book="${esc(supplied.id)}">${tt('Export supplied edition')}: ${esc(supplied.title)}</button>`).join('')}`;dialog.querySelector('.dialog-inner').append(recovery);
  }
  if(storageError) {
    const explanation=document.createElement('p');explanation.textContent=tt('Raw recovery includes full local books and notes, including damaged records. Keep it private; ask your agent to repair it before restoring.');
    dialog.querySelector('[data-action="raw-export"]')?.before(explanation);
  }
}
function bundleBooks(local) {
  return mergeLibrary(samples,local).books;
}
async function bundleExportDialog() {
  await savePosition();const snapshot=await librarySnapshot(),available=bundleBooks(snapshot.books);
  openDialog('Pack your reading.',`<p>${tt('Choose the exact editions to include.')} <strong>${tt('All saved records are included')}</strong>${tt(', even quotations from unchecked books. This file is private and unencrypted.')}</p>${editionConflicts.length?`<p class="recovery">${tt('This bundle includes your saved editions. Different supplied editions are available as separate downloads in Settings.')}</p>`:''}<form id="bundle-export-form"><fieldset><legend>${tt('Full editions')}</legend>${available.map(b=>`<label class="bundle-choice"><input name="edition" type="checkbox" value="${esc(b.id)}" checked><span>${esc(b.title)}<span class="small"> · ${esc(b.author)}</span></span></label>`).join('')||`<p>${tt('No editions available. You can still export saved records.')}</p>`}</fieldset><p class="small">${tt('Up to 64 MB and 200 editions per file. Unsaved drafts, damaged records and recovery archives use their separate exports. Nothing is uploaded.')}</p><button class="primary" type="submit">${tt('Download private bundle')}</button></form>`);
}
function bundleReviewSpanish(bundle,plan) {
  const books=cantidad(bundle.books.length,'edición','ediciones');
  const notes=cantidad(bundle.state.notes.length,'pasaje','pasajes');
  const connections=cantidad(bundle.state.connections.length,'comparación','comparaciones');
  return `<p>El archivo contiene ${books}, ${notes} y ${connections}.</p>
    <ul><li>Ediciones por añadir · ${plan.additions.length}</li><li>Pasajes por añadir · ${plan.addedNotes}</li><li>Comparaciones por añadir · ${plan.addedConnections}</li></ul>
    ${plan.unresolved||plan.unresolvedConnections?'<p>Hay citas cuya edición no coincide con las disponibles. Podrás recuperarlas en Pasajes.</p>':''}
    ${plan.conflicts.length?`<p class="dialog-error">Ya hay ediciones distintas con los mismos identificadores: ${plan.conflicts.map(b=>esc(b.title)).join(', ')}. Conserva los dos archivos antes de resolver las diferencias.</p>`:''}
    <label class="bundle-choice"><input id="bundle-appearance" type="checkbox"><span>Usar la apariencia y el modo de lectura del archivo</span></label>
    <p class="small">La restauración completa los lugares de lectura que faltan. Las versiones distintas de la misma nota se guardan por separado.</p>
    <button class="primary" data-action="bundle-apply" ${plan.conflicts.length?'disabled':''}>Restaurar en este navegador</button>`;
}
function recoveryDialog() {
  recoveryCandidate=null;
  openDialog('Recover your reading records.',`<p>${tt('Your current saved state is unreadable. Export recovery data first if you have not already. Repair saves the damaged object in a separate recovery archive, keeps all local books, and replaces only the reader state with a validated backup.')}</p><button class="text" data-action="raw-export">${tt('Export original recovery data')}</button><label for="repair-file">${tt('A valid passages & progress backup')}</label><input id="repair-file" type="file" accept=".json"><p id="repair-preview" role="status">${tt('Choose a backup to review before applying it. If you have none, retain the raw export and ask your agent to recover its records into a valid backup.')}</p><button id="repair-apply" class="primary" data-action="repair-apply" disabled>${tt('Archive damaged state and apply backup')}</button>`);
}
function importDialog() {
  openDialog('Bring a book.',`<p>${tt('Choose a UTF-8 text file or a prepared reader JSON file. It stays in this browser.')}</p><p class="preset-note">${tt('Import only material you’re entitled to use. Owning a copy does not give permission to publish it.')}</p><form id="import-form"><label for="book-file">${tt('Book file · up to 8 MB')}</label><input id="book-file" name="file" type="file" accept=".txt,.json" required><label for="book-title">${tt('Title for a text file')}</label><input id="book-title" name="title" maxlength="500" placeholder="${tt('Use the file name')}"><label for="book-form">${tt('Text layout')}</label><select id="book-form" name="kind"><option value="prose">${tt('Prose · keep supplied line breaks')}</option><option value="verse">${tt('Poetry · keep lines, stanzas and indentation')}</option></select><p class="preset-note">${tt('EPUB and PDF need your agent’s conversion first. Ask it to check DRM, source quality, emphasis, notes and poetry layout. Scans need local OCR and review; protected ebooks may not be importable.')}</p><div class="dialog-actions"><button class="primary" type="submit">${tt('Add on this device')} <span aria-hidden="true">＋</span></button></div></form>`);
}
function noteDialog(note,rangeChanged=false) {
  editing = structuredClone(note);editingRangeChanged=rangeChanged;
  const book=bookForQuotation(note),valid=anchorStatus(note,book).valid;
  const sharing=valid?`<section class="passage-sharing" aria-label="${tt('Share the quotation')}"><p class="small">${esc(book.author)} · ${esc(book.title)}<br>${esc(book.sections.find(s=>s.id===note.sectionId).title)}${book.edition?`<br>${esc(book.edition)}`:''}</p><div class="dialog-actions"><button type="button" class="text" data-action="share-passage">${tt('Share passage')}</button><button type="button" class="text" data-action="copy-passage">${tt('Copy passage')}</button></div><p class="small" id="share-status" role="status">${tt('Quotation and source attribution only. Your note stays private.')}</p><div id="share-fallback" hidden><label for="share-text">${tt('Passage with attribution · select to copy')}</label><textarea id="share-text" readonly rows="7" spellcheck="false"></textarea></div></section>`:`<p class="small">${tt('Restore the exact edition to share this passage with attribution. Your saved quotation remains available.')}</p>`;
  openDialog(note.id ? 'Your kept passage.' : 'Keep this passage.',`<blockquote class="dialog-quote">${esc(note.quote)}</blockquote>${sharing}<form id="note-form"><label for="note-text">${tt('Your note · optional')}</label><textarea id="note-text" maxlength="50000" placeholder="${tt('What stays with you?')}">${esc(note.note||'')}</textarea><div class="dialog-actions"><button class="primary" type="submit">${tt('Save on this device')}</button>${note.id ? `<button type="button" class="text" data-action="delete-note">${tt('Remove passage')}</button>` : ''}<button type="button" class="text" data-action="export-draft">${tt('Export draft')}</button></div></form>`);
  if(valid)disposePassageCard=mountPassageCard(dialog.querySelector('.passage-sharing'),note,book,{translate:tt});
  $('#dialog-title').tabIndex=-1;$('#dialog-title').focus({preventScroll:true});
}
async function sendPassage(action) {
  const data=passageShareData(editing,bookForQuotation(editing)),status=$('#share-status'),fallback=$('#share-fallback'),field=$('#share-text');
  const controls=[...dialog.querySelectorAll('[data-action="share-passage"],[data-action="copy-passage"]')];
  controls.forEach(button=>button.disabled=true);
  try {
    const result=action==='share-passage'?await sharePassage(data):await copyPassage(data);
    if(!status.isConnected)return;
    fallback.hidden=true;
    if(action==='share-passage') {
      status.textContent=tt(result==='opened'?'Share menu opened. Delivery depends on the app you choose.':result==='cancelled'?'Share dismissed. Your passage and note are unchanged.':'Sharing is unavailable here. Use Copy passage, or select the text below.');
      if(result!=='unavailable')return;
    }else {
      status.textContent=tt(result?'Passage and attribution copied. Your note was not included.':'Automatic copy is unavailable. Select and copy the text below.');
      if(result)return;
    }
    fallback.hidden=false;field.value=data.text;field.focus();field.select();
  }finally{controls.forEach(button=>{if(button.isConnected)button.disabled=false;});}
}
function beginSelection(passage) {
  const matches=state.notes.filter(n=>anchorStatus(n,activeBook).valid&&passagesOverlap(n,passage));
  if(!matches.length){noteDialog(passage);return;}
  selectionChoice={passage:structuredClone(passage),notes:structuredClone(matches)};
  openDialog('Keep your selection.',`<p>${spanishUI() ? 'Tu selección se cruza con un pasaje guardado. Elige cómo guardarla.' : `Your selected words overlap ${matches.length===1?'a kept passage':'kept passages'}. Choose how to keep them.`}</p><blockquote class="dialog-quote">${esc(passage.quote)}</blockquote><button class="primary" data-action="selection-new">${tt('Keep as a new passage')}</button>${matches.map((n,i)=>`<section class="context-item"><p class="eyebrow">${tt('Existing passage')} ${i+1}</p><blockquote class="dialog-quote">${esc(n.quote)}</blockquote>${n.note?`<p class="passage-note">${esc(n.note)}</p>`:''}<div class="dialog-actions"><button class="text" data-action="selection-extend" data-choice="${i}">${tt('Extend this passage')}</button><button class="text" data-action="selection-edit" data-choice="${i}">${tt('Edit existing note')}</button></div></section>`).join('')}<p class="small">${tt('Extending keeps the existing note and all words in either range. Nothing changes until you save.')}</p>`);
}
async function context(bookId,sectionId,blockId,note) {
  const book=bookById(bookId),section=book?.sections.find(s=>s.id===sectionId);if(!section)throw new Error('This passage is no longer available.');
  const letter = correspondenceMode && isCorrespondence(book) && letterById(section.id,locale);
  openDialog(letter?.title || section.title,`<p class="eyebrow">${letter ? letter.dateline+', '+letter.date : esc(book.title)+' · '+tt('passage context')}</p><p class="small">${tt('Your main reading place stays where you left it.')}</p><div class="context-reading"><article id="context-text" data-book="${esc(book.id)}" data-section="${esc(section.id)}" class="reading-surface" lang="${esc(book.language)}" aria-label="${tt('Passage context')}"></article></div>`);
  const container=$('#context-text');renderText(container,section,note?[note]:[]);
  const signatureId=book.id===correspondenceId?'carta-signature':'carta-p09';
  if(letter&&section.id==='carta'&&!blockId&&!note&&section.blocks.some(block=>block.id===signatureId)) {
    const jump=document.createElement('button');
    jump.className='text reference-jump';
    jump.dataset.action='reference-jump';
    jump.dataset.block=signatureId;
    jump.textContent=edited('Ir a la firma','Go to the signature');
    $('.dialog-header').append(jump);
    const title=$('#dialog-title');title.tabIndex=-1;title.focus({preventScroll:true});
  }
  await document.fonts.ready;
  await Promise.allSettled(dialog.getAnimations({subtree:true}).filter(a=>Number.isFinite(a.effect?.getComputedTiming().endTime)).map(a=>a.finished));
  await new Promise(resolve=>requestAnimationFrame(resolve));
  if(!dialog.open||$('#context-text')!==container)return;
  if(!blockId&&!note) {
    dialog.scrollTop=0;
    container.dataset.locationReady='true';
    return;
  }
  const block=[...container.querySelectorAll('[data-block]')].find(x=>x.dataset.block===blockId);
  const marks=note?[...container.querySelectorAll('mark')].filter(x=>x.dataset.note===note.id):[];
  const first=marks[0]||block,last=marks.at(-1)||first;if(!first)return;
  const range=document.createRange();range.setStart(first,0);range.setEnd(last,last.childNodes.length);
  let rectangles=[...range.getClientRects()].filter(r=>r.width&&r.height);if(!rectangles.length)return;
  const fixed=first.closest('.fixed-lines');
  if(fixed&&fixed.scrollWidth>fixed.clientWidth){fixed.scrollLeft+=rectangles[0].left-fixed.getBoundingClientRect().left-12;rectangles=[...range.getClientRects()].filter(r=>r.width&&r.height);}
  const viewport=dialog.getBoundingClientRect(),header=dialog.querySelector('.dialog-header'),headerStyle=getComputedStyle(header);
  const top=Math.max(0,viewport.top+dialog.clientTop,['sticky','fixed'].includes(headerStyle.position)?header.getBoundingClientRect().bottom:0),bottom=Math.min(innerHeight,viewport.bottom-dialog.clientTop);
  const rangeHeight=Math.max(...rectangles.map(r=>r.bottom))-rectangles[0].top,padding=Math.max(0,Math.min(16,(bottom-top-rangeHeight)/2));
  dialog.scrollTop+=rectangles[0].top-top-padding;
  container.dataset.locationReady='true';
}
function boundaries() {
  openDialog('Choose what you’ve read.',`<p class="small">This controls what Companion may show. It does not change where you resume reading. Choose “None yet” to hide this book’s passages from Companion again.</p><form id="boundaries-form">${books.map(b=>`<label for="boundary-${b.id}">${esc(b.title)}</label><select id="boundary-${b.id}" name="${b.id}"><option value="-1">None yet</option>${b.sections.map((s,i)=>`<option value="${i}" ${visibleThrough(state,b)===i?'selected':''}>Through ${esc(s.title)}</option>`).join('')}</select>`).join('')}<div class="dialog-actions"><button class="primary" type="submit">Set my boundaries</button></div></form>`);
}
// Display copy is separate from immutable sample editions so old full-book
// bundles remain byte-compatible. Personal/imported contexts are not rewritten.
const sampleContextCopy={
  bell:{revision:'29cd14b715090846f13c849cccae225fb1e4c0a416ce6b0a2572c4323d9c5dfd',edition:'aa76278f65b35cddd62fcb23ba77f538285a78fe48e097e40c7f6feba7179cba',texts:[
    'An original travel miniature in four movements. Its town and route are fictional.',
    'Created with an AI assistant for this kit. The sample writing is free to reuse under the MIT license.',
    'The map shows the station and harbour but leaves out the doorway and the woman with jars. Compare those omissions with the room’s shifting tree shadow: what can each way of marking a place record?'
  ]},
  rain:{revision:'fe4603287eb45aa5db5f9d8d411e164d2baa2781a2fdc0fb053fd2a90507a235',edition:'01b74ea887bd5d81d1bb864c4e28385a7851eabf526056d72e44d147bc1de16a',texts:[
    'Three original fragments about a window, a table and leaving a room. Created with an AI assistant for this kit; free to reuse under the MIT license.'
  ]}
};
const reviewedSampleCopy=new WeakSet();
const hasReviewedSample=id=>reviewedSampleCopy.has(bookById(id));
const hasReviewedSamples=()=>[...sampleIds].every(hasReviewedSample);
const currentExperiment=()=>experiment==='walk'&&!hasReviewedSample('bell')?'echo':experiment;
async function prepareSampleCopy(){
  for(const book of books){
    const copy=sampleContextCopy[book.id];
    if(!copy||copy.revision!==book.source.sha256)continue;
    try{if(await sha256(new TextEncoder().encode(canonical(book)))===copy.edition)reviewedSampleCopy.add(book);}catch{/* Retain supplied context if verification is unavailable. */}
  }
}
function backgroundText(book,context){
  const copy=sampleContextCopy[book.id];
  return reviewedSampleCopy.has(book)&&copy?.revision===book.source.sha256 ? copy.texts[book.context.indexOf(context)]??context.text : context.text;
}
function background(b=activeBook) {
  if(!b)return;
  const visible=b.context.filter(c=>c.through===null||allowed(b.id,c.through));
  if(correspondenceMode&&isCorrespondence(b)) {
    const quito=bookById(correspondenceId);
    const relatedSources=Object.entries(madridIds).filter(([,id])=>id!==b.id&&isCorrespondence(bookById(id)));
    openDialog(edited('Ediciones y fuentes','Editions and sources'),`<div class="correspondence-sources">
      <p class="letter-overline">${esc(b.edition)}</p>
      ${visible.map(c=>{
        const english=c.label.startsWith('Project Gutenberg License');
        const link=c.url&&new URL(c.url);
        const linkName=english||link?.hostname==='creativecommons.org'?edited('Leer la licencia','Read the license'):
          link?.hostname==='archive.org'||link?.hostname==='www.cervantesvirtual.com'?edited('Consultar el facsímil','View the facsimile'):
          link?.hostname==='forage.com'?edited('Consultar la edición de Forage','View the Forage edition'):
          edited('Consultar la transcripción','View the transcript');
        return `<section class="context-item"><h3${english?' lang="en"':''}>${esc(c.label)}</h3><p class="source-description"${english?' lang="en"':''}>${esc(c.text)}</p>${link?`<a href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">${linkName} ${arrow()}</a>`:''}</section>`;
      }).join('')}
      ${quito&&b!==quito?`<section class="context-item"><h3>${edited('Edición de Quito, 1873','Quito edition, 1873')}</h3>
        <p class="source-description">${edited('Edición española de Juan León Mera. Conserva su propio lugar de lectura y sus pasajes guardados.','Juan León Mera’s Spanish edition. It keeps its own reading place and saved passages.')}</p>
        <button class="text" data-action="resume" data-book="${correspondenceId}">${edited('Abrir la edición de Quito','Open the Quito edition')} ${arrow('right')}</button>
      </section>`:''}
      ${relatedSources.length?`<section class="context-item"><h3>${edited('Fuentes de Madrid en otro idioma','Other Madrid source credits')}</h3>
        ${relatedSources.map(([language,id])=>`<button class="text" data-action="edition-sources" data-book="${id}" lang="${language}">${language==='en'?'English translation':'Transcripción en español'} ${arrow()}</button>`).join('')}
      </section>`:''}
      <section class="context-item"><h3>${edited('Tipografía','Typeface')}</h3><p class="source-description">${edited('Piazzolla, de The Piazzolla Project Authors.','Piazzolla, by The Piazzolla Project Authors.')}</p><a href="./OFL-Piazzolla.txt" target="_blank" rel="noopener noreferrer">SIL Open Font License 1.1 ${arrow()}</a></section>
      <section class="context-item"><h3>${edited('Datos de la edición','Edition record')}</h3><p class="source-description">${esc(b.source.description)}</p><p class="small">${edited('Huella de la fuente','Source fingerprint')} · ${b.source.sha256.slice(0,16)}…</p></section>
    </div>`);
    return;
  }
  openDialog('About this work.',`<p class="eyebrow">${esc(b.title)}</p><p class="small">${esc(b.edition)}</p>${visible.map(c=>`<section class="context-item"><p class="eyebrow">${tt(c.kind==='editorial'?'Editorial interpretation':c.kind==='source'?'Sourced background':'Sample provenance')}</p><h3>${esc(c.label)}</h3><p class="companion-reading">${esc(backgroundText(b,c))}</p>${c.url?`<a href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">${tt('Source')}</a>`:''}</section>`).join('')}<div class="context-item"><p class="eyebrow">${tt('Edition record')}</p><p class="small">${esc(b.source.description)}</p><p class="small">${tt('Edition fingerprint')}: ${b.source.sha256.slice(0,16)}…</p></div>`);
}
async function offline() {
  try {
    if(!navigator.serviceWorker)throw new Error('Unavailable');
    const registration=await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'});
    await navigator.serviceWorker.ready;
    const worker=registration.active;if(!worker)throw new Error('Still saving');
    const result=await new Promise((resolve,reject)=>{const channel=new MessageChannel(),timer=setTimeout(()=>reject(new Error('Offline check timed out.')),4000);channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();resolve(e.data);};worker.postMessage('CHECK_OFFLINE',[channel.port2]);});
    offlineReady=result.ready;offlineLabel=offlineReady?'✓ Available offline':'Offline copy incomplete';
  } catch {offlineReady=false;offlineLabel='Offline copy not verified';}
  $('#offline-status').textContent=tt(offlineLabel);
}
function languageDialog(target) {
  if(!correspondencePair())return;
  focusOpener(target);
  const alternate=otherLocale();
  openDialog(edited('Idioma de lectura','Reading language'),`<div class="letter-language-options">
    <button class="text" data-action="letter-language" data-book="${madridIds[alternate]}">${edited('Cambiar a la traducción en inglés','Switch to the Spanish text')} ${arrow('right')}</button>
    <button class="text" data-action="letter-parallel">${edited('Leer en paralelo','Read in parallel')} ${arrow('right')}</button>
  </div>`);
}
function parallelDialog(target) {
  const pair=correspondencePair();
  if(!pair)return;
  const {section,related}=pair;
  const blockId=target.dataset.block||dialogPosition()?.blockId;
  const index=Math.max(0,section.blocks.findIndex(block=>block.id===blockId));
  const previous=section.blocks[index-1],next=section.blocks[index+1];
  const [es,en]=locale==='es'?[section,related]:[related,section];
  focusOpener(target);
  const title=edited('Lectura en paralelo','Read in parallel');
  openDialog(title,`<div class="parallel-reading">
    <div class="parallel-navigation">
      <button data-action="letter-parallel" data-block="${previous?.id||''}" ${previous?'':'disabled'}>${arrow('left')} ${edited('Anterior','Previous')}</button>
      <p class="small">${index+1} ${edited('de','of')} ${section.blocks.length}</p>
      <button data-action="letter-parallel" data-block="${next?.id||''}" ${next?'':'disabled'}>${edited('Siguiente','Next')} ${arrow('right')}</button>
    </div>
    <div class="parallel-language-jumps" role="group" aria-label="${edited('Ir al texto por idioma','Jump to a language')}">
      <button data-action="parallel-jump" lang="es" aria-controls="parallel-text-es">Español</button>
      <button data-action="parallel-jump" lang="en" aria-controls="parallel-text-en">English</button>
    </div>
    <div class="parallel-columns">
      ${[['es',es],['en',en]].map(([language,column])=>`<section lang="${language}" aria-labelledby="parallel-label-${language}">
        <h3 id="parallel-label-${language}">${languageName(language)}</h3>
        <article class="reading-surface parallel-text" id="parallel-text-${language}"></article>
        <button class="text" data-action="letter-language" data-book="${madridIds[language]}" data-block="${column.blocks[index].id}">
          ${language==='en'?'Continue in English':'Seguir en español'} ${arrow('right')}
        </button>
      </section>`).join('')}
    </div>
  </div>`);
  $('.dialog-header').append($('.parallel-navigation'),$('.parallel-language-jumps'));
  for(const [language,column] of [['es',es],['en',en]])renderText($(`#parallel-text-${language}`),{...column,blocks:[column.blocks[index]]});
  const heading=$('#dialog-title');heading.tabIndex=-1;heading.focus({preventScroll:true});
}
async function openAlignedLetter(target) {
  const pair=correspondencePair();
  const book=bookById(target.dataset.book);
  if(!pair||!book||!languageOfMadrid(book.id))return;
  const blockId=target.dataset.block||dialogPosition()?.blockId;
  const section=book.sections.find(item=>item.id===activeSection.id);
  if(!section)return;
  const block=section.blocks.find(item=>item.id===blockId);
  const position=block?{sectionId:section.id,blockId:block.id,ratio:0,revision:book.source.sha256}:null;
  if(book===activeBook) {
    if(dialog.open&&!closeDialog())return;
    await restorePosition(position);
    main.focus({preventScroll:true});
    await savePosition();
    return;
  }
  requestedPosition=position;
  location.hash=path(book.id,section.id);
}
async function act(target) {
  const action=target.dataset.action;
  switch(action) {
    case 'close':closeDialog();break;
    case 'settings':await savePosition();settings();break;
    case 'import':await savePosition();importDialog();break;
    case 'offline':await savePosition();settings();break;
    case 'background':background();break;
    case 'edition-sources':focusOpener(target);background(bookById(target.dataset.book));break;
    case 'boundaries':boundaries();break;
    case 'resume': {
      const b=bookById(target.dataset.book);if(!b)return;
      await savePosition();const pos=state.positions[b.id], section=b.sections.find(s=>s.id===pos?.sectionId&&pos?.revision===b.source.sha256)||b.sections[0];
      requestedPosition=pos;const hash=path(b.id,section.id);if(location.hash===hash){route=parseRoute();await render();}else location.hash=hash;break;
    }
    case 'focus': {const pos=currentPosition();await commit(s=>{s.prefs.focus=!s.prefs.focus;return s;});hideFocusControls();await restorePosition(pos);if(state.prefs.focus)main.focus({preventScroll:true});else main.querySelector('[data-action="focus"]')?.focus({preventScroll:true});break;}
    case 'focus-reveal':showFocusControls(true);break;
    case 'focus-hide':hideFocusControls(true);break;
    case 'contents':
      if(correspondenceMode)focusOpener(target);
      if(correspondenceMode&&isCorrespondence(activeBook)) {
        openDialog(edited('Índice de las cartas','Contents'),letterContents(activeBook,activeSection,locale,{path,arrow}));
      } else {
        openDialog('Inside this book.',`<ol class="contents-list">${activeBook.sections.map((s,i)=>`<li><a href="${path(activeBook.id,s.id)}" data-section-start ${s.id===activeSection.id?'aria-current="location"':''}><span class="small">Section ${i+1}</span><span class="nav-title">${esc(s.title)}</span></a>${s.title.length>100?`<details><summary>Full section title</summary><p>${esc(s.title)}</p></details>`:''}</li>`).join('')}</ol>`);
      }
      break;
    case 'letter-languages':languageDialog(target);break;
    case 'letter-parallel':parallelDialog(target);break;
    case 'parallel-jump': {
      const heading=dialog.querySelector(`#parallel-label-${CSS.escape(target.lang)}`);
      if(heading)jumpWithinDialog(heading);
      break;
    }
    case 'letter-language':await openAlignedLetter(target);break;
    case 'letter-reference':
      focusOpener(target);
      if(isCorrespondence(activeBook))await context(activeBook.id,'carta');
      break;
    case 'reference-jump': {
      const signature=[...($('#context-text')?.querySelectorAll('[data-block]')||[])].find(block=>block.dataset.block===target.dataset.block);
      if(!signature)break;
      const atSignature=target.dataset.atSignature==='true';
      if(atSignature) {
        dialog.scrollTop=0;
        const title=$('#dialog-title');title.tabIndex=-1;title.focus({preventScroll:true});
      } else jumpWithinDialog(signature);
      target.dataset.atSignature=String(!atSignature);
      target.textContent=atSignature?edited('Ir a la firma','Go to the signature'):edited('Ir al comienzo','Go to the beginning');
      break;
    }
    case 'letter-waypoint': {
      if(!isCorrespondence(activeBook)||activeSection.id!=='respuesta')break;
      const block=[...$('#reading-text').querySelectorAll('[data-block]')].find(node=>node.dataset.block===target.dataset.block);
      if(!block||!closeDialog())break;
      await restorePosition({sectionId:activeSection.id,blockId:block.dataset.block,revision:activeBook.source.sha256,ratio:0});
      block.tabIndex=-1;
      block.focus({preventScroll:true});
      await savePosition();
      break;
    }
    case 'boundary':boundaries();break;
    case 'experiment':experiment=target.dataset.experiment;await render({keepScroll:true});break;
    case 'stop':stop=Number(target.dataset.stop);await render({keepScroll:true});break;
    case 'echo':echo=target.dataset.word;await render({keepScroll:true});break;
    case 'choose-prototype':await commit(s=>{s.reflections['prototype-choice']=currentExperiment();return s;});await render({keepScroll:true});say('Preference kept. Tell your agent what drew you to this direction.');break;
    case 'save-reflection': {
      if(!facingPair.every(p=>p&&allowed(p.bookId,p.sectionId)&&anchorStatus(p,bookById(p.bookId)).valid))throw new Error('Choose two permitted, available passages first. Your draft remains here.');
      const text=$('#reflection').value,base=reflectionDraft?.base??reflectionBase,id=facingId||crypto.randomUUID(),passages=structuredClone(facingPair);
      await commit(s=>{const current=s.connections.find(c=>c.id===facingId)||s.connections.find(c=>pairKey(c.passages)===pairKey(passages));if((current?.note||'')!==base&&(current?.note||'')!==text)throw new Error('This connection changed in another tab. Your draft is still here; export it before reloading the saved version.');const record={id:current?.id||id,passages,note:text,updated:Date.now()};s.connections=[...s.connections.filter(c=>c.id!==record.id),record];facingId=record.id;return s;});
      reflectionDraft=null;reflectionBase=text;$('#reflection-status').textContent='Connection saved on this device.';say('Connection saved on this device.');break;
    }
    case 'export-reflection': {
      const backup=newState(),passages=reflectionDraft?.passages||(facingPair.every(p=>p&&allowed(p.bookId,p.sectionId)&&anchorStatus(p,bookById(p.bookId)).valid)?facingPair:null);
      if(passages)backup.connections=[{id:facingId||crypto.randomUUID(),passages:structuredClone(passages),note:$('#reflection').value,updated:Date.now()}];
      else backup.reflections['facing-pages']=$('#reflection').value; // Export the draft without revealing a locked default pair.
      download(backup,'private-connection.reader-backup.json');break;
    }
    case 'context': {if(!allowed(target.dataset.book,target.dataset.section))throw new Error('Allow this section in Companion first.');const passage=target.dataset.contextPassage===''?null:contextPassages[Number(target.dataset.contextPassage)];if(passage&&!anchorStatus(passage,bookById(passage.bookId)).valid)throw new Error('This source range has changed.');await context(target.dataset.book,target.dataset.section,target.dataset.block,passage?{...passage,id:'context-passage'}:null);break;}
    case 'note-context': {const note=state.notes.find(n=>n.id===target.dataset.note);if(note&&anchorStatus(note,bookById(note.bookId)).valid)await context(note.bookId,note.sectionId,note.segments[0].blockId,note);break;}
    case 'selection-new': {if(selectionChoice)noteDialog(selectionChoice.passage);break;}
    case 'selection-extend': {if(!selectionChoice)break;const old=selectionChoice.notes[Number(target.dataset.choice)];if(old)noteDialog({...old,...extendPassage(old,selectionChoice.passage,bookById(old.bookId))},true);break;}
    case 'selection-edit': {const old=selectionChoice?.notes[Number(target.dataset.choice)];if(old)noteDialog(old);break;}
    case 'edit-note': {const n=state.notes.find(n=>n.id===target.dataset.note);if(n)noteDialog(n);break;}
    case 'share-passage':case 'copy-passage':await sendPassage(action);break;
    case 'delete-note': {
      if(!confirm(tt('Remove this passage and its note from this device?')))return;const snapshot=editing;
      await commit(s=>{const current=s.notes.find(n=>n.id===snapshot.id);if(current&&current.updated!==snapshot.updated)throw new Error('This note changed in another tab. Your draft is still here; export it before reopening the current note.');s.notes=s.notes.filter(n=>n.id!==snapshot.id);return s;});closeDialog(true);await render({keepScroll:true});break;
    }
    case 'export-draft': {const backup=newState();backup.notes=[{...editing,id:editing.id||crypto.randomUUID(),updated:Date.now(),note:$('#note-text').value}];download(backup,'private-draft.reader-backup.json');break;}
    case 'bundle-export':await bundleExportDialog();break;
    case 'bundle-apply': {
      if(!bundleCandidate)throw new Error('Choose a bundle to review first.');
      target.disabled=true;
      try {
        const result=await restoreBundle(bundleCandidate.bundle,bundleCandidate.token,suppliedForRestore(),{appearance:$('#bundle-appearance').checked});
        state=result.state;const local=await loadBooks();mergeAvailable(local.books);await prepareSampleCopy();
        closeDialog(true);await render({keepScroll:true});say('Bundle restored on this device. Check your passages and reading places; choose companion permissions separately.');
      }finally{if(target.isConnected)target.disabled=false;}
      break;
    }
    case 'export':download(await loadState(),'private-passages.reader-backup.json');say('Backup downloaded. It contains private quotations and notes.');break;
    case 'raw-export':download({state:await rawState(),books:await rawBooks(),archives:await recoveryArchives()},'private-raw-recovery.json');say('Raw recovery downloaded. It includes full local books and notes; keep it private.');break;
    case 'export-edition': {const book=bookById(target.dataset.book);if(book&&(!sampleIds.has(book.id)||editionConflicts.some(conflict=>conflict.stored===book)))download(book,`${book.id}.reader.json`);break;}
    case 'export-supplied-edition': {const book=editionConflicts.find(conflict=>conflict.supplied.id===target.dataset.book)?.supplied;if(book)download(book,`${book.id}.supplied.reader.json`);break;}
    case 'repair':recoveryDialog();break;
    case 'repair-apply': {
      if(!recoveryCandidate)throw new Error('Choose a valid backup first.');
      state=await recoverState(recoveryCandidate);stateDamaged=false;recoveryCandidate=null;closeDialog(true);await render();$('#storage-warning').textContent='Reader state repaired. The original damaged state is retained in recovery data; local books were kept.';say('Recovery saved. Reading records are writable again.');break;
    }
    case 'preset': {
      const pos=dialogPosition();await commit(s=>{const presets={paper:{theme:'paper',size:21,leading:1.7,measure:'book'},dusk:{theme:'dusk',size:22,leading:1.8,measure:'book'},large:{theme:'ink',size:29,leading:1.8,measure:'book'}};s.prefs={...s.prefs,...presets[target.dataset.preset]};return s;});settings();if(pos){await restorePosition(pos);if(dialogOrigin){restoreDialogScroll(dialogOrigin);dialogOrigin.scroll=scrollY;dialogOrigin.layout=dialogReadingLayout();}}break;
    }
    case 'persist': {const granted=await navigator.storage?.persist?.();say(granted?'Browser storage retention granted. Keep backups too.':'The browser did not grant retention. Keep original files and backups.');break;}
    case 'check-offline':await offline();$('#offline-detail').textContent=tt(offlineReady?'The application and supplied library are verified in this browser’s offline cache. Local books remain in browser storage.':'The offline copy is not verified. Stay connected and try again.');break;
    case 'remove-book': {
      const b=bookById(target.dataset.book);if(!b||!removable(b))return;
      const conflict=editionConflicts.some(item=>item.stored===b);
      if(!confirm(conflict?`Remove the saved edition of “${b.title}”? The different supplied edition will appear. Notes remain but may no longer match. Export both editions and your notes from Settings first.`:`Remove “${b.title}” from this device? Its notes remain recoverable; keep your original file.`))return;
      await removeBook(b.id);mergeAvailable((await loadBooks()).books);await prepareSampleCopy();await render();say('Book removed. Its saved quotations remain in Passages.');break;
    }
  }
}
const inFocus=()=>state.prefs.focus&&route.view==='read'&&!dialog.open;
const focusActionTarget=target=>target.closest('a,button,input,textarea,select,label,summary,[role="button"],[contenteditable],mark[data-note]');
function hideFocusControls(returnFocus=false) {
  const hadFocus=$('#focus-tools').contains(document.activeElement);focusControls=false;applyPrefs();
  if(returnFocus||(hadFocus&&getSelection()?.isCollapsed))main.focus({preventScroll:true});
}
function showFocusControls(keyboard=false) {
  if(!inFocus())return;focusRecallPosition={x:scrollX,y:scrollY};focusControls=true;applyPrefs();if(keyboard)$('#focus-exit').focus({preventScroll:true});
}
// Only a short stationary pointer gesture on non-interactive reading content
// recalls chrome. Record selection before the browser can clear it on pointerdown.
document.addEventListener('pointerdown',event=>{
  focusPointer=null;focusTap=null;
  if(!inFocus()||!event.isPrimary||event.button!==0||!event.target.closest('.reading')||focusActionTarget(event.target))return;
  focusPointer={id:event.pointerId,x:event.clientX,y:event.clientY,scrollX,scrollY,at:performance.now(),moved:false,hadSelection:!getSelection()?.isCollapsed};
},true);
document.addEventListener('pointermove',event=>{if(focusPointer?.id===event.pointerId&&Math.hypot(event.clientX-focusPointer.x,event.clientY-focusPointer.y)>10)focusPointer.moved=true;},{passive:true});
document.addEventListener('pointercancel',()=>{focusPointer=null;focusTap=null;});
document.addEventListener('scroll',event=>{
  const nested=event.target!==document&&event.target!==window;
  if(focusPointer&&(nested||Math.abs(scrollX-focusPointer.scrollX)>1||Math.abs(scrollY-focusPointer.scrollY)>1))focusPointer.moved=true;
  // Restoring a place can queue a document scroll notification until after
  // keyboard recall. Hide only for movement since recall, or nested scrolling.
  if(inFocus()&&focusControls&&(nested||Math.abs(scrollX-focusRecallPosition.x)>1||Math.abs(scrollY-focusRecallPosition.y)>1))hideFocusControls();
},{capture:true,passive:true});
document.addEventListener('pointerup',event=>{if(focusPointer?.id===event.pointerId){focusTap={...focusPointer,ended:performance.now()};focusPointer=null;}});
document.addEventListener('click',event=>{
  const gesture=focusTap;focusTap=null;
  if(inFocus()&&event.detail===1&&gesture&&!gesture.moved&&!gesture.hadSelection&&gesture.ended-gesture.at<350&&performance.now()-gesture.ended<500&&getSelection()?.isCollapsed&&event.target.closest('.reading')&&!focusActionTarget(event.target)) {
    if(focusControls)hideFocusControls();else showFocusControls();return;
  }

  if(event.target.closest('.skip-link')){event.preventDefault();main.focus();return;}
  const target=event.target.closest('[data-action]');
  if(target){event.preventDefault();act(target).catch(fail);return;}
  const link=event.target.closest('a[href^="#"]');
  if(link?.hasAttribute('data-section-start')){
    requestedPosition=null;
    if(link.hash===location.hash){event.preventDefault();if(dialog.open&&!closeDialog())return;void savePosition().then(()=>render());return;}
  }
  if(link && dialog.open && !closeDialog()){event.preventDefault();return;}
  const mark=event.target.closest('mark[data-note]');
  if(mark && getSelection()?.isCollapsed){const note=state.notes.find(n=>n.id===mark.dataset.note);if(note)noteDialog(note);}
});
document.addEventListener('input',event=>{
  if(event.target.id==='size')$('#size-value').textContent=event.target.value;
  if(event.target.id==='reflection') {
    reflectionDraft={text:event.target.value,base:reflectionDraft?.base ?? reflectionBase,passages:facingPair?.every(p=>p&&allowed(p.bookId,p.sectionId)&&anchorStatus(p,bookById(p.bookId)).valid)?structuredClone(facingPair):reflectionDraft?.passages};
    $('#reflection-status').textContent=dirtyReflection()?'Unsaved draft · kept in this tab while you explore.':'No changes to save.';
  }
});
document.addEventListener('submit',async event=>{
  event.preventDefault();const form=event.target, button=form.querySelector('[type=submit]'),focused=document.activeElement;if(button)button.disabled=true;
  try {
    if(form.id==='import-form') {
      const file=$('#book-file').files[0];if(!file)throw new Error('Choose a book file first.');if(file.size>LIMIT)throw new Error('This file is larger than 8 MB. Ask your agent to split it into volumes.');
      const bytes=await file.arrayBuffer(),text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);let book;
      if(file.name.toLowerCase().endsWith('.txt'))book=await fromText(text,{title:$('#book-title').value||file.name.replace(/\.txt$/i,''),kind:$('#book-form').value,bytes});
      else if(file.name.toLowerCase().endsWith('.json'))book=validateBook(JSON.parse(text));
      else throw new Error('Use a UTF-8 .txt or prepared reader .json file.');
      if(sampleIds.has(book.id))throw new Error('This ID belongs to a sample. Give the prepared personal book a different ID.');
      const old=bookById(book.id);
      if(old && JSON.stringify(old)!==JSON.stringify(book) && !confirm('Replace the stored edition? Old notes will be retained and checked against the new words.'))return;
      await saveBook(book);mergeAvailable((await loadBooks()).books);await prepareSampleCopy();closeDialog();location.hash=correspondenceMode?localePath('shelf',locale):'#shelf';route=parseRoute();await render();say('Book added on this device. No upload was made.');
    } else if(form.id==='bundle-export-form') {
      const snapshot=await librarySnapshot(),available=bundleBooks(snapshot.books),selected=[...form.querySelectorAll('[name=edition]:checked')].map(input=>input.value);
      const bundle=await createBundle({...snapshot,books:available},selected);
      download(bundle,'private-reading.reader-bundle.json',true);closeDialog(true);say('Private bundle downloaded. It contains saved records and your selected full editions.');
    } else if(form.id==='echo-form') {echo=$('#echo-term').value;await render({keepScroll:true});$('#echo-term').focus();
    } else if(form.id==='note-form') {
      const snapshot=editing,note={...snapshot,id:snapshot.id||crypto.randomUUID(),note:$('#note-text').value,updated:Date.now()};
      if(!snapshot.id&&!anchorStatus(note,bookById(note.bookId)).valid)throw new Error('The source has changed. Export this draft before continuing.');
      await commit(s=>{const old=s.notes.find(n=>n.id===note.id);if(snapshot.id&&(!old||old.updated!==snapshot.updated))throw new Error('This note changed in another tab. Export your draft, then reopen the note.');note.updated=Math.max(Date.now(),(old?.updated||0)+1);s.notes=[...s.notes.filter(n=>n.id!==note.id),note];return s;});closeDialog(true);await render({keepScroll:true});say('Passage saved on this device.');
    } else if(form.id==='settings-form') {
      const pos=dialogPosition(),prefs={size:Number($('#size').value),leading:Number($('#leading').value),theme:$('#theme').value,measure:$('#measure').value};
      await commit(s=>{s.prefs={...s.prefs,...prefs};return s;});if(pos)await restorePosition(pos);closeDialog();
    } else if(form.id==='boundaries-form') {
      const values=new FormData(form);
      await commit(s=>{for(const b of books)s.boundaries[b.id]={index:Number(values.get(b.id)),revision:b.source.sha256};return s;});closeDialog();await render({keepScroll:true});say('Companion boundaries saved. Your reading place is unchanged.');
    }
  } catch(error) {fail(error);}finally{if(button?.isConnected){button.disabled=false;if(dialog.open&&focused===button&&document.activeElement===document.body)button.focus({preventScroll:true});}}
});
document.addEventListener('change',async event=>{
  try {
    if(event.target.hasAttribute('data-facing')) {
      if(dirtyReflection()&&!confirm('Discard this connection draft to change passages? Cancel to keep or export it.')){await render({keepScroll:true});return;}
      const choice=facingChoices()[Number(event.target.value)];if(event.target.value===''||!choice)return;
      reflectionDraft=null;facingPair[Number(event.target.dataset.facing)]=choice;await render({keepScroll:true});return;
    }
    if(event.target.id==='bundle-file') {
      bundleCandidate=null;const input=event.target,file=input.files[0];if(!file)return;
      if(file.size>BUNDLE_LIMIT)throw new Error('This reading bundle exceeds 64 MB. Export fewer editions at a time.');
      const bundle=await validateBundle(JSON.parse(await file.text()));
      if(bundle.books.some(b=>sampleIds.has(b.id)&&!samples.some(s=>s.id===b.id)))throw new Error('An original sample is unavailable for edition comparison. Reconnect and retry, or export a bundle containing only your personal editions. Nothing was imported.');
      await savePosition();const snapshot=await librarySnapshot();
      if(!input.isConnected||input.files[0]!==file)return;
      const plan=planBundleRestore(bundle,snapshot,suppliedForRestore());bundleCandidate={bundle,token:snapshotToken(snapshot)};
      openDialog('Review your reading bundle.',spanishUI()?bundleReviewSpanish(bundle,plan):`<p>This private file contains ${amount(bundle.books.length,'edition')}, ${amount(bundle.state.notes.length,'passage')} and ${amount((bundle.state.connections||[]).length,'connection')}.</p><ul><li>${amount(plan.additions.length,'edition')} to add; ${plan.existing.length} already available.</li><li>${amount(plan.addedNotes,'passage')} and ${amount(plan.addedConnections,'connection')} to add, including any separate conflict copies.</li><li>Existing reading places stay; missing places are restored. Companion permissions stay as they are.</li></ul>${plan.unresolved||plan.unresolvedConnections?`<p>${amount(plan.unresolved,'passage')} and ${amount(plan.unresolvedConnections,'connection')} lack a matching edition. Their quotations remain recoverable; no anchors will be guessed.</p>`:''}${plan.conflicts.length?`<p class="dialog-error">These book IDs already have different edition content: ${plan.conflicts.map(b=>esc(b.title)).join(', ')}. Nothing will be restored. Keep both private files and ask your agent to reconcile the editions.</p>`:''}<label class="bundle-choice"><input id="bundle-appearance" type="checkbox"><span>Use the bundle’s saved appearance and focus preference</span></label><p class="small">Other local books and notes remain. Conflicting records are kept separately; restoring this file again does not multiply those copies.</p><button class="primary" data-action="bundle-apply" ${plan.conflicts.length?'disabled':''}>Restore on this device</button>`);
      return;
    }
    if(!['restore-file','repair-file'].includes(event.target.id))return;
    const file=event.target.files[0];if(!file)return;if(file.size>20*1024*1024)throw new Error('This backup is too large.');const backup=validateState(JSON.parse(await file.text()));
    if(event.target.id==='repair-file') {
      recoveryCandidate=backup;$('#repair-preview').textContent=`Validated backup: ${backup.notes.length} passages, ${backup.connections.length} connections, ${Object.keys(backup.positions).length} reading places. This replaces unreadable state, including backed-up appearance and spoiler permissions, while retaining its original object and all local books.`;$('#repair-apply').disabled=false;
    }else {await commit(s=>mergeBackup(s,backup));closeDialog();await render({keepScroll:true});say('Backup merged. Conflicting records were kept separately.');}
  }catch(e){if(event.target.id==='repair-file'){recoveryCandidate=null;$('#repair-apply').disabled=true;}fail(e);}
});
document.addEventListener('selectionchange',()=>{
  if(route.view!=='read'||dialog.open||!activeBook)return;
  if(!getSelection()?.isCollapsed){if(focusPointer)focusPointer.hadSelection=true;if(inFocus())hideFocusControls();}
  selection=readSelection($('#reading-text'),activeBook,activeSection);$('#selection-save').hidden=!(selection||selectionTouch);
});
const selectionButton=$('#selection-save');
let selectionTouch=null,selectionTouchTimer;
function clearSelectionTouch() {
  clearTimeout(selectionTouchTimer);selectionTouch=null;selectionButton.hidden=!selection;
}
function keepSelection(passage=selection) {
  if(!passage||dialog.open)return;
  getSelection()?.removeAllRanges();beginSelection(passage);
}
// Cancelling a touch pointerdown suppresses WebKit's click. Let the native tap
// finish, retaining its source range if the browser collapses the selection.
selectionButton.addEventListener('pointerdown',event=>{
  clearSelectionTouch();
  if(event.pointerType!=='touch'){event.preventDefault();return;}
  if(!event.isPrimary||event.button!==0||!selection)return;
  const rect=selectionButton.getBoundingClientRect();
  selectionTouch={id:event.pointerId,x:event.clientX,y:event.clientY,at:performance.now(),scrollX,scrollY,moved:false,passage:selection,left:rect.left,right:rect.right,top:rect.top,bottom:rect.bottom};
});
document.addEventListener('pointerdown',event=>{if(selectionTouch&&event.pointerId!==selectionTouch.id)selectionTouch.moved=true;},true);
document.addEventListener('pointermove',event=>{if(selectionTouch?.id===event.pointerId&&Math.hypot(event.clientX-selectionTouch.x,event.clientY-selectionTouch.y)>10)selectionTouch.moved=true;},{passive:true});
function endSelectionTouch(event,cancelled=false) {
  const gesture=selectionTouch;if(!gesture||gesture.id!==event.pointerId)return;
  gesture.ended=performance.now();gesture.cancelled ||= cancelled;
  gesture.moved ||= Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)>10||Math.abs(scrollX-gesture.scrollX)>1||Math.abs(scrollY-gesture.scrollY)>1||event.clientX<gesture.left||event.clientX>gesture.right||event.clientY<gesture.top||event.clientY>gesture.bottom;
  clearTimeout(selectionTouchTimer);
  selectionTouchTimer=setTimeout(()=>{if(selectionTouch===gesture)clearSelectionTouch();},700);
}
document.addEventListener('pointercancel',event=>endSelectionTouch(event,true));
document.addEventListener('pointerup',event=>endSelectionTouch(event));
selectionButton.addEventListener('click',event=>{
  const gesture=selectionTouch;clearSelectionTouch();
  if(event.detail&&gesture) {
    if(gesture.cancelled||gesture.moved||!gesture.ended||gesture.ended-gesture.at>500||performance.now()-gesture.ended>700)return;
    if(route.view!=='read'||gesture.passage.bookId!==activeBook?.id||gesture.passage.sectionId!==activeSection?.id||gesture.passage.revision!==activeBook?.source.sha256)return;
    keepSelection(gesture.passage);
  }else keepSelection();
});
document.addEventListener('keydown',event=>{if(!inFocus())return;if(event.key==='Escape'){event.preventDefault();act($('#focus-exit')).catch(fail);}else if(event.key.toLowerCase()==='c'&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&!focusActionTarget(event.target)){event.preventDefault();showFocusControls(true);}});
window.addEventListener('scroll',()=>{if(!restored||route.view!=='read'||dialog.open)return;clearTimeout(pendingScroll);pendingScroll=setTimeout(savePosition,250);},{passive:true});
window.addEventListener('hashchange',async event=>{
  const fromDialog=dialog.open;
  if(fromDialog&&!closeDialog()){history.replaceState(null,'',event.oldURL);requestedPosition=undefined;return;}
  if(!fromDialog)await savePosition();route=parseRoute();await render();main.focus({preventScroll:true});
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)void savePosition();});
window.addEventListener('pagehide',()=>{void savePosition();});
window.addEventListener('beforeunload',event=>{if(dirtyNote()||dirtyReflection()){event.preventDefault();event.returnValue='';}});
// Local reading must not depend on the optional demonstration download.
route=parseRoute();setCorrespondenceLanguage();
try {state=await loadState();}catch {stateDamaged=true;showWarning('Saved reader data is unreadable and has not been replaced. Use Settings to export recovery data and repair it from a valid backup.');}
try {const local=await loadBooks();books=local.books;correspondenceMode ||= books.some(isCorrespondence);if(correspondenceMode)setCorrespondenceLanguage();if(local.rejected.length)showWarning(spanishUI()?`Se deben recuperar ${local.rejected.length} registros de libros. Exporta los datos de recuperación en Ajustes.`:`${local.rejected.length} local book record(s) need recovery. Other books are available. Nothing was removed; export original recovery data from Settings.`);}catch {showWarning('Local books could not be opened. Stored data has not been removed. Keep original files and export your notes from Settings.');}
route=parseRoute();await render();
try {
  const response=await fetch('./library.json',{signal:AbortSignal.timeout(90000)});if(!response.ok)throw new Error('Unavailable');
  const records=await response.json();if(!Array.isArray(records))throw new Error('Invalid sample library');
  const supplied=records.map(validateBook);mergeLibrary(supplied,[]);samples=supplied;
  correspondenceMode ||= supplied.some(isCorrespondence);
  if(correspondenceMode)setCorrespondenceLanguage();
  mergeAvailable(books);await prepareSampleCopy();libraryLoading=false;
  // Defer a covered shelf until the dialog closes; keep active reading untouched.
  if(dialog.open&&route.view==='shelf')shelfRefreshPending=true;
  // Do not disturb a reader, selection or open import dialog when a slow download finishes.
  if(!dialog.open&&route.view==='shelf'){route=parseRoute();await render({keepScroll:route.view!=='read'});}
  else if(!dialog.open&&route.view==='passages')await render({keepScroll:true});
  else if(!dialog.open&&route.view==='companion'&&!dirtyReflection()){route=parseRoute();await render({keepScroll:route.view==='companion'});}
}catch {libraryLoading=false;showWarning('The supplied library is unavailable. Your local books and records are independent; reconnect and reload to retry.',false);if(correspondenceMode&&route.view==='shelf'&&!dialog.open)await render({keepScroll:true});}
finally {libraryLoading=false;$('#library-loading')?.remove();}
void offline();
