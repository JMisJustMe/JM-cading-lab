import {admit} from './fob.mjs';
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const hash=async s=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
const headers={'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'};
const reply=(b,status=200)=>Response.json(b,{status,headers});
export async function handle(req,env,now=Date.now()){
 try{
 const {JM_FOB_RECORDS:records,JM_FOB_RELEASES:releases,JM_OWNER_VAULT_KEY:key}=env;
 if(!records||!releases||records===releases||records===env.JM_OWNER_VAULT||releases===env.JM_OWNER_VAULT||typeof key!=='string'||key.length<32)return reply({error:'UNCONFIGURED'},503);
 const rawLimit=env.JM_FOB_ADMIN_MAX_BYTES ?? '65536';
 const limit=Number(rawLimit);
 if(!/^[0-9]+$/.test(String(rawLimit))||!Number.isSafeInteger(limit)||limit<16384||limit>262144)return reply({error:'UNCONFIGURED'},503);
 const p=new URL(req.url).pathname;
 if(p==='/api/fob/issue'||p==='/api/fob/revoke'){
 if(req.method!=='POST')return reply({error:'METHOD'},405);
 const a=await hash(req.headers.get('x-jm-owner-key')||''),b=await hash(key);let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);if(diff)return reply({error:'DENIED'},401);
 if(req.headers.get('content-length') && Number(req.headers.get('content-length'))>limit)return reply({error:'TOO_LARGE'},413);
 const reader=req.body?.getReader();if(!reader)return reply({error:'INVALID'},400);let size=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();return reply({error:'TOO_LARGE'},413);}chunks.push(value);}let body;try{body=JSON.parse(await new Blob(chunks).text());}catch{return reply({error:'INVALID'},400);}if(!body||typeof body!=='object'||Array.isArray(body))return reply({error:'INVALID'},400);
 if(p.endsWith('/revoke')){if(typeof body.id!=='string'||!/^[a-f0-9]{64}$/.test(body.id))return reply({error:'INVALID'},400);await records.put('revoked/'+body.id,'1');return reply({revoked:true});}
 const {grants,ttl}=body;const record={issuedAt:now,expiresAt:now+ttl,revoked:false,grants};
 if(!Number.isSafeInteger(ttl)||ttl<=0||ttl>2592000000||!Array.isArray(grants)||!grants.length||grants.length>32||!grants.every(g=>g&&admit(record,g.resource,g.action,now)))return reply({error:'INVALID'},400);
 for(const g of grants)if(!await releases.head(g.resource+'/'+g.action))return reply({error:'UNAPPROVED_RELEASE'},400);
 const token='jm_fob_'+hex(crypto.getRandomValues(new Uint8Array(32))),id=await hash(token);const stored=await records.put('keys/'+id,JSON.stringify(record),{onlyIf:{etagDoesNotMatch:'*'}});if(stored===null)return reply({error:'COLLISION'},503);return reply({id,token,expiresAt:record.expiresAt},201);
 }
 const m=/^\/api\/fob\/release\/([a-z0-9-]+)\/(preview|download|play)$/.exec(p);if(!m||req.method!=='GET')return reply({error:'NOT_FOUND'},404);
 const token=req.headers.get('authorization')||'';if(!/^Bearer jm_fob_[a-f0-9]{64}$/.test(token))return reply({error:'DENIED'},403);
 const id=await hash(token.slice(7)),resource='release:'+m[1],action=m[2];if(await records.head('revoked/'+id))return reply({error:'DENIED'},403);
 const obj=await records.get('keys/'+id);if(!obj||!admit(await obj.json(),resource,action,now))return reply({error:'DENIED'},403);
 const content=await releases.get(resource+'/'+action);if(!content)return reply({error:'NOT_FOUND'},404);
 if(await records.head('revoked/'+id))return reply({error:'DENIED'},403);
 return new Response(content.body,{headers:{...headers,'content-type':'application/octet-stream','content-disposition':'attachment'}});
 }catch{return reply({error:'REQUEST_FAILED'},503);}
}
export const onRequest=({request,env})=>handle(request,env);
