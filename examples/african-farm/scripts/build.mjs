import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {lstatSync, readFileSync, realpathSync} from 'node:fs';
import {lstat, mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
export const assets = ["index.html", "app.mjs", "core.mjs", "db.mjs", "bundle.mjs", "library.mjs", "text.mjs", "share.mjs", "share-card.mjs", "share-card.css", "style.css", "manifest.webmanifest", "icon.svg", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "robots.txt", "african-farm.mjs", "african-farm.css", "farm-night.svg"];
const workerFile = 'scripts/offline-worker.js';
export const lockedFiles = [...assets.map(name => 'site/' + name), 'edition/library.json', workerFile];
export const buildInputs = ['package.json', 'vercel.json', 'edition-lock.json', 'scripts/build.mjs', ...lockedFiles];
export const outputFiles = [...assets, 'library.json', 'sw.js'];

async function regular(name) {
  const target = path.join(root, name);
  assert.equal(await realpath(target), target, 'Unexpected input link: ' + name);
  assert.ok((await lstat(target)).isFile(), 'Expected a regular file: ' + name);
  return readFile(target);
}

// The showcase can supply its final HTML bytes in the same map. Inventory order
// is fixed here so a caller's insertion order cannot change a release identifier.
export function workerFor(outputs) {
  const names = outputFiles.filter(name => name !== 'sw.js');
  assert.deepEqual([...outputs.keys()].sort(), [...names].sort());
  const entries = names.map(name => {
    assert.ok(Buffer.isBuffer(outputs.get(name)), 'Expected bytes for ' + name);
    return [name, sha(outputs.get(name))];
  });
  const filename = path.join(root, workerFile);
  assert.equal(realpathSync(filename), filename);
  assert.ok(lstatSync(filename).isFile());
  const source = readFileSync(filename, 'utf8');
  const manifest = JSON.stringify(entries);
  const version = sha(source + '\n' + manifest).slice(0, 16);
  const header = 'const VERSION = ' + JSON.stringify(version) + ';\nconst FILES = ' + manifest + ';\n';
  return {version, bytes: Buffer.from(header + source)};
}

async function writeDist(outputs) {
  const dest = path.join(root, 'dist');
  const stage = await mkdtemp(path.join(root, '.african-farm-build-'));
  try {
    const next = path.join(stage, 'next'), old = path.join(stage, 'old');
    await mkdir(next);
    for (const [name, bytes] of outputs) await writeFile(path.join(next, name), bytes);
    let previous = false;
    try {
      await lstat(dest);
      assert.equal(await realpath(dest), dest);
      const files = await readdir(dest, {withFileTypes: true});
      assert.ok(files.every(f => f.isFile() && outputFiles.includes(f.name)), 'Unrecognized dist contents.');
      await rename(dest, old);
      previous = true;
    } catch (error) { if (error.code !== 'ENOENT') throw error; }
    try { await rename(next, dest); }
    catch (error) { if (previous) await rename(old, dest); throw error; }
  } finally { await rm(stage, {recursive: true, force: true}); }
}

export async function build() {
  const lock = JSON.parse(await regular('edition-lock.json'));
  assert.equal(lock.schema, 1);
  assert.equal(lock.sourceCommit, '267d76653b581fa6783bd3ab88385a931a753f8b');
  assert.deepEqual(lock.files.map(f => f.path), lockedFiles);
  const inputs = new Map();
  for (const item of lock.files) {
    const bytes = await regular(item.path);
    assert.equal(bytes.length, item.bytes, item.path);
    assert.equal(sha(bytes), item.sha256, 'Reviewed input changed: ' + item.path);
    inputs.set(item.path, bytes);
  }
  const prepared = inputs.get('edition/library.json');
  assert.equal(sha(prepared), lock.editionSha256);
  const books = JSON.parse(prepared);
  assert.equal(books.length, 1);
  const {validateBook} = await import('../site/core.mjs');
  const book = validateBook(books[0]);
  assert.equal(book.id, 'african-farm');
  assert.equal(book.source.sha256, lock.sourceSha256);
  const chapters = book.sections.filter(section => /^part-[12]-\d{2}$/.test(section.id));
  assert.equal(chapters.length, 27);
  assert.equal(chapters.flatMap(section => section.blocks).length, 2341);
  assert.equal(chapters.flatMap(section => section.blocks).filter(block => block.kind === 'note').length, 1);
  assert.deepEqual(book.sections.map(section => section.id), ["volume-1-title", "volume-1-contents", "glossary", "epigraph", "part-1", "part-1-01", "part-1-02", "part-1-03", "part-1-04", "part-1-05", "part-1-06", "part-1-07", "part-1-08", "part-1-09", "part-1-10", "part-1-11", "part-1-12", "part-1-13", "part-2", "part-2-01", "part-2-02", "volume-2-title", "volume-2-contents", "part-2-continued", "part-2-03", "part-2-04", "part-2-05", "part-2-06", "part-2-07", "part-2-08", "part-2-09", "part-2-10", "part-2-11", "part-2-12", "part-2-13", "part-2-14", "dedication", "preface"]);
  const outputs = new Map(assets.map(name => [name, inputs.get('site/' + name)]));
  outputs.set('library.json', prepared);
  const worker = workerFor(outputs);
  outputs.set('sw.js', worker.bytes);
  await writeDist(outputs);
  return {files: [...outputs.keys()], version: worker.version, sourceCommit: lock.sourceCommit, personalBooksIncluded: false};
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(JSON.stringify(await build()));
