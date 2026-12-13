// A single IndexedDB read/write transaction serializes note changes across tabs.
// Legacy localStorage is copied once, never removed or rewritten.
export const EDITION = '157e0349fe3c1d74b09f9fb2b4de1eb86122ed6610658d5e2056fb304c901b04';
export const LEGACY_KEY = 'newreading:bible:engwebu:notes-v1';
const DB_NAME = 'newreading:bible:engwebu:notes-v2';
const STORE = 'state';
const KEY = 'reader';
let connection;

function fields(object, expected) {
  return object && typeof object === 'object' && !Array.isArray(object) &&
    Object.keys(object).length === expected.length && expected.every(key => Object.hasOwn(object, key));
}
function validSegment(segment) {
  return fields(segment, ['verse','start','end','quote']) &&
    /^\d+(?:-\d+|[a-z])?$/.test(segment.verse) &&
    Number.isSafeInteger(segment.start) && Number.isSafeInteger(segment.end) &&
    segment.start >= 0 && segment.end > segment.start && typeof segment.quote === 'string' &&
    segment.quote.length === segment.end - segment.start;
}
export function validRecord(record) {
  if (!record || typeof record !== 'object') return false;
  const common = typeof record.id === 'string' && /^[a-zA-Z0-9-]{1,100}$/.test(record.id) &&
    record.edition === EDITION && /^[A-Z0-9]{2,4}$/.test(record.book) &&
    /^\d+$/.test(record.chapter) && /^[a-f0-9]{64}$/.test(record.source) &&
    typeof record.quote === 'string' && record.quote.length > 0 && record.quote.length <= 10000 &&
    typeof record.note === 'string' && record.note.length <= 50000;
  if (!common) return false;
  if (record.schema === 2) {
    return fields(record,['schema','id','edition','source','book','chapter','segments','quote','note']) &&
      Array.isArray(record.segments) && record.segments.length > 0 && record.segments.length <= 100 &&
      record.segments.every(validSegment) && record.segments.map(item => item.quote).join('') === record.quote;
  }
  return fields(record,['id','edition','source','book','chapter','verse','start','end','quote','note']) &&
    validSegment({verse:record.verse,start:record.start,end:record.end,quote:record.quote});
}
export function segmentsOf(record) {
  return record.schema === 2 ? record.segments :
    [{verse:record.verse,start:record.start,end:record.end,quote:record.quote}];
}
export function recordKey(record) {
  return JSON.stringify([record.id,record.edition,record.source,record.book,record.chapter,
    segmentsOf(record).map(item=>[item.verse,item.start,item.end,item.quote]),record.note]);
}
function validateRecords(records) {
  if (!Array.isArray(records) || records.length > 10000 || !records.every(validRecord) ||
      new Set(records.map(item => item.id)).size !== records.length) throw Error('Saved passages are unreadable. They have not been changed.');
  return records;
}
function db() {
  if (!connection) connection = new Promise((resolve,reject) => {
    const request = indexedDB.open(DB_NAME,1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => {request.result.onversionchange = () => request.result.close();resolve(request.result);};
    request.onerror = () => {connection = null;reject(request.error);};
    request.onblocked = () => {connection = null;reject(Error('Close another reader tab to open passage storage.'));};
  });
  return connection;
}
function legacyRaw() {return localStorage.getItem(LEGACY_KEY);}
function parseLegacy(raw) {return raw === null ? [] : validateRecords(JSON.parse(raw));}
function validateState(value) {
  if (!value || value.schema !== 2 || !Object.hasOwn(value,'records')) throw Error('Saved passages are unreadable. They have not been changed.');
  return validateRecords(value.records);
}

// Called inside a read/write transaction: two first-open tabs cannot both
// migrate independently or overwrite one another's subsequent edits.
export async function readNotes() {
  const database = await db();
  const raw = legacyRaw();
  return new Promise((resolve,reject) => {
    const tx = database.transaction(STORE,'readwrite');
    const store = tx.objectStore(STORE);
    let records, failure;
    tx.oncomplete = () => resolve(records);
    tx.onerror = tx.onabort = () => reject(failure || tx.error || Error('Could not read passages.'));
    const request = store.get(KEY);
    request.onsuccess = () => {
      try {
        if (request.result === undefined) {
          records = parseLegacy(raw);
          store.put({schema:2,records,legacySnapshot:raw},KEY);
        } else {
          if(Object.hasOwn(request.result,'legacySnapshot')&&request.result.legacySnapshot!==raw)throw Error('Legacy passages changed in an older reader tab. They are preserved; export raw recovery data.');
          records = validateState(request.result);
        }
      } catch (error) {failure = error;tx.abort();}
    };
  });
}

// Compare changes against the caller's snapshot, applying only its actual
// additions, edits and removals to the latest state within one transaction.
export async function updateNotes(before, after) {
  validateRecords(before);validateRecords(after);
  const database = await db();
  const raw = legacyRaw();
  return new Promise((resolve,reject) => {
    const tx = database.transaction(STORE,'readwrite');
    const store = tx.objectStore(STORE);
    let result, failure;
    tx.oncomplete = () => resolve(result);
    tx.onerror = tx.onabort = () => reject(failure || tx.error || Error('Could not save passages. Nothing was changed.'));
    const request = store.get(KEY);
    request.onsuccess = () => {
      try {
        if (request.result === undefined) throw Error('Passage storage is not initialized. Reopen Passages.');
        if(Object.hasOwn(request.result,'legacySnapshot')&&request.result.legacySnapshot!==raw)throw Error('Legacy passages changed in an older reader tab. They are preserved; export raw recovery data.');
        const latest = new Map(validateState(request.result).map(item=>[item.id,item]));
        const old = new Map(before.map(item=>[item.id,item]));
        const proposed = new Map(after.map(item=>[item.id,item]));
        for (const id of new Set([...old.keys(),...proposed.keys()])) {
          const prior=old.get(id), next=proposed.get(id), current=latest.get(id);
          if (prior && next && recordKey(prior) === recordKey(next)) continue;
          if (!prior && next) {
            if (current && recordKey(current) !== recordKey(next)) throw Error('A passage changed in another tab. Reopen Passages and review it.');
            latest.set(id,next);
          } else {
            if (!current || recordKey(current) !== recordKey(prior)) throw Error('A passage changed in another tab. Reopen Passages and review it.');
            if (next) latest.set(id,next); else latest.delete(id);
          }
        }
        result = validateRecords([...latest.values()]);
        store.put({...request.result,records:result},KEY);
      } catch (error) {failure=error;tx.abort();}
    };
  });
}

// Do not validate or repair this snapshot: it is an explicit private recovery
// copy of both the legacy string and the current IndexedDB value.
export async function rawRecovery() {
  let legacy, legacyError;
  try {legacy = legacyRaw();} catch (error) {legacyError = String(error);}
  let current, currentError;
  try {
    const database = await db();
    current = await new Promise((resolve,reject)=>{
      const request = database.transaction(STORE).objectStore(STORE).get(KEY);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } catch (error) {currentError=String(error);}
  return {format:'world-english-bible-raw-recovery@1',savedAt:new Date().toISOString(),legacy,legacyError,current:current ?? null,currentError};
}
