export const BOOK_ID = 'dubliners-2814';
export const esc = text => String(text ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const arrow = '<svg class="arrow" aria-hidden="true" viewBox="0 0 18 18"><use href="#forward"/></svg>';
const notice = '<aside class="ebook-notice" aria-label="Ebook notice" hidden><p></p><div><button data-action="license">Full license</button><button data-action="dismiss">Dismiss</button></div></aside>';
export const readLink = id => '#read/' + encodeURIComponent(id);
export function contentsData(book) {
  const parts = label => book.context.find(item=>item.label===label)?.text.split('\n') || [];
  const labels=parts('Contents'), pages=parts('1914 opening pages');
  return book.sections.map((s,i)=>({id:s.id,title:labels[i] || s.title,page:pages[i] || ''}));
}
export function entrance(book, entries, saved) {
  const active=entries.find(e=>e.id===saved?.sectionId),target=active || entries[0];
  return `<div class="contents-spread"><section class="title-leaf" aria-label="Title page">
    <div class="title-rule" aria-hidden="true"></div>
    <h1>DUBLINERS</h1><p class="byline">James Joyce</p>
    <p class="imprint">London <span aria-hidden="true">·</span> Grant Richards Ltd. <span aria-hidden="true">·</span> 1914</p>
    <div class="entrance-actions"><a class="begin" href="${readLink(target.id)}"${active?'':' data-start'}>${active?'Continue reading':'Begin reading'} ${arrow}</a><button data-action="about">Edition and license</button></div>
    ${active?`<p class="resume-title">${esc(active.title)}</p>`:''}
    </section>
    <nav class="contents-list" aria-label="Stories"><div class="contents-head"><h2>Contents</h2><span>1914 page</span></div>
    <ol>${entries.map(e=>`<li><a data-start href="${readLink(e.id)}"><span>${esc(e.title)}</span><span class="folio">${esc(e.page)}</span></a></li>`).join('')}</ol></nav></div>`;
}
export function storyPage(section, entries) {
  const i=entries.findIndex(e=>e.id===section.id),next=entries[i+1];
  return `<section class="story"><header class="story-heading"><p>Dubliners</p><h1>${esc(section.title)}</h1></header>
    ${notice}<article id="reading-text" class="reading-surface" data-section="${esc(section.id)}" aria-label="${esc(entries[i].title)}" lang="en"></article>
    <nav class="story-turn" aria-label="After the story"><a href="#contents">Contents</a>
    ${next?`<a href="${readLink(next.id)}" data-start><span>Next story</span><strong>${esc(next.title)}</strong> ${arrow}</a>`:`<a href="#notes">Notes ${arrow}</a>`}</nav></section>`;
}
// Slice existing text and inline elements at UTF-16 boundaries. Structural
// wrappers have no text of their own, so highlights retain their exact offsets.
function sliceNodes(parent,start,end) {
  const fragment=document.createDocumentFragment();
  let offset=0;
  for(const child of parent.childNodes) {
    const next=offset+child.textContent.length;
    if(start<next && end>offset){
      const a=Math.max(0,start-offset),b=Math.min(end,next)-offset;
      if(child.nodeType===Node.TEXT_NODE)fragment.append(child.data.slice(a,b));
      else {const copy=child.cloneNode(false);copy.append(sliceNodes(child,a,b));fragment.append(copy);}
    }
    offset=next;
    if(offset>=end)break;
  }
  return fragment;
}
function layOutVerse(node) {
  const lines=node.textContent.split('\n');
  if(lines.length<2)return;
  let host=node;
  while(host.childNodes.length===1 && host.firstElementChild)host=host.firstElementChild;
  const result=document.createDocumentFragment();
  let offset=0;
  for(const [i,text] of lines.entries()){
    const line=document.createElement('span');line.className='verse-line';
    if(text.startsWith('\u00a0'))line.classList.add('indented');
    line.append(sliceNodes(host,offset,offset+text.length));result.append(line);offset+=text.length;
    if(i+1<lines.length){result.append(sliceNodes(host,offset,offset+1));offset++;}
  }
  host.replaceChildren(result);
}
export function styleSource(container, section) {
  const blocks=new Map(section.blocks.map(b=>[b.id,b]));
  for (const node of container.querySelectorAll('[data-block]')) {
    const block=blocks.get(node.dataset.block);
    if(!block)continue;
    if(block.kind==='verse')layOutVerse(node);
    if(block.text==='\n')node.classList.add('blank-line');
    if(block.text.endsWith('\n\n'))node.classList.add('trailing-pause');
    if(block.after.length===3 || block.after.length===4) {
      const rule=document.createElement('hr');
      rule.className=block.after.length===3?'card-rule':'story-rule';
      node.after(rule);
    }
  }
}
export function notesPage(notes, book, entries, saved, valid) {
  const chapterLabel = note => entries.find(e=>e.id===note.sectionId)?.title || note.sectionId;
  const resume=entries.find(e=>e.id===saved?.sectionId) || entries[0];
  return `<section class="notes-page"><h1>Notes</h1>${notes.length?`<ol>${notes.map(n=>`<li>
    <p class="note-source">${esc(chapterLabel(n))}</p><blockquote data-quote="${esc(n.id)}"></blockquote>
    ${n.note?`<p class="own-note">${esc(n.note)}</p>`:''}<div class="note-actions"><button data-action="edit" data-id="${esc(n.id)}">Edit note</button>
    ${valid(n,book).valid?`<button data-action="context" data-id="${esc(n.id)}">Read in context</button>`:''}</div></li>`).join('')}</ol>`
    :'<p>Select words in a story and choose <strong>Save passage</strong>. You can add a note to any highlight.</p>'}
    <a class="resume-link" href="${readLink(resume.id)}">${saved?'Return to your reading place':'Begin reading'} ${arrow}</a></section>`;
}
export function about(book) {
  const credit=book.context.find(i=>i.label==='Reading text'),print=book.context.find(i=>i.label==='First printing');
  return `<p class="citation">James Joyce, <i>Dubliners</i></p>${[[credit,'Ebook record'],[print,'1914 printing']].filter(([c])=>c).map(([c,label])=>
    `<section class="source-note"><h3>${esc(c.label)}</h3><p>${esc(c.text)}</p><a href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">${label}</a></section>`).join('')}
    <div class="source-links"><a href="https://gutenberg.pglaf.org/cache/epub/2814/pg2814-images.html" target="_blank" rel="noopener noreferrer">Original ebook file</a><button data-action="license">Full ebook license</button><a href="/dubliners/software-license.txt">Reader software license</a></div>`;
}
export function settings(p) {
  return `<form id="settings-form"><fieldset><legend>Page</legend>${['paper','dusk','ink'].map(t=>`<label><input type="radio" name="theme" value="${t}" ${p.theme===t?'checked':''}>${t[0].toUpperCase()+t.slice(1)}</label>`).join('')}</fieldset>
    <label for="size">Type size <output id="size-value">${p.size} px</output></label><input id="size" type="range" min="17" max="36" value="${p.size}">
    <label for="leading">Line spacing</label><input id="leading" type="range" min="1.3" max="2.2" step="0.1" value="${p.leading}">
    <label for="measure">Line length</label><select id="measure"><option value="book" ${p.measure==='book'?'selected':''}>Book</option><option value="wide" ${p.measure==='wide'?'selected':''}>Wide</option></select>
    <button class="primary" type="submit">Apply settings</button></form>
    <details class="records"><summary>Saved place and backups</summary><p>Your place, highlights, and notes stay in this browser. A private bundle contains the book and your records. The file is unencrypted.</p>
    <button data-action="export-bundle">Export private bundle</button><label for="restore-bundle">Restore a reading bundle</label><input id="restore-bundle" type="file" accept=".json">
    <p>You can review the contents before saving. Clearing browser storage removes local records.</p>
    <button data-action="raw-export">Export original recovery data</button></details>`;
}

export function license(book) {
  const text = book.context.filter(item => item.label.startsWith('License text ')).map(item => item.text);
  return `<div class="license-text">${text.join('\n\n').split('\n\n').map(p => `<p>${esc(p)}</p>`).join('')}</div>`;
}

export function noteForm(note) {
  return `<blockquote class="dialog-quote"></blockquote>
  <form id="note-form"><label for="note-text">Note <span class="small">(optional)</span></label>
    <textarea id="note-text" maxlength="50000" rows="3">${esc(note.note || '')}</textarea>
    <div class="dialog-actions"><button class="primary" type="submit">Save on this device</button>
    ${note.id ? '<button type="button" class="text" data-action="delete-note">Remove passage</button>' : ''}
    <button type="button" class="text" data-action="export-draft">Export draft</button></div></form>`;
}
