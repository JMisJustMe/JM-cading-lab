import {Trace,assignments,blocks,digest,listOf,need,setPath,stable,valueOf} from './native-core.mjs';
export const PLAYFORM={
 parse(source){const forms=blocks(source,'playform').map(b=>{const d=assignments(b.body);const regions=listOf(d.regions).map(String);const interactions=listOf(d.interactions).map(String);need(d.form&&regions.length&&interactions.length&&d.layout&&d.state_path,'PLAYFORM_CORE',`PLAYFORM ${b.name} incomplete.`);return{name:b.name,form:d.form,regions,interactions,layout:d.layout,statePath:d.state_path};});need(forms.length,'PLAYFORM_NONE','PLAYFORM requires playform.');return{type:'PLAYFORMProgram',forms};},
 execute(source,input,state={},formName){
   const ast=this.parse(source);
   const f=formName===undefined ? ast.forms[0] : ast.forms.find(form=>form.name===formName);
   need(f,'PLAYFORM_FORM_UNKNOWN',formName);
   need(f.regions.includes(input.region),'PLAYFORM_REGION_UNKNOWN',input.region);need(f.interactions.includes(input.type),'PLAYFORM_INTERACTION_UNKNOWN',input.type);const out=structuredClone(state);setPath(out,f.statePath,{region:input.region,type:input.type,value:input.value});const result={form:f.form,layout:f.layout,input,state:out,mutuallyExecutable:true};const trace=new Trace('PLAYFORM');trace.emit('form.played',result);return{ast,state:out,result,trace:trace.events,receipt:trace.receipt('keep form and play mutually executable',result)};}
};

export const KadingGameEstateEngine={
 parse(source){const engines=blocks(source,'kadinggame').map(b=>{const d=assignments(b.body);const organs=listOf(d.organs).map(String);need(d.game&&d.kading&&organs.length&&d.runtime&&d.host,'KGE_CORE',`KadingGame ${b.name} incomplete.`);return{name:b.name,game:d.game,kading:d.kading,organs,runtime:d.runtime,host:d.host};});need(engines.length,'KGE_NONE','Kading Game Estate Engine requires kadinggame.');return{type:'KadingGameProgram',engines};},
 execute(source,game,services={}){const ast=this.parse(source),e=ast.engines[0];need(game.name===e.game,'KGE_GAME_MISMATCH',game.name);need(typeof services[e.kading]==='function'&&typeof services[e.runtime]==='function'&&typeof services[e.host]==='function','KGE_SERVICE_MISSING','Kading/runtime/host service missing.');const coded=services[e.kading](game);const running=services[e.runtime](coded,e.organs);const hosted=services[e.host](running);const state={engine:e.name,game:e.game,organs:e.organs,coded,running,hosted,hostFirst:false};const trace=new Trace('Kading Game Estate Engine');trace.emit('estate.organs.inherited',state);return{ast,state,trace:trace.events,receipt:trace.receipt('inherit estate organs through Kading without host takeover',state)};}
};

export const PatternTapping = {
  parse(source) {
    const patterns = blocks(source, 'tap').map(block => {
      const data = assignments(block.body);
      const sequence = listOf(data.sequence).map(String);
      need(sequence.length && data.max_gap != null && data.route && data.state, 'PTAP_CORE', `Tap ${block.name} incomplete.`);
      const maxGap = Number(data.max_gap);
      const minGap = data.min_gap === undefined ? 0 : Number(data.min_gap);
      need(Number.isFinite(minGap) && Number.isFinite(maxGap) && minGap >= 0 && maxGap >= minGap,
        'PTAP_GAP_RANGE', 'Tap gaps require a nonnegative minimum and a finite maximum.');
      return {
        name: block.name, sequence, maxGap, route: data.route, state: data.state,
        ...(data.min_gap !== undefined ? { minGap } : {})
      };
    });
    need(patterns.length, 'PTAP_NONE', 'Pattern-Tapping requires tap.');
    return { type: 'PatternTappingProgram', patterns };
  },
  execute(source, events) {
    const ast = this.parse(source);
    const pattern = ast.patterns[0];
    need(events.length === pattern.sequence.length, 'PTAP_LENGTH', 'Tap sequence length mismatch.');
    for (let index = 0; index < events.length; index += 1) {
      need(events[index].tap === pattern.sequence[index], 'PTAP_SEQUENCE', index);
      need(Number.isFinite(events[index].time), 'PTAP_TIME', index);
      if (index > 0) {
        const gap = events[index].time - events[index - 1].time;
        need(gap >= (pattern.minGap ?? 0) && gap <= pattern.maxGap, 'PTAP_GAP', index);
      }
    }
    const state = { pattern: pattern.name, sequence: pattern.sequence, route: pattern.route, bodyState: pattern.state, temporal: true };
    const trace = new Trace('Pattern-Tapping');
    trace.emit('tap.pattern.recognised', state);
    return { ast, state, trace: trace.events, receipt: trace.receipt('parse patterned body contact as first-class temporal input', state) };
  }
};

