// The first page for someone new: what the app is for, shown with the real stages and dates of an example.
import { useMemo, useState, type ReactNode } from 'react';
import { Building2, CalendarCheck, Check, CircleDollarSign, ClipboardList, DoorOpen, FileText, ListChecks, MessageCircleQuestion, ShieldCheck, Users, type LucideIcon } from 'lucide-react';
import { KINDS } from '@shared/knowledge/kinds';
import { START, type StartType } from '@shared/knowledge/start';
import { planFor, type Pick } from '@shared/journey';
import { today } from '@shared/repository';
import { fmtDate } from './components/ui';
import { Shop } from './shop';

const TYPES: [StartType, string][] = [['llc', 'an LLC'], ['corp', 'a corporation'], ['sole', 'a sole proprietor'], ['gp', 'a partnership']];
/** What the app does, in the words a new owner would ask it. */
const SHOWS = [['What to register', 'each agency, in the right order'], ['How to register', 'simple steps, with the cost and the time'], ['IRS timeline', 'when each federal tax and return is due'], ['Washington State timeline', 'dates for Revenue, L&I, Employment Security and more'], ['How to file', 'each return step by step, with the official website']];
const Word = ({ label, value, on, xs }: { label: string; value: string; on: (v: string) => void; xs: [string, string][] }) => <select aria-label={label} value={value} onChange={(e) => on(e.target.value)} className="welcome-word">{xs.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>;
const Wide = ({ children, className = '' }: { children: ReactNode; className?: string }) => <div className={`mx-auto max-w-5xl px-4 sm:px-8 ${className}`}>{children}</div>;

/** Stops joined by a line: from left to right with room, from top to bottom on a phone. */
const Path = ({ label, stops }: { label: string; stops: { I: LucideIcon; title: string; line: string; end?: boolean }[] }) => <ol aria-label={label} className="welcome-path" style={{ ['--n' as string]: stops.length }}>{stops.map(({ I, title, line, end }) => <li key={title}><span aria-hidden className={`welcome-dot ${end ? 'is-end' : ''}`}><I size={21} /></span><span className="min-w-0"><strong className="block leading-snug">{title}</strong><span className="block text-sm text-muted">{line}</span></span></li>)}</ol>;
const STAGE: LucideIcon[] = [Building2, FileText, ShieldCheck, Users];

/** A new business: choose one and see its stages, how many steps they have and the state fees. */
function NewPart({ kind, type, setKind, setType }: { kind: string; type: StartType; setKind: (k: string) => void; setType: (t: StartType) => void }) {
  const plan = useMemo(() => planFor({ type, kind, staff: '0', pay: '0', many: type === 'gp' ? '1' : '', began: today() } as Pick, {})!, [kind, type]), all = plan.phases.flatMap((p) => p.steps);
  return <section aria-labelledby="w-new" className="bg-white py-10 sm:py-12"><Wide>
    <h2 id="w-new" className="welcome-h2">Starting a business?</h2><p className="mt-1.5 max-w-[52rem] text-muted">You get a plan with every step in order: who to register with, what it costs and how long it takes.</p>
    <div className="mt-6 overflow-hidden rounded-xl border border-[var(--edge)]"><p className="welcome-ask border-b border-line bg-paper px-5 py-3.5">I want to open <Word label="Kind of business" value={kind} on={setKind} xs={KINDS.map((k) => [k.key, k.phrase])} /> as <Word label="Company type" value={type} on={(v) => setType(v as StartType)} xs={TYPES} /></p>
      <p aria-live="polite" className="flex flex-wrap gap-x-8 gap-y-1 border-b border-line px-5 py-3"><span><strong>{all.length} steps</strong> in your plan</span><span>State fees: <strong>{START[type].fees}</strong></span></p>
      <div className="border-b border-line px-5 py-6"><Path label="Stages of your plan" stops={[...plan.phases.filter((f) => f.steps.length).map((f) => ({ I: STAGE[f.n - 1], title: f.title, line: `${f.steps.length} ${f.steps.length === 1 ? 'step' : 'steps'}` })), { I: DoorOpen, title: 'Ready to open', line: 'Then your deadlines begin', end: true }]} /></div>
      <p className="bg-paper px-5 py-3 text-sm">Sign up to see each step, with its cost, time and official website.</p></div></Wide></section>;
}

/** A business that is open: how many deadlines each of the next months has. */
function OldPart({ kind }: { kind: string }) {
  const k = KINDS.find((x) => x.key === kind)!, months = useMemo(() => { const all = planFor({ type: 'llc', kind, staff: '3', pay: '0', began: today(), sales: '200000' } as Pick, {})!.dates; if (!all.length) return []; const [y, m] = all[0].due_date.split('-').map(Number); return Array.from({ length: 6 }, (_, i) => { const n = m - 1 + i, key = `${y + Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}`; return { key, n: all.filter((d) => d.due_date.startsWith(key)).length }; }); }, [kind]), top = Math.max(1, ...months.map((x) => x.n));
  return <section aria-labelledby="w-old" className="bg-[#e4eaf7] py-10 sm:py-12"><Wide>
    <h2 id="w-old" className="welcome-h2">Already have a business?</h2><p className="mt-1.5 max-w-[52rem] text-muted">You get a deadline planner: what is due, which agency wants it, and how to file it step by step.</p>
    <p className="mt-5 text-sm font-semibold">Example: {k.phrase} with 3 employees</p>
    <figure className="mt-3 rounded-2xl bg-white px-5 pb-4 pt-4 sm:px-7"><figcaption className="text-sm text-muted">Deadlines in the next 6 months</figcaption><ol className="mt-3 grid grid-cols-6 items-end gap-2 sm:gap-5">{months.map((x, i) => <li key={x.key} className="text-center"><strong className="block text-sm">{x.n}<span className="sr-only"> {x.n === 1 ? 'deadline' : 'deadlines'} in </span></strong><span aria-hidden className="score-h mx-auto block w-full max-w-14 rounded-t" style={{ height: `${Math.max(2, (64 * x.n) / top)}px`, background: i ? '#b4c3e6' : '#23418f' }} /><span className={`block border-t border-line pt-1 text-sm ${i ? 'text-muted' : 'font-semibold'}`}>{fmtDate(`${x.key}-01`, { month: 'short' })}</span></li>)}</ol></figure></Wide></section>;
}

/** The whole page. The two choices at the end are the ones the app always had. */
export function Welcome({ signUp, choices }: { /** Opens the sign-up window. Without accounts the button leads to the choices. */ signUp?: () => void; choices: ReactNode }) {
  const [kind, setKind] = useState('ecommerce'), [type, setType] = useState<StartType>('llc'), to = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  return <div className="flex-1">
    <section className="border-b border-line bg-white"><Wide className="grid items-center gap-x-12 gap-y-7 py-9 sm:py-12 md:grid-cols-[minmax(0,1fr)_21rem]"><div><h1 className="welcome-h1">Open your Washington business. Keep it on time.</h1><p className="mt-3 max-w-[34rem] text-[1.05rem] text-muted">Your guide to the IRS and Washington State. Tax Compass shows you:</p>
      <ul className="mt-4 space-y-2.5">{SHOWS.map(([a, b]) => <li key={a} className="flex items-start gap-3"><span aria-hidden className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-teal text-white"><Check size={13} strokeWidth={3} /></span><span className="leading-snug"><strong>{a}:</strong> {b}</span></li>)}</ul>
      <div className="mt-6 flex flex-wrap gap-3"><button type="button" className="btn !min-h-11 !px-5" onClick={() => (signUp ? signUp() : to('w-pick'))}>{signUp ? 'Sign up free' : 'Get started'}</button><button type="button" className="btn-2 !min-h-11 !px-5" onClick={() => to('w-new')}>See an example</button></div></div>
      <div aria-hidden className="welcome-art"><div className="welcome-shop"><Shop open={false} /><div className="welcome-open"><Shop open /></div></div></div></Wide>
      <div className="border-t border-line bg-paper"><Wide><ul className="grid gap-x-8 gap-y-4 py-5 sm:grid-cols-3">{([[ClipboardList, 'Register', 'Which agencies, and in what order'], [CircleDollarSign, 'Pay', 'Which taxes, and how much'], [CalendarCheck, 'File', 'Which returns, and by when']] as [LucideIcon, string, string][]).map(([I, a, b]) => <li key={a} className="flex items-center gap-3"><span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#ffdf94] text-navy"><I size={22} /></span><span><strong className="block leading-snug">{a}</strong><span className="block text-sm text-muted">{b}</span></span></li>)}</ul></Wide></div></section>
    <NewPart kind={kind} type={type} setKind={setKind} setType={setType} />
    <OldPart kind={kind} />
    <section aria-labelledby="w-how" className="bg-white py-10 sm:py-12"><Wide><h2 id="w-how" className="welcome-h2">How it works</h2><div className="mt-6"><Path label="How it works" stops={[{ I: MessageCircleQuestion, title: '1. Answer a few questions', line: 'Your kind of business, company type, employees and sales.' }, { I: ClipboardList, title: '2. See your plan', line: 'The steps, costs and dates that fit your answers.' }, { I: ListChecks, title: '3. Tick things off', line: 'Your progress is saved, and you see what comes next.' }]} /></div>
      <p className="mt-7 flex items-start gap-2.5"><Check size={20} aria-hidden className="mt-0.5 shrink-0 text-teal" />The rules come from the official IRS and Washington State websites, and the steps link to them.</p></Wide></section>
    <section id="w-pick" aria-labelledby="w-pick-h" className="scroll-mt-2 bg-paper pb-14 pt-10 sm:pt-12"><Wide><h2 id="w-pick-h" className="welcome-h2 mb-7 text-center">Which one are you?</h2>{choices}</Wide></section></div>;
}
