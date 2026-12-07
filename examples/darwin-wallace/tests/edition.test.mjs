import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { canonical } from '../site/bundle.mjs';
import { validateBook } from '../site/core.mjs';
import { journalEditionDigest, journalPassage, journalReading, studies } from '../site/journal-studies.mjs';

const bytes = await readFile(new URL('../edition/library.json', import.meta.url));
const editions = JSON.parse(bytes);
const book = validateBook(editions[0]);

test('one complete journal publication with original notes and a recoverable license', () => {
  assert.equal(editions.length, 1);
  assert.equal(book.id, 'darwin-wallace-1858');
  assert.deepEqual(book.sections.map(section => section.blocks.length), [13, 7, 9, 17]);
  const blocks = book.sections.flatMap(section => section.blocks);
  assert.equal(blocks.filter(block => block.kind === 'note').length, 2);
  assert.equal(blocks.flatMap(block => block.marks).filter(mark => mark.kind === 'em').length, 47);
  assert.ok(book.context.some(note => note.label === 'Project Gutenberg license' && note.text.startsWith('This eBook is for the use')));
  const terms = book.context.filter(note => note.label.startsWith('Project Gutenberg license, part ')).map(note => note.text).join('\n\n');
  assert.match(terms, /1\.E\.9\./);
  assert.match(terms, /Section 5\./);
});

test('comparison ranges resolve in the exact licensed edition', () => {
  const hash = createHash('sha256').update(canonical(book)).digest('hex');
  assert.equal(hash, journalEditionDigest);
  const readings = studies.flatMap(study => study.comparisons.flatMap(comparison => [...comparison.readings.map(reading => reading.id), ...(comparison.related ?? [])]));
  assert.equal(new Set(readings).size, 10);
  for (const id of readings) {
    const reading = journalReading(id);
    const passage = journalPassage(book, reading);
    assert.ok(passage?.quote, id);
  }
});
