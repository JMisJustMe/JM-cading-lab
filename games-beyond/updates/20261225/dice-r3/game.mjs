import * as T from './three.module.js';
import {
  preparePresentation, createReadiness, dieGeometry, decorateBoard, plinth,
  holderWorld, mountCharacter, pose, makeContactShadows
} from './presentation.mjs';

const readiness = createReadiness();
let renderer;
try {
  renderer = new T.WebGLRenderer({antialias:true, powerPreference:'high-performance'});
  readiness.ready('renderer');
  await preparePresentation(key => readiness.ready(key));
} catch (error) {
  readiness.failed(error);
  throw error;
}
const scene = new T.Scene();
scene.background = new T.Color(0x192c33);
const camera = new T.PerspectiveCamera(39,innerWidth/innerHeight,.1,110);
const gl=renderer.getContext();
const gpuInfo=gl.getExtension('WEBGL_debug_renderer_info');
const software=Boolean(gpuInfo&&/swiftshader|llvmpipe|software/i.test(gl.getParameter(gpuInfo.UNMASKED_RENDERER_WEBGL)));
function resizeRenderer() {
  const limit=software?730000:2200000;
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6,Math.sqrt(limit/(innerWidth*innerHeight))));
  renderer.setSize(innerWidth,innerHeight);
}
resizeRenderer();
renderer.shadowMap.enabled = !software;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.24;
renderer.domElement.id = 'arenaCanvas';
renderer.domElement.setAttribute('aria-label','3D dice arena');
document.body.prepend(renderer.domElement);
scene.add(new T.HemisphereLight(0xe6f9ff,0x665349,2.1));
const light = new T.DirectionalLight(0xffdfad,2.7);
light.position.set(-4,11,5);
light.castShadow = true;
Object.assign(light.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:1,far:26});
light.shadow.mapSize.set(1536,1536);
light.shadow.normalBias = .025;
light.shadow.bias = -.00025;
scene.add(light);
const rim = new T.DirectionalLight(0x9bf2f6,2.6);
rim.position.set(-6,5,-7);
scene.add(rim);
const fill = new T.DirectionalLight(0x93c5cb,1.42);
fill.position.set(6,4,3);
scene.add(fill);
const portraitQuery = matchMedia('(max-aspect-ratio: 1/1)');
const cp31Corners=[];
for(const x of [-3.8,3.8])for(const y of [-.65,2.15])for(const z of [-3.8,3.8])cp31Corners.push(new T.Vector3(x,y,z));
const cp31Probe=new T.Vector3();
let cp31Dirty=true,cp31Fit=null,cp31View=null;
const cp31Mark=()=>{cp31Dirty=true};
for(const sel of ['.hud','.play-controls','.chain'])new ResizeObserver(cp31Mark).observe(document.querySelector(sel));
new MutationObserver(cp31Mark).observe(document.body,{attributes:true,attributeFilter:['class']});
function cp31Bounds(){
 let loX=Infinity,hiX=-Infinity,loY=Infinity,hiY=-Infinity;
 for(const corner of cp31Corners){cp31Probe.copy(corner).project(camera);loX=Math.min(loX,cp31Probe.x);hiX=Math.max(hiX,cp31Probe.x);loY=Math.min(loY,cp31Probe.y);hiY=Math.max(hiY,cp31Probe.y)}
 return {loX,hiX,loY,hiY};
}
function cp31Safe(width,height){
 const hud=document.querySelector('.hud').getBoundingClientRect(),controls=document.querySelector('.play-controls').getBoundingClientRect(),chain=document.querySelector('.chain').getBoundingClientRect();
 if(width>=620&&height<=510)return {l:12,t:hud.bottom+4,r:width-12,b:controls.top-4};
 return {l:12,t:hud.bottom+10,r:width-12,b:Math.min(controls.top,chain.top)-10};
}
function cp31ApplyFit(width,height){
 if(cp31Dirty||!cp31Fit||cp31Fit.width!==width||cp31Fit.height!==height){
  camera.zoom=1;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  const b=cp31Bounds(),safe=cp31Safe(width,height),dx=2*(safe.r-safe.l)/width,dy=2*(safe.b-safe.t)/height;
  const zoom=Math.max(.12,Math.min(1.65,dx/(b.hiX-b.loX),dy/(b.hiY-b.loY))*.98);
  cp31Fit={width,height,zoom,x:(safe.l+safe.r)/width-1-(b.loX+b.hiX)*zoom/2,y:1-(safe.t+safe.b)/height-(b.loY+b.hiY)*zoom/2,safe};
  cp31Dirty=false;
 }
 camera.zoom=cp31Fit.zoom;camera.updateProjectionMatrix();
 camera.projectionMatrix.elements[8]-=cp31Fit.x;camera.projectionMatrix.elements[9]-=cp31Fit.y;
 camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
 cp31View=cp31Fit.safe;
}
function placeCamera(now=0,shake=0) {
  const portrait = portraitQuery.matches;
  const width = innerWidth, height = innerHeight, aspect = width/height;
  camera.position.set(8.15+Math.sin(now*.019)*shake*.16,
    7.65+Math.sin(now*.027)*shake*.14,11.3);
  const setupVisible = !document.querySelector('#menu').hidden;
  camera.lookAt(-.4,portrait ? (setupVisible ? -2.4 : -.22) : -.62,.12);
  camera.aspect = aspect;
  camera.zoom = portrait ? Math.max(.31,Math.min(.89,aspect*.90)) :
    Math.min(1.08,aspect*.88);
  camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  if(document.body.classList.contains('playing'))cp31ApplyFit(width,height);
  else {cp31View=null;cp31Dirty=true}
}
placeCamera();

function box(w,h,d,color,x,y,z){let m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color}));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;scene.add(m);return m}
const base=box(7.5,.65,7.5,0x34465d,0,-.4,0);
base.geometry.dispose();
base.geometry=plinth();
const tiles=[];
for (let z=-3;z<=3;z++) for (let x=-3;x<=3;x++) {
  tiles.push(box(.98,.12,.98,0x527b79,x,-.04,z));
}
decorateBoard(scene,tiles,base);

const { geometry:dieShape, materials:mats } = dieGeometry();
const dice=[];
const contactShadows=makeContactShadows(scene);
function add(x,z) {
  const m=new T.Mesh(dieShape,mats);
  m.position.set(x,.49,z);
  m.castShadow=m.receiveShadow=true;
  scene.add(m);
  m.quaternion.setFromAxisAngle(new T.Vector3(1,0,0),((x+z+8)%4)*Math.PI/2);
  dice.push({x,z,m});
}
for(let z=-3;z<=3;z++)for(let x=-3;x<=3;x++)if((x*7+z*3+30)%5<2||x===0&&z===0)add(x,z);
const player=new T.Group();
scene.add(player);
mountCharacter(player,0);

