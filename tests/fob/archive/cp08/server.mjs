import {service} from './credentials.mjs';
import {createHash,timingSafeEqual} from 'node:crypto';
import {mkdir,writeFile,readFile,rename} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
const hash=s=>createHash('sha256').update(s).digest();
export function persistentStore(dir){
 const path=id=>{if(!/^[a-f0-9]{64}$/.test(id))throw Error('INVALID');return join(dir,id+'.json')};
 return {async create(id,r){await mkdir(dir,{recursive:true,mode:0o700});await writeFile(path(id),JSON.stringify(r),{flag:'wx',mode:0o600});},async get(id){return JSON.parse(await readFile(path(id),'utf8'));},async revoke(id){const p=path(id),r=JSON.parse(await readFile(p,'utf8'));r.revoked=true;const tmp=p+'.'+randomUUID();await writeFile(tmp,JSON.stringify(r),{flag:'wx',mode:0o600});await rename(tmp,p);return true;}};
}
export function adapter({store,ownerKey,releases,clock=Date.now}){
 const auth=req=>typeof ownerKey==='string'&&ownerKey.length>=32&&timingSafeEqual(hash(req.headers.get('x-jm-owner-key')||''),hash(ownerKey));
 const svc=service(store,auth,clock);
 const reply=(body,status=200)=>Response.json(body,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
 return async req=>{try{
 const p=new URL(req.url).pathname;
 if(p==='/fob/issue'||p==='/fob/revoke'){
 if(req.method!=='POST')return reply({error:'METHOD'},405);
 if(!auth(req))return reply({error:'DENIED'},401);
 const b=await req.json();
 if(p.endsWith('/issue')){if(!Array.isArray(b.grants)||!b.grants.every(g=>releases.has(g?.resource)))return reply({error:'INVALID'},400);return reply(await svc.issue(req,b.grants,b.ttl),201);}
 await svc.revoke(req,b.id);return reply({revoked:true});}
 const m=/^\/fob\/release\/([a-z0-9-]+)\/(preview|download|play)$/.exec(p);
 if(!m||req.method!=='GET')return reply({error:'NOT_FOUND'},404);
 const resource='release:'+m[1],action=m[2],token=(req.headers.get('authorization')||'').replace(/^Bearer /,'');
 if(!await svc.check(token,resource,action))return reply({error:'DENIED'},403);
 const release=releases.get(resource);if(!release||!Object.hasOwn(release,action))return reply({error:'NOT_FOUND'},404);
 return new Response(release[action],{headers:{'cache-control':'no-store','content-type':'application/octet-stream','content-disposition':'attachment','x-content-type-options':'nosniff'}});
 }catch{return reply({error:'REQUEST_FAILED'},400);}};
}
