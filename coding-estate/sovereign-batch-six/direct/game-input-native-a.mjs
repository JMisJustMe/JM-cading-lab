import {Trace,assignments,blocks,digest,listOf,need,setPath,stable,valueOf} from './native-core.mjs';

export const JMVisualGraft={
 parse(source){const visuals=blocks(source,'visualgraft').map(b=>{const d=assignments(b.body);need(d.mechanic&&d.state_path&&d.expression&&d.asset&&d.contact,'VGRAFT_CORE',`VisualGraft ${b.name} incomplete.`);return{name:b.name,mechanic:d.mechanic,statePath:d.state_path,expression:d.expression,asset:d.asset,contact:d.contact};});need(visuals.length,'VGRAFT_NONE','JMVisualGraft requires visualgraft.');return{type:'JMVisualGraftProgram',visuals};},
 execute(source,state){const ast=this.parse(source),v=ast.visuals[0],value=String(v.statePath).split('.').reduce((x,k)=>x?.[k],state);need(value!=null,'VGRAFT_STATE_MISSING',v.statePath);const rendered={graft:v.name,mechanic:v.mechanic,state:value,expression:v.expression.replace('{state}',String(value)),asset:v.asset,contact:v.contact,mechanicLinked:true};const trace=new Trace('JMVisualGraft');trace.emit('visual.expressed',rendered);return{ast,state:rendered,trace:trace.events,receipt:trace.receipt('tie visual expression to mechanic state and contact',rendered)};}
};

export const JMVisualRuntime={
 parse(source){const fields=blocks(source,'interaction').map(b=>{const d=assignments(b.body);const inputs=listOf(d.inputs).map(String);need(d.field&&inputs.length&&d.state_path&&d.feedback&&d.render,'VRT_CORE',`Interaction ${b.name} incomplete.`);return{name:b.name,field:d.field,inputs,statePath:d.state_path,feedback:d.feedback,render:d.render};});need(fields.length,'VRT_NONE','JM Visual Runtime requires interaction.');return{type:'JMVisualRuntimeProgram',fields};},
 execute(source,input,state={}){const ast=this.parse(source),f=ast.fields[0];need(f.inputs.includes(input.type),'VRT_INPUT_UNKNOWN',input.type);const out=structuredClone(state);setPath(out,f.statePath,input.value);const result={interaction:f.name,field:f.field,input,feedback:f.feedback,render:f.render,state:out,consequenceReadable:true};const trace=new Trace('JM Visual Interaction Runtime');trace.emit('field.touched',result);return{ast,state:out,result,trace:trace.events,receipt:trace.receipt('turn field touch into readable state and feedback',result)};}
};

export const GameForge={
 parse(source){const games=blocks(source,'gameforge').map(b=>{const d=assignments(b.body);const adapters=listOf(d.adapters).map(String);const exports=listOf(d.exports).map(String);need(d.game&&d.identity&&adapters.length&&d.build&&exports.length,'GAMEFORGE_CORE',`GameForge ${b.name} incomplete.`);return{name:b.name,game:d.game,identity:d.identity,adapters,build:d.build,exports};});need(games.length,'GAMEFORGE_NONE','GameForge requires gameforge.');return{type:'GameForgeProgram',games};},
 execute(source,game,services={},options={}){
   const ast=this.parse(source),g=ast.games[0];
   need(game.identity===g.identity&&game.name===g.game,'GAMEFORGE_IDENTITY','Game identity mismatch.');
   const targets=options.targets??g.exports;
   need(Array.isArray(targets)&&targets.length>0&&targets.every(target=>g.exports.includes(target)),
     'GAMEFORGE_EXPORT_TARGET','Requested exports must be declared in the forge.');
   let built=structuredClone(game);for(const adapter of g.adapters){need(typeof services[adapter]==='function','GAMEFORGE_ADAPTER_MISSING',adapter);built=services[adapter](built);}need(typeof services[g.build]==='function','GAMEFORGE_BUILD_MISSING',g.build);built=services[g.build](built);const outputs=Object.fromEntries(targets.map(target=>[target,{target,digest:digest({built,target})}]));const state={forge:g.name,game:g.game,identity:g.identity,built,outputs,distinct:true};const trace=new Trace('GameForge');trace.emit('game.built',state);return{ast,state,trace:trace.events,receipt:trace.receipt('produce game while preserving distinct identity and adapters',state)};}
};

