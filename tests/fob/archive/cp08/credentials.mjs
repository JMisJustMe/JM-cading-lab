import {randomBytes,createHash} from 'node:crypto';
import {admit} from './fob.mjs';
const digest=t=>createHash('sha256').update(t).digest('hex');
const valid=t=>typeof t==='string'&&/^jm_fob_[a-f0-9]{64}$/.test(t);
// Server-only adapter. Caller must establish owner authority independently.
export function service(store, isOwner, clock=Date.now){
 return {
 async issue(context, grants, ttl){
  if(await isOwner(context)!==true) throw Error('DENIED');
  const now=clock();
  if(!Number.isSafeInteger(ttl)||ttl<=0||ttl>30*86400000||!Array.isArray(grants)||!grants.length||grants.length>32)throw Error('INVALID');
  const record={issuedAt:now,expiresAt:now+ttl,revoked:false,grants:structuredClone(grants)};
  if(!grants.every(g=>g&&admit(record,g.resource,g.action,now)))throw Error('INVALID');
  const token='jm_fob_'+randomBytes(32).toString('hex'); const id=digest(token);
  await store.create(id,record); return {id,token,expiresAt:record.expiresAt};
 },
 async check(token,resource,action){try{return valid(token)&&admit(await store.get(digest(token)),resource,action,clock());}catch{return false;}},
 async revoke(context,id){if(await isOwner(context)!==true)throw Error('DENIED');if(!/^[a-f0-9]{64}$/.test(id))throw Error('INVALID');return store.revoke(id);}
 };
}
