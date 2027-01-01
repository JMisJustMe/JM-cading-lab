// AILatheo authored-project carrier, derived from v3 Workbench consequence and RUN SCENE grammar.
// The existing fixed native fixture remains independently callable; this is a scoped project delivery organ.
const actions=new Set(['ToggleLight','TurnOn','TurnOff','Pulse','Spin','Grow','Shrink','Bounce']);
const shapes=new Set(['square','circle','triangle','line','portal']);
const triggers=new Set(['touch','near','state-on']);
const clone=x=>JSON.parse(JSON.stringify(x));
export function normaliseProject(p){
 if(!p||p.schema!=='jm.ailatheo.project/1.0'||!Array.isArray(p.bodies)||!Array.isArray(p.links)||p.bodies.length<1||p.bodies.length>200||p.links.length>1000)throw Error('AUTHORED_PROJECT_STRUCTURE_HOLD');

 const bodies=p.bodies.map(b=>{
  if(!b||typeof b.name!=='string'||!b.name.trim()||b.name.length>160||typeof b.type!=='string'||!/^\w{1,40}$/.test(b.type)||!actions.has(b.action)||!shapes.has(b.shape)||!/^#[0-9a-f]{6}$/i.test(b.colour)||![b.x,b.y,b.size,b.rotate].every(Number.isFinite)||b.x<0||b.x>100||b.y<0||b.y>100||b.size<24||b.size>220||typeof b.on!=='boolean')throw Error('AUTHORED_BODY_HOLD');
  return {name:b.name,type:b.type,shape:b.shape,colour:b.colour,action:b.action,x:b.x,y:b.y,size:b.size,rotate:b.rotate,on:b.on,source:typeof b.source==='string'?b.source.slice(0,2000):''};
 });
 const links=p.links.map(l=>{if(!l||!Number.isInteger(l.from)||!Number.isInteger(l.to)||!bodies[l.from]||!bodies[l.to]||!triggers.has(l.trigger))throw Error('AUTHORED_LINK_HOLD');return {from:l.from,to:l.to,trigger:l.trigger}});
 return {schema:p.schema,source:typeof p.source==='string'?p.source.slice(0,4000):'',bodies,links};
}
export function runProjectContact(project,kind,index){
 const q=clone(project),events=[];
 const apply=(i,trigger,from=null)=>{const b=q.bodies[i],before=clone(b);switch(b.action){case 'TurnOn':b.on=true;break;case 'TurnOff':b.on=false;break;case 'Pulse':b.on=true;break;case 'Spin':b.rotate=((b.rotate||0)+45)%360;break;case 'Grow':b.size=Math.min(220,b.size+18);break;case 'Shrink':b.size=Math.max(24,b.size-18);break;case 'Bounce':break;case 'ToggleLight':b.on=!b.on;break;default:throw Error('UNSUPPORTED_ACTION');}events.push({index:i,from,trigger,action:b.action,before,after:clone(b),pulse:b.action==='Pulse',bounce:b.action==='Bounce'})};
 if(kind==='touch'){if(!Number.isInteger(index)||!q.bodies[index])throw Error('CONTACT_HOLD');apply(index,'direct');q.links.forEach(l=>{if(l.from===index&&l.trigger==='touch')apply(l.to,'touch',l.from)})}
 else if(kind==='scene'){const fire=q.links.filter(l=>l.trigger==='near'?Math.hypot(q.bodies[l.from].x-q.bodies[l.to].x,q.bodies[l.from].y-q.bodies[l.to].y)<=35:l.trigger==='state-on'&&q.bodies[l.from].on);fire.forEach(l=>apply(l.to,l.trigger,l.from))}
 else throw Error('CONTACT_KIND_HOLD');
 return {project:q,events};
}
function mount(P,run){
 const root=document.querySelector('#stage'),status=document.querySelector('#status'),svg=document.querySelector('#links'),key='jm.ailatheo.authored.v1.'+JSON.stringify(P);
 let current=JSON.parse(JSON.stringify(P)),undo=[],generation=0,pulseTokens=new Map(); const copy=x=>JSON.parse(JSON.stringify(x));
 const describe=()=>current.bodies.map(b=>b.name+' · '+b.action+' · '+(b.on?'ON':'OFF')).join(' | ');
 function render(){root.querySelectorAll('.body').forEach(e=>e.remove());svg.replaceChildren();current.links.forEach(l=>{let a=current.bodies[l.from],b=current.bodies[l.to],e=document.createElementNS('http://www.w3.org/2000/svg','line');for(let [k,v] of Object.entries({x1:a.x+'%',y1:a.y+'%',x2:b.x+'%',y2:b.y+'%'}))e.setAttribute(k,v);svg.append(e)});current.bodies.forEach((b,i)=>{const e=document.createElement('button');e.className='body '+b.shape;e.dataset.index=i;e.dataset.on=String(b.on);e.style.left=b.x+'%';e.style.top=b.y+'%';e.style.width=b.size+'px';e.style.height=(b.shape==='line'?Math.max(14,Math.round(b.size*.22)):b.size)+'px';e.style.background=b.colour;e.style.transform='translate(-50%,-50%) rotate('+b.rotate+'deg)';e.textContent=b.name;e.setAttribute('aria-label',b.name+' '+b.action);e.onclick=()=>act('touch',i);root.append(e)})}
 function act(kind,i){const result=run(current,kind,i);if(!result.events.length){status.textContent='HOLD · no automatic relation is true';return}undo.push(copy(current));if(undo.length>40)undo.shift();current=result.project;render();status.textContent=result.events.map(e=>current.bodies[e.index].name+' '+e.action).join(' → ');for(const e of result.events){const el=root.querySelector('[data-index="'+e.index+'"]');if(e.bounce)el?.animate([{scale:1},{scale:1.13},{scale:1}],{duration:420});if(e.pulse){const token=Symbol(),epoch=generation;pulseTokens.set(e.index,token);setTimeout(()=>{if(epoch!==generation||pulseTokens.get(e.index)!==token)return;pulseTokens.delete(e.index);current.bodies[e.index].on=false;render()},320)}}}
 document.querySelector('#run').onclick=()=>act('scene');
 document.querySelector('#undo').onclick=()=>{if(!undo.length){status.textContent='UNDO HOLD';return}++generation;current=undo.pop();render();status.textContent='UNDO · '+describe()};
 document.querySelector('#save').onclick=()=>{try{localStorage.setItem(key,JSON.stringify(current));status.textContent='SAVE PASS'}catch(e){status.textContent='SAVE HOLD · '+e.message}};
 document.querySelector('#recover').onclick=()=>{try{let s=localStorage.getItem(key);if(!s)throw Error('No checkpoint');let q=JSON.parse(s);if(q.schema!==P.schema||q.bodies.length!==P.bodies.length||JSON.stringify(q.links)!==JSON.stringify(P.links)||q.bodies.some((b,i)=>b.name!==P.bodies[i].name||b.action!==P.bodies[i].action||b.type!==P.bodies[i].type||b.colour!==P.bodies[i].colour||b.shape!==P.bodies[i].shape||b.x!==P.bodies[i].x||b.y!==P.bodies[i].y||!Number.isFinite(b.size)||b.size<24||b.size>220||!Number.isFinite(b.rotate)||typeof b.on!=='boolean'))throw Error('Invalid checkpoint');++generation;undo.push(copy(current));current=q;render();status.textContent='RECOVER PASS'}catch(e){status.textContent='RECOVER HOLD · '+e.message}};
 render();status.textContent='READY · '+current.bodies.length+' bodies / '+current.links.length+' links';
}
export function compileAuthoredProject(p){
 const project=normaliseProject(p),json=JSON.stringify(project),safe=json.replace(/</g,'\\u003c');
 const run=runProjectContact.toString().replace('const q=clone(project)','const clone=x=>JSON.parse(JSON.stringify(x));const q=clone(project)');
 const html='<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>AILatheo authored creation</title><style>html{color-scheme:dark}*{box-sizing:border-box}body{margin:0;min-height:100dvh;display:grid;grid-template-rows:auto minmax(300px,1fr) auto auto;background:#091521;color:#e9f4ff;font:16px system-ui}header,footer{padding:10px 14px}header{font-weight:700}#stage{position:relative;overflow:hidden;background:linear-gradient(#ffffff0a 1px,transparent 1px),linear-gradient(90deg,#ffffff0a 1px,transparent 1px),#10283a;background-size:24px 24px}#links{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;stroke:#c5e9ff;stroke-width:2}.body{position:absolute;border:1px solid #ffffffaa;border-radius:18px;color:white;text-shadow:0 1px 4px #000;font-weight:700;overflow:hidden;overflow-wrap:anywhere;touch-action:manipulation;filter:brightness(.65)}.body[data-on=true]{filter:brightness(1.4);box-shadow:0 0 18px #ffffff70}.circle,.portal{border-radius:50%}.triangle{clip-path:polygon(50% 3%,97% 96%,3% 96%);border-radius:0}.line{border-radius:99px}nav{display:flex;gap:6px;flex-wrap:wrap;padding:8px}nav button{flex:1;min-height:44px}footer{overflow-wrap:anywhere}</style></head><body><header>AILatheo · authored creation</header><main id="stage"><svg id="links" aria-hidden="true"></svg></main><nav><button id="run">RUN SCENE</button><button id="undo">UNDO</button><button id="save">SAVE</button><button id="recover">RECOVER</button></nav><footer id="status" role="status"></footer><script>('+mount.toString()+')('+safe+',('+run+'));<'+ '/script></body></html>';
 return {schema:'jm.ailatheo.authored-carrier/0.1',project,html,entry:'index.html',bodyCount:project.bodies.length,linkCount:project.links.length,boundary:'Authored scene, eight supported actions and three triggers; not arbitrary prompt-to-app compilation.'};
}
