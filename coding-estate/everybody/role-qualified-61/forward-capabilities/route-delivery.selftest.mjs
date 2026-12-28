import assert from 'node:assert/strict';
import { FORMULA_ROUTE_RECOVERY_SOURCES as sources } from '../native/formula-route-recovery-seven-route.mjs';
import { TBSString } from '../native/formula-route-recovery-six.mjs';
import {
  compileTheoCTargets, executeMarkLevelSequence, executeMarkCodeForRoute,
  executeRouteCodeSequence, encodeCompleteTBS, openBuildodePackage
} from './route-delivery.mjs';

const markSource = `mark UP = "+" => add score 1
mark DONE = "!" => ding "MARK_DONE"
program Count = "++"
program Prove = "!"`;
const marked = executeMarkLevelSequence(markSource, ['Count', 'Prove'], {});
assert.equal(marked.state.score, 2);
assert.equal(marked.stages[1].runtime.dings.length, 1);
assert.throws(() => executeMarkLevelSequence(markSource, ['Missing']), {code:'MLS_SEQUENCE_PROGRAM'});
const contract = `theoc MarkProof {
  source mark-level-syntax
  require identity
  require ding
  target javascript
  target cpp
}`;
const spec = {
  bodyId:'mark-level-proof',
  bodyName:'Mark-Level Proof',
  sourceAuthority:'mark-level-syntax',
  nodes:[{id:'score',kind:'source',value:marked.state.score}],
  links:[],
  operations:[{op:'SET',name:'score',value:marked.state.score},{op:'DING',value:'MARK_DONE'}]
};
const outputs = compileTheoCTargets(contract, spec);
assert.deepEqual(outputs.map(output=>output.target),['javascript','cpp']);
assert.throws(() => compileTheoCTargets(contract, spec, ['rust']), {code:'THEOC_TARGET_SET'});
const markRoute = executeMarkCodeForRoute(sources.markCode, 'go', 'accepted.route').runtime.finalRoute;
assert.throws(() => executeMarkCodeForRoute(sources.markCode, 'go', 'hold.route'), {code:'MC_ROUTE_MISMATCH'});
const second = sources.routeCode.replace('route agreement','route confirmed').replace('formulaRoute == markRoute','nextRoute == "accepted.route"').replace('pass accepted.route','pass confirmed.route');
const routed = executeRouteCodeSequence([sources.routeCode,second],{formulaRoute:markRoute, markRoute, score:marked.state.score});
assert.equal(routed.stages.length,2);
assert.equal(routed.state.nextRoute,'confirmed.route');
const carrier = encodeCompleteTBS(sources.tbsString,routed.state);
assert.throws(() => encodeCompleteTBS(sources.tbsString,{}), {code:'TBS_FIELD_MISSING'});
const receipt = {route:routed.state.nextRoute};
const packed = openBuildodePackage(sources.buildode,{source:carrier.runtime.encoded, receipt, locked:true});
assert.equal(TBSString.decode(packed.read('source')).fields.nextRoute,'confirmed.route');
const returned = packed.read('receipt');
returned.route = 'changed';
assert.equal(packed.read('receipt').route,'confirmed.route');
assert.throws(() => packed.read('other'), {code:'BUILDODE_INCLUDE_MISSING'});
console.log('Six route and delivery capabilities passed existing compiler, routing and package handoffs.');
