import readings from './readings.json' with {type:'json'};
import {renderText} from './text.mjs';
export {readings};

const {writers} = readings;
const bound = readings.groups;
const song = n => bound.find(set => set.includes(n)) ?? [n];
const surname = writer => writer.author.split(' ').at(-1);
const title = writer => writer.short || surname(writer);
const byId = id => writers.find(w => w.id === id);
const modal = () => document.querySelector('#dialog');
const panel = () => modal().querySelector('.study');
const action = (name, data='') => `data-action="folio-${name}" ${data}`;

function references(n) {
  const pages = song(n);
  return writers.flatMap(writer => {
    for (const block of writer.blocks) {
      for (const candidate of [block, ...(block.notes||[]).flatMap(note=>note.blocks)]) {
        const link = candidate.links?.find(link => link.plate===n) || candidate.links?.find(link=>pages.includes(link.plate));
        if (link) return [{writer, anchor:candidate.id, plate:link.plate}];
      }
    }
    return [];
  });
}
export const referenceAt = n => references(n).length > 0;

// The citation and note controls wrap the witness's own characters. A printed
// emphasis can extend beyond the start or end of the control.
function passage(block, writer, api) {
  const {esc} = api;
  const {text, marks=[], links=[], notes=[], signs=[]} = block;
  if (block.kind==='verse') {
    // Keep literal line breaks in copied text. A device wrap gets a deeper
    // hanging indent than a deliberate inset in the printed quotation.
    let cursor=0;
    return text.split('\n').map((line,i)=>{
      const start=cursor, end=start+line.length;
      cursor=end+1;
      const cut=items=>items.filter(x=>x.start>=start && x.start<end)
        .map(x=>({...x,start:x.start-start,end:x.end-start}));
      const part=passage({text:line,marks:cut(marks),links:cut(links),notes:cut(notes)},writer,api);
      return `<span class="quoted-line${block.indent?.includes(i)?' inset':''}">${part}</span>`;
    }).join('\n');
  }
  function marked(from, to) {
    const cuts = [...new Set(marks.flatMap(m=>[m.start,m.end]))].filter(n=>n>from && n<to);
    const points = [from,...cuts.sort((a,b)=>a-b),to];
    return points.slice(1).map((end,i) => {
      const start = points[i];
      let part = esc(text.slice(start,end));
      for (const m of marks.filter(m=>m.start<=start && m.end>=end)) {
        if (m.kind==='sc') part=`<span class="small-caps">${part}</span>`;
        else part=`<${m.kind}>${part}</${m.kind}>`;
      }
      return part;
    }).join('');
  }
  let at=0, html='';
  for (const item of [...links,...notes,...signs].sort((a,b)=>a.start-b.start)) {
    const {start,label,plate,id}=item;
    html+=marked(at,start);
    at=start+label.length;
    const phrase=marked(start,at);
    if (item.spoken) {
      html+=item.anchor
        ? `<button class="gloss-sign" ${action('writer')} data-writer="${writer.id}" data-anchor="${item.anchor}" aria-label="${esc(item.spoken)}. Read the note.">${phrase}</button>`
        : `<span role="img" aria-label="${esc(item.spoken)}" title="${esc(item.spoken)}">${phrase}</span>`;
    } else if (plate) {
      const description=`${label} · Copy Y, ${api.label(plate)} · ${api.page(plate).title}`;
      html+=`<a href="${api.url(plate)}" ${action('consult')} data-n="${plate}" data-order="${block.order||''}" class="citation"${block.kind==='catalogue'?` data-leaf="Y · ${plate}"`:''} aria-label="${esc(description)}"><span>${phrase}</span></a>`;
    } else {
      const local=writer.id+'-'+id;
      html+=`<button class="note-call" ${action('footnote')} aria-expanded="false" aria-controls="${local}" aria-label="Note ${esc(label)}">${phrase}</button>`;
      html+=`<span hidden role="note" class="writer-note" id="${local}" tabindex="-1">
        <span class="note-id">${esc(item.title||writer.author+' · '+label)}</span>
        ${item.blocks.map(b=>blockHTML(b,writer,api)).join('')}
        ${item.after?`<span class="clarification">${esc(item.after)}</span>`:''}
        <button ${action('fold')} class="fold">Back to ${esc(title(writer))} ${api.arrow('left')}</button>
      </span>`;
    }
  }
  return html+marked(at,text.length);
}