let combo=0,theme=0,bestChain=0,clearedTotal=0;const themes=[[0x101c2b,0x34465d,0x526a80,0x627b91],[0x302419,0x8c633b,0xb68b57,0xd1ac76],[0x100d29,0x383064,0x304d83,0x465f9c],[0x1c302c,0x395b4c,0x638674,0x779c85]];window.themeNext=()=>{theme=(theme+1)%themes.length;let t=themes[theme];scene.background.setHex(t[0]);base.material.color.setHex(t[1]);tiles.forEach((m,i)=>m.material.color.setHex(theme===0?[0x427a7b,0x567d7b,0x63908b,0x386a70,0x517f84][(i*31+Math.floor(i/7)*3)%5]:t[2+i%2]));worldTheme(theme);renderer.shadowMap.needsUpdate=true;staticDirty=true;};let px=0,pz=0,score=0,busy=false,remote=false;const personal=new T.Mesh(dieShape,mats);personal.position.set(-4.8,.51,3);personal.castShadow=true;scene.add(personal);function at(x,z){return dice.find(d=>d.x===x&&d.z===z)}function top(m){let normals=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];return [3,4,1,6,5,2][normals.map(v=>new T.Vector3(...v).applyQuaternion(m.quaternion).y).reduce((best,v,i,a)=>v>a[best]?i:best,0)]}function sync(){renderer.shadowMap.needsUpdate=true;player.position.set(px,at(px,pz)?Math.max(.02,at(px,pz).m.position.y+.47):.02,pz);document.querySelector('#score').textContent=String(score);
document.querySelector('#stats').textContent='Personal '+top(personal)+' · '+(remote?'Remote':'Direct')+
  (bestChain?' · Chain ×'+bestChain:'')+(chargeMode?' · Prepared '+dice.filter(d=>d.prepared).length:'')}let sound=false,rollSound=true,ac=null,timed=false,started=0,pressureMode=1,lastSpawn=0,lastForce=0,risingCount=0;const traces=[];let soundBus=null, ambient=null;
