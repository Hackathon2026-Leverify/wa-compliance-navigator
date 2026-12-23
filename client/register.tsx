import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, ChevronDown, ChevronRight, ClipboardCheck, Clock, CircleDollarSign, ExternalLink, KeyRound, X } from 'lucide-react';
import { SIGNUPS, type Signup } from '@shared/knowledge/register';
import { sources } from '@shared/knowledge/sources';
import { START } from '@shared/knowledge/start';
import { Ext } from './components/ui';
import { buildFacts } from '@shared/engine/facts';
import { setFact, setStep, updateObligation } from './actions';
import { AGENCY, type Agency } from './graphics';
import { AskBar } from './askbar';
import { Detail } from './plan';
import { biz, saveStart, startNote } from './store';
import { ACTIVE, compute, profileOf } from './view';

/** A pop-up window over the page. Closes with the X, Escape or a click outside. */
export function Popup({ title, sub, onClose, wide, children }: { wide?: boolean; title: string; sub?: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => { if (d.open) d.close(); }; }, []);
  return <dialog ref={ref} aria-label={title} onClose={(e) => { if (e.target === ref.current) onClose(); }} onClick={(e) => { if (e.target === ref.current) onClose(); }} className={`m-auto max-h-[92dvh] ${wide ? 'w-[min(1080px,calc(100vw-20px))]' : 'w-[min(760px,calc(100vw-20px))]'} overflow-y-auto rounded-xl bg-paper p-0 text-left text-ink shadow-2xl backdrop:bg-[#0b1a33]/70`}>
    <div className="sticky top-0 z-10 flex items-center gap-3 bg-navy px-4 py-3 sm:px-6"><div className="min-w-0 flex-1"><h2 className="!text-xl !text-white">{title}</h2>{sub && <p className="text-sm text-[#d5deeb]">{sub}</p>}</div><button type="button" onClick={onClose} aria-label="Close window" className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-md text-white hover:bg-white/15"><X size={24} aria-hidden /></button></div>
    <div className="p-4 sm:p-6">{children}</div></dialog>;
}

