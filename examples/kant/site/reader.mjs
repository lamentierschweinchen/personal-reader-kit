import {checkImport} from './kant-import.mjs'
import {works,code,blockId,voice,landmarks} from './map.mjs'
import {renderText,readSelection} from './text.mjs'
import {loadState,updateState} from './db.mjs'
import {newState,anchorStatus,mergeBackup} from './core.mjs'
import {createBundle,validateBundle} from './bundle.mjs'
import {gallery,artwork,caption,detail,picture} from './gallery.mjs'
import {entries,studies,quotations,plates} from './studies.mjs'
const $=(s,root=document)=>root.querySelector(s), all=(s,root=document)=>[...root.querySelectorAll(s)]
const main=$('main'), dialog=$('dialog'), body=$('#body')
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const btn=(a,t,v='',c='')=>`<button data-a="${a}" data-v="${esc(v)}" class="${c}">${esc(t)}</button>`
const link=(t,u)=>`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`
const arrow='<svg width="22" height="16" stroke="currentColor" fill="none" aria-hidden="true"><path d="M1 8H20M13 1L20 8L13 15"/></svg>'
const credit='https://creativecommons.org/licenses/by/4.0/'
const academy='https://groundlaying.appspot.com/1903.html'
const share='https://creativecommons.org/licenses/by-nc-sa/3.0/'
let books,notes,inline,scholars,pages,tables,state,id,sec,points,position,selected,draft,stack=[],timer,saving,restoreY,returnFocus
const section=(b,s)=>books[b]?.sections.find(x=>x.id===s)
const shelfTitle=b=>({'practical-en':'Critique of Practical Reason','judgment-en':'Critique of Judgment'}[b]||books[b].title)
const label=b=>(b.endsWith('en')?'English · ':'')+voice[b]
const markAt=(n,b)=>code(b)===n[0]?blockId(b.endsWith('en')?n[2]:b.endsWith('-a')?n[11]:n[3]):null
const say=message=>{
 clearTimeout(timer);$('#toast').hidden=false;$('#toast').textContent=message
 timer=setTimeout(()=>$('#toast').hidden=true,4200)
}
function warn(){ $('#warn').hidden=false;$('#warn').textContent='Storage unavailable. Places and changes may not be saved. Keep this tab open.' }
async function change(fn){
 const updated=await updateState(current=>fn(current) ?? current)
 if(updated.revision>state.revision)state=updated
}
function appearance(){
 const {theme,size,leading,measure,focus}=state.prefs
 const r=document.documentElement
 r.dataset.theme=theme
 r.style.setProperty('--size',size+'px');r.style.setProperty('--leading',leading)
 r.style.setProperty('--measure',measure==='wide'?'45rem':'38rem')
 document.body.classList.toggle('focus',Boolean(focus&&id))
 $('#quiet').hidden=true
 setBar()
}
function setBar(){document.documentElement.style.setProperty('--bar',$('header').offsetHeight+'px')}
function letter(node,offset){
 const w=document.createTreeWalker(node,NodeFilter.SHOW_TEXT)
 while(w.nextNode()){
  const t=w.currentNode
  if(offset<t.length){
   const r=document.createRange();r.setStart(t,offset);r.setEnd(t,offset+1)
   return r.getBoundingClientRect()
  }
  offset-=t.length
 }
 return node.getBoundingClientRect()
}
const edge=()=>Math.max(0,$('.tools')?.getBoundingClientRect().bottom||0)+16
function capture(){
 const top=edge(), els=all('#text [data-block]')
 const el=els.find(x=>x.getBoundingClientRect().bottom>top)||els.at(-1)
 let a=0,b=el.textContent.length-1
 if(scrollY>0)while(a<b){
  const mid=(a+b)>>1
  if(letter(el,mid).bottom<=top)a=mid+1
  else b=mid
 }
 return {sectionId:sec.id,blockId:scrollY<2?null:el.dataset.block,offset:a,delta:letter(el,a).top-top,ratio:0,revision:books[id].source.sha256}
}
function move(pos){
 const el=pos?.blockId&&$('#text [data-block="'+pos.blockId+'"]')
 if(!el){scrollTo(0,0);return}
 for(let i=0;i<2;i++)scrollBy(0,letter(el,pos.offset||0).top-edge()-Math.min(100,pos.delta||0))
}
function remember(){
 clearTimeout(saving)
 if(!id)return
 const key=id,p=position
 return change(s=>{s.positions[key]=p;s.lastBook=key}).catch(warn)
}
function shelf(){
 id=sec=null;appearance()
 const last=state.lastBook
 main.innerHTML=`<section class="hero"><div><small>Three Critiques · Two shorter works</small><h1>Immanuel<br><i>Kant</i></h1>
 <button class="essay" data-a="companion">The companion ${arrow}</button></div>
 <button class="cover" data-a="art" data-v="orrery" aria-label="The moving observer · Read with the orrery">${picture('orrery')}<span>Pether · 1768 &nbsp; / &nbsp; The moving observer ${arrow}</span></button></section>
 ${books[last]?btn('resume','Continue · '+label(last)+' · '+section(last,state.positions[last]?.sectionId)?.title,last,'resume'):''}
 ${Object.values(works).map(([b,...de],i)=>`<div class="work"><span>${['I','II','III','IV','V'][i]}</span><div><button class="title" data-a="resume" data-v="${b}">${esc(shelfTitle(b))} ${arrow}</button><div class="editions">${[b,...de].map(k=>btn('resume',label(k),k)).join('')}</div></div></div>`).join('')}
 <button class="feature" data-a="companion"><small>Companion · Selected scholarship</small><strong>Patricia Kitcher and Paul Guyer ${arrow}</strong><span>With Julian Wuerth, Kate Moran and Reed Winegar</span></button>`
 scrollTo(0,0);main.focus({preventScroll:true})
}
function render(target,s,pos){
 id=target;sec=section(id,s)||books[id].sections[0];points=landmarks(books,id,sec.id)
 const book=books[id],i=book.sections.indexOf(sec)
 appearance()
 main.innerHTML=`<div class="tools">${btn('contents','Contents')}${btn('switch',id.endsWith('en')?'Deutsch':'English')}${btn('search','Find')}${btn('focus','Focus')}</div>
 <section class="sheet"><small>${esc(book.title)}</small><h1 lang="${book.language}">${esc(sec.title)}</h1>
 <div class="byline">${btn('switch',label(id))} · ${i+1} of ${book.sections.length} ${code(id)==='ground'?btn('aa','German notes · AA'):''}</div>
 <article data-book="${id}" data-section="${sec.id}" lang="${book.language}" id="text"></article>
 <div class="turn">${i?btn('open','Previous · '+book.sections[i-1].title,id+'/'+book.sections[i-1].id):''}
 ${book.sections[i+1]?btn('open','Next · '+book.sections[i+1].title,id+'/'+book.sections[i+1].id):btn('home','Back to the collection')}</div></section>`
 const root=$('#text')
 renderText(root,sec,state.notes.filter(n=>n.bookId===id&&n.sectionId===sec.id&&anchorStatus(n,book).valid))
 decorate(root,id,sec)
 main.focus({preventScroll:true})
 move(pos);position=capture();remember()
}
function go(b,s,p,replace=false){
 if(dialog.open)closeAll()
 if(id)remember()
 const route=b?'#'+b+'/'+s:'#books'
 if(location.hash!==route)history[replace?'replaceState':'pushState']({},'',route)
 $('#toast').hidden=true
 if(b)render(b,s,p);else shelf()
}
function resume(b,s){
 const p=state.positions[b]
 const saved=p?.revision===books[b].source.sha256&&(!s||s===p.sectionId)?p:null
 go(b,s||saved?.sectionId||(['practical','judgment'].includes(code(b))?'preface':books[b].sections[0].id),saved)
}
function direct(){
 let [b,s]=location.hash.slice(1).split('/')
 if(books[b]?.sections&&section(b,s))resume(b,s)
 else go(null,null,null,true)
}
function grid(el,[columns,cells]){
 const fragment=document.createDocumentFragment()
 let offset=0
 // Partition the already highlighted text into cells. Range handles inline
 // emphasis and selections crossing cell boundaries without new text nodes.
 for(const [end,span] of cells){
  let remaining=end-offset
  const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT)
  while(walker.nextNode()&&walker.currentNode.length<remaining)remaining-=walker.currentNode.length
  const range=new Range()
  range.setStart(el,0);range.setEnd(walker.currentNode,remaining)
  const cell=document.createElement('span')
  cell.append(range.extractContents())
  cell.style.gridColumn='span '+span
  fragment.append(cell)
  offset=end
 }
 el.replaceChildren(fragment)
 el.style.gridTemplateColumns='repeat('+columns+',minmax('+(columns>3?'11em':'8em')+',1fr))'
 el.classList.add('tabular')
}
function scrollCue(el,lang){
 const cue=document.createElement('span')
 cue.className='scroll-cue'
 cue.lang=lang
 cue.innerHTML=(lang==='de'?'Seitlich scrollen':'Scroll sideways')+arrow
 el.before(cue)
 const update=()=>{cue.hidden=el.scrollWidth<=el.clientWidth+1}
 update()
 const observer=new ResizeObserver(update)
 observer.observe(el)
}
function decorate(root,b,s){
 for(const el of all('[data-block]',root)){
  const key=el.dataset.block
  const p=points?.find(x=>x.targets[b]===key)
  if(b===id&&s===sec&&p&&books[b].language==='de'&&el.textContent.length<220)el.classList.add('subhead')
  if(b.startsWith('pro')&&/^§\s*\d+/.test(el.textContent))el.classList.add('numbered')
  if(b.startsWith('critique-de')&&/^\*+\s/.test(el.textContent))el.classList.add('note')
  const table=tables[[b,s.id,key].join('/')]
  if(table)grid(el,table)
  if(el.classList.contains('fixed-lines'))scrollCue(el,books[b].language)
  const ranges=inline[[b,s.id,key].join('/')]
  if(ranges){
   const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),chunks=[]
   let start=0
   while(w.nextNode()){chunks.push([start,w.currentNode]);start+=w.currentNode.length}
   for(const [a,z] of ranges.toReversed()){
    const [i,first]=chunks.findLast(([pos])=>pos<=a)
    const [j,last]=chunks.findLast(([pos])=>pos<z)
    const r=document.createRange();r.setStart(first,a-i);r.setEnd(last,z-j)
    const part=document.createElement('span');part.className='inline';part.setAttribute('role','note')
    part.append(r.extractContents());r.insertNode(part)
   }
  }
  if(s.id!=='source-notes'||b==='judgment-en')for(const sup of all('sup',el)){
   // The Academy apparatus also uses superscripts for line numbers.
   // Bracketed calls alone refer to its endnotes.
   const n=sup.textContent.match(b.endsWith('-de')?/^\[(\d+)\]$/:/^(?:\[)?(\d+)(?:\])?$/)?.[1]
   if(!n||!books[b].sections.some(u=>u.blocks.some(t=>t.id==='note-'+n)))continue
   sup.tabIndex=0;sup.role='button';sup.dataset.a='source';sup.dataset.v=b+'/'+n;sup.setAttribute('aria-label','Open note '+n)
  }
  if(root.id==='text'){
   const k=notes.findIndex(n=>s.id===n[1]&&markAt(n,b)===key)
   if(k!==-1)el.insertAdjacentHTML('beforebegin',btn('choice','Translation · '+notes[k][5],k,'marginal'))
   if(b==='ground-en'&&el.classList.contains('note')){
    const num=all('.note',root).indexOf(el)
    const n=num+({common:0,formulae:2,freedom:16}[s.id])
    el.insertAdjacentHTML('afterend',btn('german','Deutsch · AA 4:'+scholars.academy[n].page,n,'marginal'))
   }
  }
 }
}
function panel(title,html,init=()=>{},back=true){
 if(!dialog.open){
  $('#toast').hidden=true
  returnFocus=document.activeElement;restoreY=scrollY;dialog.showModal();document.body.classList.add('modal')
 }else if(back){
  stack.push({title:$('#heading').textContent,scroll:dialog.scrollTop,nodes:[...body.childNodes],focus:document.activeElement})
 }
 $('#heading').textContent=title
 body.innerHTML=(stack.length?btn('back','Back · '+stack.at(-1).title,'','back'):'')+html
 init();dialog.scrollTop=0;$('.top button').focus({preventScroll:true})
}
function closeAll(){
 stack=[];draft=null
 dialog.close();document.body.classList.remove('modal')
 body.replaceChildren()
 returnFocus?.focus?.({preventScroll:true})
 scrollTo(0,restoreY)
 if(id)move(position)
}
function back(){
 if(draft&&$('#memo')?.value!==draft.note&&!confirm('Discard this unsaved change?'))return
 draft=null
 if(!stack.length)return closeAll()
 const prev=stack.pop()
 body.replaceChildren(...prev.nodes);$('#heading').textContent=prev.title
 dialog.scrollTop=prev.scroll;prev.focus?.focus?.({preventScroll:true})
}
function contents(){
 const current=points.map(m=>btn('open',m.name,id+'/'+sec.id+'/'+m.targets[id]+(m.offsets[id]?'/'+m.offsets[id]:''),'jump')).join('')
 const pagination=sec.blocks.flatMap(t=>(pages[[id,sec.id,t.id].join('/')]||[]).map(page=>btn('open',page,id+'/'+sec.id+'/'+t.id,'jump'))).join('')
 panel('Contents',`<small>${esc(books[id].title)} · ${label(id)}</small><h2>${esc(sec.title)}</h2>
 ${current?'<div class="jumps">'+current+'</div>':''}
 ${pagination?'<details><summary>'+(id.endsWith('de')?'Academy V':'Bernard')+' · Printed pages</summary><p class="meta">Each number opens the paragraph or heading at the page break.</p><div class="jumps">'+pagination+'</div></details>':''}
 <h3>All sections</h3>${books[id].sections.map(s=>btn('open',s.title,id+'/'+s.id,'row')).join('')}`)
}
function languages(){
 const current=sec.blocks.findIndex(b=>b.id===position.blockId)
 const m=points.findLast(p=>p.index<current||p.index===current&&(p.offsets[id]||0)<=position.offset+130)
 let html='<small>'+label(id)+'</small><h2>'+esc(sec.title)+'</h2>'
 for(const key of works[code(id)].filter(k=>k!==id)){
  const has=sec.id!=='source-notes'&&section(key,sec.id)
  const saved=state.positions[key]
  const parallel=sec.id==='front'||(sec.id==='paralogisms'||sec.id==='deduction'||sec.id==='intro')&&(id.endsWith('-a')||key.endsWith('-a'))
  const exact=m?.targets[key]
  const target=has?sec.id:sec.id.startsWith('preface-')?'preface-'+key.at(-1):books[key].sections[0].id
  html+='<h3>'+label(key)+'</h3>'
  if(!has||parallel||m&&!exact)html+='<p class="meta">'+(!has?'No counterpart in this witness. Choose a separate reading.':parallel?'Different versions. Compare the section opening without assuming parallel arguments.':'This landmark has no paired passage here. The section opens independently.')+'</p>'
  if(saved&&saved.sectionId===sec.id)html+=btn('resume','Return to saved place · '+sec.title,key,'row')
  if(has&&exact)html+=btn('open','Corresponding landmark · '+m.name,key+'/'+target+'/'+exact+(m.offsets[key]?'/'+m.offsets[key]:''),'row')
  html+=btn('open',(has?'Section opening · ':'Open · ')+section(key,target).title,key+'/'+target,'row')
  if(saved&&saved.sectionId!==sec.id)html+=btn('resume','Return to saved place · '+section(key,saved.sectionId)?.title,key,'row')
 }
 panel('Change edition',html+'<p class="meta">Each edition keeps its own place. Landmarks open at the start of the named argument or numbered section.</p>')
}
function showBlocks(root,blocks,lang='en'){
 root.lang=lang;renderText(root,{blocks})
}
function visit(b,s,k,offset=0){
 const unit=section(b,s),i=unit.blocks.findIndex(x=>x.id===k),slice=unit.blocks.slice(Math.max(0,i-1),i+4)
 panel('Passage · '+label(b),`<small>${label(b)} · ${esc(unit.title)}</small><div class="excerpt"></div>${btn('open','Continue reading here',b+'/'+s+'/'+k+'/'+offset,'row')}`,()=>{
  const root=$('.excerpt',body)
  showBlocks(root,slice,books[b].language);decorate(root,b,unit)
  const node=$('[data-block="'+k+'"]',root);node.classList.add('target')
 })
 const node=$('.target',body)
 dialog.scrollTop+=letter(node,offset).top-$('.top').getBoundingClientRect().bottom-($('.back',body)?.offsetHeight||0)-22
}
function sourceNote(b,n){
 const s=books[b].sections.find(s=>s.blocks.some(x=>x.id==='note-'+n)),i=s.blocks.findIndex(x=>x.id==='note-'+n)
 let end=i+1
 if(s.id==='source-notes')while(end<s.blocks.length&&!s.blocks[end].id.startsWith('note-'))end++
 panel(label(b)+' · Note '+n,'<div class="excerpt"></div>',()=>{
  const root=$('.excerpt',body)
  showBlocks(root,s.blocks.slice(i,end),books[b].language)
  decorate(root,b,s)
 })
}
function german(i){
 const n=scholars.academy[i]
 panel('Akademie · 4:'+n.page,'<div class="excerpt"></div>'+orr(),()=>showBlocks($('.excerpt',body),n.blocks,'de'))
}
function orr(){return `<p class="meta">${link('Grundlegung · Prussian Academy edition, 1903',academy)}. German footnotes transcribed by Stephen Orr © 2014. ${link('CC BY-NC-SA 3.0',share)}. Excerpted with line numbers removed and continued notes joined. Adaptation under the same license.</p>`}
function choices(){
 panel('Translation choices',Object.entries(works).map(([w,[b]])=>'<h3>'+esc(books[b].title)+'</h3>'+notes.map((n,i)=>n[0]===w?btn('choice',n[5]+' · '+n[4],i,'row'):'').join('')).join(''))
}
function choice(i){
 const n=notes[i], [w,s,x,y,r,t,e,g,option,why,c]=n, [en]=works[w]
 const buttons=works[w].filter(b=>markAt(n,b)).map(b=>btn('visit',label(b)+' · '+section(b,s).title,[b,s,markAt(n,b),section(b,s).blocks.find(x=>x.id===markAt(n,b)).text.indexOf(b===en?e:g)].join('/'),'row')).join('')
 panel('Translation',`<small>${r}</small><h2>${esc(t)}</h2><div class="compare"><small>${voice[en]}</small><p>${esc(e)}</p><small>${w==='critique'?(n[11]?'Deutsch A & B':'Deutsch B'):'Deutsch'}</small><p lang="de">${esc(g)}</p></div><p><i>${esc(option)}</i></p><p>${esc(why)}</p>${c?link(...c):''}${i===3?link('Meiklejohn · 1855, p. 81','https://en.wikisource.org/wiki/Page:Critique_of_Pure_Reason_1855_Meiklejohn_tr.djvu/123'):''}${i===8?btn('source','Carus · Note 2','pro-en/2','row'):''}${i===9?btn('visit','Carus · Publishers’ preface','pro-en/front/b0035','row'):''}${buttons}`)
}
function byline(key){
 const {name,title,publication,pdf,doi,part,printed}=entries[key]
 const notes=key==='kitcher'?link('Kitcher’s translation notes 4–6 · p. 298',printed(298)):''
 return `<p class="meta">© ${esc(name)}, 2024. ${link(title,doi)} ${esc(publication)} ${link('Printed selection · '+part,pdf)}${notes} ${link('CC BY 4.0',credit)} Excerpted and reflowed. Editorial links and omissions are marked.</p>`
}
function visitLink([title,b,s,id,phrase],style='row'){
 const offset=phrase?section(b,s).blocks.find(t=>t.id===blockId(id)).text.indexOf(phrase):0
 return btn('visit',title,[b,s,blockId(id),offset].join('/'),style)
}
function artView(key){
 const a=gallery[key]
 panel(a.artist,`${artwork(key)}${visitLink(plates[key])}${key==='waterfall'?btn('chapter','Winegar on the sublime','winegar','row'):''}`)
}
function companion(){
 panel('Companion',studies.map(([loc,author,reply])=>{
  const x=entries[author]
  return `<section class="study-index"><small>${esc(loc)}</small>
   <button class="essay-title" data-a="chapter" data-v="${author}">
   <strong>${x.name}</strong><i>${x.title} ${arrow}</i></button>
   ${reply?btn('chapter','Paul Guyer · Response to '+x.name.split(' ').at(-1),reply,'reply-link'):''}
   </section>`
 }).join('')+`<p class="meta">Selected passages from published scholarship. Introductions and links to Kant are editorial.</p>
 <small>Four works of art</small><section class="portfolio">${Object.keys(plates).map(k=>
  `<button data-a="art" data-v="${k}">${picture(k)}${gallery[k].artist}</button>`).join('')}</section>`)
}
function chapter(key){
 const {name,title,part,context,links}=entries[key]
 const [loc,lead,answer]=studies.find(([,a,b])=>key===a||key===b)
 const author=entries[lead].name,reply=answer===key
 const art=({moran:'moon',winegar:'waterfall',kitcher:'orrery'})[key]
 panel(name,`<section class="paper">
 <small>${reply?'To '+author:loc}</small><h2>${esc(title)}</h2>
 <div class="paper-signature">${name}</div><div class="meta">${part}</div>
 <aside class="editor"><b>Editor’s note</b> ${esc(context)}
 ${key==='law'||key==='taste'?link('Quoted lines in the printed reply',entries[key].printed(key==='law'?128:133)):''}</aside>
 <article data-author="${key}"></article>
 ${answer?btn('chapter',reply?author+' · Read the argument':'Paul Guyer · Read the response',reply?lead:answer,'reply-link'):''}
 <section class="primary-links"><small>In Kant · Editorial links</small>
 ${links.map(v=>visitLink(v)).join('')}
 ${art?btn('art',gallery[art].artist+' · '+gallery[art].title,art,'row'):''}</section>
 <details><summary>Publication & license</summary>${byline(key)}</details>
 </section>`,()=>{
  const root=$('[data-author]',body)
  for(const block of scholars.selections[key]){
   if(block.gap){
    const extra=block.locator?link(block.locator.label,entries[key].printed(block.locator.page)):''
    root.insertAdjacentHTML('beforeend',`<aside class="quotation">${link(block.gap,entries[key].printed(block.page))}${extra}</aside>`)
    continue
   }
   if(block.omission){
    root.insertAdjacentHTML('beforeend',`<aside class="quotation"><span>Quotation omitted · ${block.omission}</span>${visitLink(quotations[block.omission])}</aside>`)
    continue
   }
   const part=document.createElement('div')
   showBlocks(part,[block])
   root.append(...part.childNodes)
  }
  for(const sup of all('sup',root)){
   const n=sup.textContent
   sup.tabIndex=0;sup.role='button';sup.dataset.a='scholar-note';sup.dataset.v=key+'/'+n
   sup.setAttribute('aria-label',name+' · Note '+n)
  }
 })
}
function scholarNote(key,n){
 const note=scholars.notes[key][n],entry=entries[key]
 panel(entry.name+' · Note '+n,`<div class="excerpt"></div>${link('Printed note · p. '+note.page,entry.printed(note.page))}`,()=>showBlocks($('.excerpt',body),[note]))
}
function bibliography(){
 panel('Editions & sources',`<p>Five complete works as transmitted by the selected electronic texts. Section labels, links, introductions and translation notes are editorial. The companion selections are by their named authors. A and B refer to pages of the 1781 and 1787 printings. AA refers to volume and page of the Academy edition.</p>
 ${Object.values(books).map(book=>`<h3>${esc(book.title)} · ${voice[book.id]}</h3><p class="meta">${esc(book.edition)}. ${esc(book.source.description)}</p>${book.context.map(c=>link(c.label,c.url)).join('')}`).join('')}
 <p>This free, noncommercial collection combines historical texts with separately licensed material. The linked catalog records describe US copyright status. Use the individual source notices when reusing an item. The German editions of the shorter works use the Kolimo+ repository files, including their noncommercial source notices.</p><h3>Reading the witnesses</h3>
 <p>The English Critique of Pure Reason here runs from Kant’s first preface through the History of Pure Reason. The 1855 printing has additional matter including the translator’s preface. The German editions have their own preliminary material, Introductions, Deductions and Paralogisms. Neither German text is a line-by-line key to Meiklejohn. The source repeats “objects, objects” in the Aesthetic and has its own section numbering.</p>
 <p>Carus’s text includes the publishers’ preface, Kant’s appendix and 47 notes. Its transcriber records omitted supplemental matter and contents, though a short contents list survives. The German review after the appendix is separate from Kant’s text. The German Groundwork gives “Harknoch” on the title page and carries just two inline notes. Compare the full set of 18 Academy notes separately.</p>
 ${btn('aa','German Groundwork notes','','row')}${orr()}
 <p>These are reflowed transcriptions. White space is normalized in running prose. Tables retain fixed lines and may scroll sideways. The digital covers and website furniture are excluded. In the later Critiques, running line numbers and electronic paragraph counters are omitted. Contents gives the blocks containing printed page breaks for Bernard and the Academy texts. Their footnotes have separate numbering. German Academy page references use the 1913 volume, with textual bases of 1788 and 1793. The second and third Critiques first appeared in 1788 and 1790. Printed sources can differ in spelling, typography and wording.</p>
 ${link('Original A and B printings · Berlin-Brandenburg Academy','https://kant.bbaw.de/de/abt-i/die-drei-kritiken')}
 ${link('F. Max Müller · Critique of Pure Reason, Macmillan 1922','https://dev.oll.libertyfund.org/titles/ller-critique-of-pure-reason/read')}
 <h3>Companion readings</h3>${Object.keys(entries).map(byline).join('')}
 <h3>Pictures</h3><p>The prints and paintings are visual comparisons. Close views and the reflection of the shell are viewing aids.</p>
 ${Object.keys(gallery).map(k=>'<figure>'+caption(k)+'</figure>').join('')}
 <p>Your notes and reading positions stay in this browser unless you export them. Project Gutenberg’s U.S. status does not establish reuse rights elsewhere. External references need a connection.</p>
 ${link('Reader software · MIT license','./LICENSE.txt')}${link('Project Gutenberg · License','https://www.gutenberg.org/policy/license.html')}`)
}
function notebook(){
 panel('Notes','<p class="meta">Select words in a book to keep a passage in this browser.</p>'+state.notes.toReversed().map(n=>`<section><small>${esc(voice[n.bookId]||n.bookId)} · ${esc(section(n.bookId,n.sectionId)?.title||n.sectionId)}</small><blockquote>${esc(n.quote)}</blockquote><p class="memo">${esc(n.note)}</p>${anchorStatus(n,books[n.bookId]).valid?btn('visit','View passage',[n.bookId,n.sectionId,n.segments[0].blockId,n.segments[0].start].join('/'),'row'):'Edition unavailable'}${btn('edit','Edit note',n.id)}</section>`).join('')+btn('settings','Backup & reading settings','','row'))
}
function edit(n){
 draft=n
 panel('Passage note',`<label for="memo">Note in this browser · ${esc(voice[n.bookId])}</label><textarea id="memo" rows="5" maxlength="50000">${esc(n.note)}</textarea>
 <div role="alert" id="problem"></div>${btn('commit','Save','','primary')}${state.notes.some(x=>x.id===n.id)?btn('remove','Delete note'):''}<blockquote>${esc(n.quote)}</blockquote>`)
 $('#memo').focus({preventScroll:true})
}
async function submit(remove){
 const next={...draft,note:$('#memo').value,updated:Date.now()}
 if(remove&&!confirm('Delete this note and its highlight?'))return
 try{
  await change(s=>{
   const prev=s.notes.find(n=>n.id===next.id)
   if(prev?.updated!==draft.updated)throw Error()
   s.notes=s.notes.filter(n=>n.id!==next.id)
   if(!remove)s.notes.push(next)
  })
 }catch{
  $('#problem').textContent='Change not saved. Check storage or a newer edit in another tab. Your draft is still here.'
  $('#problem').scrollIntoView({block:'center'});return
 }
 closeAll()
 if(id)render(id,sec.id,position)
 say(remove?'Note deleted':'Saved in this browser')
}
function settings(){
 const p=state.prefs
 panel('Reading settings',`<h3>Type size · ${p.size}</h3>${btn('size','Smaller',-2)}${btn('size','Larger',2)}
 <h3>Page</h3>${['paper','ink','dusk'].map(t=>btn('theme',t,t,t===p.theme?'primary':'')).join('')}
 <h3>Lines</h3>${btn('leading',p.leading>=1.8?'Closer spacing':'More spacing')}${btn('measure',p.measure==='wide'?'Narrower column':'Wider column')}
 <h3>Private backup</h3><p class="meta">Saves notes, selected words, places and settings. Keep the file private. Restore merges notes and fills missing places without replacing current settings.</p>
 ${btn('export','Download backup','','row')}<label>Merge backup <input type="file" id="import" accept=".json"></label><p role="status" id="backup"></p>${btn('sources','Editions & sources','','row')}`,()=>{},$('#heading').textContent!=='Reading settings'||!body.children.length)
}
function search(){
 panel('Find in this edition',`<label>${label(id)}<input type="search" id="term" placeholder="Word or phrase"></label><div id="results"></div>`)
 $('#term').focus()
}
document.addEventListener('input',e=>{
 if(e.target.id!=='term')return
 const q=e.target.value.trim(),out=$('#results')
 if(!q){out.replaceChildren();return}
 const results=[]
 const re=new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'iu')
 for(const s of books[id].sections)for(const b of s.blocks){
  const n=b.text.search(re)
  if(n>=0)results.push(btn('visit',s.title+' · '+b.text.slice(Math.max(0,n-35),n+q.length+54),[id,s.id,b.id,n].join('/'),'row'))
 }
 out.innerHTML='<p class="meta">'+results.length+' matching paragraphs</p>'+results.join('')
})
document.addEventListener('change',async e=>{
 if(e.target.id!=='import'||!e.target.files.length)return
 const output=$('#backup')
 try{
  const bundle=await validateBundle(JSON.parse(await e.target.files[0].text()))
  if(bundle.books.length)throw Error()
  const result=checkImport(bundle.state,books)
  await change(s=>mergeBackup(s,bundle.state));output.textContent=result
 }catch{output.textContent='Could not merge. Check the Kant backup and browser storage.'}
})
async function act(button){
 if(!books)return
 const {a,v=''}=button.dataset,[b,s,k,offset]=v.split('/')
 switch(a){
  case 'close':if(!draft||$('#memo').value===draft.note||confirm('Discard this unsaved change?'))closeAll();break
  case 'back':back();break
  case 'home':go();break
  case 'resume':resume(b);break
  case 'open':go(b,s,{blockId:k,offset:Number(offset)||0});break
  case 'contents':contents();break
  case 'visit':visit(b,s,k,Number(offset)||0);break
  case 'switch':languages();break
  case 'choices':choices();break
  case 'choice':choice(+v);break
  case 'source':sourceNote(b,s);break
  case 'german':german(+v);break
  case 'aa':panel('German notes · Groundwork',orr()+scholars.academy.map((n,i)=>btn('german','AA 4:'+n.page+' · '+n.blocks[0].text.slice(0,51)+'…',i,'row')).join(''));break
  case 'detail':detail(button,v);break
  case 'companion':companion();break
  case 'art':artView(v);break
  case 'scholar-note':scholarNote(b,s);break
  case 'chapter':chapter(v);break
  case 'sources':bibliography();break
  case 'notes':notebook();break
  case 'search':search();break
  case 'save':if(selected)edit({...selected,id:crypto.randomUUID(),note:''});break
  case 'edit':edit(state.notes.find(n=>n.id===v));break
  case 'commit':case 'remove':await submit(a==='remove');break
  case 'settings':settings();break
  case 'export':{
   try{
    const backup=await createBundle({books:[],state:await loadState()})
    const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([JSON.stringify(backup)],{type:'application/json'}))
    link.download='kant.reader-bundle.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
   }catch{$('#backup').textContent='Backup failed. Check browser storage.'}
   break
  }
  case 'focus':case 'theme':case 'size':case 'measure':case 'leading':{
   const p={...state.prefs}
   if(a==='focus'){p.focus=!p.focus;$('#toast').hidden=true}
   if(a==='theme')p.theme=v
   if(a==='size')p.size=Math.max(17,Math.min(35,p.size+Number(v)))
   if(a==='leading')p.leading=p.leading>=1.8?1.55:1.9
   if(a==='measure')p.measure=p.measure==='wide'?'book':'wide'
   try{await change(s=>{s.prefs=p})}catch{state.prefs=p;warn()}
   appearance()
   if(dialog.open){settings();all('button',body).find(x=>x.dataset.a===a&&x.dataset.v===v)?.focus({preventScroll:true})}
   else if(p.focus)say('Tap the page for controls. Escape exits focus.')
   if(id)move(position)
  }
 }
}
let down,wasSelected,controlsAt
function showExit(visible){
 controlsAt=scrollY
 $('#quiet').hidden=!visible
}
document.addEventListener('pointerdown',e=>{
 down=[e.clientX,e.clientY,Date.now()];wasSelected=!getSelection().isCollapsed
 if(e.target.closest('#save'))e.preventDefault()
})
document.addEventListener('click',e=>{
 const button=e.target.closest('[data-a]')
 if(button){act(button).catch(err=>{console.error(err);say('Could not complete the action.')});return}
 if(dialog.open||!getSelection().isCollapsed||wasSelected)return
 const mark=e.target.closest('mark')
 if(mark){edit(state.notes.find(n=>n.id===mark.dataset.note));return}
 if(id&&state.prefs.focus&&down&&Date.now()-down[2]<550&&Math.hypot(e.clientX-down[0],e.clientY-down[1])<10)showExit($('#quiet').hidden)
})
dialog.addEventListener('cancel',e=>{e.preventDefault();back()})
document.addEventListener('keydown',e=>{
 if(e.target.matches('sup')&&['Enter',' '].includes(e.key)){e.preventDefault();e.target.click()}
 if(dialog.open||!id||!state.prefs.focus||e.repeat)return
 if(e.key==='Escape')act($('#quiet'))
 if(e.key==='c'||e.key==='Tab'&&$('#quiet').hidden){
  e.preventDefault();showExit(true);$('#quiet').focus({preventScroll:true})
 }
})
document.addEventListener('selectionchange',()=>{
 if(dialog.open||!id){$('#save').hidden=true;return}
 const p=readSelection($('#text'),books[id],sec)
 if(p)selected=p
 $('#save').hidden=!p
})
addEventListener('scroll',()=>{
 if(!id||dialog.open)return
 // A queued scroll from the focus layout can arrive after the first tap.
 if(scrollY!==controlsAt)$('#quiet').hidden=true
 position=capture();clearTimeout(saving);saving=setTimeout(remember,150)
})
addEventListener('resize',()=>{setBar();if(id&&!dialog.open)move(position)})
addEventListener('pagehide',remember)
addEventListener('popstate',()=>{
 if(!books)return
 if(dialog.open&&draft){history.pushState({},'',id?'#'+id+'/'+sec.id:'#books');return}
 if(dialog.open)closeAll()
 direct()
})
history.scrollRestoration='manual'
async function init(){
 try{state=await loadState()}catch{state=newState();warn()}
 const response=await fetch('./collection.json')
 if(!response.ok)throw Error('Missing edition')
 ;({books,notes,inline,scholars,pages,tables}=await response.json())
 $('header').inert=false;$('footer').inert=false
 
 direct()
 try{
  await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})
  await navigator.serviceWorker.ready
  const verify=async()=>{
   const controller=navigator.serviceWorker.controller
   if(!controller)return
   const version=await new Promise(resolve=>{
    const channel=new MessageChannel()
    channel.port1.onmessage=event=>{channel.port1.close();resolve(event.data)}
    controller.postMessage('kant-version',[channel.port2])
   })
   document.body.dataset.version=version
   const ready=await caches.has('kant-shelf:'+new URL('./',location.href).href+':'+version)
   $('#offline').textContent=ready?'Offline copy ready':'Offline copy unavailable'
  }
  navigator.serviceWorker.addEventListener('controllerchange',verify)
  if(navigator.serviceWorker.controller)await verify()
 }catch{$('#offline').textContent='Offline copy unavailable'}
}
init().catch(err=>{console.error(err);main.innerHTML='<p>Cannot open the collection. Check your connection and reload.</p>'})
