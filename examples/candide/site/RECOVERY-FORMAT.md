# Diagnostic recovery file

A recovery download contains private reading records and may contain full books. Keep it private. The `state`, `books`, and `archives` fields are the raw browser values where JSON can represent them faithfully. `stateEntries` additionally preserves each key and value in the state store, including quarantined entries. `sourceNotices` contains the associated Gutenberg notices and full terms.

If a stored value cannot be represented faithfully by ordinary JSON, the file instead identifies `personal-reader-raw-wrapper-v1`. Its `rawPayload` is a `personal-reader-raw-graph` version 1. The accompanying `recovery-codec.mjs` exports `decodeRecoveryPayload`. In a trusted browser that can load this edition’s module, a person repairing the records can decode that field:

```js
const { decodeRecoveryPayload } = await import('/candide/recovery-codec.mjs');
const raw = decodeRecoveryPayload(recoveryFile.rawPayload);
```

`raw` contains `state`, `books`, `archives`, and `stateEntries`. The graph preserves references and cycles, undefined, non-finite numbers, negative zero, big integers, dates, regular expressions, maps, sets, array buffers and views, blobs, files where supported, and errors. Unsupported structured-clone values cause an explicit error and leave stored records untouched. This diagnostic format is for inspection and repair; it is not the normal reading-bundle restore format. Check recovered records before importing them, and retain the original diagnostic file.
