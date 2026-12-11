import {canonical} from './bundle.mjs';
import {sha256} from './core.mjs';

export const farmId = 'african-farm';
export const farmReplyLabel = 'The review and Schreiner’s reply';
const editionPin = '30975bb3def3e4bb7c41610356831df9c2b8f27b4e9495f6f43074da019a6604';
const verified = new WeakSet();

export async function verifyFarmEdition(book) {
  if (!book || book.id !== farmId || verified.has(book)) return;
  try {
    const hash = await sha256(new TextEncoder().encode(canonical(book)));
    if (hash === editionPin) verified.add(book);
  } catch {
    // The full book remains readable through the standard shelf.
  }
}

export const isFarmEdition = book => !!book && verified.has(book);

export function chapterPart(section) {
  return Number(/^part-([12])-\d{2}$/.exec(section.id)?.[1] || 0);
}

export const farmChapters = book => book.sections.filter(chapterPart);
export const partLabel = part => part === 1 ? 'Part I' : 'Part II';

export function farmHeading(section) {
  const [chapter, title] = section.blocks;
  return /^CHAPTER [IVX]+\.$/i.test(chapter.text) && title?.kind === 'heading' ? title.id : chapter.id;
}

export function farmShareCredits(book, sectionId) {
  if (!isFarmEdition(book) || ['preface', 'dedication'].includes(sectionId)) return [];
  return [
    'Reflowable adaptation of Indiana University Libraries’ Victorian Women Writers Project TEI.',
    'Sue Asscher, transcription. Perry Willett, encoding and editing. Brian Norberg, e-text editing. Elizabeth Munson, corrections.',
    'https://github.com/iulibdcs/tei_text',
    'CC BY 4.0 · https://creativecommons.org/licenses/by/4.0/',
  ];
}

export function farmReferenceButton(section, label, fromSources = false) {
  return `<button class="farm-reference-link" data-action="farm-reference" data-section="${section.id}"${fromSources ? ' data-from-sources' : ''}>${label}</button>`;
}

export function farmEntrance(book, position, arrow) {
  const chapters = farmChapters(book);
  const started = position?.revision === book.source.sha256 && chapters.some(chapter => chapter.id === position.sectionId);
  const preface = book.sections.find(section => section.id === 'preface');
  return `<section class="farm-entrance" aria-labelledby="farm-title">
  <div class="farm-opening">
    <div class="farm-title-leaf">
      <p class="farm-imprint">First published 1883</p>
      <h1 id="farm-title"><span>The Story of an</span> African Farm</h1>
      <p class="farm-author">Olive Schreiner<span>Writing as Ralph Iron</span></p>
      <p class="farm-intro">On a farm in the Karoo, Waldo lies awake counting the ticks of his father’s watch. Em stands to inherit the farm. Her cousin Lyndall means to go to school.</p>
      <button class="primary farm-read" data-action="resume" data-book="${farmId}">${started ? 'Continue reading' : 'Read the novel'} ${arrow('right')}</button>
      <div class="farm-entrance-links" role="group" aria-label="Edition references">
        ${preface ? farmReferenceButton(preface, farmReplyLabel) : ''}
        <button class="farm-reference-link" data-action="farm-sources">Sources</button>
      </div>
    </div>
    <div class="farm-night">
      <img src="./farm-night.svg" width="768" height="520" alt="Full moon over the Karoo plain, with the homestead at the foot of an isolated kopje.">
    </div>
  </div>
</section>`;
}
