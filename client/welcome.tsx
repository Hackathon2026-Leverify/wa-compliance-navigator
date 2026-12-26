// The first page for someone new: what the app is for, shown with real steps, costs and dates.
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Check, ChevronRight, CircleDollarSign, Clock } from 'lucide-react';
import { FILING } from '@shared/knowledge/filing';
import { KINDS } from '@shared/knowledge/kinds';
import { START, type StartType } from '@shared/knowledge/start';
import { planFor, type Pick } from '@shared/journey';
import { today } from '@shared/repository';
import { fmtDate } from './components/ui';
import { AGENCY, agencyOf, AgencyTag } from './graphics';
import { Shop } from './shop';

const TYPES: [StartType, string][] = [['llc', 'an LLC'], ['corp', 'a corporation'], ['sole', 'a sole proprietor'], ['gp', 'a partnership']];
/** The steps people ask about first. The permits of the chosen business are added to them. */
const MAIN = ['file', 'ein', 'license'];
const Word = ({ label, value, on, xs }: { label: string; value: string; on: (v: string) => void; xs: [string, string][] }) => <select aria-label={label} value={value} onChange={(e) => on(e.target.value)} className="welcome-word">{xs.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>;
const Wide = ({ children, className = '' }: { children: ReactNode; className?: string }) => <div className={`mx-auto max-w-6xl px-4 sm:px-8 ${className}`}>{children}</div>;

/** A new business: choose one and see its main steps, whose they are, the cost and the time. */
function NewPart({ kind, type, setKind, setType }: { kind: string; type: StartType; setKind: (k: string) => void; setType: (t: StartType) => void }) {
  const plan = useMemo(() => planFor({ type, kind, staff: '0', pay: '0', many: type === 'gp' ? '1' : '', began: today() } as Pick, {})!, [kind, type]), all = plan.phases.flatMap((p) => p.steps), permits = plan.phases.find((p) => p.n === 3)?.steps ?? [], rows = [...MAIN.map((id) => all.find((s) => s.id === id)), ...permits.slice(0, 2)].filter((s) => !!s);
  return <section aria-labelledby="w-new" className="bg-white py-12 sm:py-16"><Wide>
    <h2 id="w-new" className="welcome-h2">Starting a business?</h2><p className="mt-2 text-lg">You get a plan with every step in order: who to register with, what it costs and how long it takes. Try it:</p>
    <p className="welcome-ask mt-7">I want to open <Word label="Kind of business" value={kind} on={setKind} xs={KINDS.map((k) => [k.key, k.phrase])} /> as <Word label="Company type" value={type} on={(v) => setType(v as StartType)} xs={TYPES} /></p>
    <div className="mt-7 overflow-hidden rounded-2xl border border-[var(--edge)]"><p aria-live="polite" className="flex flex-wrap gap-x-8 gap-y-1 bg-teal px-5 py-4 text-white sm:px-7"><span><strong className="text-xl">{all.length}</strong> steps in your plan</span><span>State fees: <strong className="text-xl">{START[type].fees}</strong></span></p>
      <ol className="divide-y divide-line">{rows.map((s) => <li key={s.id} className="grid gap-x-6 gap-y-2 px-5 py-4 sm:px-7 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,1.15fr)] md:items-center"><span><span className="serif block text-lg leading-snug">{s.title}</span><span className="mt-1 block">{s.who ? <AgencyTag k={s.who} /> : <span className="text-sm">{s.other}</span>}</span></span>
        <span className="flex gap-2.5 leading-snug"><CircleDollarSign size={20} aria-hidden className="mt-0.5 shrink-0 text-teal" /><span><span className="sr-only">Cost: </span>{s.cost}</span></span><span className="flex gap-2.5 leading-snug"><Clock size={20} aria-hidden className="mt-0.5 shrink-0 text-teal" /><span><span className="sr-only">Time: </span>{s.time ?? 'The agency does not give a time'}</span></span></li>)}</ol>
      {all.length > rows.length && <p className="bg-teal-wash px-5 py-3.5 sm:px-7">Your plan has {all.length - rows.length} more, each with instructions and a link to the official website.</p>}</div></Wide></section>;
}

/** A business that is open: its next dates, and how to file the chosen one. */
function OldPart({ kind }: { kind: string }) {
  const [on, setOn] = useState(''), guide = useRef<HTMLDivElement>(null), k = KINDS.find((x) => x.key === kind)!;
  const dates = useMemo(() => { const seen = new Set<string>(); return planFor({ type: 'llc', kind, staff: '3', pay: '0', began: today(), sales: '200000' } as Pick, {})!.dates.filter((d) => { const c = d.requirement!.code; return !!FILING[c] && !seen.has(c) && !!seen.add(c); }).slice(0, 5); }, [kind]), now = dates.find((d) => d.requirement!.code === on) ?? dates[0]; if (!now) return null;
  const steps = FILING[now.requirement!.code].steps;
  return <section aria-labelledby="w-old" className="bg-[#e4eaf7] py-12 sm:py-16"><Wide>
    <h2 id="w-old" className="welcome-h2">Already have a business?</h2><p className="mt-2 text-lg">You get a deadline planner: what is due, which agency wants it, and how to file it step by step.</p>
    <p className="mt-6 font-semibold">Example: {k.phrase} with 3 employees</p>
    <div className="mt-3 grid items-start gap-5 md:grid-cols-2"><ul className="space-y-3">{dates.map((d) => { const it = d === now, a = agencyOf(d.requirement!.authority.code); return <li key={d.id}><button type="button" aria-pressed={it} onClick={() => { setOn(d.requirement!.code); setTimeout(() => guide.current?.scrollIntoView({ block: 'nearest' }), 40); }} className={`flex w-full cursor-pointer items-center gap-4 rounded-xl px-4 py-3 text-left ${it ? 'split-on' : 'tab-off'}`}><span className="w-14 shrink-0 overflow-hidden rounded-lg bg-white text-center leading-tight"><span className="block bg-[#ffc53d] py-0.5 text-xs font-semibold !text-navy">{fmtDate(d.due_date, { month: 'short' })}</span><span className="block py-1 text-xl font-semibold !text-navy">{Number(d.due_date.slice(8))}</span></span><span className="min-w-0 flex-1"><span className="serif block text-lg leading-snug">{d.requirement!.name}</span><span className="block text-sm">{AGENCY[a].name}</span></span><ChevronRight size={20} aria-hidden className="shrink-0" /></button></li>; })}</ul>
      <div ref={guide} aria-live="polite" className="scroll-my-4 rounded-2xl bg-white px-5 py-5 sm:px-7 sm:py-6"><h3 className="!text-[1.35rem] leading-tight">{now.requirement!.name}</h3><p className="mt-1">Due {fmtDate(now.due_date)}</p><ol className="mt-5 space-y-4">{steps.slice(0, 3).map((s, i) => <li key={s.do} className="flex gap-4"><span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-teal font-semibold text-white">{i + 1}</span><span><strong className="block leading-snug">{s.do}</strong>{s.how}</span></li>)}</ol>{steps.length > 3 && <p className="mt-5 border-t border-line pt-4">{steps.length - 3} more steps inside.</p>}</div></div></Wide></section>;
}

/** The whole page. The two choices at the end are the ones the app always had. */
export function Welcome({ signUp, choices }: { /** Opens the sign-up window. Without accounts the button leads to the choices. */ signUp?: () => void; choices: ReactNode }) {
  const [kind, setKind] = useState('ecommerce'), [type, setType] = useState<StartType>('llc'), to = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  return <div className="flex-1">
    <section className="welcome-hero"><Wide className="grid items-end gap-x-10 gap-y-8 pt-10 sm:pt-14 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)]"><div className="lg:pb-20"><h1 className="welcome-h1"><span className="block">Open your Washington business.</span> <span className="block">Keep it on time.</span></h1><p className="mt-5 max-w-[34rem] text-lg sm:text-xl">Tax Compass shows you what to register, what to pay and when to file, with the IRS and Washington State.</p>
      <div className="mt-8 flex flex-wrap gap-3"><button type="button" className="btn !min-h-13 !px-7 !text-lg" onClick={() => (signUp ? signUp() : to('w-pick'))}>{signUp ? 'Sign up free' : 'Get started'}</button><button type="button" className="btn-2 !min-h-13 !px-6 !text-lg" onClick={() => to('w-new')}>See an example</button></div></div>
      <div aria-hidden className="welcome-shop"><Shop open={false} /><div className="welcome-open"><Shop open /></div></div></Wide></section>
    <NewPart kind={kind} type={type} setKind={setKind} setType={setType} />
    <OldPart kind={kind} />
    <section aria-labelledby="w-how" className="bg-white py-12 sm:py-16"><Wide><h2 id="w-how" className="welcome-h2">How it works</h2><ol className="mt-7 grid gap-x-10 gap-y-6 md:grid-cols-3">{[['Answer a few questions', 'Your kind of business, company type, employees and sales.'], ['See your plan', 'The steps, costs and dates that fit your answers.'], ['Tick things off', 'Your progress is saved, and you see what comes next.']].map(([a, b], i) => <li key={a} className="border-t-4 border-[#ffc53d] pt-4"><strong className="serif block text-xl leading-snug">{i + 1}. {a}</strong><span className="mt-1 block text-lg">{b}</span></li>)}</ol>
      <p className="mt-9 flex items-start gap-3 text-lg"><Check size={24} aria-hidden className="mt-0.5 shrink-0 text-teal" />The rules come from the official IRS and Washington State websites, and the steps link to them.</p></Wide></section>
    <section id="w-pick" aria-labelledby="w-pick-h" className="scroll-mt-2 bg-paper pb-16 pt-12 sm:pt-16"><Wide><h2 id="w-pick-h" className="welcome-h2 mb-7 text-center">Which one are you?</h2>{choices}</Wide></section></div>;
}
