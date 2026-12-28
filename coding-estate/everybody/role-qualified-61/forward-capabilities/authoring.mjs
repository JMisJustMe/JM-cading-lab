import {
  CadingLab, CodingBodyHouse, FingerOneCodeStudio, Lexicon, NameBank, CodeingEngine
} from '../native/authoring-nine.mjs';
import { need } from '../../../sovereign-ten/direct/native-core.mjs';

export function runCadingLabTrial(source, trialName, runners) {
  const proposal = CadingLab.execute(source, trialName, false);
  const { body } = proposal.runtime;
  need(Object.hasOwn(runners, body) && typeof runners[body] === 'function',
    'CADINGLAB_RUNNER_REQUIRED', `No mounted runner for ${body}.`);
  const observation = runners[body](proposal.runtime);
  need(typeof observation?.passed === 'boolean', 'CADINGLAB_RESULT_REQUIRED', 'A trial runner must report its result.');
  return { ...CadingLab.execute(source, trialName, observation.passed), observation };
}

export function routeCodingHouse(source, from, to) {
  const ast = CodingBodyHouse.parse(source);
  need(Object.hasOwn(ast.rooms, from) && Object.hasOwn(ast.rooms, to), 'HOUSE_ROUTE_ROOM', 'Route rooms must be declared.');
  const paths = [[from]];
  const visited = new Set([from]);
  for (let index = 0; index < paths.length; index += 1) {
    const path = paths[index];
    const last = path.at(-1);
    if (last === to) return path.slice(1).map((room, offset) => CodingBodyHouse.execute(source, path[offset], room).runtime);
    for (const edge of ast.routes.filter(item => item.from === last)) {
      if (visited.has(edge.to)) continue;
      visited.add(edge.to);
      paths.push([...path, edge.to]);
    }
  }
  need(false, 'HOUSE_NO_ROUTE', `No declared room path from ${from} to ${to}.`);
}

export function runStudioTrial(source, trialName, input, mountedBodies) {
  const trial = FingerOneCodeStudio.execute(source, trialName);
  const { body } = trial.runtime;
  need(Object.hasOwn(mountedBodies, body) && typeof mountedBodies[body] === 'function',
    'STUDIO_MOUNT_MISSING', `No executable mount for ${body}.`);
  return { ...trial, output: mountedBodies[body](input) };
}

export function resolveLexiconSequence(source, terms) {
  need(Array.isArray(terms) && terms.length > 0, 'LEXICON_SEQUENCE_REQUIRED', 'Declare a nonempty array of terms.');
  return terms.map(term => Lexicon.execute(source, term).runtime);
}

export function canonicalNamesForId(source, id) {
  const ast = NameBank.parse(source);
  const names = Object.entries(ast.names).filter(([, value]) => value === id);
  need(names.length > 0, 'NAME_ID_UNKNOWN', `Unknown identity ${id}.`);
  return names.map(([name]) => NameBank.execute(source, name).runtime);
}

export function runCodeingPipeline(source, input, stages) {
  const plan = CodeingEngine.execute(source, input);
  const { frontend, ir, backend } = plan.ast;
  const names = [frontend, ir, backend];
  for (const name of names) {
    need(Object.hasOwn(stages, name) && typeof stages[name] === 'function',
      'ENGINE_STAGE_MISSING', `No stage implementation for ${name}.`);
  }
  const parsed = stages[frontend](input);
  const lowered = stages[ir](parsed);
  const output = stages[backend](lowered);
  return { plan, parsed, lowered, output };
}
