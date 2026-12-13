import {tokens,flow} from './usfm.mjs';
import {attachNotes} from './notes.mjs';
import {attachOffline} from './offline.mjs';
const $=s=>document.querySelector(s);
const catalog=await fetch(new URL('./catalog.json', import.meta.url)).then(r=>{if(!r.ok)throw Error('The local catalog is unavailable.');return r.json()});
const cache=new Map();let book,chapter,verse=null,originNote=null,noteReturn=0,compareReturn=0;
let positionBlocked=false, restoring=false, notes;
async function load(id){if(cache.has(id))return cache.get(id);const item=catalog.find(x=>x.id===id);if(!item)throw Error('Book not found');const response=await fetch(new URL('./data/' + item.file, import.meta.url));if(!response.ok)throw Error('The selected book is unavailable.');const data=await response.json();cache.set(id,data);return data}
const structural = new Set([
  'p','m','mi','nb','b','pc','pi1','li1','ili','q1','q2','q3',
  'd','s1','ms1','is1','ip','sp'
]);
const metadata = new Set(['id','ide','h','toc1','toc2','toc3','c','cp','cl']);
const styled = new Set(['wj','bk','k','qs','+bk','+wh']);

function markerText(token) {
  return token.name === 'w' || token.name === '+w' ? token.value.split('|')[0] : token.value;
}

function renderNote(noteTokens, target) {
  target.replaceChildren();
  let stack = [];
  const host = () => stack.at(-1)?.element || target;
  for (const token of noteTokens) {
    const name = token.name;
    if (name === 'fr' || name === 'xo') continue;
    if (name === '+bk' || name === '+wh') {
      if (token.end) {
        const at = stack.map(item => item.name).lastIndexOf(name);
        if (at >= 0) stack = stack.slice(0, at);
        host().append(document.createTextNode(flow(token.value)));
      } else {
        const span = document.createElement(name === '+bk' ? 'em' : 'span');
        if (name === '+wh') {span.lang = 'he'; span.dir = 'auto';}
        host().append(span);
        stack.push({name, element:span});
        host().append(document.createTextNode(flow(token.value)));
      }
    } else {
      host().append(document.createTextNode(flow(markerText(token))));
    }
  }
}