export const GlyphPlay={
 parse(source){const plays=blocks(source,'glyphplay').map(b=>{const d=assignments(b.body);const glyphs=listOf(d.glyphs).map(String);need(d.creator&&glyphs.length&&d.interaction&&d.trace&&d.output,'GLYPHPLAY_CORE',`GlyphPlay ${b.name} incomplete.`);const glyphOutputs=d.glyph_outputs;
   if(glyphOutputs!==undefined) need(glyphOutputs && typeof glyphOutputs==='object' && !Array.isArray(glyphOutputs)
     && Object.entries(glyphOutputs).every(([glyph,output])=>glyphs.includes(glyph)&&typeof output==='string'&&output.length>0),
     'GLYPHPLAY_BAD_OUTPUTS','Glyph outputs must map declared glyphs to nonempty output names.');
   return{name:b.name,creator:d.creator,glyphs,interaction:d.interaction,traceName:d.trace,output:d.output,
     ...(glyphOutputs===undefined?{}:{glyphOutputs})};});need(plays.length,'GLYPHPLAY_NONE','GlyphPlay requires glyphplay.');return{type:'GlyphPlayProgram',plays};},
 execute(source,glyph,input){const ast=this.parse(source),p=ast.plays[0];need(p.glyphs.includes(glyph),'GLYPHPLAY_GLYPH_UNKNOWN',glyph);need(input.type===p.interaction,'GLYPHPLAY_INPUT_MISMATCH',input.type);const state={play:p.name,creator:p.creator,glyph,interaction:input,trace:p.traceName,output:p.glyphOutputs && Object.hasOwn(p.glyphOutputs,glyph) ? p.glyphOutputs[glyph] : p.output,sourceRoutePreserved:true};const trace=new Trace('GlyphPlay');trace.emit('glyph.played',state);return{ast,state,trace:trace.events,receipt:trace.receipt('execute creator-first glyph interaction with source route contact',state)};}
};

export const GlyphForge={
 parse(source){const forges=blocks(source,'glyphforge').map(b=>{const d=assignments(b.body);const capabilities=listOf(d.capabilities).map(String);need(d.shell&&d.game&&d.control_grammar&&capabilities.length&&d.adapter,'GLYPHFORGE_CORE',`GlyphForge ${b.name} incomplete.`);return{name:b.name,shell:d.shell,game:d.game,controlGrammar:d.control_grammar,capabilities,adapter:d.adapter,...(d.source_identity===undefined?{}:{sourceIdentity:d.source_identity})};});need(forges.length,'GLYPHFORGE_NONE','GlyphForge requires glyphforge.');return{type:'GlyphForgeProgram',forges};},
 execute(source,game){const ast=this.parse(source),f=ast.forges[0];need(game.name===f.game,'GLYPHFORGE_GAME_MISMATCH',game.name);
   if(f.sourceIdentity!==undefined) need(game.identity===f.sourceIdentity,'GLYPHFORGE_IDENTITY_MISMATCH',game.identity);
   const missing=f.capabilities.filter(c=>!game.capabilities?.includes(c));need(!missing.length,'GLYPHFORGE_CAPABILITY_MISSING',missing.join(','));const state={forge:f.name,shell:f.shell,game:f.game,controlGrammar:f.controlGrammar,adapter:f.adapter,capabilities:f.capabilities,controlIdentityPreserved:true};const trace=new Trace('GlyphForge');trace.emit('adapter.forged',state);return{ast,state,trace:trace.events,receipt:trace.receipt('forge shared shell adapter without flattening game control grammar',state)};}
};