export const Seedform={
 parse(source){const seeds=blocks(source,'seedform').map(b=>{const d=assignments(b.body);const choices=listOf(d.choices).map(String);const combos=listOf(d.combos).map(String);const permissions=listOf(d.permissions).map(String);need(d.surface&&choices.length&&combos.length&&permissions.length&&d.state_path,'SEED_CORE',`Seedform ${b.name} incomplete.`);return{name:b.name,surface:d.surface,choices,combos,permissions,statePath:d.state_path};});need(seeds.length,'SEED_NONE','Seedform requires seedform.');return{type:'SeedformProgram',seeds};},
 execute(source,input,state={},seedName){
   const ast=this.parse(source);
   const s=seedName===undefined ? ast.seeds[0] : ast.seeds.find(seed=>seed.name===seedName);
   need(s,'SEED_FORM_UNKNOWN',seedName);
   need(s.permissions.includes(input.permission),'SEED_PERMISSION',input.permission);need(s.choices.includes(input.choice),'SEED_CHOICE',input.choice);need(s.combos.includes(input.combo),'SEED_COMBO',input.combo);const out=structuredClone(state);setPath(out,s.statePath,{choice:input.choice,combo:input.combo,permission:input.permission});const result={seedform:s.name,surface:s.surface,input,state:out,governed:true};const trace=new Trace('Seedform Choice Interface');trace.emit('body.choice.committed',result);return{ast,state:out,result,trace:trace.events,receipt:trace.receipt('govern hand input choice combo and permission on one surface',result)};}
};

export const FingerOne={
 parse(source){const hands=blocks(source,'fingerone').map(b=>{const d=assignments(b.body);const bodies=listOf(d.bodies).map(String);need(bodies.length&&d.select&&d.route&&d.receipt,'F1_CORE',`FingerOne ${b.name} incomplete.`);return{name:b.name,bodies,select:d.select,route:d.route,receipt:d.receipt};});need(hands.length,'F1_NONE','Finger One requires fingerone.');return{type:'FingerOneProgram',hands};},
 execute(source,request,registry){
   const ast=this.parse(source);
   const h=request.hand===undefined ? ast.hands[0] : ast.hands.find(hand=>hand.name===request.hand);
   need(h,'F1_HAND_UNKNOWN',request.hand);
   need(h.bodies.includes(request.body),'F1_BODY_UNKNOWN',request.body);need(registry[request.body],'F1_BODY_MISSING',request.body);const state={hand:h.name,selected:request.body,body:registry[request.body],selectLaw:h.select,nextRoute:h.route,receipt:h.receipt,flattened:false};const trace=new Trace('Finger One');trace.emit('body.selected',state);return{ast,state,trace:trace.events,receipt:trace.receipt('select source-side body while preserving distinct identity',state)};}
};

export const FingerTwo={
 parse(source){const hands=blocks(source,'fingertwo').map(b=>{const d=assignments(b.body);const routes=listOf(d.routes).map(String);need(routes.length&&d.embodied&&d.temporal&&d.receipt,'F2_CORE',`FingerTwo ${b.name} incomplete.`);const minDuration=d.min_duration===undefined ? undefined : Number(d.min_duration);
   const maxDuration=d.max_duration===undefined ? undefined : Number(d.max_duration);
   need((minDuration===undefined || (Number.isFinite(minDuration) && minDuration>=0))
     && (maxDuration===undefined || (Number.isFinite(maxDuration) && maxDuration>=(minDuration??0))),
     'F2_DURATION_RANGE','Finger Two duration bounds must be finite, nonnegative and ordered.');
   return{name:b.name,routes,embodied:d.embodied,temporal:d.temporal,receipt:d.receipt,
     ...(minDuration===undefined?{}:{minDuration}),...(maxDuration===undefined?{}:{maxDuration})};});need(hands.length,'F2_NONE','Finger Two requires fingertwo.');return{type:'FingerTwoProgram',hands};},
 execute(source,input){const ast=this.parse(source),h=ast.hands[0];need(h.routes.includes(input.route),'F2_ROUTE_UNKNOWN',input.route);need(input.embodied===true&&Number.isFinite(input.duration),'F2_CONTACT_REQUIRED','Embodied temporal contact required.');
   need((h.minDuration===undefined || input.duration>=h.minDuration) && (h.maxDuration===undefined || input.duration<=h.maxDuration),
     'F2_DURATION_OUTSIDE','Embodied duration is outside the declared range.');
   const state={hand:h.name,route:input.route,embodied:h.embodied,temporal:h.temporal,duration:input.duration,receipt:h.receipt,executable:true};const trace=new Trace('Finger Two');trace.emit('embodied.route.executed',state);return{ast,state,trace:trace.events,receipt:trace.receipt('execute formula gesture mudra MorseMinus and ZeroGrip routes bodily',state)};}
};