function citation(item,api) {
  return `<a target="_blank" rel="noopener noreferrer" href="${api.esc(item.href)}">${api.esc(item.label)} ${api.arrow()}</a>`;
}

function blockHTML(b, writer, api) {
  const header=b.group?`<span class="group" role="heading" aria-level="4">${api.esc(b.group)}</span>`:'';
  const lead=b.lead?`<aside class="lead" tabindex="-1">
    <h3>${api.esc(readings.title)}</h3>
    <div class="byline">${api.esc(writer.author)} &nbsp;·&nbsp; ${api.esc(writer.year)}</div>
    ${switcher(writer,readings.lead.label,api,readings.lead.begin)}
  </aside>`:'';
  const role=b.kind==='subhead'?'role="heading" aria-level="4"':'';
  const glosses=b.glosses?`<nav class="glosses" aria-label="Notes on the underlined signs">
    ${b.glosses.map(g=>`<button ${action('writer')} data-writer="${writer.id}" data-anchor="${g.anchor}" aria-label="${api.esc(g.spoken)}. Read the note."><u>${api.esc(g.symbol)}</u> ${api.esc(g.label)} ${api.arrow('right')}</button>`).join('')}
  </nav>`:'';
  const visit=b.visit?`<nav class="follow"><button ${action('consult')} data-n="${b.visit.plate}" data-order="${b.visit.order}">${api.esc(b.visit.label)} ${api.arrow('right')}</button></nav>`:'';
  const evidence=b.evidence?`<aside class="evidence">${b.evidence.map(item=>citation(item,api)).join('')}</aside>`:'';
  const trail=b.see?.length?`<nav class="follow" aria-label="Related readings">${b.see.map(x=>switcher(byId(x.writer),x.label,api,x.anchor,x.plate)).join('')}</nav>`:'';
  return `${lead}${header}<span class="speech ${b.kind}" data-paragraph="${b.id}" ${role}>${passage(b,writer,api)}</span>${glosses}${visit}${evidence}${trail}`;
}

function sourceHTML(writer, api, scholarship=false) {
  const {esc}=api;
  const more=(writer.more||[]).filter(x=>Boolean(x.scholar)===scholarship).map(x=>citation(x,api)).join('');
  if (scholarship) return more?`<aside class="witness essays">${more}</aside>`:'';
  return `<details class="witness"><summary>Source and notes</summary>
    ${citation({label:writer.source,href:writer.href},api)}
    ${writer.preparation?`<p>${esc(writer.preparation)}</p>`:''}
    ${more}
  </details>`;
}

function switcher(writer, label, api, anchor='',plate='') {
  return `<button ${action('writer')} data-writer="${writer.id}" data-anchor="${anchor}" data-n="${plate}">${api.esc(label)} ${api.arrow('right')}</button>`;
}

