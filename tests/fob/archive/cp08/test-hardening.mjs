import assert from 'node:assert/strict';import {webcrypto} from 'node:crypto';import {handle} from './edge.mjs';if(!globalThis.crypto)globalThis.crypto=webcrypto;
const key='x'.repeat(40),env={JM_FOB_RECORDS:{},JM_FOB_RELEASES:{},JM_OWNER_VAULT_KEY:key};
for(const [body,status] of [['{',400],['null',400],['[]',400],[' '.repeat(65537),413]]){const r=await handle(new Request('https://example.test/api/fob/issue',{method:'POST',headers:{'x-jm-owner-key':key},body}),env);assert.equal(r.status,status)}
console.log('4/4 hardening assertions passed');
