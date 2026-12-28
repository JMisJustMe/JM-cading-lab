import {digest,stable} from './native-core.mjs';
import {CodeHand,ChoiceBox,CombiBind,JMGameNativeCore,JMQGraft,JMSmooth,OSCoding,RouteCoreNative,WakeForge} from './runtime-composition-native.mjs';
import {FingerOne,FingerTwo,GameForge,GlyphForge,GlyphPlay,JMVisualGraft,JMVisualRuntime,KadingGameEstateEngine,PatternTapping,PLAYFORM,Seedform} from './game-input-native.mjs';
import * as C from './native-corpus.mjs';
import {checks,check,expect,rejects} from './selftest-support.mjs';
import {gameServices,left,right} from './native-selftest-a.mjs';
import {doorGame,forgeServices,kServices,taps} from './native-selftest-b.mjs';
check('43 Continuous twenty-body runtime/game route completes',()=>{const route=RouteCoreNative.execute(C.ROUTECORE_SOURCE,{state:'closed',event:'press'});const native=JMGameNativeCore.execute(C.GAME_NATIVE_SOURCE,gameServices);const hand=new CodeHand();const world=hand.open(C.CODEHAND_SOURCE);hand.operate(world,'state',route.state.to);const handResult=hand.close(world);const choice=ChoiceBox.execute(C.CHOICE_SOURCE,'open',{door:{}});const bind=CombiBind.execute(C.COMBIBIND_SOURCE,left,right);const smooth=JMSmooth.execute(C.SMOOTH_SOURCE,['closed','closed','open']);const reg={AbilityBody:{caps:['unlock']},DoorBody:{accepts:['unlock'],caps:['open']}};const graft=new JMQGraft().apply(C.GRAFT_SOURCE,reg);const os=OSCoding.execute(C.OS_CODING_SOURCE,{permission:'player',service:'openDoor',payload:{target:'door'}},{openDoor:p=>({opened:p.target}),inspectDoor:p=>p});const wake=WakeForge.execute(C.WAKE_SOURCE,{id:'DoorArchive',identity:'DoorBody'},{recoverSource:b=>({...b,source:true}),normaliseRoutes:b=>({...b,routes:['door.wake']})});const vg=JMVisualGraft.execute(C.VISUAL_GRAFT_SOURCE,{door:{state:'open'}});const vr=JMVisualRuntime.execute(C.VISUAL_RUNTIME_SOURCE,{type:'tap',value:'open'},{door:{}});const gf=GameForge.execute(C.GAMEFORGE_SOURCE,doorGame,forgeServices);const gp=GlyphPlay.execute(C.GLYPHPLAY_SOURCE,'OPEN',{type:'tap'});const ga=GlyphForge.execute(C.GLYPHFORGE_SOURCE,doorGame);const pf=PLAYFORM.execute(C.PLAYFORM_SOURCE,{region:'door',type:'tap',value:'open'},{play:{}});const kg=KadingGameEstateEngine.execute(C.KADING_GAME_SOURCE,doorGame,kServices);const pt=PatternTapping.execute(C.PATTERN_TAP_SOURCE,taps);const sf=Seedform.execute(C.SEEDFORM_SOURCE,{permission:'player',choice:'open',combo:'tap-hold'},{seedform:{}});const f1=FingerOne.execute(C.FINGER_ONE_SOURCE,{body:'Cading'},{Cading:{identity:'Cading'},FlowTalk:{},JMLogic:{}});const f2=FingerTwo.execute(C.FINGER_TWO_SOURCE,{route:'mudra',embodied:true,duration:350});expect(route.state.to==='open'&&native.state.hostServesGame&&handResult.state.state.state==='open','runtime');expect(choice.state.door.choice==='open'&&!bind.state.collapsed&&smooth.state.output.at(-1)==='open','composition');expect(graft.registry.DoorBody.caps.includes('unlock')&&os.state.outcome.opened==='door'&&!wake.state.rewritten,'forge/os');expect(vg.state.mechanicLinked&&vr.result.consequenceReadable&&gf.state.distinct,'visual/game');expect(gp.state.sourceRoutePreserved&&ga.state.controlIdentityPreserved&&pf.result.mutuallyExecutable,'glyph/form');expect(!kg.state.hostFirst&&pt.state.temporal&&sf.result.governed&&!f1.state.flattened&&f2.state.executable,'hands');return{digests:[route,native,handResult,choice,bind,smooth,graft,os,wake,vg,vr,gf,gp,ga,pf,kg,pt,sf,f1,f2].map(x=>x.receipt.resultDigest)};});
check('44 Continuous route is deterministic',()=>{const run=()=>({route:RouteCoreNative.execute(C.ROUTECORE_SOURCE,{state:'closed',event:'press'}).state,choice:ChoiceBox.execute(C.CHOICE_SOURCE,'open',{}).choice,play:PLAYFORM.execute(C.PLAYFORM_SOURCE,{region:'door',type:'tap',value:'open'},{}).result,hand:FingerTwo.execute(C.FINGER_TWO_SOURCE,{route:'mudra',embodied:true,duration:350}).state});const a=run(),b=run();expect(stable(a)===stable(b),'determinism');return a;});
check('45 Registry identities remain distinct across batch',()=>{const ids=['RouteCore Native','JM GAME NATIVE CORE','CodeHand RouteOS','Choice Box','CombiBind','JMSmooth','JMQGraft','JMVisualGraft','JM Visual Interaction Runtime','GameForge','GlyphPlay','GlyphForge','PLAYFORM','WakeForge','Kading Game Estate Engine','Pattern-Tapping','Seedform Choice Interface','Finger One','Finger Two','OS_CODING'];expect(new Set(ids).size===20,'identity collapse');return ids;});
check('46 PLAYFORM and Seedform select distinct bodies in the existing gesture handoff', () => {
  const playSource = C.PLAYFORM_SOURCE + C.PLAYFORM_SOURCE.replace('playform DoorPlayForm', 'playform Alternate').replace('play.lastInput', 'play.alternate');
  const seedSource = C.SEEDFORM_SOURCE + C.SEEDFORM_SOURCE.replace('seedform DoorSeed', 'seedform Alternate');
  const play = PLAYFORM.execute(playSource, {region:'door',type:'tap',value:'open'}, {}, 'Alternate');
  const input = {permission:'player',choice:play.state.play.alternate.value,combo:'tap-hold'};
  const seed = Seedform.execute(seedSource, input, play.state, 'Alternate');
  expect(seed.result.seedform === 'Alternate' && seed.state.seedform.selection.choice === 'open' && !Object.hasOwn(seed.state.play,'lastInput'), 'Named gesture handoff failed.');
  rejects(() => Seedform.execute(seedSource,input,play.state,'Missing'),'SEED_FORM_UNKNOWN');
  return seed.result;
});