function article(writer, api) {
  const {esc}=api;
  const opening=writer.opening||[];
  const passageList=first=>writer.blocks.filter(b=>opening.includes(b.id)===first).map(b=>blockHTML(b,writer,api)).join('');
  const next=writers[writers.indexOf(writer)+1];
  return `<article class="writing" data-author="${writer.id}" hidden>
    <header class="attribution">
      <div class="byline">${esc(writer.author)} &nbsp;·&nbsp; ${esc(writer.year)}</div>
      <h3 tabindex="-1">${esc(writer.title)}</h3>
      <p>${esc(writer.description)}</p>
      ${writer.jumps?.length?`<nav aria-label="In this reading">${writer.jumps.map(j=>switcher(writer,j.label,api,j.id)).join('')}</nav>`:''}
    </header>
    ${writer.provenance?`<p class="witness-id">${esc(writer.provenance)}</p>`:''}
    ${sourceHTML(writer,api)}
    <div class="essay">
      ${opening.length?`<details class="covering"><summary>Beginning of the letter</summary>${passageList(true)}</details>`:''}
      ${passageList(false)}
    </div>
    ${sourceHTML(writer,api,true)}
    <nav class="coda" aria-label="Continue reading">
      <button ${action('start')}>Back to the beginning</button>
      ${next?switcher(next,next.author,api):`<button ${action('authors')}>All writers ${api.arrow('right')}</button>`}
    </nav>
  </article>`;
}

function menu(items, api, n) {
  const {esc,arrow}=api;
  return `<section class="directory" hidden>
    <h3 tabindex="-1">${n?esc(api.page(n).title):'Reading Blake'}</h3>
    ${n?`<p class="directory-label">Copy Y &nbsp;·&nbsp; ${api.label(n)}</p>`:''}
    ${items.map(({writer:w,anchor='',plate})=>`<button ${action('writer')} data-writer="${w.id}" data-anchor="${anchor}" data-n="${plate||''}">
      <span class="byline">${esc(w.author)} &nbsp;·&nbsp; ${esc(w.year)}</span>
      <span class="work-title">${esc(w.title)} ${arrow('right')}</span>
    </button>`).join('')}
    ${n?`<button ${action('authors')}>All writers ${arrow('right')}</button>`:''}
  </section>`;
}

function reveal(target) {
  for (let parent=target.parentElement;parent && parent!==panel();parent=parent.parentElement) {
    if (parent.matches('details')) parent.open=true;
    if (parent.matches('.writer-note')) {
      if (parent.hidden) parent.saved=null;
      parent.hidden=false;
      parent.previousElementSibling.setAttribute('aria-expanded','true');
    }
  }
  target.classList.add('arrival');
  if (!target.matches('a,button')) target.tabIndex=-1;
  target.focus({preventScroll:true});
  const top=modal().querySelector('.dialog-header').getBoundingClientRect().bottom+(target.matches('.lead')?18:24);
  modal().scrollTop+=target.getBoundingClientRect().top-top;
}

function header() {
  const root=panel(), section=root.current;
  const writer=byId(section.dataset.author);
  const heading=modal().querySelector('#dialog-title');
  heading.textContent='Readings';
  if (writer) {
    const start=document.createElement('button');
    start.dataset.action='folio-start';
    start.textContent=title(writer);
    start.setAttribute('aria-label',title(writer)+' · Go to the beginning');
    heading.replaceChildren(start);
  }
  modal().querySelector('.writers').hidden=section===root.firstElementChild;
  modal().querySelector('.previous').hidden=!root.trail.length;
  const marks=modal().querySelector('.marks');
  marks.hidden=!writer?.blocks.some(b=>b.kind==='key');
  marks.textContent=root.trail.at(-1)?.origin===marks?'Return':'Marks';
}

