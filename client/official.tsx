/**
 * The question box on each page of the Netlify version. While the owner types, it finds the matching steps in their own plan.
 * Ask sends the question to Penny and shows her answer right here. Google is only a link under the answer.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { planFor, planHref, type Pick } from '@shared/journey';
import { activity } from '@shared/knowledge/activities';
import { hidePrivate, type Reply } from '@shared/helper';
import { After, answer, dueOf, where } from './chat';
import { Md } from './components/markdown';
import { Penny } from './penny';
import { companyName } from './questions';
import { useRoute } from './route';
import { dutiesOf, structureOf } from './duties';
import { biz, startNote } from './store';
interface Hit { name: string; text: string; href: string }
const SKIP = new Set('a an and are can do does for from get have how i if in is it many me much my need of on or should the to what when where which who will with you your'.split(' ')), words = (t: string) => t.toLowerCase().match(/[a-z0-9]+/g)?.filter((w) => w.length > 1 && !SKIP.has(w)) ?? [];
/** The owner's own steps, returns and duties, and a few plain words about the business. Never its name or any amount. */
function about(of: string | Pick): { hits: Hit[]; context: string } {
  if (typeof of === 'string') { const b = biz(of); return b ? { context: [activity(b.profile.sub_industry)?.name, structureOf(of).name].filter(Boolean).join(' '), hits: dutiesOf(of).groups.flatMap((g) => g.xs.map(({ o }) => ({ name: o.requirement.name, text: g.title, href: `/b/${of}/how?req=${encodeURIComponent(o.requirement.code)}` }))) } : { hits: [], context: '' }; }
  const p = planFor(of, startNote().done); if (!p) return { hits: [], context: '' };
  return { context: `${companyName(p.t, p.tax)} ${p.k.name}`, hits: [...p.phases.flatMap((f) => f.steps.map((x) => ({ name: x.title, text: x.why, href: planHref({ ...of, view: '1', g: String(f.n), s: x.id }) }))), ...p.returns.map((r) => ({ name: r.name, text: 'Return you file', href: planHref({ ...of, view: '3', g: r.k, s: r.c }) }))] };
}
export const officialSearch = (question: string, context: string) => `https://www.google.com/search?q=${encodeURIComponent(`${question} ${context} Washington (site:irs.gov OR site:wa.gov)`.replace(/\s+/g, ' ').trim())}`;
const Face = ({ think }: { think?: boolean }) => <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-[#cfdcf5]"><Penny bust size={33} mood={think ? 'think' : 'calm'} /></span>;
interface Shown { q: string; reply: Reply; note?: string }
export function OfficialSearch({ of, step }: { of: string | Pick; step?: string }) {
  const id = useId(), at = where(useRoute()), [q, setQ] = useState(''), [shown, setShown] = useState<Shown | null>(null), [busy, setBusy] = useState(''), ctl = useRef<AbortController | null>(null), { hits, context } = about(of), ask = words(q), text = q.trim();
  useEffect(() => () => ctl.current?.abort(), []);
  const best = ask.length ? hits.map((h) => { const n = words(h.name), t = words(h.text), has = (xs: string[], w: string) => xs.some((x) => x.startsWith(w)); return { h, score: ask.reduce((s, w) => s + (has(n, w) ? 2 : has(t, w) ? 1 : 0), 0) }; }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 3).map((x) => x.h) : [];
  const url = (x: string) => officialSearch([step, hidePrivate(x)].filter(Boolean).join(' '), context), close = () => { ctl.current?.abort(); ctl.current = null; setBusy(''); setShown(null); setQ(''); };
  /** The same helper as the chat window: Groq writes, a second model checks, and only the app's guides are used. */
  async function send() {
    const mine = hidePrivate(text.slice(0, 400)); if (!mine || busy) return; const c = (ctl.current = new AbortController()), past = shown ? [{ role: 'user' as const, content: shown.q }, { role: 'assistant' as const, content: shown.reply.text.slice(0, 1500) }] : [];
    setBusy(mine); setShown(null); try { const r = await answer({ ...at.ask, question: mine, past }, c.signal); if (ctl.current === c) { setShown({ q: mine, ...r }); setQ(''); } } catch { /* closed while waiting */ } finally { if (ctl.current === c) setBusy(''); }
  }
  const panel = 'absolute left-0 top-full z-20 mt-2 w-full overflow-hidden rounded-xl border border-[var(--edge)] bg-white shadow-xl';
  return <section aria-label="Ask a question" onKeyDown={(e) => { if (e.key === 'Escape') close(); }} className="relative w-full max-w-md"><form onSubmit={(e) => { e.preventDefault(); void send(); }}><label htmlFor={id} className="sr-only">{step ? `Ask Penny about: ${step}` : 'Ask Penny a question'}</label>
    <div className="flex gap-2"><span className="relative min-w-0 flex-1"><Search size={18} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input id={id} type="text" autoComplete="off" maxLength={400} value={q} placeholder={step ? 'Ask about this step' : 'Ask a question'} onChange={(e) => setQ(e.target.value)} className="!min-h-10 w-full !bg-white !py-1.5 !pl-10 !text-base" /></span><button className="btn !min-h-10 !px-4" disabled={!text || !!busy}>Ask</button></div></form>
    {busy ? <div role="status" className={`${panel} flex items-center gap-3 px-4 py-3`}><Face think />Checking the guides…</div>
    : text.length > 1 ? <div className={panel}><ul aria-label="Matching steps">{best.map((h) => <li key={h.href} className="border-b border-line"><a href={h.href} onClick={close} className="block px-4 py-2.5 text-ink no-underline hover:bg-teal-wash hover:no-underline"><span className="block font-semibold leading-snug">{h.name}</span><span className="block text-sm text-muted">{h.text}</span></a></li>)}</ul><button type="button" onClick={() => void send()} className="flex w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left hover:bg-teal-wash"><Face /><span className="min-w-0 break-words font-semibold leading-snug">Ask Penny: “{text}”</span></button></div>
    : shown && <article aria-label="Answer" aria-live="polite" className={`${panel} sm:min-w-[25rem]`}><div className="flex items-center gap-2.5 border-b border-line px-4 py-2.5"><Face /><p className="min-w-0 flex-1 break-words font-semibold leading-snug">{shown.q}</p><button type="button" aria-label="Close the answer" onClick={close} className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg hover:bg-teal-wash"><X size={20} aria-hidden /></button></div>
      <div className="max-h-[60dvh] overflow-y-auto px-4 py-3" tabIndex={0} dir="auto">{shown.note && <p className="mb-2 rounded-lg bg-[#fff4d6] px-3 py-1.5 text-sm">{shown.note}</p>}<Md text={shown.reply.text} /><After r={shown.reply} href={at.href} onGo={close} due={dueOf(at)} again={false} />
        <p className="mt-3 border-t border-line pt-2 text-sm text-muted">AI can be wrong. <a href={url(shown.q)} target="_blank" rel="noopener noreferrer">Look it up on official websites</a> (opens Google).</p></div></article>}</section>;
}