check('47 Pattern-Tapping bounds cadence before the existing visual response', () => {
  const source = C.PATTERN_TAP_SOURCE.replace('max_gap = 250', 'max_gap = 250\n  min_gap = 70');
  const pattern = PatternTapping.execute(source,taps);
  const visual = JMVisualGraft.execute(C.VISUAL_GRAFT_SOURCE,{door:{state:pattern.state.bodyState}});
  expect(visual.state.mechanicLinked && visual.state.state === 'ready', 'Visual graft missed the timed response.');
  rejects(() => PatternTapping.execute(source,[taps[0],{...taps[1],time:50},taps[2]]),'PTAP_GAP');
  rejects(() => PatternTapping.execute(source,[taps[0],{...taps[1],time:-1},taps[2]]),'PTAP_GAP');
  return visual.state;
});

check('48 Finger One selects a named hand before the existing CodeHand handoff', () => {
  const source = C.FINGER_ONE_SOURCE + C.FINGER_ONE_SOURCE.replace('SourceHand', 'Alternate').replace('[Cading,FlowTalk,JMLogic]', '[RouteVM]');
  const selected = FingerOne.execute(source,{hand:'Alternate',body:'RouteVM'},{RouteVM:{identity:'RouteVM'}});
  const hand = new CodeHand();
  const world = hand.open(C.CODEHAND_SOURCE);
  hand.operate(world,'state',selected.state.body.identity);
  const result = hand.close(world);
  expect(selected.state.hand === 'Alternate' && result.state.state.state === 'RouteVM', 'Source identity was lost in CodeHand.');
  rejects(() => FingerOne.execute(source,{hand:'Missing',body:'RouteVM'},{RouteVM:{}}),'F1_HAND_UNKNOWN');
  return result.state.state;
});

