// A tagged graph is used only when raw IndexedDB values cannot survive JSON.
// The unmodified JSON-shaped recovery payload keeps its existing fields.
export function isLosslessJSON(value) {
  const seen=new WeakSet();
  function ok(x){if(x===null||typeof x==='string'||typeof x==='boolean')return true;if(typeof x==='number')return Number.isFinite(x)&&!Object.is(x,-0);if(typeof x!=='object')return false;if(seen.has(x))return false;seen.add(x);if(Array.isArray(x))return Object.keys(x).length===x.length&&Object.keys(x).every((k,i)=>k===String(i))&&x.every(ok);if(Object.getPrototypeOf(x)!==Object.prototype)return false;return Object.values(x).every(ok);}
  return ok(value);
}
const to64=bytes=>{let s='';for(let i=0;i<bytes.length;i+=32768)s+=String.fromCharCode(...bytes.subarray(i,i+32768));return btoa(s);};
const from64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
export async function encodeRecoveryPayload(value) {
  const nodes=[],seen=new WeakMap();
  async function encode(x){
    if(x===null||typeof x==='string'||typeof x==='boolean')return {v:x};
    if(typeof x==='undefined')return {t:'undefined'};
    if(typeof x==='bigint')return {t:'bigint',v:x.toString()};
    if(typeof x==='number'){if(Number.isNaN(x))return {t:'number',v:'NaN'};if(x===Infinity)return {t:'number',v:'Infinity'};if(x===-Infinity)return {t:'number',v:'-Infinity'};if(Object.is(x,-0))return {t:'number',v:'-0'};return {v:x};}
    if(typeof x!=='object')throw new Error('A recovery value has an unsupported type; nothing was overwritten.');
    if(seen.has(x))return {r:seen.get(x)};const id=nodes.length;seen.set(x,id);nodes.push(null);let node;
    if(Array.isArray(x)){node={t:'array',length:x.length,entries:[]};for(const k of Object.keys(x))node.entries.push([k,await encode(x[k])]);}
    else if(x instanceof Date)node={t:'date',v:Number.isNaN(x.getTime())?null:x.toISOString()};
    else if(x instanceof RegExp)node={t:'regexp',source:x.source,flags:x.flags,lastIndex:x.lastIndex};
    else if(x instanceof ArrayBuffer)node={t:'buffer',v:to64(new Uint8Array(x))};
    else if(ArrayBuffer.isView(x))node={t:'view',kind:x.constructor.name,buffer:await encode(x.buffer),offset:x.byteOffset,length:x instanceof DataView?x.byteLength:x.length};
    else if(x instanceof Map){node={t:'map',entries:[]};for(const [k,v] of x)node.entries.push([await encode(k),await encode(v)]);}
    else if(x instanceof Set){node={t:'set',entries:[]};for(const v of x)node.entries.push(await encode(v));}
    else if(x instanceof Blob){node={t:'blob',mime:x.type,v:to64(new Uint8Array(await x.arrayBuffer())),...(typeof File!=='undefined'&&x instanceof File?{name:x.name,lastModified:x.lastModified}:{})};}
    else if(x instanceof Error)node={t:'error',name:x.name,message:x.message,stack:x.stack||'',cause:await encode(x.cause)};
    else if(Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null){node={t:'object',entries:[]};for(const k of Object.keys(x))node.entries.push([k,await encode(x[k])]);}
    else throw new Error('A recovery value has an unsupported structured-clone type; nothing was overwritten.');
    nodes[id]=node;return {r:id};
  }
  return {format:'personal-reader-raw-graph',version:1,root:await encode(value),nodes};
}
export function decodeRecoveryPayload(graph) {
  if(graph?.format!=='personal-reader-raw-graph'||graph.version!==1||!Array.isArray(graph.nodes))throw new Error('Unsupported raw recovery graph.');
  const values=new Array(graph.nodes.length),building=new Set(),ready=new Set();
  function decode(ref){if(Object.hasOwn(ref,'v')&&!ref.t)return ref.v;if(ref.t==='undefined')return undefined;if(ref.t==='bigint')return BigInt(ref.v);if(ref.t==='number')return ref.v==='NaN'?NaN:ref.v==='-0'?-0:ref.v==='Infinity'?Infinity:-Infinity;if(!Number.isInteger(ref.r)||!graph.nodes[ref.r])throw new Error('Invalid raw recovery reference.');return build(ref.r);}
  function build(id){if(ready.has(id)||building.has(id))return values[id];building.add(id);const n=graph.nodes[id];let v;
    switch(n.t){case 'array':v=new Array(n.length);break;case 'object':v={};break;case 'map':v=new Map();break;case 'set':v=new Set();break;case 'date':v=new Date(n.v===null?NaN:n.v);break;case 'regexp':v=new RegExp(n.source,n.flags);v.lastIndex=n.lastIndex;break;case 'buffer':v=from64(n.v).buffer;break;case 'blob':{const bytes=from64(n.v);v=n.name!==undefined&&typeof File!=='undefined'?new File([bytes],n.name,{type:n.mime,lastModified:n.lastModified}):new Blob([bytes],{type:n.mime});break;}case 'error':v=new Error(n.message);v.name=n.name;v.stack=n.stack;break;case 'view':{const names={Int8Array,Uint8Array,Uint8ClampedArray,Int16Array,Uint16Array,Int32Array,Uint32Array,Float32Array,Float64Array,BigInt64Array,BigUint64Array,DataView};const C=names[n.kind];if(!C)throw new Error('Unsupported recovery view.');v=new C(decode(n.buffer),n.offset,n.length);break;}default:throw new Error('Unsupported raw recovery node.');}
    values[id]=v;if(n.t==='array'||n.t==='object')for(const [k,x] of n.entries)Object.defineProperty(v,k,{value:decode(x),writable:true,enumerable:true,configurable:true});if(n.t==='map')for(const [k,x] of n.entries)v.set(decode(k),decode(x));if(n.t==='set')for(const x of n.entries)v.add(decode(x));if(n.t==='error')v.cause=decode(n.cause);building.delete(id);ready.add(id);return v;
  }
  return decode(graph.root);
}
