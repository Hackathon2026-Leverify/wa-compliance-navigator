import { activity } from '@shared/knowledge/activities';
import { rowsOf, type Biz } from './business';
import { decide, taskTitle } from './decide';
import { extendedDate, specAdjust } from './engine/deadlines';
import { buildFacts } from './engine/facts';
import { RATES, REQUIREMENTS, today, type Requirement, type RuleVersion } from './repository';
import { applyUsual, usual } from './usual';
export interface Obligation { id: string; result: string; explanation: any; missing_facts: string[]; deadline_missing: string[]; issued_on: string | null; expires_on: string | null; user_status: string; requirement: Requirement; version: RuleVersion | null }
export interface Task { id: string; title: string; kinds: string[]; period_label: string | null; due_date: string; status: string; assignee: string | null; notes: string | null; is_custom: boolean; extension_filed: boolean; original_due_date: string | null; completed_at: string | null; requirement_id: string | null; requirement?: Requirement; calculated: { kind: string; adjustment_reason: string | null; extendable: string | null }[] }
/** Saved answers, with usual settings filled in where the owner has not chosen one. */
export const profileFor = (b: Biz) => applyUsual(rowsOf(b));
export const assumedFor = (b: Biz) => usual(rowsOf(b));
export const ACTIVE = ['required', 'conditional', 'optional'];
const HAVE: Record<string, string> = { license: 'wa.dor.business_license', reseller: 'wa.dor.reseller_permit', sos: 'wa.sos.formation', ein: 'fed.ein', employer: 'wa.dor.employer_accounts' };

/** Everything the screens and the assistant show for one business, worked out from its saved answers. */
export function computeFor(b: Biz) {
  const id = b.id, p = profileFor(b), on = today(), act = activity(b.profile.sub_industry), utility = !!act && act.codes.every((c) => c === 'P');
  // DOR taxes transport under the public utility tax, on the same return, instead of B&O.
  const decisions = decide(REQUIREMENTS, RATES, buildFacts(p), { today: on, trackingStart: b.tracking_start }).filter((d) => !utility || !['wa.dor.bo_tax', 'wa.dor.sbc'].includes(d.requirement.code));
  const already = new Set(p.registrations.filter((r) => r.status === 'yes').map((r) => HAVE[r.code]));
  const obligations: Obligation[] = decisions.map((d) => { const m = b.done[d.requirement.code]; return { id: d.requirement.code, result: d.result, explanation: d.explanation, missing_facts: d.missing, deadline_missing: d.deadlineMissing, issued_on: m?.issued_on ?? null, expires_on: m?.expires_on ?? null, user_status: (m ? m.done : already.has(d.requirement.code)) ? 'done' : 'open', requirement: d.requirement, version: d.requirement.versions.find((v) => v.id === d.versionId) ?? null }; })
    .sort((a, z) => (a.requirement.roadmap_order ?? 999) - (z.requirement.roadmap_order ?? 999) || a.requirement.name.localeCompare(z.requirement.name));
  const tasks: Task[] = [], seen = new Set<string>();
  const add = (key: string, t: Omit<Task, 'id' | 'status' | 'assignee' | 'notes' | 'extension_filed' | 'original_due_date' | 'completed_at'> & Partial<Task>) => { const n = b.tasks[key] ?? {}; seen.add(key); tasks.push({ extension_filed: false, original_due_date: null, ...t, id: key, status: n.status ?? 'open', assignee: n.assignee ?? null, notes: n.notes ?? t.notes ?? null, completed_at: n.completed_at ?? null } as Task); };
  for (const d of decisions) {
    const r = d.requirement, of = (code: string) => d.requirement.versions[0].deadlines.find((x) => x.id === code);
    for (const t of d.tasks) {
      const calc = t.parts.map((x) => ({ kind: x.kind, adjustment_reason: x.adjustmentReason, extendable: of(x.ruleId)?.extension?.form ?? null })), file = t.parts.find((x) => x.kind === 'filing'), rule = file && of(file.ruleId);
      if (b.tasks[t.key]?.extended && file && rule?.extension) {
        const due = extendedDate(file.baseDate, rule.extension.months, specAdjust(rule.spec)), pay = t.parts.find((x) => x.kind === 'payment');
        add(t.key, { title: taskTitle(['filing'], r.name), kinds: ['filing'], period_label: t.label, due_date: due, is_custom: false, requirement_id: r.id, requirement: r, calculated: [{ kind: 'filing', adjustment_reason: `Extended ${rule.extension.months} months with ${rule.extension.form}`, extendable: null }], extension_filed: true, original_due_date: t.due });
        if (pay && !rule.extension.extendsPayment) add(`${t.key}|pay`, { title: taskTitle(['payment'], r.name), kinds: ['payment'], period_label: t.label, due_date: pay.dueDate, is_custom: false, requirement_id: r.id, requirement: r, calculated: [], notes: 'The extension does not move the payment date.' });
      } else add(t.key, { title: t.title, kinds: t.kinds, period_label: t.label, due_date: t.due, is_custom: false, requirement_id: r.id, requirement: r, calculated: calc });
    }
    const x = b.done[r.code]?.expires_on; if (x && d.result !== 'not_applicable') add(`${r.code}|EXP-${x}`, { title: `Renew: ${r.name}`, kinds: ['renewal'], period_label: `Expires ${x}`, due_date: x, is_custom: false, requirement_id: r.id, requirement: r, calculated: [] });
  }
  for (const c of b.custom) add(c.id, { title: c.title, kinds: c.kinds, period_label: c.period_label, due_date: c.due_date, is_custom: true, requirement_id: null, calculated: [] });
  // Finished work stays visible even if a changed answer means it would no longer be generated.
  for (const [k, n] of Object.entries(b.tasks)) if (!seen.has(k) && n.snapshot && n.status === 'completed') { const r = REQUIREMENTS.find((q) => q.code === n.snapshot!.code); add(k, { title: n.snapshot.title, kinds: n.snapshot.kinds, period_label: n.snapshot.period_label, due_date: n.snapshot.due_date, is_custom: false, requirement_id: r?.id ?? null, requirement: r, calculated: [] }); }
  tasks.sort((a, z) => a.due_date.localeCompare(z.due_date) || a.title.localeCompare(z.title));
  return { business: { id, name: b.name, ...p.business }, obligations, tasks, rates: [...RATES], today: on };
}
