/** The first page once a person has a business: new and existing businesses, each with its name and how much is done. Everything else is inside the business. */
import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Bell, BellRing, Plus, Rocket, Store } from 'lucide-react';
import { toIcs } from '@shared/export';
import { fmtDate } from './components/ui';
import { download } from './download';
import { structureOf } from './duties';
import { go } from './route';
import { tally, yearOf } from './score';
import { iconFor, progressOf } from './start';
import { biz, businesses, editPlan, forgetHere, moveIn, plans, removePlan, waiting, type Plan } from './store';
import { compute, type Task } from './view';
const days = (from: string, to: string) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 864e5);
/** What is late, and what is due within 7 days, for one business. */
function dueSoon(id: string) { const v = compute(id), open = v.tasks.filter((t) => t.status === 'open'), n = (t: Task) => days(v.today, t.due_date); return { open, late: open.filter((t) => n(t) < 0).length, week: open.filter((t) => n(t) >= 0 && n(t) <= 7).length, next: open.find((t) => n(t) >= 0) }; }
/** The bell in the header of a business. */
export function ReminderBell({ id }: { id: string }) {
  const d = dueSoon(id), n = d.late + d.week;
  return <a href={`/b/${id}#reminders`} aria-label={n ? `Reminders: ${n} late or due in 7 days` : 'Reminders: nothing due in 7 days'} className="relative grid size-11 shrink-0 place-items-center rounded-full text-white hover:bg-white/10">{n ? <BellRing size={21} aria-hidden /> : <Bell size={21} aria-hidden />}{n > 0 && <span aria-hidden className="absolute right-0 top-0 grid h-5 min-w-5 place-items-center rounded-full bg-[#b3261e] px-1 text-xs font-bold !text-white">{n}</span>}</a>;
}
/** Inside a business, above its list of what to do now. */
export function Reminders({ id }: { id: string }) {
  const d = dueSoon(id), [err, setErr] = useState(''), name = biz(id)!.name;
  const calendar = () => { setErr(''); const v = compute(id); void download('wa-compliance-reminders.ics', toIcs(d.open.filter((t) => t.due_date >= v.today).map((t) => ({ ...t, id: `${id}-${t.id}`, title: `${name}: ${t.requirement?.name ?? t.title}`, authority: t.requirement?.authority.name ?? '' })), `${name} reminders`, new Date(), [7, 1])).catch((e) => setErr(e.message)); };
  return <section id="reminders" aria-label="Reminders" className={`flex scroll-mt-4 flex-wrap items-center gap-x-4 gap-y-3 rounded-xl px-5 py-4 ${d.late ? 'bg-red-wash' : 'bg-[var(--next)]'}`}><BellRing size={24} aria-hidden className="shrink-0" /><div className="min-w-52 flex-1"><h2 className="!text-lg">Reminders</h2><p>{d.late > 0 && <strong className="text-red">{d.late} late. </strong>}{d.week > 0 ? <strong>{d.week} due in the next 7 days.</strong> : d.next ? <>Nothing {d.late ? 'else ' : ''}is due in the next 7 days. The next date is <strong>{fmtDate(d.next.due_date)}</strong>.</> : 'Nothing is coming up.'}</p>{err && <p role="alert" className="text-sm text-red">{err}</p>}</div>{d.next && <button type="button" className="btn-2 bg-white" onClick={calendar}>Add reminders to my calendar</button>}</section>;
}
const Bar = ({ pct, name, className = 'h-3' }: { pct: number; name: string; className?: string }) => <span role="img" aria-label={`${name}: ${pct}% done`} className={`block overflow-hidden rounded-full bg-[#c6d2ec] ${className}`}><span className="score-w block h-full rounded-full bg-teal" style={{ width: `${pct}%` }} /></span>;
/** Delete, then one clear confirmation in the same place. */
function DeletePlan({ p, name }: { p: Plan; name: string }) {
  const [sure, setSure] = useState(false), [err, setErr] = useState('');
  if (!sure) return <button type="button" className="btn-x" aria-label={`Delete ${name}`} onClick={() => setSure(true)}>Delete</button>;
  return <div role="group" aria-label={`Confirm deleting ${name}`} className="w-full rounded-md bg-red-wash p-3"><p className="text-sm text-red"><strong className="break-words">Delete “{name}”?</strong> Its answers and ticks are deleted too. This cannot be undone.</p><div className="mt-2 flex flex-wrap gap-2"><button type="button" className="btn !bg-red" onClick={() => void removePlan(p.id).catch((e) => setErr(e.message))}>Yes, delete it</button><button type="button" className="btn-2" onClick={() => setSure(false)}>Keep it</button></div>{err && <p role="alert" className="mt-2 text-sm text-red">{err}</p>}</div>;
}
/** The owner's own name for a new business, on its plan page. */
export function PlanName({ id }: { id?: string }) {
  const p = plans().find((x) => x.id === id), [on, setOn] = useState(false), [v, setV] = useState(''), [err, setErr] = useState(''); if (!p) return null;
  if (!on) return <button type="button" className="min-h-8 cursor-pointer font-semibold text-teal-deep hover:underline" onClick={() => { setV(p.name ?? ''); setOn(true); }}>{p.name ? 'Rename' : 'Give it a name'}</button>;
  return <form className="my-2 flex w-full flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); setOn(false); void editPlan(p.id, { name: v.trim().slice(0, 100) || undefined }).catch((x) => { setErr(x.message); setOn(true); }); }}><label><span>Business name</span><input autoFocus maxLength={100} value={v} onChange={(e) => setV(e.target.value)} /></label><button className="btn">Save</button>{err && <p role="alert" className="text-sm text-red">{err}</p>}</form>;
}
const Card = ({ icon, href, name, what, pct, children }: { icon: ReactNode; href: string; name: string; what: string; pct: number; children: ReactNode }) => <li data-card="" className="flex flex-wrap items-center gap-x-5 gap-y-4 bg-white p-5"><span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full bg-teal text-white">{icon}</span><div className="min-w-44 flex-1"><h3 className="!text-xl leading-tight"><a href={href} className="break-words">{name}</a></h3>{what !== name && <p className="text-sm text-muted">{what}</p>}</div><div className="flex w-full items-center gap-3 sm:w-56"><Bar pct={pct} name={name} className="h-3 flex-1" /><strong className="serif w-14 text-right text-2xl leading-none">{pct}%</strong></div><div className="flex flex-wrap items-center gap-2">{children}</div></li>;
/** Everything up to the end of the year being counted, so the first tick always moves the bar. */
const countOf = (id: string) => { const v = compute(id), y = yearOf(v.tasks, v.today); return tally(v.tasks.filter((t) => t.due_date.slice(0, 4) <= y), v.today); };
/** Offers to bring along what was made before signing up. */
function MoveIn() {
  const w = waiting(), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [sure, setSure] = useState(false); if (!w) return null;
  return <section aria-label="Saved in this browser" className="rounded-xl bg-[#fff4d6] px-5 py-4"><h2 className="!text-xl">{w.count} {w.count === 1 ? 'business is' : 'businesses are'} saved only in this browser</h2><p className="mt-1">Move {w.count === 1 ? 'it' : 'them'} to your account to see {w.count === 1 ? 'it' : 'them'} on any device.</p><div className="mt-3 flex flex-wrap gap-2"><button type="button" className="btn" disabled={busy} onClick={() => { setBusy(true); setErr(''); void moveIn().catch((e) => setErr(e.message)).finally(() => setBusy(false)); }}>{busy ? 'Moving…' : 'Move to my account'}</button>{sure ? <button type="button" className="btn !bg-red" onClick={forgetHere}>Yes, delete from this browser</button> : <button type="button" className="btn-2" onClick={() => setSure(true)}>Delete from this browser</button>}</div>{err && <p role="alert" className="mt-2 text-sm text-red">{err}</p>}</section>;
}
let shown: 'new' | 'old' | null = null;
export const showTab = (t: 'new' | 'old') => { shown = t; };
export function Dash({ onAdd, remove }: { onAdd: () => void; remove: (id: string, name: string) => ReactNode }) {
  const list = businesses(), ps = plans().flatMap((p) => { const x = progressOf(p); return x ? [{ p, x }] : []; }), [tab, setTabNow] = useState<'new' | 'old'>(shown ?? (list.length || !ps.length ? 'old' : 'new')), box = useRef<HTMLDivElement>(null), setTab = (t: 'new' | 'old') => { shown = t; setTabNow(t); };
  const share = (d: number, a: number) => (!a ? 0 : d === a ? 100 : d ? Math.max(1, Math.floor((d / a) * 100)) : 0), news = share(ps.reduce((s, q) => s + q.x.done, 0), ps.reduce((s, q) => s + q.x.all, 0)), counts = list.map((b) => countOf(b.id)), olds = share(counts.reduce((s, t) => s + t.done, 0), counts.reduce((s, t) => s + t.all, 0));
  const tabs = [['new', 'New businesses', ps.length, news, Rocket], ['old', 'Existing businesses', list.length, olds, Store]] as const, key = (e: KeyboardEvent) => { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; const t = tab === 'new' ? 'old' : 'new'; setTab(t); box.current?.querySelector<HTMLButtonElement>(`#tab-${t}`)?.focus(); };
  return <div className="space-y-8"><MoveIn />
    <section aria-label="My companies"><h2 className="mb-4 !text-[1.9rem]">My businesses</h2><div ref={box} role="tablist" aria-label="My businesses" onKeyDown={key} className="grid gap-3 sm:grid-cols-2">{tabs.map(([k, name, n, pct, I]) => { const on = tab === k; return <button key={k} id={`tab-${k}`} type="button" role="tab" aria-selected={on} aria-controls="tab-panel" tabIndex={on ? 0 : -1} onClick={() => setTab(k)} className={`flex cursor-pointer items-center gap-4 rounded-2xl p-4 text-left ${on ? 'tab-on' : 'tab-off'}`}><span aria-hidden className={`grid size-12 shrink-0 place-items-center rounded-xl ${on ? 'bg-teal text-white' : 'bg-teal-wash text-teal'}`}><I size={25} /></span><span className="serif min-w-0 flex-1 text-xl font-semibold leading-tight">{name} ({n})</span>{n > 0 && <strong className="text-lg">{pct}%</strong>}</button>; })}</div>
      <div id="tab-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="mt-6"><div className="mb-4 flex justify-end">{tab === 'new' ? <button type="button" className="btn" onClick={() => go('/create')}><Plus size={18} aria-hidden />Start a Business</button> : <button type="button" className="btn" aria-haspopup="dialog" onClick={onAdd}><Plus size={18} aria-hidden />Already a Business</button>}</div>
        {tab === 'new' ? ps.length ? <ul className="grid gap-4">{ps.map(({ p, x }) => { const I = iconFor(x.kind); return <Card key={p.id} icon={<I size={24} />} href={x.href} name={x.name} what={x.what} pct={x.pct}><a href={x.href} className="btn !text-white">Open</a>{x.pct === 100 && <a href={x.move} className="btn-2">Move to existing</a>}<DeletePlan p={p} name={x.name} /></Card>; })}</ul> : <p className="rounded-xl border-2 border-dashed border-line px-5 py-8 text-center">No new business yet. Choose <strong>Start a Business</strong>.</p>
        : list.length ? <ul className="grid gap-4">{list.map((b, i) => <Card key={b.id} icon={<Store size={23} />} href={`/b/${b.id}`} name={b.name} what={structureOf(b.id).name} pct={counts[i].pct ?? 0}><a href={`/b/${b.id}`} className="btn !text-white">Open</a>{remove(b.id, b.name)}</Card>)}</ul> : <p className="rounded-xl border-2 border-dashed border-line px-5 py-8 text-center">No existing business yet. Choose <strong>Already a Business</strong>.</p>}</div></section></div>;
}