function show(next, origin, anchor, plate) {
  const root=panel();
  if (root.current && origin) {
    const section=root.current;
    const folds=[...section.querySelectorAll('details,.writer-note')].map(el=>({
      el,open:el.open,hidden:el.hidden,saved:el.saved
    }));
    root.trail.push({section,top:modal().scrollTop,origin,folds,
      lead:section.querySelector('.lead.visible'),arrival:section.querySelector('.arrival')});
  }
  root.querySelector('.lead.visible')?.classList.remove('visible');
  if (root.current) root.current.hidden=true;
  root.querySelectorAll('.arrival').forEach(el=>el.classList.remove('arrival'));
  root.current=next;
  next.hidden=false;
  header();
  modal().scrollTop=0;
  if (!anchor) return next.querySelector('h3').focus({preventScroll:true});
  const block=next.querySelector(`[data-paragraph="${anchor}"]`);
  const target=plate && block.querySelector(`[data-n="${plate}"]`);
  const entry=block.previousElementSibling;
  const note=block.closest('.writer-note');
  if (note && !target && note.querySelector('.speech')===block) {
    if (note.hidden) {
      note.saved=null;
      note.hidden=false;
      note.previousElementSibling.setAttribute('aria-expanded','true');
    }
    return reveal(note);
  }
  if (entry?.matches('.lead')&&!target) entry.classList.add('visible');
  reveal(target||(entry?.matches('.lead')?entry:block));
}

function toWriter(writer,api,origin,anchor,plate) {
  let next=panel().querySelector(`[data-author="${writer.id}"]`);
  if (!next) {
    panel().insertAdjacentHTML('beforeend',article(writer,api));
    next=panel().lastElementChild;
  }
  show(next,origin,anchor,plate);
}

export function openReading(api, n, lead=false) {
  const hits=n?references(n):[];
  api.openDialog('Readings',`<div class="study">${menu(writers.map(writer=>({writer})),api)}${hits.length>1?menu(hits,api,n):''}</div>`);
  const root=panel();
  root.trail=[];
  const head=modal().querySelector('.dialog-header');
  head.insertAdjacentHTML('afterbegin',`<button class="previous" aria-label="Back" ${action('previous')}>${api.arrow('left')}</button>`);
  head.querySelector('.close-dialog').insertAdjacentHTML('beforebegin',`<button class="marks" ${action('marks')}>Marks</button><button class="writers" ${action('authors')}>Writers</button>`);
  if (lead) toWriter(byId(readings.lead.writer),api,null,readings.lead.anchor);
  else if (hits.length===1) toWriter(hits[0].writer,api,null,hits[0].anchor,n);
  else show(root.lastElementChild);
}

// Keep the essay mounted, including any open note and the exact place within it.
// The temporary leaf has no reading-position listener or route of its own.
// Each order is an index into the single set of Y leaves. A zero is an
// acknowledged gap in the correspondence, never a plate or an invented song.
const routes=readings.orders;
const orderById=id=>routes.find(order=>order.id===id);
function legend(api) {
  return `<details class="orders"><summary>About the three orders</summary><p>${api.esc(readings.explainer)}</p>
    ${routes.map(order=>`<p>${citation({label:order.name,href:order.href},api)} ${api.esc(order.about)}</p>`).join('')}
  </details>`;
}

function neighbors(n,order,api) {
  const {esc,page,arrow}=api;
  const pages=song(n);
  const titleAt=k=>k===0?order.extra.title:page(song(k)[0]).title;
  function option(route) {
    const {sequence,name,id}=route;
    if (!sequence.includes(n)) return '';
    const after=sequence[sequence.indexOf(pages.at(-1))+1];
    const label=`<span>${esc(name)}</span>`;
    if (after===undefined) return `<div class="end">${label}<em>End of Experience</em></div>`;
    const division=after===(route.division??28);
    return `<button data-order="${id}" data-turn="${after}">
      ${label}<span>${division?'<small>Experience</small>':''}${esc(after===0?route.extra.title:titleAt(after))} ${arrow('right')}</span>
    </button>`;
  }
  const before=order.sequence[order.sequence.indexOf(pages[0])-1];
  const choices=[order,...routes.filter(x=>x!==order && x.sequence.includes(n))];
  const distinct=new Set(choices.map(r=>r.sequence[r.sequence.indexOf(pages.at(-1))+1])).size>1;
  return `<nav class="turns" aria-label="Turn the page">
    <h4>${distinct?'What comes next?':'Next'}</h4>
    ${(distinct?choices:[order]).map(option).join('')}
    ${distinct?legend(api):''}
    ${before===undefined?'':`<button class="earlier" data-turn="${before}">${arrow('left')} Previous in ${esc(order.name)} · ${esc(titleAt(before))}</button>`}
  </nav>`;
}