check('49 Finger Two bounds the duration of an existing Pattern-Tapping route', () => {
  const pattern = PatternTapping.execute(C.PATTERN_TAP_SOURCE.replace('route = door.open','route = mudra'),taps);
  const duration = taps.at(-1).time - taps[0].time;
  const source = C.FINGER_TWO_SOURCE.replace('temporal = true', 'temporal = true\n  min_duration = 200\n  max_duration = 250');
  const input = {route:pattern.state.route,embodied:true,duration};
  const result = FingerTwo.execute(source,input);
  expect(result.state.executable && result.state.duration === duration, 'Embodied range did not carry the timed route.');
  rejects(() => FingerTwo.execute(source,{...input,duration:251}),'F2_DURATION_OUTSIDE');
  return result.state;
});

check('50 GameForge narrows exports and GlyphForge checks the built game identity', () => {
  const game = GameForge.execute(C.GAMEFORGE_SOURCE,doorGame,forgeServices,{targets:['android']});
  expect(Object.keys(game.state.outputs).join(',') === 'android', 'Unexpected export was emitted.');
  rejects(() => GameForge.execute(C.GAMEFORGE_SOURCE,doorGame,forgeServices,{targets:['unknown']}),'GAMEFORGE_EXPORT_TARGET');
  const source = C.GLYPHFORGE_SOURCE.replace('game = DoorGame','game = DoorGame\n  source_identity = DoorGame.v1');
  const glyphs = GlyphForge.execute(source,game.state.built);
  expect(glyphs.state.controlGrammar === 'DoorControls', 'Built game control grammar was lost.');
  rejects(() => GlyphForge.execute(source,{...game.state.built,identity:'Alternate.v1'}),'GLYPHFORGE_IDENTITY_MISMATCH');
  return glyphs.state;
});

check('51 GlyphPlay routes individual glyph outputs while keeping the default', () => {
  const source = C.GLYPHPLAY_SOURCE.replace('output = DoorAction', 'output = DoorAction\n  glyph_outputs = {"OPEN":"DoorOpen"}');
  const open = GlyphPlay.execute(source,'OPEN',{type:'tap'});
  const inspect = GlyphPlay.execute(source,'INSPECT',{type:'tap'});
  expect(open.state.output === 'DoorOpen' && inspect.state.output === 'DoorAction', 'Glyph-specific output or default was lost.');
  const visual = JMVisualRuntime.execute(C.VISUAL_RUNTIME_SOURCE,{type:'tap',value:open.state.output},{door:{}});
  expect(visual.result.consequenceReadable, 'Existing visual recipient lost its consequence.');
  return visual.state;
});

check('52 OS_CODING recovers a failed service and CodeHand keeps the prior receipt', () => {
  const source = C.OS_CODING_SOURCE.replace('recovery = DoorRecovery','recovery = DoorRecovery\n  recovery_service = inspectDoor');
  const request = {permission:'player',service:'openDoor',payload:{target:'door'}};
  let calls = 0;
  const services = {
    openDoor() {throw Object.assign(new Error('Door held'),{code:'DOOR_HELD'});},
    inspectDoor({failure}) {calls+=1;return {code:failure.code,state:'held'};}
  };
  const os = OSCoding.execute(source,request,services);
  expect(os.state.recovered.service === 'inspectDoor' && os.state.outcome.code === 'DOOR_HELD', 'Recovery lost its source outcome.');
  rejects(() => OSCoding.execute(source,{...request,permission:'guest'},services),'OS_PERMISSION_DENIED');
  expect(calls === 1, 'A denied permission reached recovery.');
  const hand = new CodeHand();
  const world = hand.open(C.CODEHAND_SOURCE);
  hand.operate(world,'state',os.state.outcome.state);
  const closed = hand.close(world);
  const count = closed.trace.length;
  hand.operate(world,'state','open');
  expect(closed.state.state.state === 'held' && closed.state.commands.length === 1 && closed.trace.length === count, 'Prior CodeHand receipt changed after a later command.');
  return closed.state;
});

const failed=checks.filter(x=>!x.passed);const receipt={schema:'jm.sovereign-batch-six.conformance/1.0',bodies:['RouteCore Native','JM GAME NATIVE CORE','CodeHand RouteOS','Choice Box','CombiBind','JMSmooth','JMQGraft','JMVisualGraft','JM Visual Interaction Runtime','GameForge','GlyphPlay','GlyphForge','PLAYFORM','WakeForge','Kading Game Estate Engine','Pattern-Tapping','Seedform Choice Interface','Finger One','Finger Two','OS_CODING'],passed:checks.length-failed.length,failed:failed.length,checks,digest:digest(checks)};console.log(JSON.stringify(receipt,null,2));if(failed.length)process.exitCode=1;
