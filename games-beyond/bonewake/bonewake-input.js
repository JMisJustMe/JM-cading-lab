'use strict';
// v1.13: independent contact ownership. Existing native lever, aim, reflex,
// direct board and instinct functions remain the only gameplay authorities.
const ContactInput={
 lever:null,aim:null,arms:{L:new Set(),R:new Set()},pad:null,previous:[],armed:false,
 startLever(id){if(this.lever!==null||state.aiming||!['sleep','ready'].includes(state.phase))return false;holdLever();if(state.leverDown)this.lever=id;return state.leverDown},
 endLever(id,commit){if(this.lever!==id)return;this.lever=null;if(commit)releaseLever();else{state.leverDown=false;state.tension=0;ui.lever.classList.remove('on');ui.tension.style.width='0%';ui.leverText.textContent=state.phase==='ready'?'WAKE READY':'HOLD → RELEASE';syncUI()}},
 startAim(id,p){if(this.aim!==null||state.leverDown)return false;if(beginAim(p)){this.aim=id;return true}return false},
 endAim(id,commit,p){if(this.aim!==id)return;this.aim=null;if(commit){if(p)state.aim=p;releaseAim()}else{state.aiming=false;state.phase='ready';ui.center.textContent='PULL BACK · RELEASE TO WAKEFLICK';syncUI()}},
 arm(s,id,on,commit=true){const a=this.arms[s];if(on){if(state.phase!=='live')return;const empty=!a.size;a.add(id);if(empty)setReflex(s,true)}else if(a.delete(id)&&!a.size){if(commit)setReflex(s,false);else{const f=flipperPack(s);f.held=false;f.pull=f.charge=f.flick=f.releaseCharge=0;if(s==='L')state.left=false;else state.right=false;syncUI()}}},
 cancelPrefix(prefix){if(String(this.lever).startsWith(prefix))this.endLever(this.lever,false);if(String(this.aim).startsWith(prefix))this.endAim(this.aim,false);for(const s of ['L','R'])for(const id of [...this.arms[s]])if(id.startsWith(prefix))this.arm(s,id,false,false)},
 cancelAll(){if(this.lever!==null)this.endLever(this.lever,false);if(this.aim!==null)this.endAim(this.aim,false);for(const s of ['L','R'])for(const id of [...this.arms[s]])this.arm(s,id,false,false);state.boardReflex=null;this.armed=false},
 aimVector(x,y){if(!state.aiming||!state.main)return;const m=Math.hypot(x,y);if(m<.15)return;state.aim={x:state.main.x-clamp(x,-1,1)*145,y:state.main.y+Math.max(.35,Math.abs(y))*145}},
 beginAction(id){if(state.phase==='win'){newGame();return}if(state.phase==='sleep')this.startLever(id);else if(state.phase==='ready'&&state.main&&this.startAim(id,{x:state.main.x,y:state.main.y}))this.aimVector(0,1)},
 endAction(id,commit){this.endLever(id,commit);this.endAim(id,commit)},
 poll(){
  const pad=Array.from(navigator.getGamepads?.()||[]).find(x=>x&&x.connected&&x.mapping==='standard');
  if(!pad){if(this.pad!==null){this.cancelPrefix('pad:');this.pad=null;this.previous=[];this.armed=false;$('inputStatus').textContent='PAD DISCONNECTED'}return}
  const id=pad.index+':'+pad.id,buttons=pad.buttons.map(b=>b.pressed||b.value>.5),x=pad.axes[0]||0,y=pad.axes[1]||0;
  if(id!==this.pad){this.cancelPrefix('pad:');this.pad=id;this.previous=buttons;this.armed=false;$('inputStatus').textContent='PAD CONNECTED';return}
  if(document.hidden){this.armed=false;this.previous=buttons;return}
  if(!this.armed){if(!buttons.some(Boolean)&&Math.hypot(x,y)<.15)this.armed=true;this.previous=buttons;return}
  const rise=i=>buttons[i]&&!this.previous[i],fall=i=>!buttons[i]&&this.previous[i];
  if(rise(0)){if(state.phase==='sleep'&&ui.wakePool.open){if(ui.poolGrid.contains(document.activeElement))document.activeElement.click();else ui.poolGrid.firstElementChild?.focus()}else this.beginAction('pad:A')}
  if(this.aim==='pad:A')this.aimVector(x,y);
  if(fall(0))this.endAction('pad:A',true);
  if(rise(1)){this.cancelPrefix('pad:');if(ui.wakePool.open){ui.wakePool.open=false;ui.poolBtn.focus({preventScroll:true});window.scrollTo(0,0)}}
  for(const [side,i] of [['L',4],['R',5]]){if(rise(i))this.arm(side,'pad:'+i,true);if(fall(i))this.arm(side,'pad:'+i,false)}
  if(rise(2)){if(state.phase==='sleep')ui.leaderBtn.click();else fireInstinct('deep')}
  if(rise(3)){if(state.phase==='sleep')ui.poolBtn.click();else fireInstinct('breath')}
  if(state.phase==='sleep'&&ui.wakePool.open){
   const items=[...ui.poolGrid.children],i=items.indexOf(document.activeElement);
   if(rise(12)||rise(14)||rise(13)||rise(15))items[(Math.max(-1,i)+(rise(12)||rise(14)?items.length-1:1))%items.length]?.focus();
   if(rise(7)&&items.includes(document.activeElement))document.activeElement.click()
  }
  this.previous=buttons;
 }
};
C.addEventListener('pointerdown',e=>{
 audio();const p=point(e),id='board:'+e.pointerId;
 if(state.phase==='win'){newGame();return}
 if(state.phase==='ready'){e.preventDefault();if(ContactInput.startAim(id,p))C.setPointerCapture?.(e.pointerId);return}
 if(state.phase==='live'&&handleBoardPush(p)){e.preventDefault();return}
 if(state.phase==='live'&&p.y>650){e.preventDefault();ContactInput.arm(p.x<W/2?'L':'R',id,true);C.setPointerCapture?.(e.pointerId)}
});
C.addEventListener('pointermove',e=>{if(ContactInput.aim!=='board:'+e.pointerId)return;e.preventDefault();state.aim=point(e)});
for(const type of ['pointerup','pointercancel','lostpointercapture'])C.addEventListener(type,e=>{
 const id='board:'+e.pointerId,commit=type==='pointerup';
 if(ContactInput.aim===id){e.preventDefault();ContactInput.endAim(id,commit,commit?point(e):null)}
 for(const side of ['L','R'])ContactInput.arm(side,id,false,commit);
});
ui.leaderBtn.addEventListener('click',()=>{
 if(state.phase!=='sleep'){toast('Choose Moment Leader before the Wake Lever');return}
 state.leaderIndex=(state.leaderIndex+1)%leaders.length;
 const L=leaders[state.leaderIndex];toast(L.name+' · '+L.verb);tone(250+state.leaderIndex*18,.04,'sine',.014,45);syncUI()
});
ui.poolBtn.addEventListener('click',()=>{
 ui.wakePool.open=!ui.wakePool.open;
 if(ui.wakePool.open)setTimeout(()=>ui.wakePool.scrollIntoView?.({behavior:'smooth',block:'nearest'}),0)
});
$('poolClose').addEventListener('click',()=>{ui.wakePool.open=false;ui.poolBtn.focus({preventScroll:true});window.scrollTo(0,0)});
ui.lever.addEventListener('pointerdown',e=>{e.preventDefault();if(ContactInput.startLever('lever:'+e.pointerId))ui.lever.setPointerCapture?.(e.pointerId)});
for(const ev of ['pointerup','pointercancel','lostpointercapture'])ui.lever.addEventListener(ev,e=>{e.preventDefault();ContactInput.endLever('lever:'+e.pointerId,ev==='pointerup')});
for(const [s,b] of [['L',ui.left],['R',ui.right]]){
 b.addEventListener('pointerdown',e=>{e.preventDefault();audio();ContactInput.arm(s,'arm:'+e.pointerId,true);b.setPointerCapture?.(e.pointerId)});
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,e=>{e.preventDefault();ContactInput.arm(s,'arm:'+e.pointerId,false,ev==='pointerup')});
}
ui.deep.addEventListener('click',()=>fireInstinct('deep'));ui.breath.addEventListener('click',()=>fireInstinct('breath'));
window.addEventListener('keydown',e=>{
 const k=e.key.toLowerCase();if(![' ','arrowleft','arrowright','arrowup','arrowdown','a','d','q','e','escape'].includes(k))return;
 if(k===' '&&e.target.tagName==='BUTTON'&&e.target!==ui.lever)return;
 e.preventDefault();if(k==='escape'){ContactInput.cancelAll();ui.wakePool.open=false;return}
 if(k===' '&&!e.repeat)ContactInput.beginAction('key:space');
 if(ContactInput.aim==='key:space'){if(['arrowleft','a'].includes(k))ContactInput.aimVector(-.75,1);if(['arrowright','d'].includes(k))ContactInput.aimVector(.75,1);if(['arrowup','arrowdown'].includes(k))ContactInput.aimVector(0,1)}
 if(state.phase==='live'&&!e.repeat){if(['arrowleft','a'].includes(k))ContactInput.arm('L','key:'+k,true);if(['arrowright','d'].includes(k))ContactInput.arm('R','key:'+k,true);if(k==='q')fireInstinct('deep');if(k==='e')fireInstinct('breath')}
});
window.addEventListener('keyup',e=>{const k=e.key.toLowerCase();if(k===' '){ContactInput.endAction('key:space',true);return}if(['arrowleft','a'].includes(k))ContactInput.arm('L','key:'+k,false);if(['arrowright','d'].includes(k))ContactInput.arm('R','key:'+k,false)});
window.addEventListener('blur',()=>ContactInput.cancelAll());window.addEventListener('pagehide',()=>ContactInput.cancelAll());document.addEventListener('visibilitychange',()=>{if(document.hidden)ContactInput.cancelAll()});
function frame(t){const dt=state.lastTime?clamp((t-state.lastTime)/16.67,.2,2):1;state.lastTime=t;ContactInput.poll();update(dt,t);if(state.phase!=='live'&&(ContactInput.arms.L.size||ContactInput.arms.R.size)){for(const side of ['L','R'])for(const id of [...ContactInput.arms[side]])ContactInput.arm(side,id,false,false)}draw(t);requestAnimationFrame(frame)}
buildPool();newGame();requestAnimationFrame(frame);