function unlockSound(){
  if(!sound) return;
  if(!ac) {
    ac=new AudioContext();
    soundBus=ac.createGain();soundBus.gain.value=.62;soundBus.connect(ac.destination);
    ambient=ac.createGain();ambient.gain.value=0;ambient.connect(soundBus);
    for(const [frequency,pan] of [[49,-.6],[73.4,.6],[97,.12]]) {
      const source=ac.createOscillator(),stereo=ac.createStereoPanner();
      source.frequency.value=frequency;stereo.pan.value=pan;
      source.connect(stereo).connect(ambient);source.start();
    }
  }
  ac.resume().catch(()=>{});
  ambient.gain.setTargetAtTime(paused?0:.019,ac.currentTime,.24);
}
function foley(kind) {
  if(!sound||!ac||ac.state!=='running') return;
  const [high,low,gain,duration]={
    die:[152,53,.14,.18], step:[108,62,.030,.065],
    land:[142,56,.078,.13], push:[97,40,.07,.14], menu:[525,330,.035,.09]
  }[kind];
  const start=ac.currentTime, wave=ac.createOscillator(), envelope=ac.createGain();
  wave.type=kind==='menu'?'sine':'triangle';
  wave.frequency.setValueAtTime(high,start);
  wave.frequency.exponentialRampToValueAtTime(low,start+duration*.78);
  envelope.gain.setValueAtTime(gain,start);
  envelope.gain.exponentialRampToValueAtTime(.0001,start+duration);
  wave.connect(envelope).connect(soundBus);wave.start();wave.stop(start+duration+.015);
}
window.soundToggle=()=>{
  sound=!sound;
  if(sound){unlockSound();foley('menu')}
  else if(ambient)ambient.gain.setTargetAtTime(0,ac.currentTime,.05);
  document.querySelector('#sound').textContent=sound?'Sound on':'Sound off';
  savePrefs();
};window.rollSoundToggle=()=>{rollSound=!rollSound;document.querySelector("#rollsound").textContent=rollSound?"Roll tones on":"Roll tones off"};function rollTone(n){foley('die');if(!sound||!rollSound||!ac)return;let o=ac.createOscillator(),g=ac.createGain();o.type="sine";o.frequency.value=[0,262,294,330,392,440,523][n];g.gain.setValueAtTime(.035,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+.11);o.connect(g).connect(soundBus);o.start();o.stop(ac.currentTime+.12);let b=ac.createOscillator(),v=ac.createGain();b.type="triangle";b.frequency.setValueAtTime(115,ac.currentTime);b.frequency.exponentialRampToValueAtTime(48,ac.currentTime+.055);v.gain.setValueAtTime(.018,ac.currentTime);v.gain.exponentialRampToValueAtTime(.001,ac.currentTime+.065);b.connect(v).connect(soundBus);b.start();b.stop(ac.currentTime+.07)}function tone(n){if(!sound||!ac)return;let o=ac.createOscillator(),g=ac.createGain();o.frequency.value=220+n*55;g.gain.setValueAtTime(.07,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+.25);o.connect(g).connect(soundBus);o.start();o.stop(ac.currentTime+.26)}window.timerToggle=()=>{timed=!timed;started=performance.now();document.querySelector("#timer").textContent=timed?"Timed":"Untimed"};window.pressureToggle=()=>{pressureMode=(pressureMode+1)%3;document.querySelector("#pressure").textContent=["Passive","Reactive","Active"][pressureMode]};const bursts=[], clearingDice=[];let chargeMode=false,held=false,keyboardHeld=false;const pending=[];
const outline = new T.EdgesGeometry(new T.BoxGeometry(.963,.963,.963));
function mark(d,c){if(!d.glow){d.glow=new T.LineSegments(outline,new T.LineBasicMaterial({color:c}));d.m.add(d.glow)}d.glow.material.color.setHex(c)}
function unmark(d){if(d.glow){d.m.remove(d.glow);d.glow.material.dispose();d.glow=null}}
window.modeNext=()=>{chargeMode=!chargeMode;held=false;queued=null;cp31ClearPrepare();document.querySelector('#mode').textContent=chargeMode?'Charge':'Classic';document.querySelector('#hint').textContent=chargeMode?'Prepare next, or hold Space + arrows':'Arrow keys to move';if(!chargeMode){for(let d of dice){d.prepared=false;if(!d.pending)unmark(d)}}};
function clearGroup(rm,multiplier,owner){for(let d of rm){let trace=new T.Mesh(new T.RingGeometry(.27,.42,32),new T.MeshStandardMaterial({color:0xe6b45b,side:T.DoubleSide}));trace.rotation.x=-Math.PI/2;trace.position.set(d.x,.035,d.z);scene.add(trace);traces.push({m:trace,x:d.x,z:d.z,t:performance.now()});let ring=new T.Mesh(new T.TorusGeometry(.38,.045,8,24),new T.MeshBasicMaterial({color:0xffc66a,transparent:true}));ring.rotation.x=Math.PI/2;ring.position.copy(d.m.position);scene.add(ring);bursts.push({m:ring,t:performance.now()});const fading=new T.Mesh(dieShape,mats.map(mat=>{
  const copy=mat.clone();copy.transparent=true;copy.depthWrite=false;return copy;
}));fading.position.copy(d.m.position);fading.quaternion.copy(d.m.quaternion);scene.add(fading);
clearingDice.push({mesh:fading,started:performance.now()});
scene.remove(d.m);dice.splice(dice.indexOf(d),1);if(owner==="ai")aiScore+=multiplier;else score+=multiplier;clearedTotal++;if(typeof energy!=="undefined"&&owner!=="ai")energy+=multiplier;unmark(d)}}
function match(trigger){let seen=new Set;for(let d of dice){if(seen.has(d)||d.pending||d.rising)continue;let n=top(d.m),group=[d];for(let i=0;i<group.length;i++)for(let q of dice)if(!q.pending&&!q.rising&&!group.includes(q)&&top(q.m)===n&&Math.abs(q.x-group[i].x)+Math.abs(q.z-group[i].z)===1)group.push(q);group.forEach(q=>seen.add(q));let joins=pending.filter(p=>p.n===n&&group.some(q=>p.members.some(r=>Math.abs(q.x-r.x)+Math.abs(q.z-r.z)===1)));if(!group.includes(trigger))continue;if(!joins.length&&group.length<Math.max(2,n))continue;let members=[...new Set([...group,...joins.flatMap(p=>p.members)])];let mult=joins.length?Math.max(...joins.map(p=>p.mult))+1:1;for(let p of joins)pending.splice(pending.indexOf(p),1);let p={n,members,mult,end:performance.now()+n*1000};pending.push(p);for(let q of members){q.pending=p;q.prepared=false;mark(q,0xffb83d)}combo=members.length;bestChain=Math.max(bestChain,mult);tone(combo);if(mult>1&&sound&&ac){let o=ac.createOscillator(),g=ac.createGain();o.frequency.value=440*Math.pow(2,Math.min(mult,8)/12);g.gain.setValueAtTime(.035,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+.3);o.connect(g).connect(soundBus);o.start();o.stop(ac.currentTime+.31)}}}
function tickCombos(now){for(let p of [...pending]){if(now>=p.end){pending.splice(pending.indexOf(p),1);clearGroup(p.members,p.mult,p.owner);sync()}else for(let d of p.members)if(d.glow)d.glow.material.color.setHex(Math.sin(now*.012*(1+Math.max(0,1-(p.end-now)/(p.n*1000))*3))>0?0xffb83d:0xfff4bd)}document.querySelector('#combo').textContent=pending.map(p=>p.n+'s · '+p.members.length+' dice · ×'+p.mult+' · '+Math.max(0,(p.end-now)/1000).toFixed(1)+'s').join(' | ');let bar=document.querySelector('#chainbar');if(bar){bar.style.width=(pending.length?100*Math.max(0,...pending.map(p=>(p.end-now)/(p.n*1000))):0)+'%'}}
const sessionKey="jm-puzzle-session-v1", campaignKey="jm-puzzle-campaign-v1";let lastSave=0,characterIndex=0,pauseRequested=false,staticDirty=true;
function saveSession(){if(busy||risingCount)return;try{let now=paused?pauseAt:performance.now();localStorage.setItem(campaign?campaignKey:sessionKey,JSON.stringify({v:1,campaign,missionWon,energy,px,pz,score,combo,bestChain,clearedTotal,theme,chargeMode,remote,characterIndex,pressureMode,personal:personal.quaternion.toArray(),dice:dice.map(d=>({x:d.x,z:d.z,q:d.m.quaternion.toArray(),prepared:!!d.prepared})),pending:pending.map(p=>({n:p.n,mult:p.mult,remaining:Math.max(0,p.end-now),members:p.members.map(d=>[d.x,d.z])})),traces:traces.map(t=>({x:t.x,z:t.z,age:Math.max(0,now-t.t)})),timed,remaining:timed?Math.max(0,90000-(now-started)):90000}))}catch{}}
function restoreSession(key=sessionKey){try{let v=JSON.parse(localStorage.getItem(key)||"null");if(!v||v.v!==1)return;const cell=n=>Number.isInteger(n)&&Math.abs(n)<=3;const quat=q=>Array.isArray(q)&&q.length===4&&q.every(Number.isFinite)&&Math.abs(Math.hypot(...q)-1)<.01;const finite=n=>Number.isFinite(n)&&n>=0;if(!Array.isArray(v.dice)||v.dice.length>49||!v.dice.every(d=>cell(d.x)&&cell(d.z)&&quat(d.q))||new Set(v.dice.map(d=>d.x+","+d.z)).size!==v.dice.length||!cell(v.px)||!cell(v.pz)||!Number.isInteger(v.theme)||v.theme<0||v.theme>3||!quat(v.personal)||![v.score,v.combo,v.bestChain,v.clearedTotal,v.remaining].every(finite)||!Array.isArray(v.pending)||!v.pending.every(g=>Number.isInteger(g.n)&&g.n>=2&&g.n<=6&&finite(g.mult)&&finite(g.remaining)&&Array.isArray(g.members)&&g.members.every(c=>Array.isArray(c)&&v.dice.some(d=>d.x===c[0]&&d.z===c[1])))||!Array.isArray(v.traces)||!v.traces.every(t=>cell(t.x)&&cell(t.z)&&finite(t.age)))return;if(key===campaignKey) {
  if(!Number.isInteger(v.campaign)||v.campaign<1||v.campaign>missions.length) return false;
  campaign=v.campaign;
  missionWon=!!v.missionWon;
  energy=finite(v.energy)?v.energy:0;
  document.querySelector('#mission').textContent='Stage '+campaign+' · '+missions[campaign-1].title;
  document.querySelector('#hint').textContent=missions[campaign-1].hint;
}
for(const d of dice){unmark(d);scene.remove(d.m)}
for(const t of traces){scene.remove(t.m);t.m.geometry.dispose();t.m.material.dispose()}
traces.length=0;pending.length=0;
dice.length=0;for(let d of v.dice){add(d.x,d.z);let q=at(d.x,d.z);q.m.quaternion.fromArray(d.q);q.prepared=d.prepared;if(q.prepared)mark(q,0x48dfff)}px=v.px;pz=v.pz;score=v.score;combo=v.combo;bestChain=v.bestChain;clearedTotal=v.clearedTotal;chooseArena(v.theme);chooseRules(v.chargeMode?1:0);remote=!!v.remote;chooseCharacter([0,1,2].includes(v.characterIndex)?v.characterIndex:0);pressureMode=[0,1,2].includes(v.pressureMode)?v.pressureMode:1;document.querySelector("#pressure").textContent=["Passive","Reactive","Active"][pressureMode];personal.quaternion.fromArray(v.personal);for(let g of v.pending){let members=g.members.map(([x,z])=>at(x,z)).filter(Boolean);let p={n:g.n,mult:g.mult,members,end:pauseAt+g.remaining};pending.push(p);for(let d of members){d.pending=p;mark(d,0xffb83d)}}for(let t of v.traces){let m=new T.Mesh(new T.RingGeometry(.27,.42,32),new T.MeshStandardMaterial({color:0xe6b45b,side:T.DoubleSide}));m.rotation.x=-Math.PI/2;m.position.set(t.x,.035,t.z);scene.add(m);traces.push({m,x:t.x,z:t.z,t:pauseAt-t.age})}timed=v.timed;started=pauseAt-(90000-v.remaining);document.querySelector("#timer").textContent=timed?"Timed":"Untimed";sync();return true}catch(e){console.warn("Session restore failed",e);return false}}
function savePrefs(){try{localStorage.setItem("jm-puzzle-prefs",JSON.stringify({theme,chargeMode,sound,rollSound,characterIndex,pressureMode}))}catch{}}window.showSetup=()=>{
  document.querySelector("#welcome").hidden=true;
  document.querySelector("#menu").hidden=false;
  placeCamera();staticDirty=true;
  document.querySelector("#resumeGame").textContent=campaign?"Resume stage":"Resume / Free play";
  document.querySelector("#retryStage").hidden=!campaign;
  foley('menu');
};window.showWelcome=()=>{document.querySelector("#menu").hidden=true;document.querySelector("#welcome").hidden=false;placeCamera();staticDirty=true};window.restartPuzzle=()=>{if(confirm("Start a new puzzle? Current score and board will be lost.")){savePrefs();localStorage.removeItem(sessionKey);location.reload()}};window.showFuture=(name,desc)=>{document.querySelector("#portalNote").textContent=name+" — "+desc+" · Not playable yet"};let paused=true,pauseAt=performance.now();window.enterGame=()=>{if(!paused)return;document.querySelector("#stageResult").hidden=true;document.querySelector("#welcome").hidden=true;document.body.classList.add("playing");savePrefs();let delta=performance.now()-pauseAt;for(let p of pending)p.end+=delta;for(let t of traces)t.t+=delta;for(let d of clearingDice)d.started+=delta;if(timed)started+=delta;paused=false;cp31Dirty=true;cp31ClearPrepare();unlockSound();foley("menu");document.querySelector("#menu").hidden=true;document.querySelector("#resume").hidden=false};window.openMenu=(show=true)=>{if(paused)return;if(busy||risingCount){pauseRequested=true;queued=null;held=false;return}pauseRequested=false;pauseAt=performance.now();paused=true;if(ambient)ambient.gain.setTargetAtTime(0,ac.currentTime,.16);saveSession();queued=null;held=keyboardHeld=false;cp31ClearPrepare();if(show)showSetup();
  else document.querySelector("#menu").hidden=true;
  document.querySelector("#welcome").hidden=true;
  document.body.classList.remove("playing");staticDirty=true};window.chooseCharacter=(i,persist=false)=>{
  if(!Number.isInteger(i)||i<0||i>2) return;
  const spec=mountCharacter(player,i);
  renderer.shadowMap.needsUpdate=true;
  staticDirty=true;
  characterIndex=i;
  if(persist)savePrefs();
  document.querySelector('#selected').textContent=spec.source;
  for (const button of document.querySelectorAll('[data-character]'))
    button.setAttribute('aria-pressed',String(Number(button.dataset.character)===i));
};
window.chooseArena=i=>{while(theme!==i)themeNext();document.querySelector('#arenaSelected').textContent=['The Holder','The Coliseum','The Watchers','The Pitch'][i]};window.chooseRules=i=>{if(chargeMode!==!!i)modeNext();document.querySelector('#rulesSelected').textContent=i?'Charge':'Classic'};let queued=null;for(let x of [-3.65,3.65])for(let z of [-3.65,3.65]){let m=box(.24,.28,.24,0x9b7844,x,.09,z);m.material.metalness=.6;let lamp=new T.Mesh(new T.OctahedronGeometry(.10),new T.MeshStandardMaterial({color:0xffc779,emissive:0xc47825,emissiveIntensity:.65}));lamp.position.set(x,.29,z);scene.add(lamp)}
for(let t of tiles){t.material.roughness=.7;t.material.metalness=.15}
let campaign=0,missionWon=false,energy=0;
const missions=[
{title:"First turn",hint:"Roll right to join the pair.",dice:[[0,0,0],[2,0,2]],path:[[1,0]]},
{title:"Three together",hint:"Roll down to join the trio.",dice:[[0,0,0],[0,2,3],[1,2,3]],path:[[0,1]]},
{title:"Two directions",hint:"Complete the pair, then the trio.",dice:[[0,0,0],[2,0,2],[-2,-1,0],[-2,1,3],[-1,1,3]],path:[[1,0]]}
];
function orient(d,value){for(let axis of [new T.Vector3(1,0,0),new T.Vector3(0,0,1)]){for(let k=0;k<4;k++){d.m.quaternion.setFromAxisAngle(axis,k*Math.PI/2);if(top(d.m)===value)return}}}
window.startMission=n=>{if(busy||risingCount||n<1||n>missions.length)return;document.querySelector("#stageResult").hidden=true;document.body.classList.add("playing");campaign=n;missionWon=false;queued=null;held=false;for(let d of dice){unmark(d);scene.remove(d.m)}dice.length=0;for(let t of traces)scene.remove(t.m);traces.length=0;pending.length=0;for(const {mesh} of clearingDice){scene.remove(mesh);mesh.material.forEach(mat=>mat.dispose())}
clearingDice.length=0;for(let [x,z,value] of missions[n-1].dice){add(x,z);let d=at(x,z);if(value)orient(d,value);else{d.m.quaternion.identity();let dx=n===2||x===-2?0:1,dz=dx?0:1;let wanted=dx?2:3;orient(d,wanted);d.m.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(dz,0,-dx),-Math.PI/2))}}px=0;pz=0;score=0;combo=0;bestChain=0;clearedTotal=0;energy=0;timed=false;remote=false;chargeMode=false;partnerMode=0;rival.visible=false;document.querySelector("#partner").textContent="Solo";document.querySelector("#mission").textContent="Stage "+n+" · "+missions[n-1].title;document.querySelector("#hint").textContent=missions[n-1].hint;document.querySelector("#nextLevel").hidden=true;document.querySelector("#welcome").hidden=true;document.querySelector("#menu").hidden=true;paused=false;unlockSound();foley("menu");document.querySelector("#resume").hidden=false;setAction("roll");sync();saveSession()};
window.resumeCampaign=()=>{
  if(!campaign && !restoreSession(campaignKey)) return;
  if(!missionWon){window.enterGame();return}
  if(campaign<missions.length) startMission(campaign+1);
  else startMission(campaign);
};
window.nextMission=()=>startMission(campaign+1);
window.retryMission=()=>{if(campaign)startMission(campaign)};
function missionTick(){
  document.querySelector('#reward').textContent=campaign
    ? dice.length+' dice remaining'
    : 'Energy '+energy+' · Pressure '+Math.min(10,1+Math.floor(clearedTotal/8));
  if(campaign&&!missionWon&&!dice.length&&!pending.length&&!clearingDice.length){
    missionWon=true;
    document.querySelector('#mission').textContent='Stage '+campaign+' cleared';
    document.querySelector('#hint').textContent=campaign===missions.length?'Chapter complete':'Next challenge unlocked';
    document.querySelector('#nextLevel').hidden=campaign>=missions.length;
    try{localStorage.setItem('jm-campaign-unlocked',String(Math.max(campaign+1,Number(localStorage.getItem('jm-campaign-unlocked')||1))))}catch{}
    const result=document.querySelector('#stageResult');
    document.querySelector('#resultTitle').textContent=campaign===missions.length?'Chapter complete':'Stage '+campaign+' cleared';
    document.querySelector('#resultScore').textContent=score+' points · '+clearedTotal+' dice cleared';
    document.querySelector('#continueStage').hidden=campaign>=missions.length;
    result.hidden=false;
    const resume=document.querySelector("#resumeCampaign");
    resume.hidden=false;
    resume.textContent=campaign<missions.length?"Continue to Stage "+(campaign+1):"Replay final stage";
    result.querySelector('button:not([hidden])').focus();
    openMenu(false);
  }
}
let partnerMode=0,ax=3,az=3,aiScore=0,aiNext=0;const rival=new T.Group();
mountCharacter(rival,1);
rival.visible=false;
scene.add(rival);
window.partnerNext=()=>{partnerMode=(partnerMode+1)%3;rival.visible=!!partnerMode;document.querySelector("#partner").textContent=["Solo","Cooperative","Competitive"][partnerMode];aiHud()};
function aiHud(){document.querySelector("#aiScore").textContent=partnerMode?(partnerMode===1?"Ally":"Rival")+" · "+aiScore+(partnerMode===1?" | Team "+(score+aiScore):""):""}
function aiSync(){rival.position.set(ax,at(ax,az)?at(ax,az).m.position.y+.47:.02,az)}
function aiStep(now){if(!partnerMode||busy||now<aiNext||timed&&now-started>=90000)return;aiNext=now+850;let dirs=[[1,0],[-1,0],[0,1],[0,-1]],choices=[];for(let [dx,dz] of dirs){let x=ax+dx,z=az+dz;if(Math.abs(x)>3||Math.abs(z)>3||x===px&&z===pz)continue;let d=at(ax,az),target=at(x,z);if(target?.rising)continue;let roll=d&&!d.pending&&!d.rising&&!d.prepared&&!target;let q=roll?d.m.quaternion.clone().premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(dz,0,-dx),Math.PI/2)):null;let n=roll?top({quaternion:q}):0;let adjacent=roll?dirs.filter(([u,v])=>{let a=at(x+u,z+v);return a&&a!==d&&!a.rising&&top(a.m)===n}).length:0;choices.push({x,z,d,q,roll,rank:adjacent*5+(roll?2:0)+(target&&!target.pending?1:0)+Math.random()})}choices.sort((a,b)=>b.rank-a.rank);let c=choices[0];if(!c)return;rival.rotation.y=Math.atan2(c.x-ax,c.z-az);ax=c.x;az=c.z;if(c.roll){c.d.x=ax;c.d.z=az;c.d.m.position.set(ax,.49,az);c.d.m.quaternion.copy(c.q);let before=new Set(pending);match(c.d);for(let p of pending)if(!before.has(p))p.owner="ai"}sync();aiHud()}
let actionMode="roll",touchPrepare=false;
function cp31PrepareUI(){const e=document.getElementById('prepare');e.hidden=!chargeMode||remote||actionMode!=='roll';e.setAttribute('aria-pressed',String(touchPrepare));e.textContent=touchPrepare?'Prepare armed':'Prepare next'}
function cp31ClearPrepare(){touchPrepare=false;cp31PrepareUI()}
window.armPrepare=()=>{if(paused||pauseRequested||!chargeMode||remote||actionMode!=='roll')return;touchPrepare=!touchPrepare;cp31PrepareUI()};
window.cycleAction=()=>setAction(({roll:"jump",jump:"climb",climb:"push",push:"roll"})[actionMode]);window.setAction=m=>{actionMode=m;document.querySelector("#action").textContent="Action: "+m;cp31ClearPrepare()};
function traverse(dx,dz,kind){if(paused||pauseRequested||busy||remote||timed&&performance.now()-started>=90000)return;let x=px+dx,z=pz+dz;if(Math.abs(x)>3||Math.abs(z)>3||partnerMode&&x===ax&&z===az)return;let target=at(x,z),origin=at(px,pz);if(target?.rising)return;if(kind==="climb"&&(!target||origin))return;if(kind==="push"){if(origin||!target||target.pending||target.rising||Math.abs(x+dx)>3||Math.abs(z+dz)>3||at(x+dx,z+dz))return;}busy=true;let start=performance.now(),ox=px,oz=pz,y0=player.position.y,y1=kind==="push"?.02:target?target.m.position.y+.47:.02;player.rotation.y=Math.atan2(dx,dz);function frame(now){let u=Math.min(1,(now-start)/240),v=u*u*(3-2*u);player.position.set(ox+dx*v,y0+(y1-y0)*v+(kind==="jump"?.65:kind==="climb"?.22:0)*Math.sin(Math.PI*u),oz+dz*v);pose(player,kind,u);if(kind==="push")target.m.position.set(x+dx*v,.49,z+dz*v);if(u<1)requestAnimationFrame(frame);else{px=x;pz=z;if(kind==="push"){target.x=x+dx;target.z=z+dz;if(!target.prepared)match(target)}busy=false;foley(kind==="push"?"push":"land");pose(player,"idle");sync()}}requestAnimationFrame(frame)}
window.actionMove=(dx,dz)=>{if(paused||pauseRequested)return;if(actionMode!=='roll')return traverse(dx,dz,actionMode);const prepare=chargeMode&&(held||touchPrepare);if(touchPrepare)cp31ClearPrepare();return move(dx,dz,prepare)};
function move(dx,dz,prepare=chargeMode&&held){if(paused||pauseRequested)return;if(busy){queued={dx,dz,prepare};return}if((timed&&performance.now()-started>=90000)){queued=null;return;}let axis=new T.Vector3(dz,0,-dx);if(!remote)player.rotation.y=Math.atan2(dx,dz);if(remote){personal.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(axis,Math.PI/2));rollTone(top(personal));sync();return}let x=px+dx,z=pz+dz;if(Math.abs(x)>3||Math.abs(z)>3||partnerMode&&x===ax&&z===az)return;let d=at(px,pz);if(d&&!d.pending&&!d.rising&&!at(x,z)){let preparing=chargeMode&&prepare;busy=true;let start=performance.now(),q=d.m.quaternion.clone(),ox=px,oz=pz;function anim(now){let t=Math.min(1,(now-start)/200);d.m.quaternion.copy(q).premultiply(new T.Quaternion().setFromAxisAngle(axis,t*Math.PI/2));let a=t*Math.PI/2,travel=.5*(1-Math.cos(a)+Math.sin(a));d.m.position.set(ox+dx*travel,.49+.47*(Math.cos(a)+Math.sin(a)-1),oz+dz*travel);
const support=.47 / Math.max(Math.cos(a),Math.sin(a));
player.position.set(d.m.position.x,d.m.position.y+support,d.m.position.z);
pose(player,'roll',t);if(t<1)requestAnimationFrame(anim);else{d.x=x;d.z=z;px=x;pz=z;busy=false;pose(player,"idle");rollTone(top(d.m));if(preparing){d.prepared=true;mark(d,0x48dfff)}else{d.prepared=false;unmark(d);match(d)}sync()}}requestAnimationFrame(anim)}else{
  busy=true;
  const from=player.position.clone(), to=new T.Vector3(x,at(x,z)?at(x,z).m.position.y+.47:.02,z);
  const started=performance.now();
  function walk(now) {
    const t=Math.min(1,(now-started)/160);
    player.position.lerpVectors(from,to,t);
    pose(player,'walk',t);
    if(t<1) requestAnimationFrame(walk);
    else {px=x;pz=z;busy=false;foley('step');pose(player,'idle');sync();}
  }
  requestAnimationFrame(walk);
}}window.move=move;window.toggle=()=>{if(paused||pauseRequested)return;remote=!remote;queued=null;cp31ClearPrepare();sync()};window.influence=()=>{if(paused||!remote||busy||campaign||energy<3)return;let d=at(px,pz);if(d){if(d.pending||d.rising)return;energy-=3;d.m.quaternion.copy(personal.quaternion);match(d);sync()}};onkeydown=e=>{if(e.key==="Escape"&&!document.querySelector("#stageResult").hidden)return;if(e.key==='Escape'){if(paused){if(document.querySelector('#welcome').hidden)enterGame();else showSetup()}else openMenu();return}if(paused)return;let a={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];if(a){e.preventDefault();if(e.altKey)traverse(...a,"jump");else if(e.shiftKey)traverse(...a,"push");else if(e.ctrlKey)traverse(...a,"climb");else actionMove(...a);if(queued)queued.repeat=e.repeat}if(e.key===' '){e.preventDefault();if(remote){if(!e.repeat)window.influence()}else held=keyboardHeld=true}};onkeyup=e=>{if(e.key===' ')held=keyboardHeld=false;if(e.key.startsWith('Arrow')&&queued&&queued.repeat)queued=null};onblur=()=>{held=keyboardHeld=false;queued=null;cp31ClearPrepare();saveSession()};onresize=()=>{cp31Dirty=true;placeCamera();resizeRenderer();staticDirty=true};
let cp31HiddenAt=null;
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){if(!paused){cp31HiddenAt=performance.now();openMenu()}held=keyboardHeld=false;queued=null;cp31ClearPrepare()}
 else if(cp31HiddenAt!==null){
  if(!paused){const dt=performance.now()-cp31HiddenAt;for(const p of pending)p.end+=dt;for(const t of traces)t.t+=dt;for(const d of clearingDice)d.started+=dt;if(timed)started+=dt}
  cp31HiddenAt=null;cp31Dirty=true;staticDirty=true;
 }
});
const world=new T.Group();scene.add(world);const motes=new T.Group();scene.add(motes);let seed=13;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}const moteGeo=new T.SphereGeometry(.028,6,4);for(let i=0;i<21;i++){let m=new T.Mesh(moteGeo,new T.MeshBasicMaterial({color:0xeacb98,transparent:true,opacity:.35,depthWrite:false}));m.position.set((rand()-.5)*20,rand()*8-2,(rand()-.5)*20);m.userData.phase=rand()*6.28;motes.add(m)}const sky=new T.Mesh(new T.SphereGeometry(45,32,24),new T.ShaderMaterial({side:T.BackSide,uniforms:{tint:{value:new T.Color(0x292035)}},vertexShader:'varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 v; uniform vec3 tint; void main(){float h=normalize(v).y;float a=pow(max(0.,1.-abs(h+.15)),4.);gl_FragColor=vec4(tint*(.28+a*.85)+vec3(.025,.025,.04),1.);}'}));scene.add(sky);
function prop(geo,col,x,y,z){let m=new T.Mesh(geo,new T.MeshStandardMaterial({color:col}));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;world.add(m);return m}
function oval(col,x,y,z,sx,sy,sz){let m=prop(new T.SphereGeometry(1,24,16),col,x,y,z);m.scale.set(sx,sy,sz);return m}
function worldTheme(i){world.userData.release?.();while(world.children.length){let m=world.children[0];world.remove(m);m.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose()})}scene.fog=null;let names=['The Holder','The Coliseum','The Watchers','The Pitch'];document.querySelector('#world').textContent=names[i];scene.background.setHex([0x405361,0x8a6c50,0x100d29,0x243c40][i]);sky.material.uniforms.tint.value.copy(scene.background);mats[0].color.setRGB(...[[.77,.66,.48],[.77,.62,.45],[.53,.64,.87],[.55,.79,.62]][i]);
if(i===0){
  scene.fog=new T.FogExp2(0x38545b,.048);
  sky.material.uniforms.tint.value.setHex(0x425c61);
  holderWorld(world);
}
if(i===1){prop(new T.CylinderGeometry(9,9,.5,64),0x9a7956,0,-1.2,0);prop(new T.TorusGeometry(7,.28,12,80),0xd4b58a,0,2.8,0).rotation.x=Math.PI/2;prop(new T.TorusGeometry(7,.45,12,80),0x947456,0,-.55,0).rotation.x=Math.PI/2;for(let j=0;j<24;j++){let a=j*Math.PI/12,x=Math.cos(a)*7,z=Math.sin(a)*7;prop(new T.CylinderGeometry(.32,.45,3.8,12),0xd4b58a,x,.65,z);prop(new T.BoxGeometry(.9,.3,.9),0xe2c59c,x,2.65,z);if(j%3===0){let flag=prop(new T.BoxGeometry(.85,1.4,.06),0x863e35,x*.96,1.6,z*.96);flag.rotation.y=-a+Math.PI/2}}}
if(i===2){for(let j=0;j<9;j++){let a=j*Math.PI*2/9,x=Math.cos(a)*7,z=Math.sin(a)*7;let eye=new T.Group();world.add(eye);eye.position.set(x,1.5,z);eye.lookAt(0,1,0);eye.userData.watcher=true;for(let [r,c,zz,sz] of [[1,0xe4d9fa,0,.4],[.63,0x34295e,.29,.23],[.55,0x8664dc,.32,.24],[.38,0x553e9b,.45,.16],[.25,0x111225,.52,.12]]){let m=new T.Mesh(new T.SphereGeometry(r,24,16),new T.MeshStandardMaterial({color:c}));m.scale.z=sz/r;m.position.z=zz;eye.add(m)}}}
if(i===3){prop(new T.BoxGeometry(18,.25,16),0x356b43,0,-.9,0);for(let x of [-8,8])prop(new T.BoxGeometry(.07,.025,13),0xe2e8dc,x,-.75,0);for(let z of [-7,7])prop(new T.BoxGeometry(16,.025,.07),0xe2e8dc,0,-.75,z);for(let side of [-1,1]){for(let j=0;j<4;j++)prop(new T.BoxGeometry(13,.4,1),0x63798b,0,-.6+j*.4,side*(5+j*.8));for(let x of [-7,7]){prop(new T.CylinderGeometry(.09,.13,5,8),0xaab7c5,x,1.5,side*6);let lamp=prop(new T.BoxGeometry(1.4,.55,.35),0xffedb2,x,4,side*6);lamp.material.emissive.setHex(0xffe8a0);lamp.material.emissiveIntensity=.8}}}}
worldTheme(0);aiSync();try{let prefs=JSON.parse(localStorage.getItem("jm-puzzle-prefs")||"null");if(prefs){if(Number.isInteger(prefs.theme)&&prefs.theme>=0&&prefs.theme<4)chooseArena(prefs.theme);chooseRules(prefs.chargeMode?1:0);if(prefs.rollSound===false)rollSoundToggle();sound=prefs.sound===true;document.querySelector("#sound").textContent=sound?"Sound on":"Sound off";chooseCharacter([0,1,2].includes(prefs.characterIndex)?prefs.characterIndex:0);if([0,1,2].includes(prefs.pressureMode)){pressureMode=prefs.pressureMode;document.querySelector("#pressure").textContent=["Passive","Reactive","Active"][pressureMode]}}}catch{}restoreSession();
sync();
readiness.ready('controls');
placeCamera();
contactShadows(dice,player);
renderer.render(scene,camera);
readiness.ready('frame');
requestAnimationFrame(()=>{
  document.querySelector('#loading').hidden=true;
  try{
    const saved=JSON.parse(localStorage.getItem(campaignKey)||'null');
    document.querySelector('#resumeCampaign').hidden=!saved;
    if(saved) document.querySelector('#resumeCampaign').textContent=
      saved.missionWon&&saved.campaign<missions.length?'Continue to Stage '+(saved.campaign+1):'Resume campaign';
  }catch{}
  showWelcome();
});
renderer.setAnimationLoop(()=>{
let now=performance.now();
sampleGamepad(now);
if(paused){if(staticDirty){staticDirty=false;contactShadows(dice,player);renderer.render(scene,camera)}return}if(pauseRequested&&!busy&&!risingCount){openMenu();return}if(now-lastSave>1000&&!busy&&!risingCount){lastSave=now;saveSession()}if(partnerMode){rival.position.lerp(new T.Vector3(ax,at(ax,az)?at(ax,az).m.position.y+.47:.02,az),.14);rival.rotation.z=Math.sin(now*.012)*.035}if(!busy){tickCombos(now);missionTick();aiStep(now);aiHud();if(queued){let q=queued;queued=null;move(q.dx,q.dz,q.prepare)}}let left=timed?Math.max(0,90-(now-started)/1000):90;let pressure=timed?Math.max(0,1-left/35):0;document.querySelector("#clock").textContent=timed?(left>0?Math.ceil(left)+"s":"Time up"):campaign?"Puzzle campaign":"Free play";let shake=pressureMode?pressure:0;for(let m of motes.children){m.position.y+=.002;if(m.position.y>6)m.position.y=-2;m.material.opacity=.18+.22*(1+Math.sin(now*.001+m.userData.phase));m.material.color.setHex([0xeacb98,0xffc38a,0x9c9dff,0xc8f5ff][theme])}if(theme===2)for(let eye of world.children)if(eye.userData.watcher){eye.lookAt(px*.35,.8,pz*.35);eye.scale.y=1-.86*Math.pow(Math.max(0,Math.sin(now*.0011+eye.position.x)),48)}rim.intensity=2.55+Math.sin(now*.001)*.08;
if(!busy)pose(player,'idle',now*.004);
placeCamera(now,shake);if(busy||risingCount)renderer.shadowMap.needsUpdate=true;if(pressureMode===2&&pressure>.3&&!busy&&left>0&&now-lastForce>Math.max(900,4200-pressure*3000)){lastForce=now;let candidates=dice.filter(d=>!d.pending&&!d.prepared&&!d.rising&&(d.x!==px||d.z!==pz));let d=candidates[Math.floor(Math.random()*candidates.length)];if(d){d.m.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2));match(d);sync()}}if(!campaign&&!busy&&!risingCount&&left>0&&now-lastSpawn>Math.max(240,850-clearedTotal*12)){lastSpawn=now;let i=traces.findIndex(t=>now-t.t>Math.max(650,2400-clearedTotal*30)&&!at(t.x,t.z));if(i>=0){let t=traces.splice(i,1)[0];scene.remove(t.m);t.m.geometry.dispose();t.m.material.dispose();add(t.x,t.z);let rising=at(t.x,t.z);rising.m.position.y=-.48;rising.rising=true;risingCount++;let birth=performance.now();function rise(now){let u=Math.min(1,(now-birth)/450);rising.m.position.y=-.48+.97*u;if(!busy&&px===t.x&&pz===t.z)player.position.y=Math.max(.02,rising.m.position.y+.47);if(u<1)requestAnimationFrame(rise);else{rising.rising=false;risingCount--;if(!busy)sync()}}requestAnimationFrame(rise)}}for(let i=bursts.length-1;i>=0;i--){let b=bursts[i],t=(now-b.t)/500;if(t>=1){scene.remove(b.m);b.m.geometry.dispose();b.m.material.dispose();bursts.splice(i,1)}else{b.m.scale.setScalar(1+t*1.8);b.m.material.opacity=1-t;b.m.position.y+=.008}}for(let i=clearingDice.length-1;i>=0;i--) {
  const {mesh,started}=clearingDice[i], t=Math.min(1,(now-started)/360);
  if(t===1){scene.remove(mesh);mesh.material.forEach(mat=>mat.dispose());clearingDice.splice(i,1);}
  else{
    mesh.position.y=.49-.27*t*t;mesh.scale.setScalar(1-.30*t);
    mesh.material.forEach(mat=>{mat.opacity=1-t;});
  }
}
contactShadows(dice,player);renderer.render(scene,camera)});

