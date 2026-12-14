const $=s=>document.querySelector(s), article=$('article'), dialog=$('dialog'), panel=$('#panel');
const books='תורה בראשית שמות ויקרא במדבר דברים'.split(' ');
const names='בראשית|נח|לך לך|וירא|חיי שרה|תולדות|ויצא|וישלח|וישב|מקץ|ויגש|ויחי|שמות|וארא|בא|בשלח|יתרו|משפטים|תרומה|תצוה|כי תשא|ויקהל|פקודי|ויקרא|צו|שמיני|תזריע|מצרע|אחרי מות|קדושים|אמור|בהר|בחוקותי|במדבר|נשא|בהעלותך|שלח|קרח|חקת|בלק|פינחס|מטות|מסעי|דברים|ואתחנן|עקב|ראה|שופטים|כי תצא|כי תבוא|נצבים|וילך|האזינו|וזאת הברכה'.split('|');
const codes={4:'נקודות מיוחדות',5:'אות גדולה',8:'נו״ן הפוכה',c:'כך בכתב היד, גם אם הנוסח חריג',m:'מתג כאן, מרכא בנוסחים אחרים',q:'הקרי שונה מן הקרי המקובל',t:'התעתיק אינו ודאי',y:'אות יתרה'};
const warn=()=>$(dialog.open?'#error':'#warning').textContent=dialog.open?'השמירה בדפדפן נכשלה. יש להעתיק את ההערה לפני הסגירה.':'לא ניתן לשמור את מקום הקריאה בדפדפן הזה.';
function read(key,fallback){try{return JSON.parse(localStorage.getItem('uxlc26:'+key))??fallback}catch{warn();return fallback}}
function save(key,value){try{localStorage.setItem('uxlc26:'+key,JSON.stringify(value));return true}catch{warn();return false}}
const heb=n=>(['','י','כ','ל','מ','נ','ס','ע','פ','צ'][Math.floor(n/10)]+(' אבגדהוזחט'[n%10].trim())).replace('יה','טו').replace('יו','טז');
const label=id=>{const [b,c,v]=id.split('.');return books[b]+' '+heb(c)+', '+heb(v)};
const chapter=id=>id.split('.').slice(0,2).join('.');
function button(parent,text,action,style='row'){
  const el=document.createElement('button');el.className=style;el.textContent=text;el.onclick=action;parent.append(el);return el;
}
function show(title){
  // WebKit can paint a registered passage over the modal heading.
  globalThis.CSS?.highlights?.delete('saved');
  panel.replaceChildren();$('#error').textContent='';
  const h=document.createElement('h2');h.textContent=title;panel.append(h);
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;dialog.classList.remove('folio');
}
const prefs=read('prefs',{});
function apply(){
  document.body.classList.toggle('dark',!!prefs.dark);
  if(prefs.size)document.body.style.setProperty('--size',prefs.size+'px');
  if(prefs.space)document.body.style.setProperty('--leading','2.3');
  else document.body.style.removeProperty('--leading');
}
apply();
let landed,verses,portions,refs,chapters,current,annotations=[],selection;
const node=id=>document.getElementById(id);
function render(id){
  const [book,c,v]=id.split('.'),key=chapter(id);
  current=key;annotations=[];
  $('#place').textContent=books[book]+'  ·  '+heb(c);
  document.title='תורה · '+$('#place').textContent;
  $('#kicker').textContent='תורה  ·  פרק '+heb(c);
  $('h1').textContent=books[book];
  article.replaceChildren();
  for(const ref of refs.filter(r=>chapter(r)===key)){
    const row=document.createElement('span');
    row.className='verse';row.id=ref;row.dataset.v=heb(ref.split('.')[2]);
    const p=portions.findIndex(([,start])=>start===ref);
    if(p>=0&&!ref.endsWith('.1')){
      const divider=document.createElement('span');divider.className='portion';divider.dataset.name='פרשת '+names[p];article.append(divider);
    }
    let join=false;
    for(const entry of verses[ref]){
      const [tag,word,marks]=typeof entry==='string'?['w',entry,[]]:entry;
      if(tag==='x'){annotations.push([ref,'',word]);continue}
      const span=document.createElement('span');
      if(['pe','samekh','reversednun'].includes(tag)){
        span.className='division '+({pe:'open',samekh:'closed'}[tag]||'');
        span.textContent={pe:'פ',samekh:'ס',reversednun:'׆'}[tag];
        row.append(span);continue;
      }
      if(row.childNodes.length&&(!join||tag==='q'&&row.lastChild.className==='k'))row.append(' ');
      span.className=tag;
      let pos=0;
      for(const [at,type,len] of marks){
        if(type==='large'){
          const letter=document.createElement('span');letter.className='large';letter.textContent=word.slice(at,at+len);
          span.append(word.slice(pos,at),letter);pos=at+len;
        }else annotations.push([ref,word,type]);
      }
      span.append(word.slice(pos));row.append(span);join=word.endsWith('־');
    }
    article.append(row,' ');
  }
  const i=chapters.indexOf(key),foot=$('footer');foot.replaceChildren();
  if(i)button(foot,'הפרק הקודם',()=>go(chapters[i-1]+'.1'),'');
  if(key==='5.29')button(foot,'ניצבים בחומש רוטשילד',folio);
  button(foot,'מסורה ומקורות',sources,'');
  if(i+1<chapters.length)button(foot,'הפרק הבא',()=>go(chapters[i+1]+'.1'),'primary');
  highlight();
  if(v==='1')scrollTo(0,0);
  else if(node(id).previousElementSibling?.classList.contains('portion'))node(id).previousElementSibling.scrollIntoView();
  else node(id).scrollIntoView();
  landed={id,y:scrollY};save('place',id);
}
function go(id){
  dialog.close();getSelection().removeAllRanges();
  if(!Object.hasOwn(verses,id))return;
  if(location.hash!=='#'+id)history.pushState(null,'','#'+id);
  render(id);
}
function openRoute(){
  dialog.close();
  const study=location.hash==='#nitzavim';
  const id=study?read('place','5.29.9'):location.hash.slice(1)||read('place','1.1.1');
  render(Object.hasOwn(verses,id)?id:'1.1.1');
  if(study){history.replaceState(null,'','#'+landed.id);folio()}
}
function jump(){
  show('תוכן העניינים');
  const controls=[];
  for(const text of ['ספר','פרק','פסוק']){
    const l=document.createElement('label'),s=document.createElement('select');l.append(text,s);panel.append(l);controls.push(s);
  }
  const [book,c,v]=controls;
  function options(s,values,format){s.replaceChildren(...values.map(x=>new Option(format(x),x)))}
  options(book,[1,2,3,4,5],x=>books[x]+' · '+['','Genesis','Exodus','Leviticus','Numbers','Deuteronomy'][x]);book.value=current.split('.')[0];
  const list=document.createElement('div');
  book.onchange=()=>{
    options(c,chapters.filter(x=>x.startsWith(book.value+'.')),x=>heb(x.split('.')[1]));
    list.innerHTML='<h3>פרשות השבוע</h3>';
    portions.forEach(([,a,b],i)=>{
      if(a.startsWith(book.value+'.')){
        const el=button(list,names[i],()=>go(a));
        const range=document.createElement('bdi');range.dir='ltr';range.textContent=[a,b].map(x=>x.slice(2).replace('.',':')).join('–');el.append(range);
      }
    });
    c.onchange();
  };
  c.onchange=()=>options(v,refs.filter(x=>chapter(x)===c.value),x=>heb(x.split('.')[2]));
  book.onchange();c.value=current;c.onchange();v.value=landed.id;
  button(panel,'לקריאה',()=>go(v.value),'primary');panel.append(list);
  button(panel,'ניצבים בחומש רוטשילד',folio);
}
function sources(){
  show('מסורה ומקורות');
  panel.insertAdjacentHTML('beforeend',`<p>נוסח התורה בעברית מקראית על פי כתב יד לנינגרד, כתב יד מסורה מימי הביניים משנת 1008 או 1009.</p>
  <p><span class="k">כתיב</span> מסומן בקו מנוקד, ואחריו <span class="q">קרי</span> בכחול. לעיתים מילה אחת בכתיב נקראת כשתי מילים. פ מציינת פרשה פתוחה, ס פרשה סתומה.</p>
  <p dir="ltr" lang="en">Hebrew text from <a href="https://www.tanach.us/License.html">Unicode/XML Leningrad Codex</a>, UXLC 2.6 (27.7), Tanach.us Inc., West Redding, CT, USA, October 2026. Biblical Hebrew text may be copied freely.</p>
  <p dir="ltr" lang="en">The 54 weekly portions follow <a href="https://www.hebcal.com/sedrot/">Hebcal</a>. Yitro ends at Exodus 20:26 in this numbering, the end of chapter 20.</p>
  <p dir="ltr" lang="en">Ezra SIL 2.51 · <a href="Licenses.txt">Font licenses</a></p>`);
  if(annotations.length)panel.insertAdjacentHTML('beforeend','<h3>הערות התעתיק בפרק</h3>');
  for(const [ref,w,code] of annotations)button(panel,label(ref)+' · '+w+' — '+codes[code]+' ('+code+')',()=>{dialog.close();node(ref).scrollIntoView()});
}
function settings(){
  show('אפשרויות קריאה');
  for(const [text,change] of [
    ['הגדלת האותיות',()=>prefs.size=Math.min(46,parseFloat(getComputedStyle(article).fontSize)+2)],
    ['הקטנת האותיות',()=>prefs.size=Math.max(22,parseFloat(getComputedStyle(article).fontSize)-2)],
    ['שינוי מרווח השורות',()=>prefs.space=!prefs.space],
    ['החלפה בין יום ללילה',()=>prefs.dark=!prefs.dark]
  ])button(panel,text,()=>{const anchor=visible();change();apply();save('prefs',prefs);if(scrollY>100)anchor.scrollIntoView()});
  button(panel,'ניצבים בחומש רוטשילד',folio);
  button(panel,'מסורה ומקורות',sources);
}
function visible(){return [...article.children].find(e=>e.id&&e.getBoundingClientRect().bottom>70)||article.firstElementChild}
function offset(container,end){
  const r=document.createRange();r.selectNodeContents(article);r.setEnd(container,end);return r.toString().length;
}
function restore(note){
  if(chapter(note.ref)!==current)return;
  const walker=document.createTreeWalker(article,NodeFilter.SHOW_TEXT),r=document.createRange();
  let n,pos=0;
  while(n=walker.nextNode()){
    const end=pos+n.length;
    if(pos<=note.start&&end>note.start)r.setStart(n,note.start-pos);
    if(end>=note.end){r.setEnd(n,note.end-pos);if(r.toString()===note.quote)return r;return}
    pos=end;
  }
}
function highlight(){
  if(dialog.open||!globalThis.CSS?.highlights)return;
  const ranges=read('notes',[]).map(restore).filter(r=>
    r&&article.contains(r.startContainer)&&article.contains(r.endContainer));
  CSS.highlights.set('saved',new Highlight(...ranges));
}
dialog.addEventListener('close',highlight);
function edit(note){
  show(label(note.ref));
  const quote=document.createElement('p');quote.className='excerpt';quote.textContent=note.quote;
  const area=document.createElement('textarea');area.dir='auto';area.placeholder='הערה אישית';area.value=read('draft:'+note.id,note.body||'');
  area.oninput=()=>save('draft:'+note.id,area.value);
  panel.append(quote,area);
  button(panel,'שמירה',()=>{
    const notes=read('notes',[]).filter(n=>n.id!==note.id);
    if(save('notes',[{...note,body:area.value},...notes])){
      save('draft:'+note.id,null);save('drafts',read('drafts',[]).filter(n=>n.id!==note.id));getSelection().removeAllRanges();dialog.close();highlight();
    }
  },'primary');
  button(panel,'ביטול השינויים',()=>{save('draft:'+note.id,null);save('drafts',read('drafts',[]).filter(n=>n.id!==note.id));dialog.close()},'');
  if(note.body!==undefined)button(panel,'מחיקת הסימון וההערה',()=>{
    if(confirm('למחוק את הסימון ואת ההערה?')&&save('notes',read('notes',[]).filter(n=>n.id!==note.id))){
      save('draft:'+note.id,null);dialog.close();highlight();
    }
  });
}
function notebook(){
  show('הערות');
  panel.insertAdjacentHTML('beforeend','<p>סמנו קטע בפסוקים כדי לשמור אותו עם הערה. ההערות נשמרות בדפדפן הזה בלבד.</p>');
  for(const draft of read('drafts',[]))button(panel,'טיוטה · '+label(draft.ref),()=>edit(draft));
  for(const n of read('notes',[])){
    button(panel,label(n.ref)+' · '+n.quote.slice(0,60)+' '+n.body.slice(0,60),()=>{
      go(n.ref);
      const range=restore(n);
      if(range)scrollBy(0,range.getClientRects()[0].top-innerHeight*.3);
    });
    button(panel,'עריכה',()=>edit(n),'');
  }
}
document.onselectionchange=()=>{
  const s=getSelection();$('#keep').hidden=true;
  if(!s.rangeCount||s.isCollapsed||dialog.open)return;
  const r=s.getRangeAt(0);
  if(!article.contains(r.commonAncestorContainer)||!r.toString().trim())return;
  const start=offset(r.startContainer,r.startOffset),quote=r.toString();
  const first=[...article.children].find(e=>e.id&&r.intersectsNode(e));
  if(!first)return;
  selection={id:crypto.randomUUID(),ref:first.id,start,end:start+quote.length,quote};$('#keep').hidden=false;
};
$('#keep').onpointerdown=e=>e.preventDefault();
$('#keep').onclick=()=>{save('drafts',[selection,...read('drafts',[])]);edit(selection);$('#keep').hidden=true};
$('#quiet').onclick=()=>{
  const quiet=document.body.classList.toggle('focus');
  $('#quiet').setAttribute('aria-label',quiet?'חזרה לתפריט':'קריאה שקטה');
};
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!dialog.open&&document.body.classList.contains('focus'))$('#quiet').click();
});
function outside(e){
  const r=dialog.getBoundingClientRect();
  return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;
}
let backdrop=false;
dialog.onpointerdown=e=>backdrop=outside(e);
dialog.onclick=e=>{if(backdrop&&outside(e))dialog.close();backdrop=false};
history.scrollRestoration='manual';
try{
  ({verses,portions}=await (await fetch('torah.json')).json());
  refs=Object.keys(verses);chapters=[...new Set(refs.map(chapter))];
  if(refs.length!==5853)throw Error('Incomplete edition');
  await document.fonts.load('28px Ezra');
  $('#jump').onclick=jump;$('#notes').onclick=notebook;$('#settings').onclick=settings;
  openRoute();window.onpopstate=openRoute;
  let timer;
  window.addEventListener('pagehide',()=>{
    if(!dialog.open&&Math.abs(scrollY-landed.y)>2)save('place',visible().id);
  });
  window.onscroll=()=>{
    clearTimeout(timer);
    timer=setTimeout(()=>{
      if(!dialog.open&&Math.abs(scrollY-landed.y)>2){
        const id=visible().id;landed={id,y:scrollY};save('place',id);
        history.replaceState(null,'','#'+id);
      }
    },180);
  };
  if('serviceWorker' in navigator){
    navigator.serviceWorker.register('./sw.js').then(reg=>{
      reg.installing?.addEventListener('statechange',e=>{
        if(e.target.state==='redundant'&&!navigator.serviceWorker.controller)$('#warning').textContent='שמירת הספר לקריאה ללא רשת נכשלה.';
      });
    }).catch(()=>$('#warning').textContent='הספר אינו זמין ללא חיבור לרשת.');
  }
}catch(err){console.error(err);article.textContent='טעינת הספר נכשלה. נסו לטעון מחדש.'}