function consult(origin, api) {
  const box=document.createElement('dialog');
  box.id='consult';
  const writer=byId(panel().current.dataset.author);
  const position=modal().scrollTop;
  const {esc,arrow,full,label,page}=api;
  const start=Number(origin.dataset.n);
  const preferred=orderById(origin.dataset.order||writer.order);
  let order=preferred?.sequence.includes(start)?preferred:routes[0];
  const visits=[];
  let current;
  const othersButton=({writer:w,anchor='',plate,label})=>`<button data-other="${w.id}" data-anchor="${anchor}" data-n="${plate??''}">${esc(label||title(w))} ${arrow('right')}</button>`;
  function turn(n, restore) {
    current=n;
    const pages=song(n), first=pages[0];
    const others=n?references(n).filter(hit=>hit.writer!==writer):[];
    const choices=routes.filter(r=>r.sequence.includes(n));
    const extra=order.extra;
    const variant=order.variations?.[n];
    box.setAttribute('aria-label',n?'Copy Y · '+page(n).title:extra.title);
    box.innerHTML=`<header class="leaf-head">
      <button data-return>${arrow('left')} ${esc(title(writer))}</button>
      ${choices.length>1?`<label>Order <select aria-label="Reading order">${choices.map(r=>`<option value="${r.id}" ${order===r?'selected':''}>${esc(r.name)}</option>`).join('')}</select></label>`:`<span>${esc(order.name)}</span>`}
    </header>
    ${visits.length?`<button class="undo-turn" data-undo>${arrow('left')} Back one turn</button>`:''}
    ${others.length?`<nav class="likewise" aria-label="Other readings of this song"><span>On this page</span>${others.map(othersButton).join('')}</nav>`:''}
    ${n?legend(api):''}
    ${variant?`<aside class="evidence">${citation(variant,api)}</aside>`:''}
    ${n===0?`<div class="gap">
      <div class="byline">${esc(extra.description)}</div>
      <h3>${esc(extra.title)}</h3>
      <div class="essay">${blockHTML({id:'extra',kind:'verse',text:extra.text,marks:[{kind:'sc',start:0,end:5}]},writer,api)}</div>
      <div class="evidence">${citation({label:'The printed page',href:extra.href},api)}</div>
      ${[extra,extra.other].filter(Boolean).map(item=>othersButton({...item,writer:byId(item.writer)})).join('')}</div>`:
      pages.map(k=>`<section class="folio proof ${[2,28].includes(k)?'front':''} ${[1,3,29].includes(k)?'title-leaf':''}">
      <div class="spread">
        <figure>${full(k,esc)}<figcaption><button ${action('zoom')} data-n="${k}">Enlarge plate ${k} ${arrow()}</button></figcaption></figure>
        <div class="lettering">
          <h3 class="leaf-title">Copy Y &nbsp;·&nbsp; ${label(k)}${order.id==='list'?`<span>${esc(order.name)} &nbsp;·&nbsp; ${order.sequence.indexOf(k)+1}</span>`:''}</h3>
          ${page(k).blocks[0].text?'':`<h4 class="continuation">${esc(page(k).title)}</h4>`}
          <article class="song" data-section="${page(k).id}" aria-label="${esc(page(k).title)}"></article>
        </div>
      </div>
    </section>`).join('')}
    ${neighbors(n,order,api)}`;
    box.querySelectorAll('.song').forEach((el,i)=>{
      renderText(el,page(pages[i]));
      api.lineation(el,pages[i]);
    });
    if (!box.open) box.showModal();
    box.scrollTop=0;
    box.querySelector('[data-return]').focus({preventScroll:true});
    if (restore) {
      box.querySelectorAll('.orders').forEach((el,i)=>el.open=!!restore.keys?.[i]);
      box.querySelector(restore.focus)?.focus({preventScroll:true});
      box.scrollTop=restore.top;
    } else if (n!==first) {
      const current=box.querySelectorAll('.proof')[pages.indexOf(n)];
      box.scrollTop+=current.getBoundingClientRect().top-box.querySelector('.leaf-head').getBoundingClientRect().bottom;
    }
  }
  let other;
  box.onchange=event=>{
    if (!event.target.matches('select')) return;
    const top=box.scrollTop;
    const keys=[...box.querySelectorAll('.orders')].map(el=>el.open);
    order=orderById(event.target.value);
    turn(current,{top,keys,focus:'select'});
  };
  box.onclick=event=>{
    const button=event.target.closest('button');
    if (button?.dataset.turn) {
      const {turn:to,order:choice}=button.dataset;
      const focus=choice?`.turns [data-order="${choice}"]`:'.earlier';
      visits.push({n:current,order,top:box.scrollTop,focus,keys:[...box.querySelectorAll('.orders')].map(el=>el.open)});
      if (choice) order=orderById(choice);
      turn(Number(to));
    }
    if (button?.hasAttribute('data-undo')) {
      const previous=visits.pop();
      order=previous.order;
      turn(previous.n,previous);
    }
    if (button?.dataset.other) {other=button.dataset;box.close();}
    if (event.target===box||button?.hasAttribute('data-return')) box.close();
  };
  box.onclose=()=>{
    box.remove();
    if (!modal().open || !origin.isConnected) return;
    origin.focus({preventScroll:true});
    modal().scrollTop=position;
    if (other) toWriter(byId(other.other),api,origin,other.anchor,Number(other.n));
  };
  document.body.append(box);
  turn(start);
}

