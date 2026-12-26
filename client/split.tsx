// A list on the left, the chosen item on the right.
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { ChevronRight, type LucideIcon } from 'lucide-react';
import { fmtDate } from './components/ui';

/** Room for the headings on the left and their steps on the right. */
const ROOM = '(min-width: 900px)';
export const useRoom = () => useSyncExternalStore((f) => { const m = matchMedia(ROOM); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, () => matchMedia(ROOM).matches);
/** The heading chosen last in each list, so it is still open after looking at a step and coming back. */
export const chosen = new Map<string, string>();
export interface Head { key: string; title: string; side: string; items: ReactNode; I: LucideIcon; color?: string; share?: number }
/** Headings stay on the left. The steps of the chosen one are on the right. */
export function Split({ name, lead, heads, now, pick, pid = 'split-panel', short }: { /** Tells two of these on one page apart. */ pid?: string; /** On a page with more below, a long guide scrolls inside its own box. */ short?: boolean; name: string; /** Above the headings, such as the month they belong to. */ lead?: string; heads: Head[]; now: string; pick: (key: string) => void }) {
  const on = heads.find((h) => h.key === now) ?? heads[0], box = useRef<HTMLDivElement>(null), was = useRef(on?.key);
  // A new choice is read from its first line, also after scrolling down a long one.
  useEffect(() => { if (was.current === on?.key) return; was.current = on?.key; if (box.current && box.current.getBoundingClientRect().top < 0) box.current.scrollIntoView({ block: 'start' }); }, [on?.key]);
  if (!on) return null;
  return <div ref={box} className="grid scroll-mt-4 grid-cols-[minmax(0,1fr)] items-start gap-5 min-[900px]:grid-cols-[19rem_minmax(0,1fr)]"><nav aria-label={name} className="-m-1 p-1 min-[900px]:sticky min-[900px]:top-3 min-[900px]:max-h-[calc(100dvh-1.5rem)] min-[900px]:overflow-y-auto">{lead && <h2 className="mb-3">{lead}</h2>}<ul className="space-y-3">{heads.map((h) => { const it = h === on; return <li key={h.key}><button type="button" aria-expanded={it} aria-controls={pid} onClick={() => pick(h.key)} className={`flex min-h-20 w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-left ${it ? 'split-on' : 'tab-off'}`}><span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full text-white" style={{ background: it ? '#ffffff' : h.color ?? '#23418f', color: it ? h.color ?? '#23418f' : undefined }}><h.I size={22} /></span><span className="min-w-0 flex-1"><span className="serif block text-lg font-semibold leading-tight">{h.title}</span><span className="mt-1.5 flex items-center gap-2 text-sm">{h.share !== undefined && <span aria-hidden className="h-2 w-16 shrink-0 overflow-hidden rounded-full" style={{ background: it ? '#5f7bc4' : '#c6d2ec' }}><span className="score-w block h-full rounded-full" style={{ width: `${h.share}%`, background: it ? '#ffffff' : '#23418f' }} /></span>}{h.side}</span></span><ChevronRight size={20} aria-hidden className={`shrink-0 ${it ? '' : 'opacity-40'}`} /></button></li>; })}</ul></nav>
    <section id={pid} key={on.key} aria-label={on.title} tabIndex={short ? 0 : undefined} className={`min-w-0 rounded-xl border border-[var(--edge)] bg-white px-5 pb-3 pt-4 ${short ? 'min-[900px]:max-h-[36rem] min-[900px]:overflow-y-auto' : ''}`}><div className="mb-4 flex items-baseline justify-between gap-3"><h3 className="!text-[1.45rem] leading-tight">{on.title}</h3><span className="shrink-0 text-sm">{on.side}</span></div>{on.items}</section></div>;
}
/** One deadline in the list of an agency. */
export interface Due { id: string; date?: string; name: string; sub?: string; off?: boolean; tone?: string }
export interface DueHead { key: string; title: string; side: string; I: LucideIcon; color?: string; rows: Due[]; foot?: ReactNode }
const FEW = 6;
/** The dates of one agency as cards. All of them stay in sight above the guide of the chosen one. */
function DueList({ name, rows, on, pick }: { name: string; rows: Due[]; on: Due; pick: (id: string) => void }) {
  const [all, setAll] = useState(false), full = all || rows.indexOf(on) >= FEW;
  return <div className="mb-6"><ul aria-label={`${name}: deadlines`} className="grid gap-2.5 sm:grid-cols-2">{(full ? rows : rows.slice(0, FEW)).map((d) => { const it = d === on; return <li key={d.id}><button type="button" aria-pressed={it} onClick={() => pick(d.id)} className={`flex h-full w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left ${it ? 'tab-on' : 'tab-off'}`}>{d.date && <span className={`w-14 shrink-0 rounded-md py-1 text-center font-bold leading-tight ${d.off ? 'bg-[#e9edf2] text-muted' : d.tone ?? 'bg-teal-wash text-teal-deep'}`}><span className="block text-xs">{fmtDate(d.date, { month: 'short' })}</span><span className="block text-lg">{Number(d.date.slice(8))}</span></span>}<span className="min-w-0 flex-1 leading-snug"><span className="block font-semibold">{d.name}</span>{d.sub && <span className="block text-sm text-muted">{d.sub}</span>}</span></button></li>; })}</ul>
    {rows.length > FEW && <button type="button" className="mt-2 min-h-10 cursor-pointer text-sm font-semibold text-teal-deep underline" onClick={() => setAll(!all)}>{full ? 'Show fewer dates' : `Show ${rows.length - FEW} later dates`}</button>}</div>;
}
/** Agencies on the left. On the right, the dates of the chosen agency and how to do the chosen one, all on one page. */
export function DueSplit({ name, lead, heads, now, agency, pick, guide, ...more }: { pid?: string; short?: boolean; name: string; lead?: string; heads: DueHead[]; now?: string; agency?: string; pick: (id: string, key: string) => void; guide: (d: Due) => ReactNode }) {
  const h = heads.find((x) => x.rows.some((d) => d.id === now)) ?? heads.find((x) => x.key === agency) ?? heads[0]; if (!h) return null;
  const on = h.rows.find((d) => d.id === now) ?? h.rows[0];
  return <Split {...more} name={name} lead={lead} now={h.key} pick={(k) => pick(heads.find((x) => x.key === k)!.rows[0].id, k)} heads={heads.map((x) => ({ ...x, items: x === h && <><DueList key={x.key} name={x.title} rows={x.rows} on={on} pick={(id) => pick(id, x.key)} /><section key={on.id} aria-label="How to do it" className="border-t-2 border-teal pt-4"><h4 className="serif mb-1 text-2xl font-semibold leading-tight">{on.name}</h4>{guide(on)}</section>{x.foot && <div className="mb-3 flex flex-wrap gap-2 border-t border-line pt-4">{x.foot}</div>}</> }))} />;
}
