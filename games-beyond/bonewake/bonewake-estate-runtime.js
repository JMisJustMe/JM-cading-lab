/* HUMANIMALS: BONEWAKE ARENA — Estate Standard runtime v1.13
   Recovery/persistence + PWA registration. Game-world mechanics remain in sovereign Bonewake core. */
(()=>{
'use strict';
const KEY='jm.bonewake.room-memory.v1';
const BUILD='1.13-contact-continuity';
const $=(id)=>document.getElementById(id);
function safeJSON(s){try{return JSON.parse(s)}catch{return null}}
function durableSnapshot(){
  return {
    schema:'JM.BONEWAKE.SESSION/1',build:BUILD,savedAt:Date.now(),
    phase:state.phase==='win'?'win':'sleep',core:state.core,wake:state.wake,excavated:state.excavated,leaderIndex:state.leaderIndex,
    bestChain:state.bestChain,contacts:state.contacts,wakeSerial:state.wakeSerial,roomMemory:state.roomMemory,
    weights:{...weights},
    fossils:fossils.map(f=>({id:f.id,awake:!!f.awake,memory:f.memory||null,memoryCharge:f.memoryCharge||0})),
    bodypaths:bodypaths.map(p=>({kind:p.kind,awake:!!p.awake,open:!!p.open})),
    sediments:sediments.map(s=>({id:s.id,hp:s.hp,broken:!!s.broken,weakX:s.weakX})),
    sideOrgans:sideOrgans.map(o=>({id:o.id,awake:!!o.awake,stored:o.stored||null,storedCreature:o.storedCreature||null}))
  }
}
function flashRecovery(message){
  let b=document.querySelector('.estateResume');
  if(!b){b=document.createElement('button');b.type='button';b.className='estateResume';document.body.appendChild(b)}
  b.textContent=message;b.classList.add('show');b.onclick=()=>b.classList.remove('show');setTimeout(()=>b.classList.remove('show'),3600)
}
// Validate the complete inherited record before mutating the native room.
function validSnapshot(d){
 const object=x=>x&&typeof x==='object'&&!Array.isArray(x),num=(x,min,max)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max;
 const integer=(x,min,max)=>Number.isInteger(x)&&num(x,min,max);
 const memories=new Set(leaders.map(l=>l.memory)),isMemory=x=>x===null||memories.has(x);
 const bounded=(xs,original,key,fn)=>Array.isArray(xs)&&xs.length===original.length&&new Set(xs.map(x=>x?.[key])).size===original.length&&xs.every(x=>object(x)&&original.some(y=>y[key]===x[key]&&fn(x,y)));
 if(!object(d)||d.schema!=='JM.BONEWAKE.SESSION/1'||!num(d.savedAt,Date.now()-2592000000,Date.now()+300000))return false;
 if(!num(d.core,0,100)||!integer(d.wake,0,5)||!integer(d.excavated,0,4)||!integer(d.leaderIndex,0,leaders.length-1)||!integer(d.bestChain,0,1e9)||!integer(d.contacts,0,1e9)||!integer(d.wakeSerial,0,1e9))return false;
 if(!object(d.weights)||Object.keys(d.weights).length!==pieces.length||!pieces.every(p=>[1,3].includes(d.weights[p.id])))return false;
 if(!Array.isArray(d.roomMemory)||d.roomMemory.length>fossils.length||!d.roomMemory.every(x=>object(x)&&fossils.some(f=>f.id===x.id)&&memories.has(x.memory)))return false;
 if(!bounded(d.fossils,fossils,'id',x=>typeof x.awake==='boolean'&&isMemory(x.memory)&&num(x.memoryCharge,0,1e12)))return false;
 if(!bounded(d.bodypaths,bodypaths,'kind',x=>typeof x.awake==='boolean'&&typeof x.open==='boolean'))return false;
 if(!bounded(d.sediments,sediments,'id',(x,y)=>num(x.hp,0,y.maxHp)&&typeof x.broken==='boolean'&&num(x.weakX,y.x1+25,y.x2-25)))return false;
 if(!bounded(d.sideOrgans,sideOrgans,'id',x=>typeof x.awake==='boolean'&&(x.stored===null||typeof x.stored==='string'&&x.stored.length<=100)&&(x.storedCreature===null||creatures.some(c=>c.id===x.storedCreature))))return false;
 return true;
}
function restoreRoom(){
 let raw;try{raw=localStorage.getItem(KEY)}catch{return false}
 const d=safeJSON(raw);if(!raw)return false;
 if(!validSnapshot(d)){flashRecovery('INVALID OR OLD ROOM MEMORY · NOT LOADED');return false}
 state.core=d.core;state.wake=d.wake;state.excavated=d.excavated;state.leaderIndex=d.leaderIndex;
 state.bestChain=d.bestChain;state.contacts=d.contacts;state.wakeSerial=d.wakeSerial;state.roomMemory=d.roomMemory;
 for(const p of pieces)weights[p.id]=d.weights[p.id];
 d.fossils.forEach(x=>{const f=fossils.find(v=>v.id===x.id);f.awake=x.awake;f.memory=x.memory;f.memoryCharge=0});
 d.bodypaths.forEach(x=>{const p=bodypaths.find(v=>v.kind===x.kind);p.awake=x.awake;p.open=x.open});
 d.sediments.forEach(x=>{const y=sediments.find(v=>v.id===x.id);y.hp=x.hp;y.broken=x.broken;y.weakX=x.weakX});
 d.sideOrgans.forEach(x=>{const o=sideOrgans.find(v=>v.id===x.id);o.awake=x.awake;o.stored=x.stored;o.storedCreature=x.storedCreature});
 state.phase=d.core===0?'win':'sleep';state.main=null;state.echoes=[];state.left=state.right=false;state.ancient=false;state.lastTime=0;
 [...ui.poolGrid.children].forEach((b,i)=>b.classList.toggle('weighted',weights[pieces[i].id]>1));
 ui.center.textContent=state.phase==='win'?'CORE BROKEN · TAP BOARD TO WAKE AGAIN':'ROOM MEMORY RECOVERED · BUILD THE NEXT WAKE';
 ui.status.textContent=state.phase==='win'?'Completed room recovered. Tap the board to start again.':'Recovered the Museum Bone Room from this device. Pull the Wake Lever when ready.';
 syncUI();flashRecovery('ROOM MEMORY RECOVERED');return true
}
// Preserve living room state without turning every frame into storage churn.
function signature(s){const {savedAt,...rest}=s;return JSON.stringify(rest)}
let lastSig='';
function saveChanged(){try{const s=durableSnapshot(),sig=signature(s);if(sig!==lastSig){localStorage.setItem(KEY,JSON.stringify(s));lastSig=sig}}catch{}}
setInterval(saveChanged,1800);
window.addEventListener('pagehide',saveChanged);window.addEventListener('beforeunload',saveChanged);
document.addEventListener('visibilitychange',()=>{if(document.hidden){saveChanged()}else state.lastTime=0});
// PWA stays on the same canonical Bonewake door.
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
// Boot after the sovereign game has created its normal new-game state.
queueMicrotask(()=>{restoreRoom();lastSig=signature(durableSnapshot());document.documentElement.dataset.estateStandard=BUILD});
})();
