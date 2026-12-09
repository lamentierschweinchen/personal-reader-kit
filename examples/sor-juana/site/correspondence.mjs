export const correspondenceId = 'sor-juana-letters';
export const madridIds = Object.freeze({es:'sor-juana-madrid-es',en:'sor-juana-madrid-en'});
export const correspondenceTitle = 'Sor Juana y sor Filotea';
const brookeStudy = 'https://www.jstor.org/stable/jj.6947056';

const bilingual = {
  es: {
    title:'Sor Juana y sor Filotea',
    secondTitle:'y sor Filotea',
    place:'Nueva España',
    significance:'La respuesta de Sor Juana figura entre las primeras defensas del derecho de las mujeres a estudiar en América, según la especialista en literatura hispánica',
    introduction:[
      'En 1690, el obispo de Puebla publicó, sin avisar a Sor Juana, la crítica que ella había escrito sobre un sermón acerca del amor de Cristo. En la carta que acompañaba el impreso, elogió su erudición y le aconsejó que dedicara más tiempo a los libros sagrados. Firmó como sor Filotea de la Cruz.',
      'Sor Juana Inés de la Cruz, poeta y monja en la Ciudad de México, empieza por darle las gracias. Luego explica qué tiene que ver la geometría con las Escrituras y cuenta qué le pasa a un huevo en almíbar. De haber cocinado, dice, Aristóteles habría escrito más.',
    ],
  },
  en: {
    title:'Sor Juana and Sister Philothea',
    secondTitle:'and Sister Philothea',
    place:'New Spain',
    significance:'Sor Juana’s reply is one of the earliest defenses of women’s right to study in the Americas, according to the literary scholar',
    introduction:[
      'In 1690, the bishop of Puebla published Sor Juana’s critique of a sermon on Christ’s love without telling her. In the letter printed with it, he praised her learning and urged her to spend more time on sacred books. He signed as Sister Philothea.',
      'Sor Juana Inés de la Cruz, a nun and poet in Mexico City, begins her reply by thanking him. She goes on to explain what geometry has to do with Scripture and what happens to an egg in syrup. Aristotle, she remarks, would have written more if he’d cooked.',
    ],
  },
};

const letters = Object.freeze({
  carta: {
    writer:'Manuel Fernández de Santa Cruz',
    recipient:'Sor Juana Inés de la Cruz',
    year:'1690',
    es:{title:'Carta de sor Filotea',date:'25 de noviembre de 1690',dateline:'Puebla',start:'Leer la carta',resume:'Continuar la carta'},
    en:{title:'Letter from Sister Philothea',date:'November 25, 1690',dateline:'Puebla',start:'Read the letter',resume:'Continue the letter'},
  },
  respuesta: {
    writer:'Sor Juana Inés de la Cruz',
    recipient:'Manuel Fernández de Santa Cruz',
    year:'1691',
    es:{title:'Respuesta a sor Filotea',date:'1 de marzo de 1691',dateline:'Ciudad de México',start:'Leer la respuesta',resume:'Continuar la respuesta'},
    en:{title:'Reply to Sister Philothea',date:'March 1, 1691',dateline:'Mexico City',start:'Read the reply',resume:'Continue the reply'},
  },
});

export const editionCopy = (locale, es, en) => locale === 'en' ? en : es;
export const editionTitle = locale => bilingual[locale].title;
export const languageName = language => language === 'en' ? 'English' : 'Español';
export const languageOfMadrid = id => Object.keys(madridIds).find(language => madridIds[language] === id);
export const localePath = (view, locale) => `#${view}${locale==='en'?'/en':''}`;

export function isCorrespondence(book) {
  return !!book && (book.id === correspondenceId || !!languageOfMadrid(book.id)) &&
    book.sections.length === 2 &&
    Object.keys(letters).every((id, index) => book.sections[index].id === id);
}

