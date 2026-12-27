// The parts of the first page that play by themselves: a pointer clicks through the real app until the visitor takes over.
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { CalendarDays, Check, Pause, Play } from 'lucide-react';
import { FILING } from '@shared/knowledge/filing';
import { GUIDES, guideKey } from '@shared/knowledge/guides';
import { KINDS } from '@shared/knowledge/kinds';
import type { StartType } from '@shared/knowledge/start';
import { planFor, type Pick } from '@shared/journey';
import { today } from '@shared/repository';
import type { Task } from '@shared/view';
import { fmtDate, plainDates } from './components/ui';
import { AGENCY, AgencyTag, agencyOf } from './graphics';
import { flowOf, JobFlow } from './job';
import { Compass } from './logo';
import { Detail, FREE } from './plan';
import { DueSplit, useRoom } from './split';
import { STAGE, TYPES } from './stages';

/** One move: where the pointer goes, what the click does, and how long to leave it on screen. */
interface Act { at?: string; n?: number; go: () => void; hold: number }

/** Plays the moves in turn while the box is on screen. A click or a key inside it stops it. Someone who asked for less motion starts with it stopped. */
function usePlay(box: RefObject<HTMLElement | null>, acts: Act[]) {
  const [on, setOn] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches), [seen, setSeen] = useState(false), [cur, setCur] = useState<{ x: number; y: number; press: boolean } | null>(null), list = useRef(acts), at = useRef(0); list.current = acts;
  useEffect(() => { const el = box.current; if (!el) return; const o = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.45 }); o.observe(el); return () => o.disconnect(); }, [box]);
  useEffect(() => {
    if (!on || !seen) { setCur(null); return; }
    let t = 0; const wait = (ms: number, f: () => void) => { t = window.setTimeout(f, ms); };
    const find = (a: Act) => (a.at ? box.current?.querySelectorAll(a.at)[a.n ?? 0] : undefined);
    // Opening one thing can move it, so the pointer is placed again after the click.
    const aim = (a: Act, press: boolean) => { const r = find(a)?.getBoundingClientRect(), o = box.current?.getBoundingClientRect(); if (r && o) setCur({ x: r.left - o.left + r.width * 0.6, y: r.top - o.top + r.height * 0.55, press }); };
    const move = () => {
      if (document.hidden) { wait(1000, move); return; }
      const a = list.current[at.current % list.current.length], el = find(a);
      const click = () => { list.current[at.current % list.current.length].go(); at.current++; setCur((c) => c && { ...c, press: !!el }); requestAnimationFrame(() => { if (a.at) aim(a, true); }); wait(450, () => { setCur((c) => c && { ...c, press: false }); wait(a.hold, move); }); };
      if (el) { aim(a, false); wait(850, click); } else click();
    };
    wait(900, move); return () => clearTimeout(t);
  }, [on, seen, box]);
  const stop = () => setOn(false);
  return { on, toggle: () => setOn((x) => !x), stop, pointer: cur && <span aria-hidden className={`demo-pointer ${cur.press ? 'is-press' : ''}`} style={{ transform: `translate(${cur.x}px, ${cur.y}px)` }}><svg width="24" height="24" viewBox="0 0 24 24"><path d="M4 2l15 11-6.700 1L16 21l-3 1.300L9.200 15.500 4 20z" fill="#141c40" stroke="#fff" strokeWidth="1.600" /></svg></span> };
}
const PlayButton = ({ on, toggle }: { on: boolean; toggle: () => void }) => <button type="button" onClick={toggle} aria-label={on ? 'Stop the demo' : 'Play the demo'} title={on ? 'Stop' : 'Play'} className="-my-1 grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-white hover:bg-white/15">{on ? <Pause size={16} fill="currentColor" aria-hidden /> : <Play size={16} fill="currentColor" aria-hidden />}</button>;
const plain = (x: string) => x.replace(/^an? /, '').replace('business: ', '');

