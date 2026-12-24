import { useEffect, useRef, useState } from 'react';
import { MessageCircleQuestion, Search } from 'lucide-react';
import { Md } from './components/markdown';
import { Ext, fmtDate } from './components/ui';
import { ask, askError, canSearch, getSample, NO_CLAUDE } from './ask';
import { OfficialSearch } from './official';
import type { Pick } from '@shared/journey';
import { biz, save, type ChatMsg } from './store';
type Answer = Omit<ChatMsg, 'id' | 'role' | 'at'>;
/** Kept while the page is open, so an answer is still there after looking at a step and coming back. */
const kept = new Map<string, { q: string; shown?: { q: string; a: Answer }; past: ChatMsg[] }>();
const msg = (role: 'user' | 'assistant', content: string, citations: Answer['citations'] = []): ChatMsg => ({ id: crypto.randomUUID(), role, content, citations, at: new Date().toISOString() });

/** One question, one short answer with links to official pages. `of` is a saved business or a plan that is not saved yet. */
export function AskBar({ of, k, about, topic, small, ideas }: { of: string | Pick; /** Tells one business, plan or step from another. */ k: string; about?: string; /** The guide on this page, so the answer stays on it. */ topic?: string; /** One line, without the box around it. */ small?: boolean; ideas: string[] }) {
  if (__LOCAL__) return <OfficialSearch of={of} step={about} />; // fixed when the app is built, so the order of hooks never changes
  const line = small || !!about, mem = kept.get(k) ?? { q: '', past: [] }, [q, setQ] = useState(mem.q), [shown, setShown] = useState(mem.shown), [run, setRun] = useState<{ q: string; stage: string; text: string } | null>(null), [err, setErr] = useState(''), [can, setCan] = useState<'wait' | 'none' | 'basic' | 'search'>('wait'), ctl = useRef<AbortController | null>(null), box = useRef<HTMLDivElement>(null);
  useEffect(() => { let on = true; void (async () => { const s = await getSample(), w = s && (await canSearch()); if (on) setCan(s ? (w ? 'search' : 'basic') : 'none'); })(); return () => { on = false; ctl.current?.abort(); }; }, []);
  const type = (x: string) => { setQ(x); kept.set(k, { ...(kept.get(k) ?? mem), q: x }); };
  async function send(text: string) {
    text = text.trim().slice(0, 500); if (!text || run) return; setErr(''); setShown(undefined); type(text); const c = (ctl.current = new AbortController()); setRun({ q: text, stage: 'Starting…', text: '' });
    try {
      const saved = typeof of === 'string' ? of : null, past = saved ? biz(saved)?.chat ?? [] : (kept.get(k) ?? mem).past, full = about ? `About “${about}”: ${text}` : text;
      const a = await ask(of, past, full, { live: true, short: true, topic, signal: c.signal, onStage: (stage) => setRun((r) => r && { ...r, stage }), onText: (t) => setRun((r) => r && { ...r, text: t }) }), pair = [msg('user', full), msg('assistant', a.content, a.citations)];
      kept.set(k, { q: '', shown: { q: text, a }, past: [...past, ...pair].slice(-8) }); setShown({ q: text, a }); setQ('');
      if (saved && biz(saved)) await save(saved, (b) => { b.chat = [...b.chat, ...pair].slice(-24); }).catch(() => setErr('The answer is here, but it could not be saved to Ask Claude.'));
    } catch (e: any) { setErr(e instanceof Error ? e.message : askError(e)); } finally { setRun(null); }
  }
  const now = run ?? (shown && { q: shown.q, stage: '', text: shown.a.content });
  return <section aria-label="Ask a question" className={line ? '' : 'rounded-xl border-2 border-teal bg-[var(--mint)] p-4'}><form onSubmit={(e) => { e.preventDefault(); void send(q); }}><label htmlFor={`ask-${k}`} className={line ? 'sr-only' : 'serif mb-2 flex items-center gap-2 !text-xl !font-semibold leading-tight'}><MessageCircleQuestion size={22} aria-hidden className="shrink-0 text-teal" />{about ? `Ask about: ${about}` : 'Have a question? Ask here'}</label>
      <div className="flex flex-wrap gap-2"><span className={`relative flex-1 ${line ? 'max-w-md' : 'min-w-52'}`}><Search size={19} aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" /><input id={`ask-${k}`} type="text" autoComplete="off" maxLength={500} value={q} placeholder={about ? 'Ask about this step' : small ? 'Have a question? Ask here' : `For example: ${ideas[0]}`} disabled={can === 'none'} onChange={(e) => type(e.target.value)} className={`${line ? '!min-h-10 !py-1.5 !text-base' : '!min-h-12'} w-full !rounded-full !bg-white !pl-11`} /></span><button className={line ? 'btn !min-h-10 !px-5' : 'btn !min-h-12 !px-7'} disabled={!!run || !q.trim() || can === 'wait' || can === 'none'}>{run ? 'Looking…' : 'Ask'}</button></div></form>
    {can === 'none' ? <p className="mt-2 text-sm">{NO_CLAUDE}</p> : line ? null : !now && <><ul aria-label="Try one" className="mt-3 flex flex-wrap gap-2">{ideas.map((x) => <li key={x}><button type="button" disabled={can === 'wait'} className="min-h-9 cursor-pointer rounded-full border border-[#23418f] bg-white px-3.5 text-left text-sm hover:bg-[#eef2fa]" onClick={() => void send(x)}>{x}</button></li>)}</ul><p className="mt-2.5 text-sm">{can === 'basic' ? 'Answers come from the rules in this app. Searching the official websites is not available here.' : 'Searches IRS and Washington State websites. Leave out names and private numbers.'}</p></>}
    <div ref={box} aria-live="polite">{now && <article className="mt-4 rounded-xl border-2 border-teal bg-white p-4"><p className="mb-2 font-semibold">{now.q}</p>{now.text ? <Md text={now.text} /> : <p className="flex items-center gap-2.5"><span aria-hidden className="size-4 animate-spin rounded-full border-2 border-[#a5b5dc] border-t-teal motion-reduce:animate-none" />{run?.stage}</p>}
      {run ? <button type="button" className="btn-2 mt-3" onClick={() => ctl.current?.abort()}>Stop</button> : shown && <>{shown.a.citations.length > 0 && <div className="mt-3 border-t border-line pt-3 text-sm"><p className="font-semibold">Official pages</p><ul className="mt-1 space-y-1">{shown.a.citations.slice(0, 4).map((c) => <li key={c.source_url}><Ext href={c.source_url}>{c.title}</Ext>{c.kind === 'live' && c.retrieved_at && <span className="text-muted">. Found {fmtDate(c.retrieved_at.slice(0, 10))}</span>}</li>)}</ul></div>}<p className="mt-3 text-sm text-muted">Claude wrote this and can be wrong. Check the official page before you file or pay.</p></>}</article>}
      {err && <p role="alert" className="mt-3 rounded-md bg-red-wash px-4 py-2 text-sm text-red">{err}</p>}</div></section>;
}
