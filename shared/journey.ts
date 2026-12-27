// The plan for a business that is not open yet: its steps, its returns and its dates. No screens here, so a server can use it too.
import { activity } from './knowledge/activities';
import { kindOf, PERMITS, type Kind } from './knowledge/kinds';
import { GUIDES, guideKey, guideText } from './knowledge/guides';
import { SIGNUPS } from './knowledge/register';
import { sources } from './knowledge/sources';
import { START, type StartType, type TaxChoice } from './knowledge/start';
import { decide } from './decide';
import { buildFacts, type ProfileRows } from './engine/facts';
import type { DeadlineSpec } from './engine/types';
import { agencyOf, type Agency } from './agency';
import { RATES, REQUIREMENTS, today, type RateRow } from './repository';
import { applyUsual, usual } from './usual';
import type { Obligation, Task } from './view';

const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], nth = (n: number) => `${n}${[11, 12, 13].includes(n) ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
/** Says when a rule falls due in general, for a calendar-year business that has no dates of its own yet. */
export function usualDue(s: DeadlineSpec): string {
  if (s.type === 'by_fact') return `${Object.values(s.options).map(usualDue).map((x, i) => (i ? x[0].toLowerCase() + x.slice(1) : x)).join(', or ')}. The agency tells you which`;
  if (s.type === 'payroll_deposit') return 'Monthly, by the 15th of the next month. Larger payrolls pay within days of payday';
  if (s.type === 'installments') return `4 times a year: ${s.months.map((m) => `${MON[(m - 1) % 12].slice(0, 3)} ${s.day}`).join(', ')}`;
  if (s.type === 'anniversary') return 'Every year, by the end of the month you registered';
  if (s.type === 'event_offset') return s.event === 'formation_date' ? `Within ${s.days} days of registering` : `Within ${s.days} days of each hire`;
  if (s.type !== 'period') return '';
  if (s.frequency === 'monthly') return `Monthly: by the ${s.due.day === 'last' ? 'end' : nth(s.due.day)} of the next month`;
  if (s.frequency === 'quarterly') return 'Every quarter: Apr 30, Jul 31, Oct 31, Jan 31';
  const m = MON[s.due.monthsAfter - 1]; return `Every year: ${m} ${s.due.day === 'last' ? 31 : s.due.day}`;
}
/** What the owner told us at the start. `staff` is a number of people. */
export interface Pick { /** The saved plan these answers belong to. */ id?: string; /** Most paid to one contractor in a year, 0 for none. */ pay?: string; type?: string; kind?: string; staff?: string; many?: string; began?: string; sales?: string; edit?: string; /** What is open on the plan: a heading, a group in it, and one item. */ view?: string; g?: string; s?: string }
export const planHref = (p: Pick) => `/start?${new URLSearchParams(Object.entries(p).filter(([, v]) => v) as [string, string][])}`;
export const known = (n: string) => activity(n);
export const read = (p: Pick) => ({ t: p.type && p.type in START ? (p.type as StartType) : null, k: kindOf(p.kind, known) });

export interface Step { id: string; key: string; title: string; why: string; who?: Agency; other?: string; ready?: string; steps: string[]; cost: string; time?: string; link?: [string, string]; src: (keyof typeof sources)[]; choices?: TaxChoice[]; optional?: string }
export interface Phase { n: number; title: string; color: string; steps: Step[]; empty?: string }
/** One step, whichever list it comes from: a company type, the sign-ups, or the permits. */
export const stageSteps = (t: StartType, id: string): Step[] => START[t].stages.filter((s) => s.id === id).map((s) => ({ id: s.id, key: t, title: s.title, why: s.why, who: s.who, steps: s.points, cost: s.cost, time: s.time, ready: s.ready, link: s.link, src: s.src, choices: s.choices, optional: s.optional && !s.choices ? 'If you need it' : undefined }));
export const signSteps = (t: StartType, id: string, optional?: string): Step[] => SIGNUPS.filter((s) => s.id === id).map((s) => ({ id: s.stage ?? s.id, key: s.stage ? t : 'reg', title: s.name, why: s.why, who: s.k === 'all' ? undefined : s.k, other: s.k === 'all' ? 'Washington State' : undefined, ready: s.ready, steps: s.steps, cost: s.cost, time: s.time, link: s.link, src: s.src, optional }));
export const permitSteps = (id: string): Step[] => { const p = PERMITS[id]; return [{ id: `p-${p.id}`, key: 'reg', title: p.name, why: p.why, other: p.agency, ready: p.ready, steps: p.steps, cost: p.cost, time: p.time, link: p.link, src: p.src, optional: p.optional }]; };
/** Everything beyond the ordinary license that this kind of business may need. */
export function permitsOf(k: Kind): Step[] {
  const codes = activity(k.activity)?.codes ?? [];
  return [...k.permits.filter((p) => !PERMITS[p].optional).flatMap(permitSteps), ...(['Construction', 'Remodeling', 'Painting', 'Handyman Services'].includes(k.activity) ? signSteps('llc', 'contractor') : []), ...(codes.some((c) => 'RWM'.includes(c)) && !['restaurant'].includes(k.key) ? signSteps('llc', 'reseller', 'If you buy goods to resell') : []), ...k.permits.filter((p) => PERMITS[p].optional).flatMap(permitSteps)];
}
/** The whole journey for one kind of business, in the order to do it. */
export function phasesFor(k: Kind, t: StartType, staff: boolean): Phase[] {
  const stage = (id: string) => stageSteps(t, id), sign = (id: string, optional?: string) => signSteps(t, id, optional);
  return [
    { n: 1, title: 'Create your company', color: '#4a7023', steps: ['name', 'agent', 'file', 'rules'].flatMap(stage), empty: 'Nothing to file. You and the business are the same.' },
    { n: 2, title: 'Get your tax numbers and license', color: '#1d4f91', steps: [...sign('ein', t === 'sole' ? 'If you hire or collect sales tax' : undefined), ...stage('scorp'), ...sign('saw'), ...sign('license'), ...sign('mydor')] },
    { n: 3, title: `Permits for ${k.phrase.startsWith('a business: ') ? 'this business' : k.phrase}`, color: '#0b7a75', steps: permitsOf(k), empty: 'We have no extra state permit listed for this business. Your license application tells you if one is needed.' },
    { n: 4, title: 'Before you hire', color: '#6d4aa8', steps: staff ? [...sign('lni'), ...sign('mylni', 'Optional'), ...sign('esd'), ...sign('eams'), ...sign('pfml'), ...sign('dshs'), ...sign('eftps'), ...sign('minor', 'If you hire anyone under 18')] : [], empty: `No employees now. Change your answers above to see what hiring needs.${t === 'corp' ? ' An owner who works for the corporation usually counts as its employee.' : ''}` },
  ];
}
/** The returns to file, from the same rules as the dashboard. */
export function returnsFor(k: Kind, t: StartType, count: number, many: boolean, tax: TaxChoice['key'], began: string, sales: number | null, pay?: number, /** The day to count from. */ on = today()) {
  const staff = count > 0;
  const codes = activity(k.activity)?.codes ?? [], two = t === 'gp' || (t === 'llc' && many && tax === 'std');
  const raw = { business: { entity_type: { llc: 'llc', corp: 'corporation', gp: 'partnership', sole: 'sole_proprietorship' }[t], sub_industry: k.activity, owners_count: two ? 2 : 1, state_of_formation: 'WA', physical_presence_wa: true, has_employees: staff, employees_in_wa: staff, employee_count: count, formation_date: began, wa_gross_receipts: sales, sells_marketplace: k.sells ? k.sells.includes('marketplace') : null, direct_retail_sales: codes.includes('R'), buys_for_resale: null, plans_to_hire_90d: staff, ...(pay === undefined ? {} : { uses_contractors: pay > 0, max_contractor_payment: pay }) }, tax: { s_election_filed: tax === 's', federal_tax_class: tax === 's' ? 's_corp' : tax === 'c' ? 'c_corp' : t === 'sole' ? 'sole_proprietor' : two ? 'partnership' : 'disregarded' }, locations: [], owners: [], activities: ([['R', 'retail'], ['W', 'wholesale'], ['M', 'manufacturing'], ['S', 'services']] as const).filter(([c]) => codes.includes(c)).map(([, a]) => ({ activity_code: a })), registrations: [{ code: 'sos', status: 'yes' }] } as any, profile = applyUsual(raw);
  const every = decide(REQUIREMENTS, RATES, buildFacts(profile), { today: on, trackingStart: on }), found = every.filter((d) => ['required', 'conditional'].includes(d.result) && d.requirement.versions[0].deadlines.length), dates = found.flatMap((d) => d.tasks.map((x) => ({ id: x.key, title: x.title, kinds: x.kinds, period_label: x.label, due_date: x.due, status: 'open', requirement: d.requirement, calculated: x.parts.map((q) => ({ kind: q.kind, adjustment_reason: q.adjustmentReason, extendable: null })) }) as unknown as Task)).sort((a, b) => a.due_date.localeCompare(b.due_date));
  /** The same results the dashboard uses, for answering a question about this plan. */
  const basis = (): Omit<Case, 'steps'> => ({ profile, assumed: usual(raw), v: { today: today(), rates: [...RATES], tasks: dates.map((d) => ({ ...d, calculated: d.calculated ?? [] })), obligations: every.map((d) => ({ id: d.requirement.code, result: d.result, explanation: d.explanation, missing_facts: d.missing, deadline_missing: d.deadlineMissing, requirement: d.requirement, version: d.requirement.versions.find((x) => x.id === d.versionId) ?? null })) as unknown as Case['v']['obligations'] } });
  return { dates, basis, list: found.map((d) => { const v = d.requirement.versions[0]; return { c: d.requirement.code, k: agencyOf(d.requirement.authority.code), name: d.requirement.name, what: v.summary, when: usualDue(v.deadlines[0].spec), steps: v.steps, site: d.requirement.portal }; }).filter((x) => x.when) };
}
/** What an answer is based on: the rules engine's results for one business, saved or still a plan. */
export interface Case { v: { today: string; obligations: Obligation[]; tasks: Task[]; rates: RateRow[] }; profile: ProfileRows; assumed: Record<string, any>; /** Registration steps, for a business that is not open yet. */ steps?: { step: number; group: string; name: string; why: string; how: string[]; cost: string; time?: string; done: boolean; pages: { name: string; url: string }[] }[] }
/** Everything the plan page works out from the answers. */
export function planFor(q: Pick, done: Record<string, string[]>, /** The day to count from, for an example of a whole year. */ on?: string) {
  const { t, k } = read(q); if (!t || !k) return null;
  const count = Number(q.staff ?? 0) || 0, staff = count > 0, began = q.began ?? today(), many = q.many === '1', tax = (done[`${t}-tax`]?.[0] ?? (t === 'corp' ? 'c' : 'std')) as TaxChoice['key'], phases = phasesFor(k, t, staff), r = returnsFor(k, t, count, many, tax, began, q.sales ? Number(q.sales) : null, q.pay === undefined ? undefined : Number(q.pay), on);
  let n = 0; const basis = (): Case => ({ ...r.basis(), steps: phases.flatMap((p) => p.steps.map((x) => ({ step: ++n, group: p.title, name: x.title, why: x.why, how: ((g) => (g ? guideText(GUIDES[g]) : x.steps))(guideKey(x.id, t === 'corp')), cost: x.cost, time: x.time, done: (done[x.key] ?? []).includes(x.id), pages: [...(x.link ? [{ name: x.link[0], url: x.link[1] }] : []), ...x.src.map((y) => ({ name: sources[y].title, url: sources[y].url }))] }))) });
  return { t, k, count, staff, began, many, tax, phases, returns: r.list, dates: r.dates, basis };
}