/** The width the app is drawn at before it is made small. */
const FULL = 964;
/** A new business: the pointer opens each heading, and the guide of its first step comes up on the right. */
export function PlanDemo({ kind, type }: { kind: string; type: StartType }) {
  const room = useRoom(), k = KINDS.find((x) => x.key === kind)!, box = useRef<HTMLDivElement>(null), frame = useRef<HTMLDivElement>(null), [zoom, setZoom] = useState(0.6), [now, setNow] = useState(''), [done, setDone] = useState<string[]>([]);
  const plan = useMemo(() => planFor({ type, kind, staff: '3', pay: '0', many: type === 'gp' ? '1' : '', began: today() } as Pick, {})!, [kind, type]), stages = plan.phases.filter((p) => p.steps.length), all = stages.flatMap((p) => p.steps), cur = all.find((x) => x.id === now) ?? all.find((x) => x.id === 'ein') ?? all[0], stage = stages.findIndex((p) => p.steps.includes(cur));
  const play = usePlay(box, stages.map((p, i) => ({ at: 'button[aria-expanded]', n: i, go: () => setNow(p.steps[0].id), hold: 2300 })));
  useEffect(() => { const el = frame.current; if (!el) return; const fit = () => setZoom(el.clientWidth / FULL), o = new ResizeObserver(fit); fit(); o.observe(el); return () => o.disconnect(); }, []);
  useEffect(() => { frame.current?.scrollTo(0, 0); }, [cur.id]);
  const tick = (id: string, on: boolean) => setDone((xs) => (on ? [...xs, id] : xs.filter((x) => x !== id)));
  return <div ref={box} role="group" aria-label="Demo: the plan of a new business" className="welcome-app relative"><div className="flex items-center gap-2 bg-navy-deep px-4 py-2.5 text-sm font-semibold text-white"><Compass size={18} /><p className="min-w-0 flex-1">Example: {plain(k.phrase)}, {plain(TYPES.find(([x]) => x === type)![1])}</p><span aria-hidden className="flex gap-1.5 max-sm:hidden">{stages.map((p, i) => <span key={p.n} className={`h-2 rounded-full ${i === stage ? 'w-5 bg-[#ffc53d]' : 'w-2 bg-[#5b678f]'}`} />)}</span><PlayButton {...play} /></div>
    <div ref={frame} onPointerDown={play.stop} onKeyDown={play.stop} className={`welcome-app-view ${play.on ? 'overflow-hidden' : 'overflow-y-auto'}`}><div className="p-3.5" style={room ? { width: FULL, transform: `scale(${zoom})`, transformOrigin: '0 0', marginBottom: `calc((${zoom} - 1) * 100%)` } : undefined}><DueSplit still name="Example plan" now={cur.id} pick={setNow} onTick={tick} heads={plan.phases.map((p) => { const n = p.steps.filter((x) => done.includes(x.id)).length; return { key: String(p.n), title: p.title, side: p.steps.length ? `${n} of ${p.steps.length} done` : 'Nothing to do', none: p.empty, share: p.steps.length ? (100 * n) / p.steps.length : undefined, I: STAGE[p.n - 1], rows: p.steps.map((x) => ({ id: x.id, name: x.title, sub: `Step ${all.indexOf(x) + 1} of ${all.length}`, tick: done.includes(x.id) })) }; })}
      guide={() => <>{cur.who && <p className="mb-3"><AgencyTag k={cur.who} /></p>}<Detail inside name={cur.title} step={cur} crumbs={[]} tools={<button type="button" className="btn-2 !min-h-12 !px-6" onClick={() => tick(cur.id, !done.includes(cur.id))}>{done.includes(cur.id) ? 'Mark as not done' : 'Mark as done'}</button>} guide={GUIDES[guideKey(cur.id, type === 'corp') ?? '']} /></>} /></div></div>{play.pointer}</div>;
}

/** The example of a business that is open, for a whole calendar year. In December the coming year is of more use than the one that is ending. */
export const exampleYear = () => { const t = today(); return Number(t.slice(0, 4)) + (t.slice(5, 7) === '12' ? 1 : 0); };
export const exampleDates = (kind: string, y: number) => planFor({ type: 'llc', kind, staff: '3', pay: '0', began: `${y - 3}-03-01`, sales: '200000' } as Pick, {}, `${y}-01-01`)!.dates.filter((d) => d.due_date.startsWith(`${y}`));
const who = (t: Task) => (t.requirement ? agencyOf(t.requirement.authority.code) : null);
const Fact = ({ name, children, big }: { name: string; children: ReactNode; big?: boolean }) => <div className="max-w-xs"><dt className="text-sm text-muted">{name}</dt><dd className={`font-semibold ${big ? 'w-fit rounded bg-teal-wash px-1.5 text-xl' : ''}`}>{children}</dd></div>;