export function pairedSections(primary, alternate, sectionId) {
  if(!isCorrespondence(primary)||!isCorrespondence(alternate))return null;
  const language=languageOfMadrid(primary.id), alternateLanguage=languageOfMadrid(alternate.id);
  if(!language||!alternateLanguage||language===alternateLanguage||primary.source.sha256!==alternate.source.sha256)return null;
  const section=primary.sections.find(item=>item.id===sectionId);
  const related=alternate.sections.find(item=>item.id===sectionId);
  if(!section||!related||section.blocks.length!==related.blocks.length||
    section.blocks.some((block,index)=>block.id!==related.blocks[index].id))return null;
  return {section,related};
}

export function letterById(id, locale='es') {
  if(!Object.hasOwn(letters,id))return undefined;
  const {writer,recipient,year}=letters[id];
  return {writer,recipient,year,...letters[id][locale]};
}

const replyWaypoints = [
  ['respuesta-p01', 'La carta impresa', 'The printed letter'],
  ['respuesta-p06', 'El deseo de saber', 'The desire to learn'],
  ['respuesta-p09', 'Las ciencias y la teología', 'The sciences and theology'],
  ['respuesta-p20', 'Estudiar sin libros', 'Studying without books'],
  ['respuesta-p25', 'Las mujeres y la enseñanza', 'Women and teaching'],
  ['respuesta-p33', 'Defensa de la Carta atenagórica', 'In defense of the Carta atenagórica'],
  ['respuesta-p37', 'La despedida', 'The farewell'],
];

const referenceLabel = locale => editionCopy(locale,'Consultar la primera carta','Revisit the first letter');

export function editionStamp(book,locale) {
  if(book.id===correspondenceId)return 'Quito · 1873';
  return editionCopy(locale,'Madrid · 1700','English translation · Madrid, 1700');
}

export function letterContents(book, section, locale, {path, arrow}) {
  const knownSource=book.source.sha256==='d431774fa037cc851d482efa29d616c47f1ba93dc8ce4d1ea873937e835e86aa'||
    book.source.sha256==='b60075491c14480c715f212338c71cb16dc3e6f5d4096c4ccc9cb5a457dcb413';
  const waypoints = section.id==='respuesta' && knownSource
    ? replyWaypoints.filter(([id]) => section.blocks.some(block => block.id === id))
    : [];
  const waypointHeading=editionCopy(locale,'Pasajes de la respuesta','Places in the reply');
  return `<ol class="contents-list letter-contents">
      ${book.sections.map(item => {
        const letter = letterById(item.id,locale);
        return `<li><a href="${path(book.id,item.id)}" data-section-start ${item.id===section.id?'aria-current="location"':''}><span class="letter-overline">${letter.date}</span>${letter.title}</a></li>`;
      }).join('')}
    </ol>
    ${waypoints.length ? `<nav class="letter-waypoints" aria-label="${waypointHeading}">
      <h3>${waypointHeading}</h3>
      <ol>${waypoints.map(([id,es,en]) => `<li><button data-action="letter-waypoint" data-block="${id}">${editionCopy(locale,es,en)} ${arrow('right')}</button></li>`).join('')}</ol>
    </nav>` : ''}
    ${section.id === 'respuesta' ? `<button class="text letter-reference" data-action="letter-reference">${referenceLabel(locale)} ${arrow()}</button>` : ''}`;
}