// Poll standard-mapped controllers through the same actions as keyboard and touch.
let gamepadDirection='', gamepadNext=0, gamepadButtons=[];
function sampleGamepad(now) {
  if(document.hidden){gamepadDirection='';gamepadButtons=[];held=keyboardHeld=false;return}
  const pad = Array.from(navigator.getGamepads?.() ?? []).find(p => p?.mapping==='standard');
  if(!pad) { gamepadDirection=''; gamepadButtons=[]; held=keyboardHeld; return; }
  const pressed=i=>Boolean(pad.buttons[i]?.pressed);
  if(pressed(9)&&!gamepadButtons[9]&&document.querySelector('#stageResult').hidden) {
    if(!paused) window.openMenu();
    else if(document.querySelector('#welcome').hidden) window.enterGame();
    else window.showSetup();
  }
  if(paused) {
    const panel = ['stageResult','menu','welcome'].map(id=>document.getElementById(id)).find(el=>!el.hidden);
    if(panel) {
      const buttons = [...panel.querySelectorAll('button:not([hidden])')];
      const step = [13,15].some(i=>pressed(i)&&!gamepadButtons[i]) ? 1 :
        [12,14].some(i=>pressed(i)&&!gamepadButtons[i]) ? -1 : 0;
      const focused = buttons.indexOf(document.activeElement);
      if(step&&buttons.length) buttons[(focused<0 ? (step>0?0:buttons.length-1) :
        (focused+step+buttons.length)%buttons.length)].focus();
      if(pressed(0)&&!gamepadButtons[0]) (buttons[focused]??buttons[0])?.click();
    }
  } else {
    if(pressed(2)&&!gamepadButtons[2]) window.cycleAction();
    if(pressed(0)&&!gamepadButtons[0]&&remote) window.influence();
    held=pressed(4)||pressed(5)||keyboardHeld;
    const h=(pressed(15)?1:0)-(pressed(14)?1:0) || (Math.abs(pad.axes[0])>.55?Math.sign(pad.axes[0]):0);
    const v=(pressed(13)?1:0)-(pressed(12)?1:0) || (Math.abs(pad.axes[1])>.55?Math.sign(pad.axes[1]):0);
    const direction=h?'h'+h:v?'v'+v:'';
    if(direction&&(direction!==gamepadDirection||now>=gamepadNext)){
      window.actionMove(h,h?0:v);
      gamepadNext=now+(direction===gamepadDirection?160:280);
    }
    gamepadDirection=direction;
  }
  gamepadButtons=pad.buttons.map(button=>button.pressed);
}

