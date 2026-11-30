import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile, readdir} from 'node:fs/promises';
import test from 'node:test';
import {build, buildInputs, outputFiles, workerFor} from '../scripts/build.mjs';

import {anchorStatus, newState, passageAt} from '../site/core.mjs';
import {createBundle, planBundleRestore, validateBundle} from '../site/bundle.mjs';

const read = name => readFile(new URL('../' + name, import.meta.url));
const json = async name => JSON.parse(await read(name));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');

test('the complete reviewed book is the sole book payload', async () => {
  const result = await build();
  assert.deepEqual(result.files, outputFiles);
  assert.deepEqual((await readdir(new URL('../dist/', import.meta.url))).sort(), [...outputFiles].sort());
  const prepared = await read('edition/book.json'), served = await read('dist/library.json');
  assert.equal(sha(prepared), 'e8614bea12f318eeda871d34f88974cad1abf8a471cc6fc0d8bad35980cc68cb');
  assert.equal(sha(served), 'af79f13c70d91cae48064c04d88a641d0ce5efb17da87aab188fe6379345300d');
  const book = JSON.parse(prepared), blocks = book.sections.flatMap(s => s.blocks);
  assert.deepEqual(JSON.parse(served), [book]);
  assert.deepEqual(book.sections.map(s => s.id), Array.from({length: 15}, (_, i) => 'chap' + String(i + 1).padStart(2, '0')));
  assert.deepEqual([blocks.length, blocks.flatMap(b => b.marks).length, blocks.reduce((n,b) => n + b.text.split('\n').length - 1, 0)], [1666,163,86]);
  assert.deepEqual([3,4].map(k => blocks.filter(b => b.after.length === k).length), [3,8]);
  assert.equal(book.context.filter(c => c.label === 'Ebook notice').length, 1);
  assert.equal(book.context.filter(c => c.label.startsWith('License text ')).length, 3);
});

test('nested entry, storage, icons and complementary upload rules', async () => {
  const html = (await read('site/index.html')).toString(), app = (await read('site/app.mjs')).toString();
  const manifest = await json('site/manifest.webmanifest');
  assert.deepEqual([manifest.id, manifest.scope, manifest.start_url], Array(3).fill('/dubliners/'));
  for (const icon of manifest.icons) assert.ok(icon.src.startsWith('/dubliners/'));
  for (const [,url] of html.matchAll(/(?:src|href)="([^"]+)"/g)) assert.ok(url.startsWith('#') || url.startsWith('/dubliners/') || ['/library/', '/privacy/'].includes(url), url);
  assert.match(app, /register\(mount\+'sw\.js',\{scope:mount/);
  assert.match(await read('site/db.mjs').then(String), /indexedDB\.open\('newreading-dubliners-v1'/);
  const rules = (await read('.vercelignore')).toString().split('\n').filter(s => s.startsWith('!') && !s.endsWith('/')).map(s => s.slice(1));
  assert.deepEqual(rules.sort(), [...buildInputs, ...buildInputs.map(n => 'examples/dubliners/' + n)].sort());
});

test('worker identifies final mounted bytes, independently of map order', async () => {
  const buildResult = await build();
  const files = await Promise.all(outputFiles.filter(f => f !== 'sw.js').map(async f => [f, await read('dist/' + f)]));
  const mounted = new Map(files.reverse());
  const worker = workerFor(mounted);
  assert.deepEqual(worker.bytes, await read('dist/sw.js'));
  assert.equal(worker.version, buildResult.version);
  mounted.set('index.html', Buffer.concat([mounted.get('index.html'), Buffer.from('\n')]));
  assert.notEqual(workerFor(mounted).version, worker.version);
  mounted.delete('db.mjs');
  assert.throws(() => workerFor(mounted));
});


test('a full-edition bundle keeps verse offsets and existing reading places', async () => {
  const book = await json('edition/book.json'), s = book.sections[11];
  const poem = s.blocks.find(b => b.id === 'p218');
  const note = {...passageAt(book, s, poem, 3, 157), id: 'verse-note', note: 'Checked.', updated: 1};
  const state = newState();
  state.notes.push(note);
  state.positions[book.id] = {revision: book.source.sha256, sectionId: s.id, blockId: poem.id, ratio: 0.42};
  const exported = await createBundle({books: [book], state});
  const checked = await validateBundle(JSON.parse(JSON.stringify(exported)));
  assert.deepEqual(checked.books, [book]);
  assert.equal(note.quote, poem.text.slice(3,157));
  assert.ok(anchorStatus(checked.state.notes[0], book).valid);
  const restored = planBundleRestore(checked, {books: [], state: newState()}, [book]);
  assert.equal(restored.existing.length, 1);
  assert.equal(restored.addedNotes, 1);
  assert.deepEqual(restored.next.positions, state.positions);
  const current = structuredClone(restored.next);
  current.positions[book.id].ratio = 0.8;
  const again = planBundleRestore(checked, {books: [], state: current}, [book]);
  assert.equal(again.addedNotes, 0);
  assert.equal(again.next.positions[book.id].ratio, 0.8);
  const changed = structuredClone(exported);
  changed.state.notes[0].note = 'Different.';
  await assert.rejects(validateBundle(changed), /checksum/);
});
