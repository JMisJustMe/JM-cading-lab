import assert from 'node:assert/strict';import {webcrypto} from 'node:crypto';import {handle} from './edge.mjs';if(!globalThis.crypto)globalThis.crypto=webcrypto;
const key='x'.repeat(40),env={JM_FOB_RECORDS:{},JM_FOB_RELEASES:{},JM_OWNER_VAULT_KEY:key};
for(const [limit,size,status] of [[undefined,65536,400],[undefined,65537,413],['16384',16385,413],['262144',262144,400],['262144',262145,413],['262145',2,503],['NaN',2,503],['0',2,503]]){const r=await handle(new Request('https://example.test/api/fob/issue',{method:'POST',headers:{'x-jm-owner-key':key},body:' '.repeat(size)}),{...env,JM_FOB_ADMIN_MAX_BYTES:limit});assert.equal(r.status,status)}
console.log('8/8 limit assertions passed');