window.JM_DICE_CP31=Object.freeze({get snapshot(){
 const b=cp31Bounds(),rect=cp31View?{...cp31View}:null;
 return JSON.parse(JSON.stringify({campaign,missionWon,px,pz,score,energy,paused,busy,remote,chargeMode,touchPrepare,actionMode,theme,characterIndex,partnerMode,held,pending:pending.map(p=>({n:p.n,mult:p.mult,remaining:Math.max(0,p.end-(paused?pauseAt:performance.now())),members:p.members.map(d=>[d.x,d.z])})),dice:dice.map(d=>({x:d.x,z:d.z,n:top(d.m),prepared:!!d.prepared})),safe:rect,board:{l:(b.loX+1)*innerWidth/2,r:(b.hiX+1)*innerWidth/2,t:(1-b.hiY)*innerHeight/2,b:(1-b.loY)*innerHeight/2},render:{software,width:renderer.domElement.width,height:renderer.domElement.height},glError:renderer.getContext().getError()}))
}});

const touchRay=new T.Raycaster(),touchNdc=new T.Vector2();
function touchCell(x,y){
 const r=renderer.domElement.getBoundingClientRect();
 touchNdc.set((x-r.left)/r.width*2-1,1-(y-r.top)/r.height*2);
 touchRay.setFromCamera(touchNdc,camera);
 const hit=touchRay.intersectObjects([...dice.map(d=>d.m),...tiles],false)[0];
 if(!hit)return null;
 const d=dice.find(d=>d.m===hit.object);
 return d?[d.x,d.z]:[Math.round(hit.object.position.x),Math.round(hit.object.position.z)];
}
let touchStart=null;
renderer.domElement.addEventListener('pointerdown',e=>{
 if(!document.body.classList.contains('playing')||paused||e.button!==0)return;
 touchStart={x:e.clientX,y:e.clientY,id:e.pointerId};
 renderer.domElement.setPointerCapture(e.pointerId);
});
renderer.domElement.addEventListener('pointercancel',()=>touchStart=null);
renderer.domElement.addEventListener('pointerup',e=>{
 const s=touchStart;touchStart=null;if(!s||s.id!==e.pointerId||busy||paused)return;
 const dx=e.clientX-s.x,dy=e.clientY-s.y;
 if(Math.hypot(dx,dy)>18){
 const a=new T.Vector3(px,0,pz).project(camera);
 let best=null,score=-Infinity;
 for(const [x,z] of [[1,0],[-1,0],[0,1],[0,-1]]){
 const b=new T.Vector3(px+x,0,pz+z).project(camera);
 const vx=(b.x-a.x)*innerWidth,vy=-(b.y-a.y)*innerHeight;
 const dot=(vx*dx+vy*dy)/Math.hypot(vx,vy);
 if(dot>score){score=dot;best=[x,z]}}
 if(best)window.actionMove(...best);
 }else{
 const c=touchCell(e.clientX,e.clientY);if(!c)return;
 const x=c[0]-px,z=c[1]-pz;if(Math.abs(x)+Math.abs(z)===1)window.actionMove(x,z);
 }
});
const info=document.createElement('section');info.id='diceInfo';info.innerHTML='<p class="eyebrow">Dice info</p><canvas width="100" height="78" aria-label="Current die"></canvas><p id="faceInfo"></p>';document.querySelector('.hud').append(info);
const ic=info.querySelector('canvas'),ir=new T.WebGLRenderer({canvas:ic,alpha:true,antialias:true});ir.setSize(100,78,false);
const iscene=new T.Scene(),icam=new T.PerspectiveCamera(35,100/78,.1,20);icam.position.set(2.6,2.3,3.4);icam.lookAt(0,0,0);
iscene.add(new T.HemisphereLight(0xffffff,0x666666,3));const im=new T.Mesh(dieShape,mats);iscene.add(im);
let lastInfo='';
function refreshInfo(){if(document.body.classList.contains('playing')){
 const d=remote?personal:at(px,pz)?.m;im.visible=!!d;
 const key=d?d.quaternion.toArray().join(','):'none';
 if(key!==lastInfo){lastInfo=key;if(d)im.quaternion.copy(d.quaternion);info.querySelector('#faceInfo').textContent=d?'Top '+top(d):'No die';ir.render(iscene,icam)}
 if(matchMedia('(pointer:coarse)').matches&&document.querySelector('#hint').textContent==='Arrow keys to move')document.querySelector('#hint').textContent='Tap adjacent tile or swipe';
 }requestAnimationFrame(refreshInfo)}
requestAnimationFrame(refreshInfo);