export function correspondenceShelf(book, position, locale, {path, arrow, shelf, hasEnglish, quito, quitoPosition}) {
  const intro=bilingual[locale], es=locale==='es';
  const savedLetter = position?.revision === book.source.sha256 && letterById(position.sectionId,locale);
  const savedQuito = quito && quitoPosition?.revision===quito.source.sha256 && book.id!==correspondenceId;
  return `<section class="correspondence-desk">
    <header class="correspondence-intro">
      <p class="letter-overline">${intro.place} <span aria-hidden="true">/</span> 1690–1691</p>
      <h1>Sor Juana<br><em>${intro.secondTitle}</em></h1>
      ${hasEnglish?`<nav class="edition-languages edition-languages--entrance" aria-label="${es?'Idioma de lectura':'Reading language'}">
        <a href="${localePath('shelf','es')}" lang="es" ${es?'aria-current="page"':''}>Español</a>
        <a href="${localePath('shelf','en')}" lang="en" ${!es?'aria-current="page"':''}>English</a>
      </nav>`:''}
      <p class="correspondence-intro-text">${intro.significance} <a href="${brookeStudy}" target="_blank" rel="noopener noreferrer">Alice Brooke</a>.</p>
      ${intro.introduction.map(text=>`<p class="correspondence-intro-text">${text}</p>`).join('')}
      <div class="correspondence-start">${savedLetter
        ? `<button class="primary" data-action="resume" data-book="${book.id}">${savedLetter.resume} ${arrow('right')}</button>`
        : `<a class="primary" href="${path(book.id,'carta')}" data-section-start>${editionCopy(locale,'Leer desde la primera carta','Start with the first letter')} ${arrow('right')}</a>`}
      </div>
    </header>
    <ol class="correspondence-index" aria-label="${editionCopy(locale,'Las dos cartas en orden cronológico','The two letters in chronological order')}">
      ${book.sections.map(section => {
        const letter = letterById(section.id,locale);
        return `<li>
          <div class="letter-year" aria-hidden="true">${letter.year}</div>
          <div class="letter-entry">
            <p class="letter-overline">${letter.dateline}, ${letter.date}</p>
            <h2><a href="${path(book.id,section.id)}" data-section-start><span>${letter.title}</span> ${arrow('right')}</a></h2>
            <p class="letter-address">${letter.writer}<br><span>${es?'a':'to'} ${letter.recipient}</span></p>
          </div>
        </li>`;
      }).join('')}
    </ol>
    <div class="correspondence-colophon">
      <p>${editionStamp(book,locale)}</p>
      ${savedQuito?`<button class="text" data-action="resume" data-book="${correspondenceId}">${editionCopy(locale,'Continuar en la edición de Quito','Resume the Quito edition')} ${arrow('right')}</button>`:''}
      <button class="text" data-action="edition-sources" data-book="${book.id}">${editionCopy(locale,'Ediciones y fuentes','Editions and sources')} ${arrow()}</button>
    </div>
  </section>${shelf()}`;
}

export function letterHeader(letter, book, locale, languageTools='') {
  return `<header class="reader-heading letter-heading">
    <p class="letter-overline">${letter.dateline}, ${letter.date}</p>
    <h1>${letter.title}</h1>
    <p class="letter-address">${letter.writer}<br><span>${editionCopy(locale,'a','to')} ${letter.recipient}</span></p>
    ${languageTools||`<p class="letter-edition">${editionStamp(book,locale)}</p>`}
  </header>`;
}

export function letterEnd(book, section, locale, {path, arrow}) {
  const next = section.id === 'carta' ? letterById('respuesta',locale) : null;
  return `<div class="chapter-end letter-end">
    <nav class="chapter-links" aria-label="${editionCopy(locale,'Correspondencia','Correspondence')}">
      ${next
        ? `<a class="letter-continue" href="${path(book.id,'respuesta')}" data-section-start><span class="letter-overline">${next.date}</span><span>${next.start} ${arrow('right')}</span></a>`
        : `<a class="letter-continue" href="${localePath('shelf',locale)}"><span class="letter-overline">${editionCopy(locale,'Fin de la respuesta','End of the reply')}</span><span>${editionCopy(locale,'Volver a las cartas','Back to the letters')} ${arrow('right')}</span></a>`}
    </nav>
    ${next ? '' : `<button class="text letter-reference" data-action="letter-reference">${referenceLabel(locale)} ${arrow()}</button>`}
  </div>`;
}
