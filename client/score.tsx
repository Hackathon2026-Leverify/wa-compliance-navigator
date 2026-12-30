import { useEffect, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Circle } from 'lucide-react';
import { fmtDate } from './components/ui';
import { countFrom } from './actions';
import { biz } from './store';
import { compute, type Task } from './view';

/** How much of a list the owner has marked done. Never says 100% early, and never hides a first step. */
export interface Tally { all: number; done: number; late: number; pct: number | null }
export function tally(ts: Task[], today: string): Tally {
  const xs = ts.filter((t) => t.status !== 'not_needed'), done = xs.filter((t) => t.status === 'completed').length, late = xs.filter((t) => t.status === 'open' && t.due_date < today).length;
  return { all: xs.length, done, late, pct: !xs.length ? null : done === xs.length ? 100 : done ? Math.max(1, Math.floor((done / xs.length) * 100)) : 0 };
}
const inYear = (ts: Task[], y: string) => ts.filter((t) => t.due_date.startsWith(y));
/** This year. Near its end, a business counted for one month only starts on the next year, where there is something to see. */
export const yearOf = (ts: Task[], today: string) => { const y = today.slice(0, 4), xs = ts.filter((t) => t.status !== 'not_needed'), n = new Set(inYear(xs, y).map((t) => t.due_date.slice(0, 7))).size, next = xs.find((t) => t.due_date.slice(0, 4) > y)?.due_date.slice(0, 4); return n < 2 && next ? next : y; };
const words = (t: Tally) => (t.pct === null ? 'Nothing due' : `${t.done} of ${t.all} done`);

const nameOf = (t: Task) => t.requirement?.name ?? t.title;
/** What the cursor shows on a month: what is done and what is not. */
const Tip = ({ m, ts, t, side }: { m: string; ts: Task[]; t: Tally; side: string }) => <span className={`pointer-events-none absolute top-full z-30 mt-1 hidden w-72 rounded-xl border-2 border-teal bg-white p-3 text-left text-sm text-ink shadow-lg group-hover/m:block group-focus-visible/m:block ${side}`}><span className="flex items-baseline justify-between gap-2"><span className="serif text-lg font-semibold">{fmtDate(`${m}-01`, { month: 'long', year: 'numeric' })}</span><strong className="text-lg">{t.pct === null ? '' : `${t.pct}%`}</strong></span>
  {ts.length ? ts.slice(0, 9).map((x) => { const ok = x.status === 'completed', no = x.status === 'not_needed'; return <span key={x.id} className="mt-1.5 flex items-start gap-2 leading-snug">{ok ? <Check size={16} aria-hidden className="mt-0.5 shrink-0 text-teal" /> : <Circle size={14} aria-hidden className="mt-[3px] shrink-0 text-muted" />}<span className="flex-1">{nameOf(x)}</span><span className="shrink-0 text-muted">{ok ? 'Done' : no ? 'Not needed' : fmtDate(x.due_date, { month: 'short', day: 'numeric' })}</span></span>; }) : <span className="mt-1 block text-muted">Nothing due.</span>}{ts.length > 9 && <span className="mt-1.5 block text-muted">And {ts.length - 9} more</span>}</span>;

