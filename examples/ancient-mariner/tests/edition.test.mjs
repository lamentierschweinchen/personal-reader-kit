import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {validateBook} from '../site/core.mjs';

test('public terms accompany the unchanged reviewed Mariner reading edition', async () => {
  const [book] = JSON.parse(await readFile(new URL('../edition/library.json', import.meta.url)));
  validateBook(book);
  const added = book.context.splice(book.context.findIndex(item => item.label === 'Project Gutenberg license'));
  assert.match(added[0].text, /^This eBook is for the use/);
  const terms = added.slice(1).map(item => item.text).join('\n\n');
  assert.match(terms, /^THE FULL PROJECT GUTENBERG LICENSE/);
  assert.match(terms, /Section 5\./);
  assert.equal(createHash('sha256').update(JSON.stringify(book)).digest('hex'),
    'cdd2b27457f586a10c2b2dbd4bda2ec3d5daadca01b3af0a6a264a2ec3707acf');
});
