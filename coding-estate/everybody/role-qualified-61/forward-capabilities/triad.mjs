import { need } from '../../../sovereign-ten/direct/native-core.mjs';

export function qualifyActionSet(judgemaker, cases, requiredActions, specificationFor) {
  need(Array.isArray(requiredActions) && requiredActions.length > 0 && new Set(requiredActions).size === requiredActions.length,
    'JUDGE_ACTION_SET', 'Required actions must be a nonempty set of distinct action names.');
  const byAction = new Map();
  for (const candidate of cases) {
    need(!byAction.has(candidate.action), 'JUDGE_DUPLICATE_ACTION', `Duplicate action ${candidate.action}.`);
    const specification = specificationFor(candidate.action);
    need(judgemaker.metaJudge(specification).verdict === 'QUALIFIED',
      'JUDGE_SPECIFICATION_INVALID', `Invalid qualification for ${candidate.action}.`);
    byAction.set(candidate.action, judgemaker.judge(candidate, specification));
  }
  const missing = requiredActions.filter(action => !byAction.has(action));
  const unexpected = [...byAction.keys()].filter(action => !requiredActions.includes(action));
  const qualified = missing.length === 0 && unexpected.length === 0
    && [...byAction.values()].every(result => result.verdict === 'QUALIFIED');
  return { qualified, missing, unexpected, results: Object.fromEntries(byAction) };
}

export function compareDisturbancePaths(janglemonitor, initial, invariants, alternatives) {
  const outcomes = Object.entries(alternatives).map(([name, disturbances]) => {
    const result = janglemonitor.monitor(structuredClone(initial), { invariants, disturbances });
    return [name, result];
  });
  return {
    outcomes: Object.fromEntries(outcomes),
    preserved: outcomes.filter(([, result]) => result.identitySurvived).map(([name]) => name),
    broken: outcomes.filter(([, result]) => !result.identitySurvived).map(([name, result]) => ({ name, step: result.breakpoint }))
  };
}

export function routeWithinBudget(jourmaze, graph, bounds) {
  const entries = Object.entries(bounds);
  need(entries.length > 0 && entries.every(([metric, value]) =>
    ['cost', 'loss', 'risk', 'steps'].includes(metric) && Number.isFinite(value) && value >= 0),
  'JOURMAZE_INVALID_BUDGET', 'Route budgets must use finite nonnegative cost, loss, risk or steps.');
  const original = jourmaze.jourmaze(graph);
  const feasible = original.routes.filter(route => entries.every(([metric, value]) => route[metric] <= value));
  return { original, feasible, bestRoute: feasible[0] ?? null, excludedCount: original.routes.length - feasible.length };
}
