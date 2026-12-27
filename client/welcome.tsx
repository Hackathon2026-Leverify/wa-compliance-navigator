// The first page for someone new: what the app is for, shown with the real stages and dates of an example.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Building2, Check, ClipboardList, DoorOpen, FileText, ListChecks, MessageCircleQuestion, ShieldCheck, Users, type LucideIcon } from 'lucide-react';
import { KINDS } from '@shared/knowledge/kinds';
import { START, type StartType } from '@shared/knowledge/start';
import { GUIDES, guideKey } from '@shared/knowledge/guides';
import { planFor, type Pick } from '@shared/journey';
import { today } from '@shared/repository';
import { AgencyTag, Year } from './graphics';
import { Compass } from './logo';
import { Detail } from './plan';
import { DueSplit, useRoom } from './split';

const TYPES: [StartType, string][] = [['llc', 'an LLC'], ['corp', 'a corporation'], ['sole', 'a sole proprietor'], ['gp', 'a partnership']];
/** What the app does, in the words a new owner would ask it. */
const SHOWS = [['What to register', 'each agency, in the right order'], ['How to register', 'simple steps, with the cost and the time'], ['IRS timeline', 'when each federal tax and return is due'], ['Washington State timeline', 'dates for Revenue, L&I, Employment Security and more'], ['How to file', 'each return step by step, with the official website']];
const Word = ({ label, value, on, xs }: { label: string; value: string; on: (v: string) => void; xs: [string, string][] }) => <select aria-label={label} value={value} onChange={(e) => on(e.target.value)} className="welcome-word">{xs.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>;
const Wide = ({ children, className = '' }: { children: ReactNode; className?: string }) => <div className={`mx-auto max-w-[76rem] px-4 sm:px-8 min-[1500px]:max-w-[90rem] ${className}`}>{children}</div>;

/** Stops joined by a line: from left to right with room, from top to bottom on a phone. */
const Path = ({ label, stops }: { label: string; stops: { I: LucideIcon; title: string; line: string; end?: boolean }[] }) => <ol aria-label={label} className="welcome-path" style={{ ['--n' as string]: stops.length }}>{stops.map(({ I, title, line, end }) => <li key={title}><span aria-hidden className={`welcome-dot ${end ? 'is-end' : ''}`}><I size={21} /></span><span className="min-w-0"><strong className="block leading-snug">{title}</strong><span className="block text-sm text-muted">{line}</span></span></li>)}</ol>;
const STAGE: LucideIcon[] = [Building2, FileText, ShieldCheck, Users];

/** A new business: choose one and see its stages, how many steps they have and the state fees. */
function NewPart({ kind, type, setKind, setType, full }: { full: () => void; kind: string; type: StartType; setKind: (k: string) => void; setType: (t: StartType) => void }) {
  const plan = useMemo(() => planFor({ type, kind, staff: '0', pay: '0', many: type === 'gp' ? '1' : '', began: today() } as Pick, {})!, [kind, type]), all = plan.phases.flatMap((p) => p.steps);
  return <section aria-labelledby="w-new" className="bg-white py-10 sm:py-12"><Wide>
    <h2 id="w-new" className="welcome-h2">Starting a business?</h2><p className="mt-1.5 max-w-[52rem] text-muted">You get a plan with every step in order: who to register with, what it costs and how long it takes.</p>
    <div className="mt-6 overflow-hidden rounded-xl border border-[var(--edge)]"><p className="welcome-ask border-b border-line bg-paper px-5 py-3.5">I want to open <Word label="Kind of business" value={kind} on={setKind} xs={KINDS.map((k) => [k.key, k.phrase])} /> as <Word label="Company type" value={type} on={(v) => setType(v as StartType)} xs={TYPES} /></p>
      <p aria-live="polite" className="flex flex-wrap gap-x-8 gap-y-1 border-b border-line px-5 py-3"><span><strong>{all.length} steps</strong> in your plan</span><span>State fees: <strong>{START[type].fees}</strong></span></p>
      <div className="border-b border-line px-5 py-6"><Path label="Stages of your plan" stops={[...plan.phases.filter((f) => f.steps.length).map((f) => ({ I: STAGE[f.n - 1], title: f.title, line: `${f.steps.length} ${f.steps.length === 1 ? 'step' : 'steps'}` })), { I: DoorOpen, title: 'Ready to open', line: 'Then your deadlines begin', end: true }]} /></div>
      <div className="flex flex-wrap items-center justify-between gap-3 bg-paper px-5 py-3.5"><p>See each step with its cost, time and official website.</p><button type="button" className="btn !min-h-11 !px-5" onClick={full}>See my full plan</button></div></div></Wide></section>;
}

/** A business that is open: the calendar of its Deadline planner, January to December. */
function OldPart({ kind }: { kind: string }) {
  // In December the coming year is of more use than the one that is ending.
  const k = KINDS.find((x) => x.key === kind)!, t = today(), y = Number(t.slice(0, 4)) + (t.slice(5, 7) === '12' ? 1 : 0), dates = useMemo(() => planFor({ type: 'llc', kind, staff: '3', pay: '0', began: `${y - 3}-03-01`, sales: '200000' } as Pick, {}, `${y}-01-01`)!.dates, [kind, y]);
  return <section aria-labelledby="w-old" className="bg-[#e4eaf7] py-10 sm:py-12"><Wide>
    <h2 id="w-old" className="welcome-h2">Already have a business?</h2><p className="mt-1.5 max-w-[52rem] text-muted">You get a deadline planner: what is due, which agency wants it, and how to file it step by step.</p>
    <p className="mb-3 mt-5 text-sm font-semibold">Example: {k.phrase} with 3 employees</p>
    <Year still tasks={dates} today={t} first={`${y}-01-01`} picked={t.startsWith(`${y}`) ? t.slice(0, 7) : `${y}-01`} /></Wide></section>;
}

/** The app itself, small: the steps of the chosen example on the left and how to do one on the right. Only to look at. */
function Look({ kind, type }: { kind: string; type: StartType }) {
  const room = useRoom(), k = KINDS.find((x) => x.key === kind)!, frame = useRef<HTMLDivElement>(null), [zoom, setZoom] = useState(0.6);
  const plan = useMemo(() => planFor({ type, kind, staff: '0', pay: '0', many: type === 'gp' ? '1' : '', began: today() } as Pick, {})!, [kind, type]), all = plan.phases.flatMap((p) => p.steps), now = all.find((x) => x.id === 'ein') ?? all[0];
  useEffect(() => { const el = frame.current; if (!el) return; const fit = () => setZoom(el.clientWidth / FULL), o = new ResizeObserver(fit); fit(); o.observe(el); return () => o.disconnect(); }, []);
  return <div aria-hidden className="welcome-app" ref={(el) => el?.setAttribute('inert', '')}><p className="flex items-center gap-2 bg-navy-deep px-4 py-2.5 text-sm font-semibold text-white"><Compass size={18} />Your plan: {k.phrase.replace(/^an? /, '').replace('business: ', '')}, {TYPES.find(([x]) => x === type)![1].replace(/^an? /, '')}</p>
    <div ref={frame} className="welcome-app-view"><div className="p-3.5" style={room ? { width: FULL, transform: `scale(${zoom})`, transformOrigin: '0 0' } : undefined}><DueSplit name="Example" now={now.id} pick={() => {}} heads={plan.phases.map((p) => ({ key: String(p.n), title: p.title, side: p.steps.length ? `0 of ${p.steps.length} done` : 'Nothing to do', none: p.empty, share: p.steps.length ? 0 : undefined, I: STAGE[p.n - 1], rows: p.steps.map((x) => ({ id: x.id, name: x.title, sub: `Step ${all.indexOf(x) + 1} of ${all.length}`, tick: false })) }))}
      guide={() => <>{now.who && <p className="mb-3"><AgencyTag k={now.who} /></p>}<Detail inside name={now.title} step={now} crumbs={[]} tools={<span className="btn-2 !min-h-12 !px-6">Mark as done</span>} guide={GUIDES[guideKey(now.id, type === 'corp') ?? '']} /></>} /></div></div></div>;
}
/** The width the app is drawn at before it is made small. */
const FULL = 964;

/** The whole page. The two choices at the end are the ones the app always had. */
export function Welcome({ signUp, choices, full }: { /** Opens the sign-up window. Without accounts the button leads to the choices. */ signUp?: () => void; choices: ReactNode; /** Opens the whole plan of the chosen example. */ full: (plan: string) => void }) {
  const [kind, setKind] = useState('ecommerce'), [type, setType] = useState<StartType>('llc'), to = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  return <div className="flex-1">
    <section className="border-b border-line bg-white"><Wide className="grid items-center gap-x-12 gap-y-7 py-8 min-[900px]:grid-cols-[minmax(0,1fr)_minmax(0,1.12fr)] min-[1500px]:py-11"><div><h1 className="welcome-h1">Open your Washington business. Keep it on time.</h1><p className="mt-2.5 max-w-[36rem] text-[1.05rem] text-muted">Your guide to the IRS and Washington State. Tax Compass shows you:</p>
      <ul className="mt-3 space-y-2">{SHOWS.map(([a, b]) => <li key={a} className="flex items-start gap-3"><span aria-hidden className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-teal text-white"><Check size={13} strokeWidth={3} /></span><span className="leading-snug"><strong>{a}:</strong> {b}</span></li>)}</ul>
      <div className="mt-6 flex flex-wrap gap-3"><button type="button" className="btn !min-h-11 !px-5" onClick={() => (signUp ? signUp() : to('w-pick'))}>{signUp ? 'Sign up free' : 'Get started'}</button><button type="button" className="btn-2 !min-h-11 !px-5" onClick={() => to('w-new')}>See an example</button></div></div>
      <Look kind={kind} type={type} /></Wide></section>
    <section id="w-pick" aria-labelledby="w-pick-h" className="scroll-mt-2 border-b border-line bg-paper pb-8 pt-6"><Wide><h2 id="w-pick-h" className="welcome-h2 mb-4 text-center">Which one are you?</h2>{choices}</Wide></section>
    <NewPart kind={kind} type={type} setKind={setKind} setType={setType} full={() => full(`/start?type=${type}&kind=${kind}`)} />
    <OldPart kind={kind} />
    <section aria-labelledby="w-how" className="bg-white py-10 sm:py-12"><Wide><h2 id="w-how" className="welcome-h2">How it works</h2><div className="mt-6"><Path label="How it works" stops={[{ I: MessageCircleQuestion, title: '1. Answer a few questions', line: 'Your kind of business, company type, employees and sales.' }, { I: ClipboardList, title: '2. See your plan', line: 'The steps, costs and dates that fit your answers.' }, { I: ListChecks, title: '3. Tick things off', line: 'Your progress is saved, and you see what comes next.' }]} /></div>
      <p className="mt-7 flex items-start gap-2.5"><Check size={20} aria-hidden className="mt-0.5 shrink-0 text-teal" />The rules come from the official IRS and Washington State websites, and the steps link to them.</p></Wide></section></div>;
}