/** The year as one small strip above the planner: how much of each month is done, and how much is left. A bar opens its month. */
export function MonthBars({ tasks, today, from, picked, onPick }: { tasks: Task[]; today: string; from: string; picked?: string; onPick: (m: string) => void }) {
  const [turned, setTurned] = useState(''), y = turned || picked?.slice(0, 4) || yearOf(tasks, today), years = [...new Set([today.slice(0, 4), ...tasks.map((t) => t.due_date.slice(0, 4))])].sort(), at = years.indexOf(y), all = tally(inYear(tasks, y), today);
  useEffect(() => setTurned(''), [picked]); // a month chosen below brings its own year back
  const ms = Array.from({ length: 12 }, (_, i) => { const m = `${y}-${String(i + 1).padStart(2, '0')}`, ts = tasks.filter((t) => t.due_date.startsWith(m)); return { m, ts, t: tally(ts, today), early: m < from.slice(0, 7) && !ts.length }; });
  const say = (x: (typeof ms)[number]) => `${fmtDate(`${x.m}-01`, { month: 'long', year: 'numeric' })}: ${x.early ? 'not counted' : x.t.pct === null ? 'nothing due' : `${x.t.pct}%, ${words(x.t)}${x.t.late ? `, ${x.t.late} late` : ''}`}`;
  const turn = 'grid size-8 cursor-pointer place-items-center rounded-lg border border-line bg-white text-navy hover:border-navy disabled:cursor-default disabled:opacity-35';
  return <section aria-label="Year" data-card="" className="mb-4 bg-white px-3 pb-3 pt-3 sm:px-5"><div className="mb-2.5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm"><span className="flex items-center gap-2.5"><strong className="serif text-xl leading-none" data-year-pct="">{all.pct ?? 0}%</strong><span>{words(all)} in {y}{all.late > 0 && <strong className="text-red">, {all.late} late</strong>}</span></span>
      <span className="hidden flex-wrap gap-x-4 min-[640px]:flex">{([['#23418f', 'Done'], ['#c6d2ec', 'Left'], ...(all.late ? [['#f0b8b0', 'Late']] : [])]).map(([c, l]) => <span key={l} className="inline-flex items-center gap-1.5 text-muted"><span aria-hidden className="size-2.5 rounded-sm" style={{ background: c }} />{l}</span>)}</span>
      <span role="group" aria-label="Choose a year" className="ml-auto flex items-center gap-1.5"><button type="button" className={turn} aria-label="Year before" disabled={at <= 0} onClick={() => setTurned(years[at - 1])}><ChevronLeft size={16} aria-hidden /></button><strong className="w-11 text-center">{y}</strong><button type="button" className={turn} aria-label="Year after" disabled={at >= years.length - 1} onClick={() => setTurned(years[at + 1])}><ChevronRight size={16} aria-hidden /></button></span></div>
    <ol aria-label={`Compliance by month, ${y}`} className="grid grid-cols-12 gap-0.5 sm:gap-1.5">{ms.map((x, i) => <li key={x.m} className="min-w-0"><button type="button" data-bar-month={x.m} aria-label={say(x)} aria-pressed={picked === x.m} onClick={() => onPick(x.m)} className={`group/m relative flex w-full cursor-pointer flex-col items-center rounded-lg pb-1 pt-1 leading-tight ${picked === x.m ? 'bg-[#e4eaf7]' : 'hover:bg-[#eef2fa]'}`}><span className="text-[.7rem] font-semibold sm:text-xs">{x.t.pct === null ? '–' : `${x.t.pct}%`}</span><span className="relative my-1 h-10 w-4 overflow-hidden rounded sm:w-5" style={{ background: x.t.pct === null ? '#eef1f7' : x.t.late ? '#f0b8b0' : '#c6d2ec' }}><span className="score-h absolute inset-x-0 bottom-0 bg-teal" style={{ height: `${x.t.pct ?? 0}%` }} /></span><span className={`text-[.7rem] sm:text-xs ${picked === x.m || x.m === today.slice(0, 7) ? 'font-bold' : ''}`}>{fmtDate(`${x.m}-01`, { month: 'short' })}</span><span className="hidden text-[.7rem] text-muted min-[760px]:block">{x.t.pct === null ? 'None' : `${x.t.done} of ${x.t.all}`}</span><Tip m={x.m} ts={x.ts} t={x.t} side={i < 4 ? 'left-0' : i > 7 ? 'right-0' : 'left-1/2 -translate-x-1/2'} /></button></li>)}</ol></section>;
}
/** In Settings: which day the planner starts to count from. */
export function CountFrom({ id }: { id: string }) {
  const v = compute(id), b = biz(id)!, now = v.today.slice(0, 4), [err, setErr] = useState(''), [busy, setBusy] = useState(false), added = b.added ?? b.tracking_start, born = String(b.profile.formation_date ?? ''), since = [...new Set([added, ...[`${now}-01-01`, `${Number(now) - 1}-01-01`].map((d) => (born > d ? born : d)).filter((d) => d < added)])];
  if (since.length < 2) return null;
  return <section aria-label="Count from" className="rounded-xl bg-amber-wash px-4 py-4"><h2 className="!text-xl">Did you file before you used this app?</h2><p className="mb-3 mt-1">Choose where the deadline planner starts counting. Older deadlines show as late until you tick them.</p><div role="group" aria-label="Start counting from" className="flex flex-wrap gap-2">{since.map((d) => <button key={d} type="button" aria-pressed={b.tracking_start === d} disabled={busy} className={b.tracking_start === d ? 'btn' : 'btn-2'} onClick={() => { setErr(''); setBusy(true); void countFrom(id, d).catch((e) => setErr(e.message)).finally(() => setBusy(false)); }}>{d === added ? `The day I added it, ${fmtDate(d)}` : `From ${fmtDate(d)}`}</button>)}</div>{err && <p role="alert" className="mt-3 rounded-md bg-red-wash px-4 py-2 text-sm text-red">{err}</p>}</section>;
}