export function studyAction(target,api) {
  const root=panel();
  switch (target.dataset.action) {
    case 'folio-writer':
      return toWriter(byId(target.dataset.writer),api,target,target.dataset.anchor,Number(target.dataset.n));
    case 'folio-authors':
      return show(root.firstElementChild,target);
    case 'folio-start':
      return show(root.current,target);
    case 'folio-marks':
      if (root.trail.at(-1)?.origin===target) return studyAction(modal().querySelector('.previous'),api);
      return show(root.current,target,root.current.querySelector('.key').dataset.paragraph);
    case 'folio-previous': {
      const previous=root.trail.pop();
      root.current.hidden=true;
      root.current=previous.section;
      root.current.hidden=false;
      root.querySelector('.lead.visible')?.classList.remove('visible');
      root.querySelector('.arrival')?.classList.remove('arrival');
      previous.lead?.classList.add('visible');
      previous.arrival?.classList.add('arrival');
      for (const {el,open,hidden,saved} of previous.folds) {
        if (el.matches('details')) el.open=open;
        else {
          el.hidden=hidden;
          el.saved=saved;
          el.previousElementSibling.setAttribute('aria-expanded',String(!hidden));
        }
      }
      header();
      const focus=previous.origin.isConnected?previous.origin:modal().querySelector('#dialog-title button');
      focus?.focus({preventScroll:true});
      modal().scrollTop=previous.top;
      break;
    }
    case 'folio-consult':
      return consult(target,api);
    case 'folio-footnote':
    case 'folio-fold': {
      const caller=target.classList.contains('fold')?target.closest('.writer-note').previousElementSibling:target;
      const note=caller.nextElementSibling;
      const opening=note.hidden;
      if (opening) note.saved=modal().scrollTop;
      note.hidden=!opening;
      caller.setAttribute('aria-expanded',String(opening));
      if (opening) reveal(note);
      else {
        caller.focus({preventScroll:true});
        if (note.saved==null) reveal(caller);
        else modal().scrollTop=note.saved;
      }
    }
  }
}
