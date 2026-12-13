import {selectionQuote,excerptSection} from './core.mjs';
export function renderPassage(container,passage,book,hit) {
  container.toggleAttribute('data-omitted-start',!!hit?.omittedStart);
  container.toggleAttribute('data-omitted-end',!!hit?.omittedEnd);
  const omitted=[hit?.omittedStart&&'Earlier text omitted.',hit?.omittedEnd&&'Later text omitted.'].filter(Boolean).join(' ');
  if(omitted)container.setAttribute('aria-description',omitted);else container.removeAttribute('aria-description');
  const section=excerptSection(passage,book);
  renderText(container,section);
  if(hit) {
    const block=section.blocks[0];
    renderText(container,section,[{id:'occurrence',segments:[{blockId:block.id,start:hit.matchStart,end:hit.matchEnd}]}]);
    container.querySelectorAll('mark').forEach(mark=>mark.removeAttribute('data-note'));
  }
}
export function renderText(container, section, notes = []) {
  container.replaceChildren();
  const paired=section.blocks.some(b=>/^ar-\d+-\d+$/.test(b.id)) && section.blocks.some(b=>/^en-\d+-\d+$/.test(b.id));
  container.classList.toggle('quran-pairs',paired);
  let row=null, intro=null;
  for (const block of section.blocks) {
    const node = document.createElement(block.kind === 'heading' ? 'h3' : 'div');
    node.className = `text-block ${block.kind}${block.layout === 'fixed' ? ' fixed-lines' : ''}`;node.dataset.block = block.id;
    if (/^ar-\d+-\d+$/.test(block.id)) {node.dir='rtl';node.lang='ar';} else if (/^en-\d+-\d+$/.test(block.id)) {node.dir='ltr';node.lang='en';}
    if (/^(bism|note|intro|intronote|number|check|checknote|checkintro)-/.test(block.id)) {node.dir='ltr';node.lang='en';}
    if(block.layout==='fixed') {node.tabIndex=0;node.setAttribute('role','group');node.setAttribute('aria-label','Fixed source lines; scroll horizontally when needed');}
    const quranEdition=container.dataset.quranExact==='true';
    const split=quranEdition&&block.id==='en-1-7'&&block.text.length===115?43:quranEdition&&block.id==='en-106-4'&&block.text.length===67?33:null;
    if(quranEdition){let m=block.id.match(/^en-(1|106)-(\d+)$/);if(m){let n=Number(m[2]);if(m[1]==='1'&&n>1)node.dataset.print=String(n-1);if(m[1]==='106')node.dataset.print=String(n);}}
    const arabic=quranEdition&&/^ar-\d+-\d+$/.test(block.id);
    const first=block.id.match(/^ar-(\d+)-1$/),surah=first?Number(first[1]):0;
    const prefix=arabic&&first&&surah!==1&&surah!==9?block.text.match(/^(?:\S+\s+){4}/u)?.[0]:null;
    const basmalaSplit=prefix?.length??null;if(basmalaSplit!==null)node.dataset.basmala='true';
    const groups=arabic?[...block.text.matchAll(/\S+ +[\u06d6-\u06ed]+/gu)].map(m=>({start:m.index,end:m.index+m[0].length})):[];
    const highlights = notes.flatMap(note => note.segments.filter(s => s.blockId === block.id).map(s => ({...s,id:note.id})));
    const points = [...new Set([0,block.text.length,...(split===null?[]:[split]),...(basmalaSplit===null?[]:[basmalaSplit]),...groups.flatMap(g=>[g.start,g.end]),...block.marks.flatMap(m => [m.start,m.end]),...highlights.flatMap(h => [h.start,h.end])])].sort((a,b) => a-b);let group=null,groupStart=-1;
    for (let i = 0; i < points.length - 1; i++) {
      const start = points[i], end = points[i+1];if(start===split){node.append(document.createElement('br'));let label=document.createElement('span');label.className='quran-print-marker';label.dataset.print=block.id==='en-1-7'?'7':'5';label.setAttribute('aria-label',`Pickthall verse ${label.dataset.print}`);node.append(label);group=null;groupStart=-1;}if(start===basmalaSplit){node.append(document.createElement('br'));let marker=document.createElement('span');marker.className='quran-basmala-marker';marker.dataset.ref=`${surah}:1`;marker.setAttribute('aria-label',`Ayah ${surah}:1`);node.append(marker);group=null;groupStart=-1;}let leaf = document.createTextNode(block.text.slice(start,end));
      for (const mark of block.marks.filter(m => m.start <= start && m.end >= end)) {const wrapper = document.createElement(mark.kind);wrapper.append(leaf);leaf = wrapper;}
      const active = highlights.filter(h => h.start <= start && h.end >= end);
      if (active.length) {const mark = document.createElement('mark');mark.dataset.note = active[0].id;mark.append(leaf);leaf = mark;}
      const binding=groups.find(g=>start>=g.start&&end<=g.end);if(binding){if(groupStart!==binding.start){group=document.createElement('span');group.className='quran-no-break';groupStart=binding.start;node.append(group);}group.append(leaf);}else{group=null;groupStart=-1;node.append(leaf);}
    }
    if (!paired) { container.append(node,document.createTextNode(block.after)); continue; }
    let match;
    if ((match=block.id.match(/^ar-(\d+)-(\d+)$/))) {
      row=document.createElement('div');row.className='quran-row';row.dataset.ref=`${match[1]}:${match[2]}`;container.append(row);
      node.dataset.ref=`${match[1]}:${match[2]}`;row.append(node);
    } else if ((match=block.id.match(/^en-(\d+)-(\d+)$/))) {node.dataset.ref=`${match[1]}:${match[2]}`;row.append(node);
    } else if (/^bism-/.test(block.id)) {node.classList.add('quran-bism');row.append(node);
    } else if (/^note-/.test(block.id)) {let detail=document.createElement('details');detail.className='quran-note';let summary=document.createElement('summary');summary.textContent='Pickthall’s note';detail.append(summary,node);row.append(detail);
    } else if (/^intro-|^intronote-|^checkintro-/.test(block.id)) {if(!intro){intro=document.createElement('details');intro.className='quran-intro';let summary=document.createElement('summary');summary.textContent='Pickthall’s introduction and notes';intro.append(summary);container.append(intro);}intro.append(node,document.createTextNode('\n\n'));
    } else {node.classList.add('quran-qualification');(row||container).append(node);if(quranEdition&&/^check-(4|12|15|20|31)-\d+$/.test(block.id)){node.hidden=true;let status=document.createElement('p');status.className='quran-qualification';status.textContent=block.id==='check-12-109'?'The source flags this reading. Its wording appears legible in the 1930 scan; the flag remains pending independent review.':'The 1930 scan is obscured at this verse. The transcription remains provisional.';(row||container).append(status);}}

  }
}
function offset(root,node,end) {const r = document.createRange();r.selectNodeContents(root);r.setEnd(node,end);return r.toString().length;}
export function readSelection(container, book, section) {
  const sel = getSelection();if (!sel || !sel.rangeCount || sel.isCollapsed) return null;
  const range = sel.getRangeAt(0);
  if (!container.contains(range.startContainer) || !container.contains(range.endContainer)) return null;
  const segments = [];
  for (const node of container.querySelectorAll('[data-block]')) {
    if (!range.intersectsNode(node)) continue;
    const text = node.textContent, start = node.contains(range.startContainer) ? offset(node,range.startContainer,range.startOffset) : 0;
    const end = node.contains(range.endContainer) ? offset(node,range.endContainer,range.endOffset) : text.length;
    if (end > start) segments.push({blockId:node.dataset.block,start,end,quote:text.slice(start,end),prefix:text.slice(Math.max(0,start-40),start),suffix:text.slice(end,end+40)});
  }
  if (!segments.length || segments.length > 500) return null;
  return {bookId:book.id,revision:book.source.sha256,sectionId:section.id,segments,quote:selectionQuote(section,segments)};
}
