import type { Condition, ConditionResult, Exemption, Facts, FactValue, RuleEvaluation, ThresholdLookup, TraceItem, Tri } from './types';

export const triAnd = (xs: Tri[]): Tri => (xs.includes('false') ? 'false' : xs.includes('unknown') ? 'unknown' : 'true');
export const triOr = (xs: Tri[]): Tri => (xs.includes('true') ? 'true' : xs.includes('unknown') ? 'unknown' : 'false');
export const triNot = (x: Tri): Tri => (x === 'true' ? 'false' : x === 'false' ? 'true' : 'unknown');
const tri = (b: boolean): Tri => (b ? 'true' : 'false');
const isUnknown = (v: FactValue) => v === null || v === undefined || v === '';

function compare(op: string, actual: FactValue, expected: unknown): Tri {
  switch (op) {
    case 'eq': return tri(actual === expected);
    case 'ne': return tri(actual !== expected);
    case 'in': return tri((expected as unknown[]).includes(actual));
    case 'not_in': return tri(!(expected as unknown[]).includes(actual));
    case 'gt': return tri(Number(actual) > Number(expected));
    case 'gte': return tri(Number(actual) >= Number(expected));
    case 'lt': return tri(Number(actual) < Number(expected));
    case 'lte': return tri(Number(actual) <= Number(expected));
    case 'contains': return tri(Array.isArray(actual) && actual.includes(expected as string));
    case 'contains_any': return tri(Array.isArray(actual) && (expected as string[]).some((e) => actual.includes(e)));
    default: throw new Error(`Unsupported operator: ${op}`);
  }
}

export function evaluateCondition(c: Condition, facts: Facts, thresholds: ThresholdLookup): ConditionResult {
  if ('all' in c || 'any' in c) {
    const isAll = 'all' in c;
    const parts = (isAll ? c.all : c.any).map((x) => evaluateCondition(x, facts, thresholds));
    const result = (isAll ? triAnd : triOr)(parts.map((p) => p.result));
    // Report only facts that could still change this outcome.
    const relevant = result === 'unknown' ? parts.filter((p) => p.result === 'unknown') : [];
    return { result, trace: parts.flatMap((p) => p.trace), missing: [...new Set(relevant.flatMap((p) => p.missing))] };
  }
  if ('not' in c) {
    const r = evaluateCondition(c.not, facts, thresholds);
    return { ...r, result: triNot(r.result) };
  }
  const actual = facts[c.fact];
  if (c.op === 'known') {
    const result = tri(!isUnknown(actual));
    return { result, trace: [{ fact: c.fact, op: c.op, expected: true, actual, result }], missing: [] };
  }
  const expected = c.threshold ? thresholds(c.threshold) : c.value;
  const item = (result: Tri): TraceItem => ({ fact: c.fact, op: c.op, expected, actual, result, threshold: c.threshold });
  if (isUnknown(actual)) return { result: 'unknown', trace: [item('unknown')], missing: [c.fact] };
  // A threshold with no approved value for this period cannot decide anything.
  if (expected === null || expected === undefined) return { result: 'unknown', trace: [item('unknown')], missing: [`threshold:${c.threshold}`] };
  return { result: compare(c.op, actual, expected), trace: [item(compare(c.op, actual, expected))], missing: [] };
}

export function evaluateRule(condition: Condition, exemptions: Exemption[], facts: Facts, thresholds: ThresholdLookup): RuleEvaluation {
  const main = evaluateCondition(condition, facts, thresholds);
  const ex = exemptions.map((e) => ({ label: e.label, ...evaluateCondition(e.condition, facts, thresholds) }));
  const exempt = triOr(ex.map((e) => e.result));
  const overall = triAnd([main.result, triNot(exempt)]);
  const missing = overall !== 'unknown' ? [] : [...new Set([
    ...main.missing, ...(exempt === 'unknown' ? ex.filter((e) => e.result === 'unknown').flatMap((e) => e.missing) : []),
  ])];
  return {
    applicability: overall === 'true' ? 'applicable' : overall === 'false' ? 'not_applicable' : 'unknown',
    exemptionOpen: main.result === 'true' && exempt === 'unknown',
    triggers: main.trace.filter((t) => t.result === 'true'),
    blockers: main.trace.filter((t) => t.result === 'false'),
    missing,
    exemptionApplied: ex.find((e) => e.result === 'true')?.label ?? null,
  };
}
