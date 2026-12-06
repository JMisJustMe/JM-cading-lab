import assert from 'node:assert/strict';
import {onRequest} from './integration/functions/api/fob/[[path]].js';
import {webcrypto} from 'node:crypto';
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const request=new Request('https://example.test/api/fob/release/demo/download');
assert.equal(typeof onRequest,'function');
const r=await onRequest({request,env:{}});assert.equal(r.status,503);assert.equal(r.headers.get('cache-control'),'no-store');
console.log('3/3 route adapter assertions passed');