type Need = 'yes' | 'maybe' | 'no';
interface Row { s: Signup; need: Need; done: boolean; set: (on: boolean) => Promise<unknown> }
/** What this business (or the type being started) has to open, and what is already done. */
function rowsFor(id?: string, type?: string): Row[] {
  if (!id) {
    const t = (type ?? 'llc') as keyof typeof START, note = startNote(), own = new Set(note.done.reg ?? []), stages = new Set(note.done[t] ?? []), company = t === 'llc' || t === 'corp';
    return SIGNUPS.map((s) => { const staged = !!s.stage && START[t].stages.some((x) => x.id === s.stage), key = staged ? t : 'reg', name = staged ? s.stage! : s.id, set = staged ? stages : own;
      return { s, done: set.has(name), need: s.id === 'sos' ? (company ? 'yes' : 'no') : ['saw', 'license', 'mydor'].includes(s.id) || (s.id === 'ein' && t !== 'sole') ? 'yes' : 'maybe', set: (on) => { const n = new Set(set); if (on) n.add(name); else n.delete(name); return saveStart({ ...note, done: { ...note.done, [key]: [...n] } }); } }; });
  }
  const v = compute(id), f = buildFacts(profileOf(id)) as any, ticks = new Set(biz(id)!.tasks.register?.steps ?? []), staff = f.employees_in_wa === true, company = f.entity_type === 'llc' || f.entity_type === 'corporation';
  return SIGNUPS.map((s) => { const o = s.req ? v.obligations.find((x) => x.requirement.code === s.req && ACTIVE.includes(x.result)) : undefined;
    const need: Need = s.id === 'saw' ? 'yes' : s.id === 'sos' ? (company && f.state_of_formation === 'WA' ? 'yes' : 'no') : s.id === 'mydor' ? (v.obligations.some((x) => x.requirement.code === 'wa.dor.business_license' && ACTIVE.includes(x.result)) ? 'yes' : 'maybe') : s.id === 'minor' ? (staff ? 'maybe' : 'no') : s.req ? (o ? 'yes' : v.obligations.some((x) => x.requirement.code === s.req && x.result === 'insufficient_info') ? 'maybe' : 'no') : staff ? 'yes' : 'no';
    if (s.id === 'sos') return { s, need, done: f.entity_registered === true, set: (on) => setFact(id, { entity_registered: on }).then((r) => { if (r.error) throw new Error(r.error); }) };
    return { s, need, done: o ? o.user_status === 'done' : ticks.has(s.n), set: (on) => { if (!o) return setStep(id, 'register', s.n, on); const fd = new FormData(); fd.set('intent', on ? 'done' : 'undo'); fd.set('issued_on', o.issued_on ?? ''); fd.set('expires_on', o.expires_on ?? ''); return updateObligation(id, s.req!, null as any, fd).then((r: any) => { if (r?.error) throw new Error(r.error); }); } }; });
}
function Item({ r, open }: { r: Row; open?: boolean }) {
  const { s } = r, [err, setErr] = useState(''), label = r.need !== 'yes' ? 'Maybe' : s.optional ? 'Optional' : 'Required';
  return <details open={open} className="group/r border-t border-line first:border-0"><summary className="flex items-center gap-3 px-3 py-3 hover:bg-paper sm:px-4">{r.done ? <span className="grid size-7 shrink-0 place-items-center rounded-full bg-teal text-white"><Check size={16} aria-label="Done" /></span> : <span aria-hidden className="size-7 shrink-0 rounded-full border-2 border-[#9aa8ba]" />}<span className="min-w-0 flex-1"><span className="block font-semibold leading-snug text-navy">{s.name}</span><span className="block text-sm leading-snug text-muted">{s.why}</span><span className="text-xs font-bold text-teal-deep sm:hidden">{label}</span></span><span className={`hidden shrink-0 rounded-full sm:block px-2.5 py-0.5 text-xs font-semibold ${r.need === 'yes' && !s.optional ? 'bg-navy text-white' : 'bg-[#e9edf2] text-navy'}`}>{label}</span><ChevronDown size={20} aria-hidden className="shrink-0 text-navy group-open/r:rotate-180" /></summary>
    <div className="bg-paper px-4 py-3">{(r.need !== 'yes' || s.optional) && <p className="mb-2 text-sm"><strong>Who needs it:</strong> {s.who}</p>}{s.ready && <p className="mb-3 text-sm"><strong>Have ready:</strong> {s.ready}</p>}<ol className="space-y-2">{s.steps.map((x, i) => <li key={x} className="flex gap-3"><span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-teal text-sm font-bold text-white">{i + 1}</span><span>{x}</span></li>)}</ol>
      <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm font-semibold text-navy"><span className="flex items-center gap-1.5"><CircleDollarSign size={17} aria-hidden className="text-teal" />{s.cost}</span>{s.time && <span className="flex items-center gap-1.5"><Clock size={17} aria-hidden className="text-teal" />{s.time}</span>}</p>
      <div className="mt-3 flex flex-wrap gap-2"><a href={s.link[1]} target="_blank" rel="noopener noreferrer" className="btn">{s.link[0]}<ExternalLink size={15} aria-hidden /></a><button type="button" className="btn-2" onClick={() => { setErr(''); r.set(!r.done).catch((e: Error) => setErr(e.message)); }}>{r.done ? 'Mark as not done' : 'Mark as done'}</button></div>{err && <p role="alert" className="mt-2 text-sm text-red">{err}</p>}<p className="mt-3 text-xs text-muted">Official source: {s.src.map((k, i) => <span key={k}>{i > 0 && ', '}<Ext href={sources[k].url}>{sources[k].title}</Ext></span>)}</p></div></details>;
}
const ORDER: ('all' | Agency)[] = ['all', 'sos', 'irs', 'dor', 'lni', 'esd', 'pfml', 'dshs'];
function Guide({ id, type, k, onClose }: { id?: string; type?: string; k?: Agency; onClose: () => void }) {
  const [only, setOnly] = useState(k), rows = rowsFor(id, type), must = rows.filter((r) => r.need === 'yes' && !r.s.optional), not = rows.filter((r) => r.need === 'no'), shown = rows.filter((r) => r.need !== 'no' && (!only || r.s.k === only));
  return <Popup title={only ? `How to register: ${AGENCY[only].name}` : 'How to register'} sub={only ? 'Choose one to see the steps.' : `${must.filter((r) => r.done).length} of ${must.length} required done. Choose one to see the steps.`} onClose={onClose}>
    <div className="space-y-4">{ORDER.map((a) => { const xs = shown.filter((r) => r.s.k === a); if (!xs.length) return null; const I = a === 'all' ? KeyRound : AGENCY[a].icon; return <section key={a} aria-label={a === 'all' ? 'Do this first' : `Register with ${AGENCY[a].name}`} data-card="" className="overflow-hidden rounded-lg border border-line bg-white"><h3 data-bar="" className="flex items-center gap-2.5 px-4 py-2 text-base font-bold text-white" style={{ background: a === 'all' ? '#12284c' : AGENCY[a].color, ['--c' as string]: a === 'all' ? '#12284c' : AGENCY[a].color }}><I size={20} aria-hidden />{a === 'all' ? 'Do this first' : AGENCY[a].name}</h3>{xs.map((r) => <Item key={r.s.id} r={r} open={!!only && xs.length === 1} />)}</section>; })}</div>
    {only && !shown.length && <p>Nothing to register with this agency right now.</p>}
    {only ? <button type="button" className="btn-2 mt-4" onClick={() => setOnly(undefined)}>See all agencies</button> : not.length > 0 && <p className="mt-4 text-sm text-muted"><strong>Not needed for you now:</strong> {not.map((r) => r.s.name).join(', ')}.</p>}
    <p className="mt-4 text-xs text-muted">Trades such as electrical and plumbing have their own L&I licenses, which are not covered here. Never type a Social Security number in this app.</p></Popup>;
}
/** Agencies the reader has opened, so they are still open after looking at one registration and coming back. */
const opened = new Set<string>();
const titleOf = (a: 'all' | Agency) => (a === 'all' ? 'State login' : AGENCY[a].name);
/** Every agency as a heading. A click shows what to register there, and each of those opens its own page. */
export function RegisterFolds({ id, k }: { id: string; k?: string }) {
  const rows = rowsFor(id), must = rows.filter((r) => r.need === 'yes' && !r.s.optional), done = must.filter((r) => r.done).length, not = rows.filter((r) => r.need === 'no');
  return <section aria-label="How to register"><div className="mb-1 flex flex-wrap items-baseline justify-between gap-2"><h2>How to register</h2><span className="text-sm">{done} of {must.length} required done</span></div><p className="mb-3 text-sm">Click an agency to see what to register. Then click one to see how to do it.</p>
    {ORDER.map((a) => { const xs = rows.filter((r) => r.need !== 'no' && r.s.k === a), I = a === 'all' ? KeyRound : AGENCY[a].icon, need = xs.filter((r) => r.need === 'yes' && !r.s.optional), ok = need.filter((r) => r.done).length, key = `${id}|${a}`; if (!xs.length) return null; if (k === a) opened.add(key);
      return <details key={key} open={opened.has(key)} onToggle={(e) => { opened[e.currentTarget.open ? 'add' : 'delete'](key); }} className="group/g mb-3 overflow-hidden rounded-xl border-2 border-teal bg-white"><summary className="flex min-h-18 items-center gap-3.5 px-4 py-3 hover:bg-[#d6edea] group-open/g:bg-[var(--pick)]"><span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full text-white" style={{ background: a === 'all' ? '#12284c' : AGENCY[a].color }}><I size={22} /></span><span className="min-w-0 flex-1"><h3 className="!text-xl !font-semibold leading-tight">{titleOf(a)}</h3><span className="block text-sm">{need.length ? (ok === need.length ? 'All done' : `${ok} of ${need.length} done`) : 'Only if you need it'}</span></span>{need.length > 0 && ok === need.length && <Check size={22} aria-hidden className="shrink-0 text-teal" />}<ChevronDown size={24} aria-hidden className="shrink-0 group-open/g:rotate-180" /></summary>
        <ul className="space-y-3 border-t-2 border-teal p-3 sm:p-4">{xs.map((r) => <li key={r.s.id}><a href={`/b/${id}/register?item=${r.s.id}`} className="flex items-center gap-3.5 rounded-xl border-2 border-teal bg-white px-4 py-3 text-ink no-underline hover:bg-[#d6edea] hover:no-underline">{r.done ? <span className="grid size-8 shrink-0 place-items-center rounded-full bg-teal text-white"><Check size={18} aria-label="Done" /></span> : <span aria-hidden className="size-8 shrink-0 rounded-full border-2 border-teal" />}<span className="min-w-0 flex-1"><span className="serif block text-lg font-semibold leading-tight">{r.s.name}</span><span className="block">{r.s.why}</span><span className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">{(r.need !== 'yes' || r.s.optional) && <strong>{r.s.optional && r.need === 'yes' ? 'Optional' : `Only for: ${r.s.who}`}</strong>}<span className="inline-flex items-center gap-1.5"><CircleDollarSign size={16} aria-hidden className="text-teal" />{r.s.cost}</span>{r.s.time && <span className="inline-flex items-center gap-1.5"><Clock size={16} aria-hidden className="text-teal" />{r.s.time}</span>}</span></span><ChevronRight size={20} aria-hidden className="shrink-0" /></a></li>)}</ul></details>; })}
    {not.length > 0 && <p className="text-sm text-muted">Not needed for you now: {not.map((r) => r.s.name).join(', ')}.</p>}</section>;
}
/** One registration on its own page: cost, time, the website and the steps. */
export function RegisterPage({ id, item, k }: { id: string; item?: string; k?: string }) {
  const [err, setErr] = useState(''), rows = rowsFor(id).filter((r) => r.need !== 'no'), xs = ORDER.flatMap((a) => rows.filter((r) => r.s.k === a)), n = xs.findIndex((r) => r.s.id === item), r = xs[n], home = `/b/${id}`, to = (x?: Row) => x && { name: x.s.name, href: `${home}/register?item=${x.s.id}` };
  if (!r) return <div className="mx-auto max-w-3xl"><RegisterFolds id={id} k={k} /></div>;
  const s = r.s;
  return <Detail key={s.id} name={s.name} step={{ id: s.id, key: 'reg', title: s.name, why: s.why, who: s.k === 'all' ? undefined : s.k, other: s.k === 'all' ? 'Washington State' : undefined, ready: s.ready, steps: s.steps, cost: s.cost, time: s.time, link: s.link, src: s.src, optional: r.need !== 'yes' ? `Only for: ${s.who}` : s.optional ? 'Optional' : undefined }} crumbs={[{ name: biz(id)!.name, href: home }, { name: 'How to register', href: `${home}/register?k=${s.k}` }, { name: s.name }]} prev={to(xs[n - 1])} next={to(xs[n + 1])} pos={{ word: 'Registration', n: n + 1, of: xs.length, done: xs.filter((x) => x.done).length }}
    tools={<><button type="button" className="btn-2 !min-h-12 !px-6" onClick={() => { setErr(''); r.set(!r.done).catch((e: Error) => setErr(e.message)); }}>{r.done ? 'Mark as not done' : 'Mark as done'}</button>{err && <p role="alert" className="basis-full text-sm text-red">{err}</p>}</>}
    ask={<div className="mt-8"><AskBar key={s.id} of={id} k={`${id}-${s.id}`} about={s.name} ideas={['How do I do this?', 'How long does it take?', 'What if I am late?']} /></div>} />;
}
/** Opens the registration guide, for one agency or for all of them. */
export function RegisterButton({ id, type, k, className = 'btn-2', children }: { id?: string; type?: string; k?: Agency; className?: string; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  if (__MINT__ && id) return <a href={`/b/${id}/register${k ? `?k=${k}` : ''}`} className={`${className} !no-underline`} aria-label={k ? `How to register: ${AGENCY[k].name}` : undefined}>{children ?? 'How to register'}</a>;
  return <><button type="button" className={className} aria-haspopup="dialog" aria-label={k ? `How to register: ${AGENCY[k].name}` : undefined} onClick={() => setOpen(true)}>{children ?? 'How to register'}</button>{open && <Guide id={id} type={type} k={k} onClose={() => setOpen(false)} />}</>;
}
/** The large entry to the guide. */
export function RegisterCard({ id, type }: { id?: string; type?: string }) {
  const must = rowsFor(id, type).filter((r) => r.need === 'yes' && !r.s.optional), done = must.filter((r) => r.done).length;
  return <RegisterButton id={id} type={type} className="flex w-full cursor-pointer items-center gap-4 rounded-lg border-2 border-teal bg-white px-4 py-4 text-left hover:bg-teal-wash"><span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-lg bg-teal text-white"><ClipboardCheck size={26} /></span><span className="min-w-0 flex-1"><span className="block text-lg font-bold text-navy">How to register</span><span className="block text-sm text-muted">Simple steps for each agency. {done} of {must.length} required done.</span></span><span aria-hidden className="text-2xl text-teal">›</span></RegisterButton>;
}
