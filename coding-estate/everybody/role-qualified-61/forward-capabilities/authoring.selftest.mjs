import assert from 'node:assert/strict';
import { CadingCompiler } from '../../../sovereign-batch-four/direct/toolchain-native.mjs';
import {
  runCadingLabTrial, routeCodingHouse, runStudioTrial, resolveLexiconSequence, canonicalNamesForId, runCodeingPipeline
} from './authoring.mjs';

const engine = `codeingengine Studio {
  frontend parse
  ir lower
  backend emit
}`;
const studio = `codestudio Door {
  project Door
  mount Cading
  trial Check with Cading
}`;
const lab = `cadinglab Door {
  mount Cading as source
  trial Check using source
  promote Check if ding
}`;
const program = 'open = door.open.✓';
const stages = {
  parse: source => CadingCompiler.parse(source),
  lower: ast => CadingCompiler.lower(ast),
  emit: ir => CadingCompiler.emit(ir, 'javascript')
};
const run = source => runStudioTrial(studio, 'Check', source, { Cading: input => runCodeingPipeline(engine, input, stages) });
const successful = runCadingLabTrial(lab, 'Check', { Cading: () => ({ passed: true, execution: run(program) }) });
assert.equal(successful.runtime.promoted, true);
assert.equal(successful.observation.execution.output.output.target, 'javascript');
assert.equal(runCadingLabTrial(lab, 'Check', { Cading: () => ({ passed: false }) }).runtime.promoted, false);
assert.throws(() => runCodeingPipeline(engine, program, { ...stages, emit: undefined }), { code:'ENGINE_STAGE_MISSING' });
const house = `codinghouse Door {
  room source => Cading
  room compile => CodeingEngine
  room proof => CadingLab
  route source -> compile
  route compile -> source
  route compile -> proof
}`;
const lexicon = `lexicon Door {
  term edit = "edit source" route source
  term verify = "verify proof" route proof
}`;
const names = `namebank Door {
  name source id cading
  name alternate id cading
  name proof id lab
  alias check -> proof
}`;
const rooms = resolveLexiconSequence(lexicon, ['edit', 'verify']).map(term => term.route);
assert.deepEqual(routeCodingHouse(house, ...rooms).map(leg => leg.toBody), ['CodeingEngine','CadingLab']);
assert.deepEqual(canonicalNamesForId(names,'cading').map(entry => entry.canonical), ['source','alternate']);
assert.throws(() => routeCodingHouse(house, 'proof','source'), {code:'HOUSE_NO_ROUTE'});
console.log('Six authoring capabilities passed their existing compiler and routing handoffs.');
