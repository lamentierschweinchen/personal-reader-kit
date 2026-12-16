// Route-native releases are copied exactly, including their offline receipts.
import {createHash} from 'node:crypto';
import {lstat, mkdir, readFile, readdir, writeFile} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';

const sourceAssets = Object.freeze({
  aristotle: /^(?:library\.json|app\.mjs|plates\/[0-9]{3,4}\.png)$/,
  kant: /^(?:collection\.json|orrery\.jpg|moon\.jpg|shell\.jpg|waterfall\.jpg)$/,
  'world-english-bible': /^(?:data\/[0-9A-Za-z_-]+\.json|catalog\.json|publisher-notice\.json|folio(?:-print)?\.jpg)$/,
  quran: /^(?:library\.json|quran-data\.xml|herat\.jpg)$/,
  dhammapada: /^(?:library|dhammapada-(?:data|alignment))\.json$/,
  torah: /^(?:torah\.json|478r\.jpg)$/,
  candide: /^(?:library\.json|candide-portrait\.jpg|candide-title\.png|lisbon-rijks\.jpg)$/
});
export const routeNativeReaders = Object.freeze({'world-english-bible':'bible', quran:'quran', dhammapada:'dhammapada', torah:'torah', aristotle:'aristotle',candide:'candide', kant:'kant'});
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

export function routeNativeInput(id, name) {
  assert.ok(Object.hasOwn(sourceAssets,id),'Unknown route-native reader');
  assert.match(name,/^[A-Za-z0-9][A-Za-z0-9_.-]*(?:\/[A-Za-z0-9][A-Za-z0-9_.-]*)*$/);
  return `${sourceAssets[id].test(name) ? 'edition' : 'site'}/${name}`;
}

async function listFiles(directory, prefix = '') {
  const files = [];
  for (const entry of await readdir(directory, {withFileTypes:true})) {
    const name = prefix + entry.name;
    if (entry.isDirectory()) files.push(...await listFiles(path.join(directory, entry.name), name + '/'));
    else {
      assert.ok(entry.isFile(), `Non-regular route-native input: ${name}`);
      files.push(name);
    }
  }
  return files;
}

export async function readRouteNative(entry, source) {
  const expected = new Set(entry.reviewedBuild.map(file => file.path));
  assert.equal(expected.size, entry.reviewedBuild.length, `${entry.id}: duplicate reviewed asset`);
  for (const required of ['index.html','manifest.webmanifest','sw.js','apple-touch-icon.png']) assert.ok(expected.has(required), `${entry.id}: missing ${required}`);
  const actual = [];
  for (const folder of ['edition','site']) {
    const directory = path.join(source, folder);
    assert.ok((await lstat(directory)).isDirectory(), `${entry.id}: ${folder} must be a regular directory`);
    actual.push(...await listFiles(directory, folder + '/'));
  }
  assert.deepEqual(actual.sort(), [...expected].map(name => routeNativeInput(entry.id, name)).sort(), `${entry.id}: unreviewed route-native input`);
  const outputs = new Map();
  for (const file of entry.reviewedBuild) {
    const bytes = await readFile(path.join(source, routeNativeInput(entry.id,file.path)));
    assert.equal(bytes.length, file.bytes, `${entry.id}/${file.path}`);
    assert.equal(hash(bytes), file.sha256, `${entry.id}/${file.path}`);
    outputs.set(file.path, bytes);
  }
  return outputs;
}

export async function mountRouteNative(entry, source, destination, base) {
  assert.equal(base, `/${routeNativeReaders[entry.id]}/`);
  const files = await readRouteNative(entry,source);
  for (const [name,bytes] of files) {
    const target = path.join(destination,name);
    await mkdir(path.dirname(target), {recursive:true});
    await writeFile(target,bytes);
  }
  return {id:entry.id,path:base,runtime:entry.runtime,outputs:files.size,changed:[],unchanged:files.size,exactEdition:true,offline:true,sharedContinuation:false};
}
