import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import { qualifyActionSet, compareDisturbancePaths, routeWithinBudget } from './triad.mjs';

const sourceRoot = process.argv[2];
assert.ok(sourceRoot, 'Pass the recovered CP17 integration directory as the first argument.');
const sources = [
  ['JMJudgeMaker','codegornization-cp12-converged/donors/JM_JudgeMaker.html','f0dbce602b239e84c415350d16675127b27d771842b5cd12819432fee874dde6'],
  ['JMJangleMonitor','codegornization-cp17/donors/JM_JangleMonitor.html','cdb57ae2376e219f253b2f57382d11d4b378b305c408a6468d6757d2a9e88302'],
  ['JMJourMaze','codegornization-cp17/donors/JM_JourMaze.html','56c5ff4f76a222eb32d6b01d955ed0fe45d5389e5c14cba12f8e7618157545db']
];
const originals = [];
for (const [name,file,sha] of sources) {
  const raw = await readFile(resolve(sourceRoot,file));
  assert.equal(createHash('sha256').update(raw).digest('hex'),sha);
  const content = raw.toString('utf8').match(/<script>([\s\S]*?)<\/script>/i);
  assert.ok(content);
  const original = runInNewContext(content[1] + '\n;' + name + ';', {}, {timeout:2000});
  const report = original.selfTests();
  assert.equal(report.passed,5);
  assert.equal(report.total,5);
  originals.push(original);
}
const [judge, monitor, maze] = originals;
const actions = { GUARD:{safe:8,power:12}, RECOVER:{safe:9,power:14}, INTERCEPT:{safe:10,power:17} };
const required = Object.keys(actions).flatMap(action=>['safe','power'].map(mode=>action+'_'+mode));
const specification = action => {
  const [name, mode] = action.split('_');
  return {
    name: action, threshold: 1,
    criteria: [
      {path:'selected', op:'equals', value:name, required:true},
      {path:'spent', op:'equals', value:actions[name][mode], required:true}
    ]
  };
};
let qualified = 0, separated = 0, routed = 0;
for (let index=0; index<32; index+=1) {
  const file = 'run-'+String(index).padStart(2,'0')+'.json';
  const raw = JSON.parse(await readFile(resolve(sourceRoot,'codegornization-cp11/evidence/cp16-32',file),'utf8'));
  assert.equal(raw.runIndex,index);
  assert.equal(raw.failed,0);
  const cases = raw.cases.map(item=>({
    action:item.action+'_'+(item.power?'power':'safe'),
    selected:item.receipt.selected,
    spent:item.receipt.before.energy-item.receipt.after.energy,
    receipt:item.receipt
  }));
  assert.equal(qualifyActionSet(judge,cases,required,specification).qualified,true);
  assert.equal(qualifyActionSet(judge,cases.slice(1),required,specification).qualified,false);
  qualified += cases.length;
  for (const item of cases) {
    const state = { selected:item.selected, remaining:item.receipt.before.energy };
    const invariants = [{path:'selected',mode:'equalsOriginal',hard:true}];
    const results = compareDisturbancePaths(monitor,state,invariants,{
      actual:[{op:'set',path:'remaining',value:item.receipt.after.energy}],
      differentAction:[{op:'set',path:'selected',value:'DIFFERENT'}]
    });
    assert.deepEqual(results.preserved,['actual']);
    assert.deepEqual(results.broken,[{name:'differentAction',step:1}]);
    separated += 1;
    const graph = {start:'native',goal:'custody',preference:'minimum_loss',edges:[
      {from:'native',to:'direct',cost:item.spent+1,loss:0},
      {from:'direct',to:'custody',cost:0,loss:0},
      {from:'native',to:'review',cost:item.spent,loss:1},
      {from:'review',to:'custody',cost:0,loss:0}
    ]};
    const route = routeWithinBudget(maze,graph,{cost:item.spent});
    assert.equal(route.original.bestRoute.nodes[1],'direct');
    assert.equal(route.bestRoute.nodes[1],'review');
    assert.equal(routeWithinBudget(maze,graph,{cost:item.spent-1}).bestRoute,null);
    routed += 1;
  }
}
assert.deepEqual([qualified,separated,routed],[192,192,192]);
console.log(JSON.stringify({qualified,separated,routed,originalChecks:15,nativeReceiptRuns:32},null,2));
