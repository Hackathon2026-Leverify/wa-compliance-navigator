/** The chat with Penny, on every screen. The question goes to this site's own small server, which holds the key. If that is not available, the app's guides answer. */
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ExternalLink, Minus, Pencil, Send, X } from 'lucide-react';
import { planFor, planHref, type Pick } from '@shared/journey';
import { activity } from '@shared/knowledge/activities';
import { SIGNUPS } from '@shared/knowledge/register';
import { card, guide, hidePrivate, plainAnswer, type Ask, type Reply, type Section } from '@shared/helper';
import { businessAnswer, levelAnswer, mentions, personal, signInFirst, unsureLead } from '@shared/about';
import { Md } from './components/markdown';
import { active, cardOfStep, labels, onScreen, owned, talkAbout } from './mine';
import { dutiesOf, structureOf } from './duties';
import { pickOf } from './owned';
import type { StartType } from '@shared/knowledge/start';
import { Penny } from './penny';
import { companyName } from './questions';
import { useRoute, type Route } from './route';
import { biz, startNote, status } from './store';
import { compute } from './view';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const SCREENS: Record<string, string> = { '': 'Home', '/planner': 'Deadline planner', '/score': 'My compliance', '/permits': 'Registrations and licenses', '/profile': 'Business details', '/settings': 'Settings' }, PLAN: Record<string, string> = { '1': 'Registration process', '2': 'Taxes you pay', '3': 'Returns you file', '4': 'Deadline planner' };
interface Msg { role: 'user' | 'assistant'; content: string; reply?: Reply; note?: string }
export interface Where { ask: Omit<Ask, 'question' | 'past'>; ideas: string[]; /** The business Penny speaks about. */ on?: string; href: (key: string) => string | undefined }
/** What is on the screen, and what is known about the business. Never its name, sales or any other amount. */
export function where(r: Route): Where {
  const q = Object.fromEntries(new URLSearchParams(r.query)), open = r.path.match(/^\/b\/([^/]+)(\/how|\/planner|\/permits)?/), front = r.path === '/businesses', act = front ? active() : onScreen(), id = open && biz(open[1]) ? open[1] : front && act && !act.plan ? act.id : undefined;
  const first = (k: string) => (/^(start|reg|company\.types)/.test(k) ? '/create' : undefined);
  if (id) {
    const v = compute(id), s = structureOf(id), codes = new Set(dutiesOf(id).groups.flatMap((g) => g.xs.map((x) => x.o.requirement.code))), todo = v.tasks.filter((t) => t.status === 'open' && t.requirement), late = todo.filter((t) => t.due_date < v.today).slice(0, 4), soon = todo.filter((t) => t.due_date >= v.today).slice(0, 8), page = open?.[2] === '/permits' ? (q.s ? (q.view !== '1' ? q.s : cardOfStep((pickOf(id)?.q.type ?? 'llc') as StartType, q.s)) : undefined) : open?.[2] ? q.req ?? v.tasks.find((t) => t.id === q.task)?.requirement?.code : undefined;
    return { on: id, ask: { page, screen: front ? 'First page' : `${SCREENS[r.path.slice(`/b/${id}`.length)] ?? 'A guide'}, in a saved business`, about: { company: s.name, kind: activity(biz(id)!.profile.sub_industry)?.name, staff: s.staff }, dates: [...late, ...soon].map((t) => ({ key: t.requirement!.code, due: t.due_date })) }, href: (k) => (codes.has(k) || v.obligations.some((o) => o.requirement.code === k) ? `/b/${id}/how?req=${encodeURIComponent(k)}` : undefined),
      ideas: page && card(page) ? ['Explain this in simple words', 'What do I need before I start?', 'How do I pay?'] : ['What is still left to do?', 'What is due next?', 'Which taxes do I pay?'] };
  }
  const mine = front && act?.plan ? { ...Object.fromEntries(new URLSearchParams(act.plan.pick)), id: act.id } as Pick : r.path === '/start' ? (q as Pick) : null, p = mine && planFor(mine, startNote(mine.id).done);
  if (p) {
    const steps = p.phases.flatMap((f) => f.steps.map((x) => ({ x, n: f.n }))), stepOf = (k: string) => { const [a, b, c] = k.split('.'), want = a === 'start' ? c : a === 'permit' ? `p-${b}` : a === 'reg' ? SIGNUPS.find((s) => s.id === b)?.stage ?? b : ''; return steps.find((s) => s.x.id === want); };
    const at = (!front && q.s && cardOfStep(p.t, q.s.split('@')[0])) || undefined, base: Pick = { ...mine, edit: undefined };
    return { on: act?.id, ask: { page: at, screen: front ? 'First page' : `The plan for a new business${q.view && PLAN[q.view] ? `, heading “${PLAN[q.view]}”` : ''}`, about: { company: companyName(p.t, p.tax), kind: p.k.name, staff: p.staff, plan: true }, dates: p.dates.slice(0, 8).filter((d) => d.requirement).map((d) => ({ key: d.requirement!.code, due: d.due_date })) }, href: (k) => { const s = stepOf(k), x = p.returns.find((y) => y.c === k); return s ? planHref({ ...base, view: '1', g: String(s.n), s: s.x.id }) : x ? planHref({ ...base, view: '3', g: x.k, s: x.c }) : undefined; },
      ideas: at ? ['Explain this in simple words', 'How much does it cost?', 'What do I need before I start?'] : ['What is still left to do?', 'How long will it take?', 'What should I do next?'] };
  }
  return { ask: { screen: r.path === '/create' ? 'Start a business, choosing a company type' : r.path === '/onboarding' ? 'Already have a business, the short questions' : r.path === '/businesses' ? 'First page' : undefined }, href: first, ideas: ['How do I use this app?', 'Which company type suits me?', 'How much does an LLC cost?'] };
}
const NOTE: Record<string, string> = { limit: 'The AI limit is reached for now. This is the closest guide in the app.', not_set_up: 'My AI is not switched on yet. This is the closest guide in the app.', bad_key: 'My AI is not switched on yet. This is the closest guide in the app.' }, NOTE_ELSE = 'I could not reach my AI just now. This is the closest guide in the app.';
export interface Turn { role: 'user' | 'assistant'; content: string }
/** One answer. What is done and what is next comes straight from the saved business; everything else goes to the AI with the same facts. */
export async function answer(at: Where, question: string, past: Turn[], signal: AbortSignal): Promise<{ reply: Reply; note?: string }> {
  const l = labels(), a: Ask = { ...at.ask, question: l.hide(question), past: past.map((m) => ({ role: m.role, content: l.hide(m.content).slice(0, 1500) })), ...(status().where === 'account' ? { mine: l.mine(at.on) } : {}) }, named = (r: Reply): Reply => ({ ...r, text: l.show(r.text) });
  if (!a.mine && personal(a.question)) return { reply: levelAnswer(a.question) ?? signInFirst(question) };
  const own = businessAnswer(a); if (own) return { reply: named(own) };
  /** A question about the owner's business never ends in a bare apology: what is known about it is shown instead. */
  const help = (r: Reply): Reply => { if (!r.sorry || !a.mine?.length || !mentions(a.question)) return named(r); const b = businessAnswer(a, true)!; return named({ ...b, text: `${unsureLead(question)}\n\n${b.text}` }); }, sent = { ...a, mine: a.mine?.map(({ dates: _, ...m }) => (m.on || a.question.includes(m.tag) ? m : { ...m, did: undefined, todo: undefined, check: undefined, list: undefined })) };
  let why = '';
  try {
    const r = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(sent), signal }), b = (await r.json().catch(() => null)) as (Reply & { error?: string }) | null;
    if (r.ok && b?.text) return { reply: help(b) }; why = b?.error ?? (r.status === 429 ? 'limit' : '');
  } catch (e) { if (signal.aborted) throw e; }
  const last = plainAnswer(a); return { reply: help(last), note: last.sorry && a.mine?.length && mentions(a.question) ? undefined : NOTE[why] ?? NOTE_ELSE };
}
/** The owner's own next date for a guide, in words. */
export const dueOf = (at: Where) => (k: string) => at.ask.dates?.find((d) => d.key === k)?.due.replace(/^(\d+)-(\d+)-(\d+)$/, (_, y, mo, d) => `${MONTHS[Number(mo) - 1]} ${Number(d)}, ${y}`);
/** Forgets the conversation, for example when someone signs out on a shared computer. */
export const forgetChat = () => { try { sessionStorage.removeItem(KEY); sessionStorage.removeItem('penny-about'); } catch { /* nothing was kept */ } };
const KEY = 'penny-chat', MET = 'penny-met', read = (): Msg[] => { try { return JSON.parse(sessionStorage.getItem(KEY) ?? '[]') as Msg[]; } catch { return []; } }, met = () => { try { return localStorage.getItem(MET) === '1'; } catch { return true; } };
export function Chat() {
  const route = useRoute(), [, setTold] = useState(0), at = where(route), [open, setOpen] = useState(false), [hello, setHello] = useState(() => !met()), [msgs, setMsgs] = useState(read), [q, setQ] = useState(''), [busy, setBusy] = useState(false), [edit, setEdit] = useState<{ i: number; text: string } | null>(null), [fresh, setFresh] = useState(false), openNow = useRef(false); openNow.current = open;
  const box = useRef<HTMLInputElement>(null), face = useRef<HTMLButtonElement>(null), log = useRef<HTMLDivElement>(null), ctl = useRef<AbortController | null>(null), last = useRef<HTMLDivElement>(null);
  useEffect(() => { try { sessionStorage.setItem(KEY, JSON.stringify(msgs.slice(-20))); } catch { /* the chat still works, it is only not kept */ } }, [msgs]);
  useEffect(() => { if (open) box.current?.focus({ preventScroll: true }); }, [open]);
  useEffect(() => { const el = log.current; if (!el || !open) return; el.scrollTop = busy || !last.current ? el.scrollHeight : last.current.offsetTop - 12; }, [msgs, busy, open]); // a new answer is read from its first line
  useEffect(() => () => ctl.current?.abort(), []);
  const greeted = () => { setHello(false); try { localStorage.setItem(MET, '1'); } catch { /* shown again next time */ } };
  const show = () => { greeted(); setFresh(false); setOpen(true); }, hide = () => { setOpen(false); setTimeout(() => face.current?.focus(), 0); };
  /** Sends a question. With `from`, the conversation goes back to that question, which is asked again in its new words. */
  async function send(text: string, from = msgs.length) {
    text = hidePrivate(text.trim().slice(0, 500)); if (!text || (busy && from === msgs.length)) return; ctl.current?.abort(); const kept = msgs.slice(0, from), past = kept.slice(-4).map((m) => ({ role: m.role, content: m.content.slice(0, 1500) }));
    setQ(''); setEdit(null); setBusy(true); setMsgs([...kept, { role: 'user', content: text }]); const c = (ctl.current = new AbortController());
    try { const { reply, note } = await answer(at, text, past, c.signal); if (ctl.current !== c) return; setMsgs((m) => [...m, { role: 'assistant', content: reply.text, reply, note }]); if (!openNow.current) setFresh(true); } catch { /* cleared or changed while waiting */ } finally { if (ctl.current === c) setBusy(false); }
  }
  const clear = () => { ctl.current?.abort(); ctl.current = null; setBusy(false); setEdit(null); setMsgs([]); box.current?.focus(); }, small = () => { if (matchMedia('(max-width: 639px)').matches) setOpen(false); };
  if (!open) return <div className="fixed bottom-4 right-4 z-30 flex items-end gap-2 print:hidden">
    {hello && !['/businesses', '/privacy', '/terms'].includes(route.path) && <div className="relative mb-5 hidden max-w-60 rounded-2xl rounded-br-sm border border-[var(--edge)] bg-white py-3 pl-4 pr-9 text-[15px] leading-snug shadow-xl sm:block">Hello, I’m Penny. Ask me about IRS and Washington State compliance.<button type="button" aria-label="Close this message" onClick={greeted} className="absolute right-1 top-1 grid size-8 cursor-pointer place-items-center text-muted hover:text-ink"><X size={16} aria-hidden /></button></div>}
    <button ref={face} type="button" onClick={show} aria-haspopup="dialog" className="group flex cursor-pointer flex-col items-center"><span className="grid size-16 place-items-center overflow-hidden rounded-full border-[3px] border-white bg-[#cfdcf5] shadow-[0_8px_24px_-6px_rgb(14_20_48/.55)] group-hover:bg-[var(--next)]"><Penny bust size={58} mood={hello ? 'hello' : 'calm'} /></span><span className="-mt-2 rounded-full bg-teal px-3 py-0.5 text-sm font-semibold text-white">{fresh ? 'New answer' : msgs.length ? 'Continue chat' : 'Ask Penny'}</span></button></div>;
  const all = owned(), about = all.find((o) => o.id === at.on), choose = !onScreen() && all.length > 1 && route.path === '/businesses';
  return <section role="dialog" aria-label="Ask Penny" onKeyDown={(e) => { if (e.key === 'Escape') hide(); }} className="fixed inset-0 z-40 flex flex-col overflow-hidden bg-white print:hidden sm:inset-auto sm:bottom-4 sm:right-4 sm:h-[min(44rem,calc(100dvh-2rem))] sm:w-[25rem] sm:rounded-2xl sm:border sm:border-[var(--edge)] sm:shadow-[0_30px_80px_-20px_rgb(14_20_48/.6)]">
    <header className="flex items-center gap-3 bg-teal px-4 py-2.5 text-white"><span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-full bg-[#cfdcf5]"><Penny bust size={42} mood={busy ? 'think' : 'calm'} /></span><span className="min-w-0 flex-1"><h2 className="!text-lg !text-white leading-tight">Penny</h2><span className="block text-sm leading-tight">Compliance assistant</span></span>{msgs.length > 0 && <button type="button" onClick={clear} className="min-h-10 cursor-pointer px-2 text-sm font-semibold text-white underline">Clear</button>}<button type="button" aria-label="Minimize" title="Minimize. The conversation stays." onClick={hide} className="grid size-10 cursor-pointer place-items-center rounded-lg text-white hover:bg-white/15"><Minus size={24} aria-hidden /></button></header>
    {about && <div className="flex items-center gap-2 border-b border-line bg-white px-4 py-1.5 text-sm"><span className="shrink-0 text-muted">About</span>{choose ? <select aria-label="Business Penny speaks about" value={about.id} onChange={(e) => { talkAbout(e.target.value); setTold((n) => n + 1); }} className="!min-h-9 min-w-0 flex-1 !py-1 !text-sm font-semibold">{all.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select> : <strong className="min-w-0 truncate py-1">{about.name}</strong>}</div>}
    <div ref={log} className="relative flex-1 space-y-4 overflow-y-auto overscroll-contain bg-paper px-4 py-4" role="log" aria-live="polite" tabIndex={0} aria-label="Conversation">
      {!msgs.length && <div className="flex flex-col items-center pt-2 text-center"><Penny size={124} mood="hello" /><p className="serif mt-3 text-xl">Hello, I’m Penny.</p><p className="mt-1 max-w-72">Ask what to register, pay or file, and I will show you how to do it.</p></div>}
      {msgs.map((m, i) => m.role === 'user' ? edit?.i === i ? <form key={i} aria-label="Edit your question" className="ml-auto w-full max-w-[92%] rounded-2xl border-2 border-teal bg-white p-3" onSubmit={(e) => { e.preventDefault(); void send(edit.text, i); }}><textarea autoFocus aria-label="Your question" rows={2} maxLength={500} value={edit.text} onChange={(e) => setEdit({ i, text: e.target.value })} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setEdit(null); } else if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(edit.text, i); } }} className="w-full !text-base" />{i < msgs.length - 2 && <p className="mt-1 text-xs text-muted">The messages after this one are replaced.</p>}<div className="mt-2 flex justify-end gap-2"><button type="button" className="btn-2 !min-h-9" onClick={() => setEdit(null)}>Cancel</button><button className="btn !min-h-9" disabled={!edit.text.trim()}>Send again</button></div></form>
        : <div key={i} className="ml-auto flex w-fit max-w-[92%] items-center gap-1"><button type="button" aria-label={`Edit: ${m.content}`} title="Edit and send again" onClick={() => setEdit({ i, text: m.content })} className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-muted hover:bg-teal-wash hover:text-teal"><Pencil size={16} aria-hidden /></button><div className="min-w-0 break-words rounded-2xl rounded-br-sm bg-teal px-4 py-2.5 text-white" dir="auto">{m.content}</div></div> : <div key={i} ref={i === msgs.length - 1 ? last : undefined} className="flex items-start gap-2"><span className="mt-0.5 grid size-8 shrink-0 place-items-center overflow-hidden rounded-full bg-[#cfdcf5]"><Penny bust size={30} /></span><div className="min-w-0 flex-1 break-words rounded-2xl rounded-tl-sm border border-line bg-white px-4 py-3 text-[15px]" dir="auto">{m.note && <p className="mb-2 rounded-lg bg-[#fff4d6] px-3 py-1.5 text-sm">{m.note}</p>}<Md text={m.content} />{m.reply && <After r={m.reply} href={at.href} onGo={small} due={dueOf(at)} again={!!m.reply.keys[0] && msgs.slice(0, i).filter((x) => x.reply).at(-1)?.reply?.keys[0] === m.reply.keys[0]} />}</div></div>)}
      {busy && <div className="flex items-center gap-2"><span className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-full bg-[#cfdcf5]"><Penny bust size={30} mood="think" /></span><p className="rounded-2xl rounded-tl-sm border border-line bg-white px-4 py-2.5 text-[15px]">Checking the guides…</p></div>}</div>
    {!busy && !msgs.length && <ul aria-label="Try one" className="flex flex-wrap gap-2 bg-paper px-4 pb-3">{at.ideas.map((x) => <li key={x}><button type="button" onClick={() => void send(x)} className="min-h-9 cursor-pointer rounded-full border border-[#23418f] bg-white px-3 text-left text-sm hover:bg-teal-wash">{x}</button></li>)}</ul>}
    <form onSubmit={(e) => { e.preventDefault(); void send(q); }} className="border-t border-line bg-white px-3 pb-2 pt-3"><div className="flex gap-2"><label className="min-w-0 flex-1"><span className="sr-only">Your question for Penny</span><input ref={box} type="text" autoComplete="off" maxLength={500} value={q} placeholder="Type your question" onChange={(e) => setQ(e.target.value)} className="!min-h-11 w-full !bg-white !text-base" /></label><button className="btn !min-h-11 !px-4" aria-label="Send" disabled={busy || !q.trim()}><Send size={18} aria-hidden /></button></div><p className="mt-1.5 text-center text-xs text-muted">AI can be wrong. Do not type private numbers.</p></form></section>;
}
/** Under each answer: how to file or comply, word for word from the app's guide, then the guide itself and the official page. */
export function After({ r, href, onGo, due, again }: { r: Reply; href: (k: string) => string | undefined; onGo: () => void; /** The owner's own next date for a guide. */ due: (k: string) => string | undefined; /** The same guide was just shown, so it starts closed. */ again: boolean }) {
  if (r.sorry && !r.keys.length) return null;
  const g = r.sorry ? null : guide(r.keys[0]), cs = r.keys.map(card).filter((c) => !!c), here = g ? href(g.key) : undefined, mine = g ? due(g.key) : undefined;
  const inside = [...new Map(cs.flatMap((c) => { const h = href(c!.key); return h && h !== here ? [[h, h === '/create' ? 'Start a business' : c!.title] as const] : []; })).entries()], out = [...new Map(cs.flatMap((c) => c!.links.slice(0, 1)).map((l) => [l.url, l])).values()];
  const row = (s: Section['steps'][number], i: number) => { const h = s.go ? href(s.go) : undefined; return <li key={i} className="pl-1">{h ? <a href={h} onClick={onGo} className="font-semibold">{s.do}</a> : s.do}{s.go && s.how && <span className="block text-muted">{s.how}</span>}</li>; };
  const first = g ? g.steps.slice(0, 6) : [], more = g ? g.steps.slice(6) : [], meta = g ? (mine ? [['Your next date', mine] as [string, string], ...g.meta] : g.meta) : [];
  const body = g && <>{meta.length > 0 && <dl className="mb-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">{meta.map(([l, v]) => <div key={l} className="contents"><dt className="text-muted">{l}</dt><dd className="font-semibold">{v}</dd></div>)}</dl>}
    <ol className="list-decimal space-y-1.5 pl-5">{first.map(row)}</ol>{more.length > 0 && (here ? <a href={here} onClick={onGo} className="mt-2 flex min-h-9 items-center gap-1.5 font-semibold"><ArrowRight size={16} aria-hidden className="shrink-0" />See all {g.steps.length} steps in detail</a> : <details className="mt-1.5"><summary className="min-h-9 cursor-pointer py-1.5 font-semibold text-teal">Show {more.length} more {more.length === 1 ? 'step' : 'steps'}</summary><ol start={7} className="list-decimal space-y-1.5 pl-5">{more.map((s, i) => row(s, i + 6))}</ol></details>)}
    {here && !more.length && <a href={here} onClick={onGo} className="mt-2 flex min-h-9 items-center gap-1.5 font-semibold"><ArrowRight size={16} aria-hidden className="shrink-0" />{here === '/create' ? 'Start a business' : 'Open this guide'}</a>}</>;
  if (!g && !inside.length && !out.length) return null;
  return <div className="mt-3 space-y-2 border-t border-line pt-3 text-sm">{g && (again ? <details><summary className="min-h-9 cursor-pointer py-1.5 text-[15px] font-semibold text-ink">{g.heading}</summary><div className="pt-1">{body}</div></details> : <section aria-label={g.heading}><h3 className="mb-1.5 !text-base">{g.heading}</h3>{body}</section>)}
    {inside.map(([h, t]) => <a key={h} href={h} onClick={onGo} className="flex min-h-9 items-center gap-1.5 font-semibold"><ArrowRight size={16} aria-hidden className="shrink-0" />{t}</a>)}{out.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="flex min-h-9 items-center gap-1.5"><ExternalLink size={15} aria-hidden className="shrink-0" />Official website: {l.name}</a>)}</div>;
}
