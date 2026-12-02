import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {lstatSync, readFileSync, realpathSync} from 'node:fs';
import {lstat, mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
export const assets = ["index.html", "app.mjs", "reader.css", "geometry.mjs", "icon.svg", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "manifest.webmanifest"];
const workerFile = 'scripts/offline-worker.js';
export const lockedFiles = [...assets.map(name => 'site/' + name), 'edition/edition.json', workerFile];
export const buildInputs = ['package.json', 'vercel.json', 'edition-lock.json', 'scripts/build.mjs', ...lockedFiles];
export const outputFiles = [...assets, 'edition.json', 'sw.js'];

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
  const stage = await mkdtemp(path.join(root, '.flatland-build-'));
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
  assert.equal(lock.sourceCommit, 'cc51d04cd66cf8a7c732d99168365226df0606ed');
  assert.deepEqual(lock.files.map(f => f.path), lockedFiles);
  const inputs = new Map();
  for (const item of lock.files) {
    const bytes = await regular(item.path);
    assert.equal(bytes.length, item.bytes, item.path);
    assert.equal(sha(bytes), item.sha256, 'Reviewed input changed: ' + item.path);
    inputs.set(item.path, bytes);
  }
  const prepared = inputs.get('edition/edition.json');
  assert.equal(sha(prepared), '315e275b3c04b9b654cffd31c6775f057c6e47542a0e29863b8eaef1b98d3989');
  const book = JSON.parse(prepared);
  assert.equal(book.profile, 'flatland/illustrated-first@1');
  assert.equal(book.id, 'flatland-first-1884-pg45506-2014');
  assert.equal(book.source.archiveSha256, lock.sourceSha256);
  assert.deepEqual(book.sections.map(section => section.id), [
    'front', ...Array.from({length: 12}, (_, i) => 'c' + (i + 1)),
    'part2', ...Array.from({length: 10}, (_, i) => 'c' + (i + 13)), 'footnotes',
  ]);
  assert.deepEqual(Object.keys(book.notes), ['1', '2', '3']);
  const outputs = new Map(assets.map(name => [name, inputs.get('site/' + name)]));
  outputs.set('edition.json', prepared);
  const worker = workerFor(outputs);
  outputs.set('sw.js', worker.bytes);
  await writeDist(outputs);
  return {files: [...outputs.keys()], version: worker.version, sourceCommit: lock.sourceCommit, personalBooksIncluded: false};
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(JSON.stringify(await build()));
