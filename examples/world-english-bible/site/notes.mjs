import {EDITION, validRecord, segmentsOf, recordKey, readNotes, updateNotes, rawRecovery} from './note-store.mjs';
const $ = selector => document.querySelector(selector);

function download(name, value) {
  const blob = new Blob([JSON.stringify(value,null,2)], {type:'application/json'});
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href),1000);
}
function offsetWithin(span, node, offset) {
  const range = document.createRange();
  range.selectNodeContents(span);
  range.setEnd(node,offset);
  return range.toString().length;
}
function verseText(target, verse) {
  return [...target.querySelectorAll('[data-verse]')]
    .filter(element => element.dataset.verse === verse)
    .map(element => element.textContent).join('');
}
function displayLocation(record, titleOf) {
  const segments = segmentsOf(record);
  const first = segments[0].verse, last = segments.at(-1).verse;
  return `${titleOf(record.book)} ${record.chapter}:${first}${first === last ? '' : '–' + last}`;
}

export function attachNotes({load,renderSource,openChapter,current,titleOf}) {
  let pending = null;
  let editingId = null;
  let editingBase = null;
  let damaged = false;
  let records = [];
  const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('web-bible-passages-v2') : null;

  async function refresh() {
    const location = current();
    try {
      records = await readNotes();
      damaged = false;
      if (location.book === current().book && location.chapter === current().chapter) paint(location);
    } catch (error) {
      damaged = true;
      $('#passage-status').textContent = 'Saved passages could not be read. They have been preserved; use Export raw recovery data.';
    }
  }
  async function persist(next,before=records) {
    if (damaged) throw Error('Saved passages could not be read; nothing was replaced.');
    records = await updateNotes(before,next);
    channel?.postMessage('changed');
    paint(current());
  }
  channel?.addEventListener('message', () => {void refresh();});
  window.addEventListener('focus', () => {void refresh();});

  function capture() {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount !== 1 || selection.isCollapsed) return;
    pending = null;
    const range = selection.getRangeAt(0);
    if (range.startContainer.nodeType !== Node.TEXT_NODE || range.endContainer.nodeType !== Node.TEXT_NODE) return;
    const first = range.startContainer.parentElement?.closest('[data-verse]');
    const last = range.endContainer.parentElement?.closest('[data-verse]');
    if (!first || !last || !$('#text').contains(first) || !$('#text').contains(last)) return;
    const paragraph = first.closest('p,h3');
    if (!paragraph || paragraph !== last.closest('p,h3')) return;
    const spans = [...paragraph.querySelectorAll('[data-verse]')];
    const from = spans.indexOf(first), to = spans.indexOf(last);
    if (from < 0 || to < from) return;
    const selected = [];
    for (let index=from;index<=to;index++) {
      const span = spans[index];
      const start = index===from ? offsetWithin(span,range.startContainer,range.startOffset) : 0;
      const end = index===to ? offsetWithin(span,range.endContainer,range.endOffset) : span.textContent.length;
      if (end<=start) continue;
      const verse = span.dataset.verse;
      const absolute = Number(span.dataset.start)+start;
      const quote = span.textContent.slice(start,end);
      const previous = selected.at(-1);
      if (previous && previous.verse===verse && previous.end===absolute) {
        previous.end += quote.length;
        previous.quote += quote;
      } else selected.push({verse,start:absolute,end:absolute+quote.length,quote});
    }
    const quote = selected.map(item=>item.quote).join('');
    const location = current();
    if (!quote || quote.length>10000 || selected.length>100 || location.chapter==='front') return;
    pending = {...location,segments:selected,quote};
  }
  document.addEventListener('selectionchange',capture);

  async function check(record) {
    if (!validRecord(record)) throw Error('The passage record is invalid.');
    const data = await load(record.book);
    if (data.sourceSha256 !== record.source) throw Error('The source edition differs from this passage.');
    const section = data.chapters.find(item => item.id===record.chapter);
    if (!section) throw Error('The saved chapter is unavailable.');
    const temporary = document.createElement('article');
    temporary.id = 'text';
    renderSource(section.raw,temporary);
    const segments=segmentsOf(record);
    for (const segment of segments) {
      if (!section.verses.some(item=>item.label===segment.verse) ||
          verseText(temporary,segment.verse).slice(segment.start,segment.end)!==segment.quote) {
        throw Error('The saved quotation does not match this edition.');
      }
    }
    if(record.schema===2) {
      const all=[...temporary.querySelectorAll('[data-verse]')];
      const first=segments[0],last=segments.at(-1);
      const firstSpan=all.find(span=>span.dataset.verse===first.verse && Number(span.dataset.start)<=first.start && Number(span.dataset.start)+span.textContent.length>first.start);
      const lastSpan=all.find(span=>span.dataset.verse===last.verse && Number(span.dataset.start)<last.end && Number(span.dataset.start)+span.textContent.length>=last.end);
      const paragraph=firstSpan?.closest('p,h3');
      if(!paragraph || paragraph!==lastSpan?.closest('p,h3'))throw Error('The saved passage is not within one source paragraph.');
      const spans=[...paragraph.querySelectorAll('[data-verse]')];
      const from=spans.indexOf(firstSpan),to=spans.indexOf(lastSpan);
      if(from<0 || to<from)throw Error('The saved passage is out of source order.');
      const reconstructed=[];
      for(let index=from;index<=to;index++) {
        const span=spans[index],base=Number(span.dataset.start),text=span.textContent;
        const a=index===from?first.start-base:0,b=index===to?last.end-base:text.length;
        if(b<=a)continue;
        const quote=text.slice(a,b),start=base+a,verse=span.dataset.verse,previous=reconstructed.at(-1);
        if(previous&&previous.verse===verse&&previous.end===start){previous.end+=quote.length;previous.quote+=quote;}
        else reconstructed.push({verse,start,end:start+quote.length,quote});
      }
      const canonical=list=>JSON.stringify(list.map(item=>[item.verse,item.start,item.end,item.quote]));
      if(canonical(reconstructed)!==canonical(segments))throw Error('The saved passage has a gap or is out of source order.');
    }
  }

  // Each source span retains exactly the same textContent. Markup only wraps
  // matching slices, so selections and source offsets stay usable.
  function paint(location) {
    const target = $('#text');
    if (!target || !location.book) return;
    const candidates = records.filter(record => record.book===location.book && record.chapter===location.chapter && record.source===location.source);
    const spans = [...target.querySelectorAll('[data-verse]')];
    const byVerse = new Map();
    for (const span of spans) byVerse.set(span.dataset.verse,(byVerse.get(span.dataset.verse)||'')+span.textContent);
    const valid = candidates.filter(record=>segmentsOf(record).every(segment=>
      byVerse.get(segment.verse)?.slice(segment.start,segment.end)===segment.quote));
    for (const span of spans) {
      const text = span.textContent, start = Number(span.dataset.start), end = start+text.length;
      const intervals = [];
      for (const record of valid) for (const segment of segmentsOf(record)) {
        if (segment.verse!==span.dataset.verse) continue;
        const a=Math.max(start,segment.start), b=Math.min(end,segment.end);
        if (a<b) intervals.push([a-start,b-start]);
      }
      intervals.sort((a,b)=>a[0]-b[0]);
      const merged=[];
      for (const interval of intervals) {
        const previous=merged.at(-1);
        if (previous && interval[0]<=previous[1]) previous[1]=Math.max(previous[1],interval[1]);
        else merged.push([...interval]);
      }
      span.replaceChildren();let at=0;
      for (const [a,b] of merged) {
        span.append(document.createTextNode(text.slice(at,a)));
        const mark=document.createElement('mark');mark.textContent=text.slice(a,b);span.append(mark);at=b;
      }
      span.append(document.createTextNode(text.slice(at)));
    }
  }

  function draw() {
    const list=$('#passage-list');list.replaceChildren();
    for (const record of records) {
      const item=document.createElement('article');
      const label=document.createElement('strong');label.textContent=displayLocation(record,titleOf);
      const quote=document.createElement('blockquote');quote.textContent=record.quote;
      const note=document.createElement('p');note.textContent=record.note;
      const open=document.createElement('button');open.textContent='Read in context';
      open.addEventListener('click',async()=>{
        try {
          await check(record);
          $('#passages').close();
          const first=segmentsOf(record)[0];
          await openChapter(record.book,record.chapter,first.verse);
          const span=[...$('#text').querySelectorAll('[data-verse]')].find(element=>{
            const start=Number(element.dataset.start);
            return element.dataset.verse===first.verse && start<=first.start && start+element.textContent.length>first.start;
          });
          span?.scrollIntoView({block:'center'});
        } catch(error){$('#passage-status').textContent=error.message;}
      });
      const edit=document.createElement('button');edit.textContent='Edit note';
      edit.addEventListener('click',()=>{
        editingId=record.id;editingBase=recordKey(record);$('#selected-quote').textContent=record.quote;
        $('#annotation').value=record.note;$('#save-status').textContent='';$('#edit-passage').showModal();
      });
      const remove=document.createElement('button');remove.textContent='Remove passage';
      remove.addEventListener('click',async()=>{
        if (!window.confirm('Remove this passage and its note from this browser?')) return;
        try {const before=records.slice();const existing=before.find(item=>item.id===record.id);if(!existing||recordKey(existing)!==recordKey(record))throw Error('This passage changed in another tab. Reopen Passages.');await persist(before.filter(item=>item.id!==record.id),before);draw();$('#passage-status').textContent='Passage removed from this browser.';}
        catch(error){$('#passage-status').textContent=`Could not remove the passage: ${error.message}`;}
      });
      item.append(label,quote,note,open,edit,remove);list.append(item);
    }
  }

  $('#notes-open').addEventListener('click',async()=>{
    await refresh();draw();
    if (pending && (pending.book!==current().book || pending.chapter!==current().chapter)) pending=null;
    if (!damaged) $('#passage-status').textContent=pending?'A selection is ready to keep.':'Select text within a paragraph to keep a passage.';
    $('#keep-selection').disabled=!pending||damaged;
    $('#passages').showModal();
  });
  $('#keep-selection').addEventListener('click',()=>{
    if (!pending) return;
    editingId=null;editingBase=null;$('#selected-quote').textContent=pending.quote;
    $('#annotation').value='';$('#save-status').textContent='';$('#edit-passage').showModal();
  });
  $('#save-passage').addEventListener('click',async()=>{
    if (!pending && !editingId) return;
    try {
      const before=records.slice();
      let record;
      if (editingId) {
        const existing=before.find(item=>item.id===editingId);
        if (!existing || recordKey(existing)!==editingBase) throw Error('This passage changed in another tab. Reopen it before editing.');
        record={...existing,note:$('#annotation').value};
      } else {
        const data=await load(pending.book);
        record={schema:2,id:crypto.randomUUID(),edition:EDITION,source:data.sourceSha256,...pending,note:$('#annotation').value};
      }
      await check(record);
      await persist(editingId ? before.map(item=>item.id===editingId?record:item) : [...before,record],before);
      pending=null;editingId=null;editingBase=null;$('#edit-passage').close();$('#keep-selection').disabled=true;
      $('#passage-status').textContent='Passage saved in this browser.';draw();
    } catch(error){$('#save-status').textContent=`Could not save this passage: ${error.message}`;}
  });
  $('#export-notes').addEventListener('click',async()=>{
    await refresh();
    if (damaged) {$('#passage-status').textContent='Saved passages are unreadable. Use Export raw recovery data.';return;}
    download('world-english-bible-passages.json',{schema:2,edition:EDITION,passages:records});
    $('#passage-status').textContent='Export contains your passages and notes. Keep the file private.';
  });
  $('#export-raw').addEventListener('click',async()=>{
    try {download('world-english-bible-raw-recovery.json',await rawRecovery());$('#passage-status').textContent='Raw recovery data exported. Keep the file private.';}
    catch(error){$('#passage-status').textContent=`Raw recovery export failed: ${error.message}`;}
  });
  $('#import-notes').addEventListener('change',async event=>{
    const file=event.target.files[0];if(!file)return;
    try {
      if(file.size>2*1024*1024)throw Error('The file is larger than 2 MB.');
      const incoming=JSON.parse(await file.text());
      if(![1,2].includes(incoming.schema)||incoming.edition!==EDITION||!Array.isArray(incoming.passages)||incoming.passages.length>10000)throw Error('This is not a compatible passage backup.');
      if(incoming.schema===1&&incoming.passages.some(item=>item.schema===2))throw Error('The backup version does not match its records.');
      await refresh();if(damaged)throw Error('Saved passages are unreadable; nothing was changed.');
      const before=records.slice();
      const ids=new Map(before.map(record=>[record.id,record]));
      for(const record of incoming.passages){
        await check(record);
        if(ids.has(record.id)&&recordKey(ids.get(record.id))!==recordKey(record))throw Error('A passage ID conflicts with an existing record; nothing was imported.');
        ids.set(record.id,record);
      }
      if(ids.size>10000)throw Error('This backup contains too many passages.');
      await persist([...ids.values()],before);draw();$('#passage-status').textContent='Passages imported into this browser.';
    }catch(error){$('#passage-status').textContent=`Import did not change your passages: ${error.message}`;}
    event.target.value='';
  });
  return {refresh};
}