function renderSource(raw, target) {
  target.replaceChildren();
  let container = null;
  let styleStack = [];
  let currentVerse = null;
  const verseOffsets = new Map();
  const sourceTokens = tokens(raw);

  function block(kind = 'p') {
    container = document.createElement(kind);
    target.append(container);
    styleStack = [];
    return container;
  }
  function host() {
    return styleStack.at(-1)?.element || container || block();
  }
  function add(text) {
    if (!text) return;
    if (target.id === 'text' && currentVerse) {
      const start = verseOffsets.get(currentVerse) || 0;
      const span = document.createElement('span');
      span.dataset.verse = currentVerse;
      span.dataset.start = String(start);
      span.textContent = text;
      host().append(span);
      verseOffsets.set(currentVerse, start + text.length);
    } else {
      host().append(document.createTextNode(text));
    }
  }

  for (let i = 0; i < sourceTokens.length; i++) {
    const token = sourceTokens[i];
    const name = token.name;
    if (name === 'f' || name === 'x') {
      if (token.end) continue;
      const inside = [];
      let closed = false;
      while (++i < sourceTokens.length) {
        if (sourceTokens[i].name === name && sourceTokens[i].end) {closed = true; break;}
        inside.push(sourceTokens[i]);
      }
      if (!closed) throw Error(`Unclosed source note ${name}`);
      const button = document.createElement('button');
      button.className = 'ref' + (name === 'x' ? ' cross' : '');
      button.setAttribute('aria-label', name === 'x' ? 'Open source cross-reference' : 'Open source note');
      button.addEventListener('click', () => {
        originNote = button;
        noteReturn = window.scrollY;
        renderNote(inside, $('#note-body'));
        $('#note h2').textContent = name === 'x' ? 'Source cross-reference' : 'Source note';
        $('#note').showModal();
      });
      host().append(button);
      add(flow(sourceTokens[i].value));
      continue;
    }
    if (metadata.has(name)) continue;
    if (['mt1','mt2','mt3'].includes(name) && !token.end) {
      const level = {mt1:'h3',mt2:'h4',mt3:'h5'}[name];
      block(level);
      add(flow(token.value));
      continue;
    }
    if (name === 'v' && !token.end) {
      const label = token.value.match(/^([^\s]+)[ \t]*/);
      if (!label) throw Error('Verse without label');
      currentVerse = label[1];
      const sup = document.createElement('sup');
      sup.textContent = currentVerse;
      // A comparison can contain the same verse as the main reading.
      if (target.id === 'text') sup.id = 'verse-' + currentVerse;
      host().append(sup);
      add(flow(token.value.slice(label[0].length)));
      continue;
    }
    if (structural.has(name) && !token.end) {
      if (name === 'b') {
        const gap = block();
        gap.className = 'poetry';
        gap.setAttribute('aria-hidden', 'true');
        gap.append(document.createElement('br'));
        container = null;
        continue;
      }
      const heading = ['s1','ms1','is1','d','sp'].includes(name);
      const element = block(heading ? 'h3' : 'p');
      if (/^q/.test(name)) element.className = 'poetry ' + name;
      if (['pi1','li1','ili'].includes(name)) element.className = 'indent';
      add(flow(token.value));
      continue;
    }
    if (name === 'w' || name === '+w') {
      add(flow(token.end ? token.value : markerText(token)));
      continue;
    }
    if (styled.has(name)) {
      if (token.end) {
        const at = styleStack.map(item => item.name).lastIndexOf(name);
        if (at >= 0) styleStack = styleStack.slice(0, at);
        add(flow(token.value));
      } else {
        const span = document.createElement('span');
        span.className = name === 'wj' ? 'words-of-jesus' : 'em';
        host().append(span);
        styleStack.push({name, element:span});
        add(flow(token.value));
      }
      continue;
    }
    if (name === 'text') {add(flow(token.value)); continue;}
    // Do not hide text on an unreviewed marker; surface it for source review.
    console.warn('Unreviewed USFM marker', name);
    add(flow(token.value));
  }
}
function option(value, text) {
  const element = document.createElement('option');
  element.value = value;
  element.textContent = text;
  return element;
}

for (const group of [...new Set(catalog.map(item => item.group))]) {
  const optgroup = document.createElement('optgroup');
  optgroup.label = group;
  for (const item of catalog.filter(entry => entry.group === group)) {
    optgroup.append(option(item.id, item.title));
  }
  $('#books').append(optgroup);
}

let selectionSequence = 0;
async function selectBook(id) {
  const sequence = ++selectionSequence;
  const controls = [$('#chapters'),$('#verses'),$('#go')];
  for (const control of controls) control.disabled = true;
  try {
    const data = await load(id);
    if (sequence !== selectionSequence) return;
    $('#chapters').replaceChildren();
    if (!data.chapters.length || hasIntroduction(data)) $('#chapters').append(option('front','Introduction'));
    for (const chapter of data.chapters) $('#chapters').append(option(chapter.id,chapter.display));
    populateVerses(data,$('#chapters').value);
  } finally {
    if (sequence === selectionSequence) for (const control of controls) control.disabled = false;
  }
}
function hasIntroduction(data) {
  return tokens(data.front).some(token => ['ip','is1','ili'].includes(token.name));
}
function hasFrontMatter(data) {
  return tokens(data.front).some(token => ['ip','is1','ili','mt1','mt2','mt3'].includes(token.name));
}
function populateVerses(data,id) {
  $('#verses').replaceChildren(option('','Beginning'));
  const selected = data.chapters.find(item => item.id === id);
  if (selected) for (const label of Object.keys(selected.lookup)) $('#verses').append(option(label,label));
}

