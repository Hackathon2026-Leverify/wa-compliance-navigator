/** One list of reminders for a business, used by the screens and by the reminder emails. No screens here, so a server can use it too. */
import type { Biz, Plan } from './business';
import { planFor, planHref, read, type Pick } from './journey';
import { today } from './repository';
import { computeFor, type Task } from './view';
export type Kind = 'return' | 'payment' | 'renewal' | 'registration' | 'other';
export const KIND: Record<Kind, [one: string, many: string]> = { return: ['return', 'returns'], payment: ['tax payment', 'tax payments'], renewal: ['license renewal', 'license renewals'], registration: ['registration step', 'registration steps'], other: ['other task', 'other tasks'] };
export interface Reminder { id: string; title: string; kind: Kind; /** Null for a step that has no date of its own. */ due: string | null; /** Days from today. Below 0 is late. */ days: number | null; href: string }
export const daysTo = (from: string, to: string) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 864e5);
/** Permits, and the yearly renewal of the company or license. */
const RENEW = /annual_report|business_license/, PERMITS = ['setup', 'licenses'];
export const kindOf = (t: Pick2): Kind => (t.kinds.includes('renewal') || RENEW.test(t.requirement?.code ?? '') ? 'renewal' : t.kinds.includes('registration') ? 'registration' : t.kinds.includes('filing') ? 'return' : t.kinds.includes('payment') || t.kinds.includes('deposit') ? 'payment' : 'other');
type Pick2 = { kinds: string[]; requirement?: { code: string } };
const ofTask = (t: Task, on: string, href: string): Reminder => ({ id: t.id, title: t.requirement?.name ?? t.title, kind: kindOf(t), due: t.due_date, days: daysTo(on, t.due_date), href });
/** Everything late, everything due in the next `ahead` days, and registrations that are still open. */
export function remindBiz(b: Biz, ahead = 30): Reminder[] {
  const v = computeFor(b), dated = v.tasks.filter((t) => t.status === 'open' && daysTo(v.today, t.due_date) <= ahead).map((t) => ofTask(t, v.today, t.requirement ? `/b/${b.id}/how?${new URLSearchParams({ req: t.requirement.code, task: t.id })}` : `/b/${b.id}/how?task=${encodeURIComponent(t.id)}`));
  const open = v.obligations.filter((o) => o.result === 'required' && o.user_status !== 'done' && PERMITS.includes(o.requirement.module) && o.requirement.code !== 'wa.sos.annual_report' && !dated.some((d) => d.title === o.requirement.name));
  return [...dated, ...open.map((o): Reminder => ({ id: `reg|${o.id}`, title: o.requirement.name, kind: 'registration', due: null, days: null, href: `/b/${b.id}/how?req=${encodeURIComponent(o.requirement.code)}` }))];
}
/** A business that is not open yet: its first dates, then the registration steps that are left, in order. */
export function remindPlan(p: Plan, ahead = 30): Reminder[] {
  const q: Pick = { ...Object.fromEntries(new URLSearchParams(p.pick)), id: p.id }, { t, k } = read(q), x = t && k ? planFor(q, p.done) : null, on = today(); if (!x) return [];
  const left = x.phases.flatMap((f) => f.steps.filter((s) => !s.optional && !(p.done[s.key] ?? []).includes(s.id)).map((s): Reminder => ({ id: `step|${s.id}`, title: s.title, kind: 'registration', due: null, days: null, href: planHref({ ...q, view: '1', g: String(f.n), s: s.id }) })));
  return [...x.dates.filter((d) => { const n = daysTo(on, d.due_date); return n >= 0 && n <= ahead; }).map((d) => ofTask(d, on, planHref({ ...q, view: '4' }))), ...left];
}
/** “2 returns, 1 tax payment”. */
export const countKinds = (xs: { kind: Kind }[]) => (Object.keys(KIND) as Kind[]).flatMap((k) => { const n = xs.filter((x) => x.kind === k).length; return n ? [`${n} ${KIND[k][n === 1 ? 0 : 1]}`] : []; }).join(', ');
export const inWords = (r: Reminder) => (r.days === null ? 'Not done yet' : r.days < 0 ? `${-r.days} ${r.days === -1 ? 'day' : 'days'} late` : r.days === 0 ? 'Due today' : r.days === 1 ? 'Due tomorrow' : `Due in ${r.days} days`);
