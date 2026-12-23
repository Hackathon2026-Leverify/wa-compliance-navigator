import { evaluateRule } from '@shared/engine/evaluate';
import { calculateDeadlines } from '@shared/engine/deadlines';
import { addDays } from '@shared/engine/holidays';
import type { Facts, Occurrence } from '@shared/engine/types';
import { thresholdLookup, versionOn, type RateRow, type Requirement } from './repository';

export type ObligationResult = 'required' | 'conditional' | 'optional' | 'not_applicable' | 'insufficient_info' | 'unverified_topic';
export interface Decision { requirement: Requirement; versionId: string; result: ObligationResult; explanation: Record<string, unknown>; missing: string[]; deadlineMissing: string[]; tasks: PlannedTask[] }
export interface PlannedTask { key: string; title: string; kinds: string[]; label: string; periodKey: string; start: string | null; end: string | null; due: string; parts: (Occurrence & { ruleId: string })[] }

const VERB: Record<string, string> = { filing: 'File', payment: 'Pay', deposit: 'Deposit', registration: 'Complete', renewal: 'Renew' };
const verbs = (ks: string[]) => { const v = ks.map((k) => VERB[k]); return v.length > 1 ? `${v[0]} and ${v[1].toLowerCase()}` : v[0]; };

/** "File and pay: Combined excise tax return", without repeating the verb already in the requirement's name. */
export function taskTitle(kinds: string[], name: string) {
  if (/^(Report|Give|Verify|Elect|Collect|Withhold|Get|Form) /.test(name) && kinds.length === 1) return name;
  const rest = name.replace(/^(File|Deposit|Pay)( the| your)? /, '');
  return `${verbs(kinds)}: ${rest[0].toUpperCase()}${rest.slice(1)}`;
}

/** Pure decision step: same profile, rules and date always give the same answer. */
export function decide(reqs: Requirement[], rates: RateRow[], facts: Facts, opts: { today: string; trackingStart: string; horizonDays?: number }): Decision[] {
  const out: Decision[] = [], to = addDays(opts.today, opts.horizonDays ?? 400);
  for (const r of reqs) {
    const current = versionOn(r, opts.today);
    if (!current) {
      const topic = r.versions.find((v) => v.status === 'pending_review' && v.condition && v.evidence.length === 0);
      if (topic && evaluateRule(topic.condition!, topic.exemptions, facts, thresholdLookup(rates, opts.today)).applicability === 'applicable')
        out.push({ requirement: r, versionId: topic.id, result: 'unverified_topic', explanation: {}, missing: [], deadlineMissing: [], tasks: [] });
      continue;
    }
    if (!current.condition) continue;
    const e = evaluateRule(current.condition, current.exemptions, facts, thresholdLookup(rates, opts.today));
    const result: ObligationResult = e.applicability === 'applicable' ? current.level : e.applicability === 'not_applicable' ? 'not_applicable' : e.exemptionOpen ? 'conditional' : 'insufficient_info';
    const missing = new Set<string>(), found: (Occurrence & { ruleId: string })[] = [];
    if (['required', 'conditional', 'optional'].includes(result)) {
      // Each filing period uses the rule version in force when that period ended.
      for (const v of r.versions.filter((x) => ['published', 'superseded'].includes(x.status))) for (const d of v.deadlines) {
        const periodic = !['event_offset', 'tax_year_start_offset'].includes(d.spec.type);
        if (periodic && facts.lifecycle_status === 'planning') { if (v === current) missing.add('business_start'); continue; }
        const res = calculateDeadlines(d, facts, opts.trackingStart, to);
        if (res.status === 'needs_info') { if (v === current) res.missing.forEach((m) => missing.add(m)); continue; }
        for (const o of res.occurrences) {
          const on = o.periodEnd ?? o.dueDate;
          if (on < v.effective_from && v !== r.versions.filter((x) => ['published', 'superseded'].includes(x.status)).at(-1)) continue;
          if (v.effective_to && on > v.effective_to) continue;
          if (o.periodEnd && facts.formation_date && o.periodEnd < String(facts.formation_date)) continue; // before the business existed
          found.push({ ...o, ruleId: d.id });
        }
      }
    }
    const groups = new Map<string, (Occurrence & { ruleId: string })[]>();
    for (const o of found) { const k = `${o.periodKey}|${o.dueDate}`; groups.set(k, [...(groups.get(k) ?? []), o]); }
    const tasks = [...groups.values()].map((parts): PlannedTask => {
      const kinds = [...new Set(parts.map((p) => p.kind))], p = parts[0];
      return { key: `${r.code}|${p.periodKey}|${kinds.join('+')}`, title: taskTitle(kinds, r.name), kinds, label: p.periodLabel, periodKey: p.periodKey, start: p.periodStart, end: p.periodEnd, due: p.dueDate, parts };
    });
    out.push({ requirement: r, versionId: current.id, result, explanation: { triggers: e.triggers, blockers: e.blockers, exemption: e.exemptionApplied, exemptionOpen: e.exemptionOpen }, missing: e.missing, deadlineMissing: [...missing], tasks });
  }
  return out;
}