/** A business that is open: the pointer chooses a month, then one of its deadlines, then shows how to file it. */
export function PlannerDemo({ kind }: { kind: string }) {
  const room = useRoom(), k = KINDS.find((x) => x.key === kind)!, y = exampleYear(), box = useRef<HTMLDivElement>(null), side = useRef<HTMLDivElement>(null), dates = useMemo(() => exampleDates(kind, y), [kind, y]);
  const [month, setMonth] = useState(0), [id, setId] = useState(''), [step, setStep] = useState(0), months = Array.from({ length: 12 }, (_, i) => dates.filter((d) => Number(d.due_date.slice(5, 7)) === i + 1)), rows = month ? months[month - 1] : [], on = rows.find((d) => d.id === id) ?? rows[0], r = on?.requirement, v = r?.versions[0], guide = r && FILING[r.code], moved = on?.calculated?.find((c) => c.adjustment_reason)?.adjustment_reason;
  const open = (m: number) => { setMonth(m); setId(''); setStep(0); }, choose = (i: number) => { const t = document.hidden ? undefined : box.current?.querySelectorAll<HTMLElement>('[data-item]')[i]?.dataset.item; if (t) setId(t); setStep(1); };
  const how = () => { const g = side.current, h = g?.querySelector('[data-how]'); setStep(2); if (g && h && room) g.scrollTo({ top: h.getBoundingClientRect().top - g.getBoundingClientRect().top + g.scrollTop - 14, behavior: 'smooth' }); };
  const play = usePlay(box, [{ at: '[data-m]', n: 1, go: () => open(2), hold: 2100 }, { at: '[data-item]', n: 2, go: () => choose(2), hold: 2300 }, { go: how, hold: 3000 }, { at: '[data-m]', n: 3, go: () => open(4), hold: 2100 }, { at: '[data-item]', n: 1, go: () => choose(1), hold: 2300 }, { go: how, hold: 3000 }]);
  const name = (m: number) => fmtDate(`${y}-${String(m).padStart(2, '0')}-01`, { month: 'long' }), many = (n: number) => `${n} ${n === 1 ? 'deadline' : 'deadlines'}`, used = [...new Set(dates.map(who))].filter((a) => a !== null), scroll = play.on ? 'min-[900px]:overflow-hidden' : 'min-[900px]:overflow-y-auto';
  return <div ref={box} role="group" aria-label="Demo: the deadline planner" className="welcome-app relative mt-5"><div className="flex flex-wrap items-center gap-x-3 gap-y-2 bg-navy-deep px-4 py-3 font-semibold text-white"><p className="min-w-0 flex-1">Example: {plain(k.phrase)}, LLC, 3 employees</p><ol className="flex flex-wrap gap-1 text-sm max-[899px]:hidden">{['1. Choose a month', '2. Choose a deadline', '3. See how to file it'].map((x, i) => <li key={x} className={`rounded-full px-3 py-1 ${i === step ? 'bg-[#ffc53d] text-ink' : 'text-[#c3cbe4]'}`}>{x}</li>)}</ol><PlayButton {...play} /></div>
    <div onPointerDown={play.stop} onKeyDown={play.stop} className="px-3 pb-4 pt-3.5 sm:px-4.5">
      <ol aria-label={`Months of ${y}`} className="grid grid-cols-2 gap-2.5 min-[640px]:grid-cols-3 min-[900px]:grid-cols-6">{months.map((xs, i) => { const at = month === i + 1; return <li key={i}><button type="button" data-m="" aria-pressed={at} aria-label={`${name(i + 1)} ${y}: ${many(xs.length)}`} disabled={!xs.length} onClick={() => open(i + 1)} className={`grid w-full cursor-pointer grid-cols-[1fr_auto] items-center rounded-xl border px-3 py-2 text-left leading-tight ${at ? 'border-[#23418f] bg-[#23418f] text-white' : 'border-[#c6d2ec] bg-white hover:border-[#23418f]'}`}><span className="font-semibold">{name(i + 1)}</span><strong className="text-xl">{xs.length}</strong><span aria-hidden className="col-span-2 mt-1 flex gap-1">{[...new Set(xs.map(who))].map((a) => <span key={a ?? 'own'} className={`size-2.5 rounded-full ${at ? 'ring-1 ring-white' : ''}`} style={{ background: a ? AGENCY[a].color : '#151d42' }} />)}</span></button></li>; })}</ol>
      <p className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">{used.map((a) => <span key={a} className="flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-full" style={{ background: AGENCY[a].color }} />{AGENCY[a].short}</span>)}</p>
      <div className="mt-3 min-[900px]:h-[26.5rem]">{!on || !r || !v ? <p className="grid h-28 place-items-center rounded-xl border-2 border-dashed border-[#c6d2ec] px-4 text-center text-muted">Choose a month to see what is due</p> : <div className="grid gap-5 min-[900px]:h-full min-[900px]:grid-cols-[19.5rem_minmax(0,1fr)]">
        <div className={`min-[900px]:max-h-full ${scroll}`}><div className="overflow-hidden rounded-xl border border-[#23418f] bg-white"><p className="flex items-center gap-2.5 border-b border-[#c6d2ec] bg-[#e4eaf7] px-3 py-2"><span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-[#23418f] text-white"><CalendarDays size={17} /></span><span><strong className="block leading-tight">{name(month)} {y}</strong><span className="text-xs text-muted">{many(rows.length)}</span></span></p>
          <ul aria-label={`Due in ${name(month)}`} className="space-y-0.5 p-1.5">{rows.map((d) => <li key={d.id}><button type="button" data-item={d.id} aria-pressed={d === on} onClick={() => { setId(d.id); setStep(1); }} className={`flex w-full cursor-pointer items-start justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-sm leading-snug ${d === on ? 'split-on' : 'hover:bg-[#eef2fa]'}`}><span>{d.requirement?.name ?? d.title}</span><span className="shrink-0 whitespace-nowrap text-xs leading-[1.6] text-muted">{fmtDate(d.due_date, { month: 'short', day: 'numeric' })}</span></button></li>)}</ul></div></div>
        <div key={on.id} ref={side} role="region" aria-label="How to file it" tabIndex={0} className={`rounded-xl border border-[var(--edge)] bg-white px-5 py-4 ${scroll}`}><h3 className="!text-[1.3rem] leading-tight">{r.name}</h3><p className="mb-4 mt-2">{v.summary}</p>
          <dl className="mb-5 flex flex-wrap gap-x-8 gap-y-3 rounded-xl border border-line px-4 py-3.5"><Fact name="Due" big>{fmtDate(on.due_date)}</Fact>{on.period_label && <Fact name="For">{on.period_label}</Fact>}<Fact name="Send to">{r.authority.name}</Fact><Fact name="Cost">{v.fee ?? FREE(r.code)}</Fact>{v.form_name && <Fact name="Official name">{v.form_name}</Fact>}{moved && <div className="basis-full text-sm text-muted">{plainDates(moved)}.</div>}</dl>
          <h4 data-how="" className="serif mb-2 text-xl font-semibold">How to do it</h4><JobFlow flow={flowOf(v.steps)} /><ol className="space-y-2.5">{(guide ? guide.steps : v.steps.map((x) => ({ do: x, how: '' }))).map((x, i) => <li key={x.do} className="rounded-xl border border-line px-4 py-3"><strong className="block leading-snug">{i + 1}. {x.do}</strong>{x.how && <span className="mt-1 block">{x.how}</span>}</li>)}</ol></div></div>}</div></div>{play.pointer}</div>;
}

/** What someone gets here that they would otherwise put together alone. The amounts and dates come from the same rules as the plans. */
const FIRST: [string, string][] = [['file', 'Register your company'], ['ein', 'Get your federal tax number'], ['license', 'Get your state business license'], ['lni', 'Workers’ compensation account']];
const NEXT = ['fed.payroll_deposits', 'wa.dor.excise_return', 'wa.lni.workers_comp'];
const ALONE: [string, string, string][] = [['Finding the rules', 'Search the IRS and each state agency’s website', 'One list for your kind of business'], ['Registering', 'Work out the order, cost and time yourself', 'Steps in order, with the cost, time and official link'], ['Deadlines', 'Keep the dates yourself', 'A planner with your dates, by month or agency'], ['Filing', 'Read long official guides', 'Simple steps for each return, and Penny to ask']];
const Agency = ({ k }: { k: keyof typeof AGENCY }) => <span className="flex items-center gap-1.5 text-sm text-muted"><span aria-hidden className="size-2.5 rounded-full" style={{ background: AGENCY[k].color }} />{AGENCY[k].short}</span>;
export function Different() {
  const y = exampleYear(), steps = useMemo(() => planFor({ type: 'llc', kind: 'ecommerce', staff: '3', pay: '0', began: today() } as Pick, {})!.phases.flatMap((p) => p.steps), []), dates = useMemo(() => exampleDates('ecommerce', y), [y]), short = (x?: string) => (x ?? '').replace(/ \(.*$/, '').split('. ')[0];
  const box = (c: string): { className: string; style?: CSSProperties } => ({ className: `rounded-2xl border px-5 py-5 sm:px-6 ${c}` });
  return <section aria-labelledby="w-diff" className="border-b border-line bg-white py-10 sm:py-12"><div className="mx-auto max-w-[76rem] px-4 sm:px-8 min-[1500px]:max-w-[90rem]"><h2 id="w-diff" className="welcome-h2">What makes Tax Compass different</h2><p className="mt-1.5 max-w-[52rem] text-muted">Many owners do not know which agency wants what, or when. Here the IRS and Washington State are in one place, matched to your business.</p>
    <div className="mt-6 grid gap-5 min-[900px]:grid-cols-2 min-[900px]:gap-7"><article {...box('border-[#c6d2ec] bg-paper')}><h3 className="!text-[1.25rem]">New business</h3><p className="mb-3 mt-1 text-muted">Who to register with, in what order, what it costs and how long it takes.</p><ol aria-label="Example: first registrations">{FIRST.map(([id, title], i) => { const s = steps.find((x) => x.id === id); return s && <li key={id} className="flex items-center gap-3.5 border-t border-[#dbe2f0] py-2.5"><span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-teal text-sm font-bold text-white">{i + 1}</span><span className="min-w-0 flex-1"><strong className="block leading-snug">{title}</strong>{s.who && <Agency k={s.who} />}</span><span className="max-w-[45%] text-right text-sm"><strong className="block leading-snug">{short(s.cost)}</strong><span className="text-muted">{id === 'lni' ? 'Before you hire' : short(s.time)}</span></span></li>; })}</ol></article>
      <article {...box('border-[#f1ddb0] bg-[#fffaf0]')}><h3 className="!text-[1.25rem]">Existing business</h3><p className="mb-3 mt-1 text-muted">Which registrations you should have, and what you must file and pay, date by date. This is an example.</p><ul aria-label="Example: registrations" className="mb-3.5 flex flex-wrap gap-2 text-sm">{['Secretary of State', 'Federal tax number', 'Business license'].map((x) => <li key={x} className="flex items-center gap-1.5 rounded-full bg-teal px-3 py-1 text-white"><Check size={14} strokeWidth={3} aria-hidden />{x}</li>)}<li className="rounded-full border border-dashed border-[#a67a12] px-3 py-1">Still to do: unemployment insurance</li></ul>
        <ol aria-label="Example: next deadlines">{NEXT.map((c) => dates.find((d) => d.requirement?.code === c)).filter((d) => !!d).map((d) => <li key={d.id} className="flex items-center gap-3.5 border-t border-[#f1e4c5] py-2.5"><span className="w-14 shrink-0 rounded-lg border border-[#f1ddb0] bg-white py-1 text-center leading-tight"><span className="block text-xs text-muted">{fmtDate(d.due_date, { month: 'short' })}</span><strong className="text-lg">{fmtDate(d.due_date, { day: 'numeric' })}</strong></span><span className="min-w-0"><strong className="block leading-snug">{d.requirement!.name}</strong><Agency k={agencyOf(d.requirement!.authority.code)} /></span></li>)}</ol></article></div>
    <table className="demo-table mt-7"><thead><tr><td /><th scope="col">On your own</th><th scope="col">With Tax Compass</th></tr></thead><tbody>{ALONE.map(([a, b, c]) => <tr key={a}><th scope="row">{a}</th><td data-l="On your own">{b}</td><td data-l="With Tax Compass">{c}</td></tr>)}</tbody></table></div></section>;
}
