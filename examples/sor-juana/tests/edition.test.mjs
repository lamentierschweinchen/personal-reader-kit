import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { pairedSections } from '../site/correspondence.mjs';
import { passageAt, validateBook } from '../site/core.mjs';
import { passageShareData } from '../site/share.mjs';

const books = JSON.parse(await readFile(new URL('../edition/library.json', import.meta.url))).map(validateBook);
const source = 'https://forage.com/sor-juana/reply-to-sor-filotea/';
const license = 'https://creativecommons.org/licenses/by-sa/4.0/';

test('only the two Madrid books are published, with both letters aligned and credited', () => {
  assert.deepEqual(books.map(book => book.id), ['sor-juana-madrid-es', 'sor-juana-madrid-en']);
  for (const [sectionId, count] of [['carta', 10], ['respuesta', 40]]) {
    const pair = pairedSections(...books, sectionId);
    assert.ok(pair);
    assert.equal(pair.section.blocks.length, count);
    assert.equal(pair.related.blocks.length, count);
  }
  for (const book of books) {
    assert.ok(book.context.some(note => note.url === source));
    assert.ok(book.context.some(note => note.url === license));
  }
});

test('each shared passage retains the source link, adapter credit and reuse license', () => {
  for (const book of books) {
    const section = book.sections[1];
    const block = section.blocks.find(item => item.id === 'respuesta-p22');
    const note = {...passageAt(book, section, block, 0, 60), note:'Private note'};
    const data = passageShareData(note, book);
    assert.ok(data.text.startsWith(block.text.slice(0, 60)));
    assert.ok(data.text.includes(source) && data.text.includes(license));
    assert.match(data.text, /Forage.*New reading · CC BY-SA 4\.0/);
    assert.ok(!data.text.includes('Private note'));
  }
});
