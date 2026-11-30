import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {lstatSync, readFileSync, realpathSync} from 'node:fs';
import {lstat, mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {validateBook} from '../site/core.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
export const assets = [
  'index.html', 'app.mjs', 'views.mjs', 'style.css', 'core.mjs', 'db.mjs', 'bundle.mjs', 'library.mjs',
  'text.mjs', 'icon.svg', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'manifest.webmanifest',
  'software-license.txt', 'robots.txt'
];
const workerFile = 'scripts/offline-worker.js';
export const lockedFiles = [...assets.map(name => 'site/' + name), 'edition/book.json', workerFile];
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
  const stage = await mkdtemp(path.join(root, '.dubliners-build-'));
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
  assert.equal(lock.sourceCommit, '36e3392944bf86bd0c0965a9e0e57269f47e2d92');
  assert.deepEqual(lock.files.map(f => f.path), lockedFiles);
  const inputs = new Map();
  for (const item of lock.files) {
    const bytes = await regular(item.path);
    assert.equal(bytes.length, item.bytes, item.path);
    assert.equal(sha(bytes), item.sha256, 'Reviewed input changed: ' + item.path);
    inputs.set(item.path, bytes);
  }
  const prepared = inputs.get('edition/book.json');
  assert.equal(sha(prepared), 'e8614bea12f318eeda871d34f88974cad1abf8a471cc6fc0d8bad35980cc68cb');
  const book = JSON.parse(prepared);
  assert.deepEqual(validateBook(book), book);
  assert.equal(book.id, 'dubliners-2814');
  assert.equal(book.sections.length, 15);
  assert.equal(book.source.sha256, lock.sourceSha256);
  const library = Buffer.from(JSON.stringify([book]));
  assert.equal(sha(library), 'af79f13c70d91cae48064c04d88a641d0ce5efb17da87aab188fe6379345300d');
  const outputs = new Map(assets.map(name => [name, inputs.get('site/' + name)]));
  outputs.set('library.json', library);
  const worker = workerFor(outputs);
  outputs.set('sw.js', worker.bytes);
  await writeDist(outputs);
  return {files: [...outputs.keys()], version: worker.version, sourceCommit: lock.sourceCommit, personalBooksIncluded: false};
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(JSON.stringify(await build()));