async function openChapter(id,chapterId,requestedVerse,{save=true}={}) {
  const data = await load(id);
  const item = catalog.find(entry => entry.id === id);
  const selected = data.chapters.find(entry => entry.id === chapterId);
  book = id;
  chapter = selected?.id || 'front';
  verse = requestedVerse || null;
  $('#book-title').textContent = item.title;
  $('#chapter-title').textContent = selected ? 'Chapter ' + selected.display : 'Introduction';
  $('#folio-open').hidden = !(id === 'GEN' && chapter === '1');
  $('#intro-open').hidden = chapter === 'front' || !hasFrontMatter(data);
  $('#intro-open').textContent = hasIntroduction(data) ? 'Publisher introduction' : 'Publisher title';
  const showFront = Boolean(selected && selected.id === data.chapters[0]?.id && hasIntroduction(data));
  $('#chapter-front').hidden = !showFront;
  if (showFront) renderSource(data.front,$('#chapter-front'));
  else $('#chapter-front').replaceChildren();
  renderSource(selected ? selected.raw : data.front,$('#text'));
  await notes?.refresh();
  document.title = `${item.title} ${selected?.display || ''} · World English Bible`;
  const index = data.chapters.findIndex(entry => entry.id === chapter);
  $('#previous').disabled = index <= 0;
  $('#next').disabled = chapter === 'front' ? !data.chapters.length : index < 0 || index === data.chapters.length-1;
  window.scrollTo(0,0);
  if (requestedVerse && selected) {
    // Lookup expands bridges for navigation; a saved note can also name the
    // printed bridge label itself, which is not a lookup key.
    const entry = selected.verses[selected.lookup[requestedVerse]] ||
      selected.verses.find(item => item.label === requestedVerse);
    const marker = entry && document.getElementById('verse-' + entry.label);
    marker?.scrollIntoView({block:'center'});
  }
  if (save) writePosition({id,chapter,verse:requestedVerse || null,top:null});
}
$('#open-nav').addEventListener('click',async()=>{try{$('#books').value=book;await selectBook(book);$('#chapters').value=chapter;populateVerses(await load(book),chapter);$('#nav').showModal()}catch(e){alert(e.message)}});
$('#books').addEventListener('change',()=>selectBook($('#books').value).catch(e=>alert(e.message)));
$('#chapters').addEventListener('change',async()=>populateVerses(await load($('#books').value),$('#chapters').value));
$('#go').addEventListener('click',async()=>{try{await openChapter($('#books').value,$('#chapters').value,$('#verses').value);$('#nav').close()}catch(e){alert(e.message)}});
$('#note').addEventListener('close',()=>{window.scrollTo(0,noteReturn);originNote?.focus({preventScroll:true})});
let introReturn=0;
$('#sources-open').addEventListener('click',async()=>{try{const response=await fetch(new URL('./publisher-notice.json', import.meta.url));if(!response.ok)throw Error('Publisher notice is unavailable');const notice=await response.json();const target=$('#publisher-notice');target.replaceChildren();for(const line of notice.paragraphs){const p=document.createElement('p');p.textContent=line;target.append(p)}$('#sources').showModal()}catch(error){alert(error.message)}});
$('#intro-open').addEventListener('click',async()=>{introReturn=window.scrollY;try{const data=await load(book);renderSource(data.front,$('#intro-text'));$('#intro h2').textContent=hasIntroduction(data)?'Publisher introduction':'Publisher title';$('#intro').showModal()}catch(error){alert(error.message)}});
$('#intro').addEventListener('close',()=>{window.scrollTo(0,introReturn);$('#intro-open').focus({preventScroll:true})});
let folioReturn=0;
$('#folio-open').addEventListener('click',()=>{folioReturn=window.scrollY;$('#folio').showModal()});
$('#folio').addEventListener('close',()=>{window.scrollTo(0,folioReturn);$('#folio-open').focus({preventScroll:true})});
const accounts={MAT:{chapter:'14',start:'13',end:'21',title:'Matthew 14:13–21'},MRK:{chapter:'6',start:'30',end:'44',title:'Mark 6:30–44'},LUK:{chapter:'9',start:'10',end:'17',title:'Luke 9:10–17'},JHN:{chapter:'6',start:'1',end:'15',title:'John 6:1–15'}};
let compareSequence=0;
async function showAccount(id){const sequence=++compareSequence,account=accounts[id],data=await load(id);if(sequence!==compareSequence)return;const ch=data.chapters.find(c=>c.id===account.chapter),first=ch.verses[ch.lookup[account.start]],last=ch.verses[ch.lookup[account.end]];if(!first||!last)throw Error('The requested Gospel passage is unavailable.');$('#compare-heading').textContent=account.title;renderSource(ch.raw.slice(first.start,last.end),$('#compare-text'));for(const button of document.querySelectorAll('#compare-tabs button'))button.setAttribute('aria-pressed',String(button.dataset.account===id));}
$('#compare-open').addEventListener('click',async()=>{compareReturn=window.scrollY;try{await showAccount(accounts[book]?book:'MAT');$('#compare').showModal()}catch(e){alert(e.message)}});
$('#compare').addEventListener('close',()=>{window.scrollTo(0,compareReturn);$('#compare-open').focus({preventScroll:true})});
$('#compare-tabs').addEventListener('click',e=>{const id=e.target.closest('button')?.dataset.account;if(id)showAccount(id).catch(error=>alert(error.message))});
$('#focus').addEventListener('click',()=>{document.body.classList.toggle('focus');$('#focus').textContent=document.body.classList.contains('focus')?'Exit focus':'Focus'});
for(const [id,delta] of [['previous',-1],['next',1]])$('#'+id).addEventListener('click',async()=>{const data=await load(book),i=data.chapters.findIndex(c=>c.id===chapter);if(data.chapters[i+delta])await openChapter(book,data.chapters[i+delta].id,null)});
function writePosition(place){
  if(positionBlocked)return;
  try {localStorage.setItem('newreading:bible:engwebu:place',JSON.stringify(place));}
  catch {$('.notice').textContent='Your reading place could not be saved. Keep this tab open and export your passages.';}
}
let positionTimer;
window.addEventListener('scroll',()=>{
  if(restoring||document.querySelector('dialog[open]'))return;
  clearTimeout(positionTimer);
  positionTimer=setTimeout(()=>{
    const markers=[...$('#text').querySelectorAll('[id^="verse-"]')];
    const edge=100;
    const marker=markers.filter(el=>el.getBoundingClientRect().top<=edge).at(-1)||markers[0];
    if(!marker)return;
    writePosition({id:book,chapter,verse:marker.id.slice(6),top:marker.getBoundingClientRect().top});
  },250);
},{passive:true});

