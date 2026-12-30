import { useMemo, useState, type ReactNode } from 'react';
import { Building2, CalendarDays, ChevronDown, ChevronRight, FileText, HandCoins, Landmark, RefreshCw, Users, type LucideIcon } from 'lucide-react';
import { fmtDate } from './components/ui';
import { frequencyOf } from '@shared/engine/deadlines';
import { buildFacts } from '@shared/engine/facts';
import { AGENCY, agencyOf, AgencyTag } from './graphics';
import { chosen, DueSplit, useRoom } from './split';
import { ACTIVE, compute, profileOf, type Obligation } from './view';

/** What this business is, in words, from the owner's own answers. */
export function structureOf(id: string) {
  const p = profileOf(id), b = p.business as any, tax = p.tax?.federal_tax_class, corp = b.entity_type === 'corporation';
  const name = b.entity_type === 'sole_proprietorship' ? 'Sole proprietor' : b.entity_type === 'partnership' ? 'Partnership' : corp ? (tax === 's_corp' ? 'S corporation' : tax === 'c_corp' ? 'C corporation' : 'Corporation') : b.entity_type === 'llc' ? 'LLC' : 'Business';
  const how = tax === 's_corp' ? 'The company files its own return. The profit goes on the owners’ returns.' : tax === 'c_corp' ? 'The company files its own return and pays its own income tax.' : tax === 'partnership' ? 'The business files a return. Each partner pays tax on a share of the profit.' : tax === 'disregarded' || b.entity_type === 'sole_proprietorship' ? 'The profit goes on the owner’s own tax return.' : 'Tell us how the business is taxed to see its income tax return.';
  const taxed = b.entity_type === 'llc' ? ({ s_corp: 'taxed as an S corporation', c_corp: 'taxed as a C corporation', partnership: 'with two or more owners', disregarded: 'with one owner' } as Record<string, string>)[tax ?? ''] : undefined;
  return { name: [name, taxed].filter(Boolean).join(' '), how, staff: b.has_employees as boolean | null, count: b.employee_count as number | null };
}
const OFTEN: Record<string, string> = { payday: 'After each payday', monthly: 'Every month', quarterly: 'Every quarter', annual: 'Every year' };
/** Rules without a date of their own, and when they matter. Everything not listed here is an ongoing rule. */
const WITH: Record<string, string> = { 'wa.dor.bo_tax': 'Paid with the Washington business tax return', 'wa.dor.sales_tax': 'Paid with the Washington business tax return', 'wa.dor.use_tax': 'Paid with the Washington business tax return', 'wa.dor.marketplace_reporting': 'Goes on the Washington business tax return', 'wa.dor.sbc': 'Claimed on the Washington business tax return', 'fed.se_tax': 'Filed with your Form 1040', 'wa.pfml.employer_share': 'Paid with the Paid Leave report', 'wa.cares.withholding': 'Taken from each paycheck', 'fed.w4': 'On the first day of each new employee', 'fed.payroll_records': 'Always. Keep them for 4 years', 'wa.lni.wages': 'Every payday' };
/** Registrations belong to Start a business, so they are left out here. */
const SIGN_UP = ['fed.ein', 'fed.2553', 'wa.dor.trade_name', 'wa.sos.foreign', 'wa.dor.reseller_permit', 'wa.dor.business_license', 'wa.dor.employer_accounts', 'wa.sos.formation', 'fed.boi'];
const INCOME = ['fed.1040', 'fed.1040es', 'fed.se_tax', 'fed.1065', 'fed.1120s', 'fed.1120', 'fed.1120es'], COMPANY = ['wa.sos.annual_report', 'wa.sos.initial_report'], CONTRACT = ['fed.1099nec'];
const HIRE = ['wa.dshs.new_hire', 'fed.i9'];
const STAFF = [...HIRE, 'wa.esd.ui_report', 'wa.pfml.report', 'wa.lni.workers_comp'];
interface Duty { o: Obligation; when: string; next?: string; late: boolean; ask: boolean }
/** Every compliance duty that applies, sorted by why it applies. */
export function dutiesOf(id: string) {
  const v = compute(id), facts = buildFacts(profileOf(id)), s = structureOf(id);
  const on = v.obligations.filter((o) => ACTIVE.includes(o.result) && !SIGN_UP.includes(o.requirement.code) && (COMPANY.includes(o.requirement.code) || !['setup', 'licenses'].includes(o.requirement.module)));
  const duty = (o: Obligation): Duty => { const c = o.requirement.code, t = v.tasks.find((x) => x.requirement?.code === c && x.status === 'open'), spec = o.version?.deadlines[0]?.spec, ask = o.deadline_missing.some((f) => !['last_hire_date', 'business_start'].includes(f)); return { o, ask, next: t?.due_date, late: !!t && t.due_date < v.today, when: HIRE.includes(c) ? (c === 'fed.i9' ? 'Within 3 business days of each hire' : 'Within 20 days of each hire') : spec ? OFTEN[frequencyOf(spec, facts)] ?? (ask ? 'Depends on your schedule' : 'One time') : WITH[c] ?? 'Always' }; };
  const of = (q: (o: Obligation) => boolean) => on.filter(q).map(duty).sort((a, b) => Number(!a.o.version?.deadlines.length) - Number(!b.o.version?.deadlines.length) || (a.next ?? '9').localeCompare(b.next ?? '9')), code = (o: Obligation) => o.requirement.code, staff = (o: Obligation) => STAFF.includes(code(o)) || o.requirement.module === 'payroll' && !CONTRACT.includes(code(o)), state = (o: Obligation) => code(o).startsWith('wa.dor.');
  const known = (o: Obligation) => INCOME.includes(code(o)) || COMPANY.includes(code(o)) || CONTRACT.includes(code(o)) || staff(o) || state(o);
  const groups: { key: string; title: string; why: string; icon: LucideIcon; xs: Duty[] }[] = [
    { key: 'income', title: `Income tax: ${s.name}`, why: s.how, icon: Landmark, xs: of((o) => INCOME.includes(code(o))) },
    { key: 'state', title: 'Washington business taxes', why: 'Because you do business in Washington.', icon: FileText, xs: of((o) => state(o) && !staff(o)) },
    { key: 'staff', title: 'Employees and payroll', why: s.count ? `Because you have ${s.count} ${s.count === 1 ? 'employee' : 'employees'}.` : 'Because you have employees.', icon: Users, xs: of(staff) },
    { key: 'contract', title: 'Contractors', why: 'Because you pay people who are not employees.', icon: HandCoins, xs: of((o) => CONTRACT.includes(code(o))) },
    { key: 'company', title: 'Keep your company active', why: 'Because your company is registered with the Secretary of State.', icon: Building2, xs: of((o) => COMPANY.includes(code(o))) },
    { key: 'other', title: 'Other rules', why: 'Because of your other answers.', icon: RefreshCw, xs: of((o) => !known(o)) },
  ];
  const maybe = v.obligations.filter((o) => o.result === 'insufficient_info' && !SIGN_UP.includes(code(o)) && !['setup', 'licenses'].includes(o.requirement.module));
  return { s, groups: groups.filter((g) => g.xs.length), maybe, today: v.today };
}
/** Headings the reader has opened, kept while the page is open. */
const opened = new Set<string>();
/** The business in one line, with a way to change it. */
export function About({ id }: { id: string }) { const s = structureOf(id); return <p className="mt-1"><strong>{s.name}</strong>{s.staff ? `, ${s.count ? `${s.count} ` : ''}${s.count === 1 ? 'employee' : 'employees'}` : s.staff === false ? ', no employees' : ''}. <a href={`/b/${id}/profile`} className="font-semibold">Change</a></p>; }
/** One tab of the planner: what this business must do, when, and how. */
export function Duties({ id, guide, action, note, onPick }: { id: string; /** How to do one, shown beside the list when there is room. */ guide: (code: string) => ReactNode; /** In the top right corner of that guide. */ action?: (code: string) => ReactNode; /** A small line under each name, such as how many are done this year. */ note?: (code: string) => string | undefined; onPick?: () => void }) {
  const room = useRoom(), [, redraw] = useState(0), kept = `${id}|duties`;
  const { groups, maybe } = dutiesOf(id), to = (c: string) => `/b/${id}/how?req=${encodeURIComponent(c)}`, all = useMemo(() => groups.reduce((n, g) => n + g.xs.length, 0), [groups]);
  // The first one counts as chosen, so it stays open when its next date moves it down the list.
  const first = groups.find((g) => g.xs.length)?.xs[0].o.requirement.code; if (room && first && !groups.some((g) => g.xs.some((x) => x.o.requirement.code === chosen.get(kept)))) chosen.set(kept, first);
  return <section aria-label="Your compliances"><div className="mb-1 flex flex-wrap items-baseline justify-between gap-2"><h2>Your compliances</h2><span className="text-sm">{all} for your business</span></div>
    <p className="mb-3 text-sm">Everything your business must do, also what has no date of its own.</p>
    {room ? <DueSplit name="Compliances" now={chosen.get(kept)} action={action && ((d) => action(d.id))} pick={(c) => { onPick?.(); chosen.set(kept, c); redraw((n) => n + 1); }} guide={(d) => guide(d.id)} heads={groups.map((g) => { const late = g.xs.filter((x) => x.late).length, next = g.xs.map((x) => x.next).filter(Boolean).sort()[0]; return { key: g.key, title: g.title, side: `${g.xs.length} ${g.xs.length === 1 ? 'item' : 'items'}${late ? `. ${late} late` : next ? `. Next: ${fmtDate(next)}` : ''}`, I: g.icon, rows: g.xs.map((x) => ({ id: x.o.requirement.code, date: x.next, name: x.o.requirement.name, note: note?.(x.o.requirement.code), sub: x.ask ? 'Add your schedule to see dates' : x.late ? 'Late' : x.when, late: x.late })) }; })} />
      : groups.map((g) => { const key = `${id}|${g.key}`, late = g.xs.filter((x) => x.late).length, next = g.xs.map((x) => x.next).filter(Boolean).sort()[0], I = g.icon;
      return <details key={key} data-duty={g.key} open={opened.has(key)} onToggle={(e) => { opened[e.currentTarget.open ? 'add' : 'delete'](key); }} className="group/g mb-3 overflow-hidden rounded-xl border-2 border-teal bg-white"><summary className="flex min-h-18 items-center gap-3.5 px-4 py-3 hover:bg-[#eef2fa] group-open/g:bg-[var(--pick)]"><span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-teal text-white"><I size={22} /></span><span className="min-w-0 flex-1"><h3 className="!text-xl !font-semibold leading-tight">{g.title}</h3><span className="block text-sm">{g.why}</span><span className="block text-sm font-semibold">{g.xs.length} {g.xs.length === 1 ? 'item' : 'items'}{next && !late ? `. Next: ${fmtDate(next)}` : ''}{late > 0 && <span className="text-red">. {late} late</span>}</span></span><ChevronDown size={24} aria-hidden className="shrink-0 group-open/g:rotate-180" /></summary>
        <ul className="space-y-3 border-t-2 border-teal p-3 sm:p-4">{g.xs.map((x) => { const r = x.o.requirement; return <li key={r.code}><a href={to(r.code)} className="flex items-center gap-3 rounded-xl border-2 border-teal bg-white px-4 py-3 text-ink no-underline hover:bg-[#eef2fa] hover:no-underline"><span className="min-w-0 flex-1"><span className="serif block text-lg font-semibold leading-tight">{r.name}</span><span className="block">{x.o.version?.summary}</span><span className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">{agencyOf(r.authority.code) in AGENCY && <AgencyTag k={agencyOf(r.authority.code)} />}<span className="inline-flex items-center gap-1.5"><CalendarDays size={16} aria-hidden className="shrink-0 text-teal" />{x.when}</span>{x.ask ? <strong>Add your schedule to see dates</strong> : x.next && <strong className={x.late ? 'text-red' : ''}>{x.late ? 'Late' : 'Next'}: {fmtDate(x.next)}</strong>}{x.o.result === 'optional' && <span>Optional</span>}</span></span><ChevronRight size={20} aria-hidden className="shrink-0" /></a></li>; })}</ul></details>; })}
    {room && <div className="h-4" />}{maybe.length > 0 && <p className="text-sm">May also apply. Click to check: {maybe.map((o, i) => <span key={o.id}>{i > 0 && ', '}<a href={to(o.requirement.code)}>{o.requirement.name}</a></span>)}.</p>}</section>;
}
