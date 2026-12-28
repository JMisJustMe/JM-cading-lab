import { parseTheoC, compileTheoC } from '../native/theoc.mjs';
import { parseMarkLevel, executeMarkLevelSource } from '../native/mark-level-syntax.mjs';
import { Buildode, MarkCode, RouteCode, TBSString } from '../native/formula-route-recovery-six.mjs';
import { getPath, need } from '../../../sovereign-ten/direct/native-core.mjs';

export function compileTheoCTargets(source, specification, targets) {
  const contract = parseTheoC(source);
  const requested = targets ?? contract.targets;
  need(Array.isArray(requested) && requested.length > 0 && new Set(requested).size === requested.length
    && requested.every(target => contract.targets.includes(target)),
  'THEOC_TARGET_SET', 'Requested targets must be unique and authorised by the contract.');
  return requested.map(target => compileTheoC(source, specification, target));
}

export function executeMarkLevelSequence(source, programNames, initialState = {}) {
  const module = parseMarkLevel(source);
  need(Array.isArray(programNames) && programNames.length > 0
    && programNames.every(name => module.programs.some(program => program.name === name)),
  'MLS_SEQUENCE_PROGRAM', 'Each sequence member must be a declared program.');
  const stages = [];
  let state = structuredClone(initialState);
  for (const name of programNames) {
    const stage = executeMarkLevelSource(source, name, state);
    stages.push(stage);
    state = stage.runtime.state;
  }
  return { state, stages };
}

export function executeMarkCodeForRoute(source, programName, expectedRoute) {
  const program = MarkCode.parse(source);
  need(program.programs.some(item => item.name === programName), 'MC_UNKNOWN_PROGRAM', programName);
  const result = MarkCode.execute(source, programName);
  need(result.runtime.finalRoute === expectedRoute, 'MC_ROUTE_MISMATCH', 'Mark-Code emitted a different route.');
  return result;
}

export function executeRouteCodeSequence(sources, initialState = {}) {
  need(Array.isArray(sources) && sources.length > 0, 'RCODE_EMPTY_SEQUENCE', 'A route sequence must contain a source.');
  const stages = [];
  let state = structuredClone(initialState);
  for (const source of sources) {
    const { ended, ...input } = state;
    const stage = RouteCode.execute(source, input);
    stages.push(stage);
    state = stage.runtime.state;
    if (stage.runtime.recoveryUsed) break;
  }
  return { state, stages };
}

export function encodeCompleteTBS(source, state) {
  const program = TBSString.parse(source);
  for (const field of program.fields) {
    need(getPath(state, field.path) !== undefined, 'TBS_FIELD_MISSING', `Missing field ${field.name} at ${field.path}.`);
  }
  return TBSString.execute(source, state);
}

export function openBuildodePackage(source, inputs) {
  const built = Buildode.execute(source, inputs);
  const { manifest } = built.runtime;
  return {
    built,
    read(name) {
      need(manifest.includes.includes(name) && Object.hasOwn(manifest.contents, name),
        'BUILDODE_INCLUDE_MISSING', `Package does not include ${name}.`);
      return structuredClone(manifest.contents[name]);
    }
  };
}
