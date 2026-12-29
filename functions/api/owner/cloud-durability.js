// CP03 narrow machine-only D1 participation. No generic SQL endpoint.
const SLOTS=new Set(['jm-cloud-contact-v05','jm-service-mesh-v02','jm-game-live-v03']);
const MAX=900000, LIMIT=MAX+8192;
const HEADERS={'content-type':'application/json; charset=utf-8','cache-control':'no-store, max-age=0','x-content-type-options':'nosniff','referrer-policy':'no-referrer','x-robots-tag':'noindex, nofollow'};
const emit=(status,value)=>new Response(JSON.stringify(value),{status,headers:HEADERS});
const err=(status)=>emit(status,{ok:false,error:status===401?'bridge unauthorized':status===503?'bridge unavailable':'bridge request rejected'});
const hex=(s)=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16));
const rev=n=>Number.isSafeInteger(n)&&n>=1;
const encrypted=v=>{if(typeof v!=='string'||v.length>MAX)return false;try{const x=JSON.parse(v);return Object.keys(x).sort().join(',')==='data,iv,tag,v'&&x.v===1&&typeof x.iv==='string'&&/^[A-Za-z0-9+/]{16}$/.test(x.iv)&&typeof x.tag==='string'&&/^[A-Za-z0-9+/]{22}==$/.test(x.tag)&&typeof x.data==='string'&&x.data.length>0&&/^[A-Za-z0-9+/]+={0,2}$/.test(x.data)&&x.data.length%4===0}catch{return false}};
async function textBound(request){
 const h=request.headers.get('content-length');if(h!==null&&(!/^\d+$/.test(h)||Number(h)>LIMIT))throw Error('size');
 if(!request.body)throw Error('body');
 const reader=request.body.getReader(),chunks=[];let n=0;
 try{for(;;){let {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>LIMIT){await reader.cancel();throw Error('size')}chunks.push(value)}}
 finally{reader.releaseLock()}
 const a=new Uint8Array(n);let offset=0;for(let x of chunks){a.set(x,offset);offset+=x.byteLength}return new TextDecoder('utf-8',{fatal:true}).decode(a);
}
export async function onRequest({request,env}){
 const u=new URL(request.url);
 if(request.method!=='POST'||u.search||!/^application\/json(?:;.*)?$/i.test(request.headers.get('content-type')||''))return err(400);
 if(!env.JM_CLOUD_CONTACT_D1||!/^[a-fA-F0-9]{64}$/.test(env.JM_CLOUD_D1_BRIDGE_KEY||''))return err(503);
 const time=request.headers.get('x-jm-durable-time')||'',nonce=request.headers.get('x-jm-durable-nonce')||'',signature=request.headers.get('x-jm-durable-signature')||'';
 if(!/^\d{10}$/.test(time)||Math.abs(Math.floor(Date.now()/1000)-Number(time))>45||!/^[0-9a-f]{32}$/.test(nonce)||!/^[0-9a-f]{64}$/.test(signature))return err(401);
 let raw;try{raw=await textBound(request)}catch{return err(400)}
 try{
  const key=await crypto.subtle.importKey('raw',hex(env.JM_CLOUD_D1_BRIDGE_KEY),{name:'HMAC',hash:'SHA-256'},false,['verify']);
  const valid=await crypto.subtle.verify('HMAC',key,hex(signature),new TextEncoder().encode('JM.Cloud.Durability.Bridge/1\n'+time+'\n'+nonce+'\n'+raw));
  if(!valid)return err(401);
 }catch{return err(401)}
 let j;try{j=JSON.parse(raw)}catch{return err(400)}
 if(!j||typeof j!=='object'||Array.isArray(j)||!SLOTS.has(j.slot))return err(400);
 const fields=Object.keys(j).sort().join(',');
 let stmt,read=false;
 if(j.op==='init'&&fields==='op,slot'){
   stmt=env.JM_CLOUD_CONTACT_D1.prepare('CREATE TABLE IF NOT EXISTS jm_contact_snapshot_v1 (slot TEXT PRIMARY KEY, revision INTEGER NOT NULL CHECK(revision>0), envelope TEXT NOT NULL)');
 }else if(j.op==='get'&&fields==='op,slot'){
   stmt=env.JM_CLOUD_CONTACT_D1.prepare('SELECT revision,envelope FROM jm_contact_snapshot_v1 WHERE slot=?').bind(j.slot);read=true;
 }else if(j.op==='insert'&&fields==='envelope,op,revision,slot'&&j.revision===1&&encrypted(j.envelope)){
   stmt=env.JM_CLOUD_CONTACT_D1.prepare('INSERT INTO jm_contact_snapshot_v1(slot,revision,envelope) VALUES(?,?,?) ON CONFLICT(slot) DO NOTHING').bind(j.slot,j.revision,j.envelope);
 }else if(j.op==='update'&&fields==='envelope,expected,op,revision,slot'&&rev(j.expected)&&rev(j.revision)&&j.revision===j.expected+1&&encrypted(j.envelope)){
   stmt=env.JM_CLOUD_CONTACT_D1.prepare('UPDATE jm_contact_snapshot_v1 SET revision=?,envelope=? WHERE slot=? AND revision=?').bind(j.revision,j.envelope,j.slot,j.expected);
 }else return err(400);
 try{const out=read?await stmt.all():await stmt.run();if(out.success!==true||!Array.isArray(out.results))return err(503);return emit(200,{ok:true,result:{results:read?out.results:[],meta:{changes:Number(out.meta?.changes??0)}}})}catch{return err(503)}
}