function folio(){
  show('ניצבים בחומש רוטשילד');
  dialog.classList.add('folio');
  panel.insertAdjacentHTML('beforeend',`<div id="layers"></div>
  <div id="leaf" dir="ltr"><img alt="משה מול הקהל מעל פתיחת פרשת ניצבים, חומש רוטשילד, דף 478א" src="478r.jpg" width="1200" height="1677"></div>
  <div aria-live="polite" id="reading"></div>
  <details><summary>דברים כט, ט–י · נוסח לנינגרד</summary><div id="compare"></div></details>
  <details><summary>כתב היד והמקורות</summary>
  <p>יואל בן שמעון צייר את הדף החלופי הזה באיטליה בשנים 1450–1500 בקירוב. הפסוקים להשוואה לקוחים מכתב יד לנינגרד, ואילו התצלום מציג את חומש רוטשילד.</p>
  <p><a href="https://www.mgketer.org/tanach/5/29/9">מקראות גדולות הכתר · דברים כט, ט</a></p>
  <p dir="ltr" lang="en">Joel ben Simeon, <a href="https://www.getty.edu/art/collection/object/109P6A">Moses Addressing the Israelites</a>. Rothschild Pentateuch, Ms. 116 (2018.43), fol. 478r. The J. Paul Getty Museum. Acquired with the generous support of Jo Carole and Ronald S. Lauder. <a href="https://www.getty.edu/art/exhibitions/three_faiths/downloads/three_faiths_gallery_text.pdf#page=10">Gallery text</a> · <a href="https://media.getty.edu/iiif/image/cbe9bf67-a307-4599-a416-81e1cf4ec4e2/full/1200,/0/default.jpg">Photograph</a> · <a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0 1.0</a>.</p></details>`);
  const openVerse=button(panel,'לקריאת דברים כט, ט',()=>go('5.29.9'),'primary');
  $('#reading').after(openVerse);
  for(const id of ['5.29.9','5.29.10']){
    const p=document.createElement('p');p.className='excerpt';
    p.textContent=verses[id].map(x=>typeof x==='string'?x:x[1]).join(' ').replaceAll('־ ','־');$('#compare').append(p);
  }
  const layers=[
    ['הדף השלם',0,0,1200,1677,'מי עומד מול משה? מתחת לרגלי הקהל נמתח לוח כחול וזהוב. הביטו בראש הטור האמצעי למטה. המילה ״נצבים״ מתארת את התנוחה של כל הדמויות שמעליו.'],
    ['הקהל',345,205,690,325,'בפסוק ט נמנים ראשי השבטים, הזקנים והשוטרים. הביטו בילדים שבחזית ובדלי התלוי משמאל. הצייר כבר הגיע לסוף פסוק י, אל שואב המים.'],
    ['תורה',595,957,337,228,'בטור האמצעי מצאו את ״ראשיכם״ לקראת סוף השורה השנייה. השורה הבאה מתחילה ב״שבטיכם״. אחרי ״כל איש ישראל״ מתחיל פסוק י, ורק המילה הראשונה שלו, ״טפכם״, נכנסת לדף.'],
    ['תרגום',922,970,217,185,'מימין, תרגום אונקלוס פותח בארמית ״אתון קימין יומא דין״. כאן שלוש המילים העבריות ״אתם נצבים היום״ עומדות יחד בשורה אחת בתרגום. ״יומא דין״, היום הזה, תופס שתי מילים.'],
    ['רש״י',226,965,347,197,'משמאל רש״י חוזר אל ״אתם נצבים היום״. הוא מזהה את היום כיום מותו של משה, שכינס את העם להכניסו בברית. בפירוש רש״י שבמהדורת מקראות גדולות הכתר של אוניברסיטת בר־אילן, ״ראשיכם שבטיכם״ הם ראשי השבטים שלכם.'],
    ['מסורה',773,1382,370,135,'בשוליים למטה מימין חפשו את ״ראשיכם״ ואת האות ו׳. כאן סופרים את ההופעות של הצורה הזאת במקרא. שש בסך הכול, מהן שתיים במזמור אחד בתהלים.','ויקרא י, ו · דברים כט, ט · ישעיהו כט, י · יחזקאל כד, כג · תהלים כד, ז וט']
  ];
  layers.forEach(([name,x,y,w,h,body,more],i)=>{
    const tab=button($('#layers'),name,()=>{
      for(const btn of $('#layers').children)btn.setAttribute('aria-pressed',String(btn===tab));
      const leaf=$('#leaf'),img=leaf.firstChild;
      leaf.classList.toggle('whole',i===0);leaf.style.aspectRatio=w+'/'+h;
      img.style.width=120000/w+'%';img.style.left=-100*x/w+'%';img.style.top=-100*y/h+'%';
      $('#reading').textContent=body;
      if(more){const p=document.createElement('p');p.textContent=more;$('#reading').append(p)}
    },'');
    if(!i)tab.click();
  });
}