notes=attachNotes({load,renderSource,openChapter,current:()=>({book,chapter,source:cache.get(book)?.sourceSha256}),titleOf:id=>catalog.find(item=>item.id===id)?.title||id});
attachOffline();

let saved;
try {
  const stored=localStorage.getItem('newreading:bible:engwebu:place');
  if(stored){saved=JSON.parse(stored);if(!saved||typeof saved.id!=='string'||typeof saved.chapter!=='string'||!catalog.some(item=>item.id===saved.id))throw Error('Invalid place');}
} catch {positionBlocked=true;$('.notice').textContent='Your saved reading place could not be read. It has been preserved; export browser data before repairing it.'}
try {
  restoring=true;
  await openChapter(saved?.id||'GEN',saved?.chapter||'1',saved?.verse||null,{save:false});
  if(saved?.verse&&Number.isFinite(saved.top)){
    const marker=[...$('#text').querySelectorAll('[id^="verse-"]')].find(el=>el.id==='verse-'+saved.verse);
    if(marker){await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));window.scrollBy(0,marker.getBoundingClientRect().top-saved.top);}
  }
} catch(e) {$('#text').textContent='Could not open the local edition: '+e.message}
finally {restoring=false;}


for(const dialog of document.querySelectorAll('dialog'))dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const rect=dialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();});
