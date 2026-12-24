/**
 * The search box on the version hosted as plain files, where Claude is not available. While the owner types, it finds the
 * matching steps in their own plan. Search opens the official pages: only irs.gov and wa.gov, for their kind of business.
 */
import { useId, useState } from 'react';
import { ExternalLink, Search } from 'lucide-react';
import { planFor, planHref, type Pick } from '@shared/journey';
import { activity } from '@shared/knowledge/activities';
import { companyName } from './questions';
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
export function OfficialSearch({ of, step }: { of: string | Pick; step?: string }) {
  const id = useId(), [q, setQ] = useState(''), { hits, context } = about(of), ask = words(q), text = q.trim();
  const best = ask.length ? hits.map((h) => { const n = words(h.name), t = words(h.text), has = (xs: string[], w: string) => xs.some((x) => x.startsWith(w)); return { h, score: ask.reduce((s, w) => s + (has(n, w) ? 2 : has(t, w) ? 1 : 0), 0) }; }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 3).map((x) => x.h) : [];
  const url = officialSearch([step, text].filter(Boolean).join(' '), context);
  return <section aria-label="Search official websites" className="relative w-full max-w-md"><form onSubmit={(e) => { e.preventDefault(); if (text) window.open(url, '_blank', 'noopener,noreferrer'); }}><label htmlFor={id} className="sr-only">Search IRS and Washington State websites</label>
    <div className="flex gap-2"><span className="relative min-w-0 flex-1"><Search size={18} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input id={id} type="text" autoComplete="off" maxLength={200} value={q} placeholder={step ? 'Search about this step' : 'Search official websites'} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') setQ(''); }} className="!min-h-10 w-full !bg-white !py-1.5 !pl-10 !text-base" /></span><button className="btn !min-h-10 !px-4" disabled={!text}>Search</button></div></form>
    {text.length > 1 && <div aria-live="polite" className="absolute inset-x-0 top-full z-10 mt-2 overflow-hidden rounded-xl border border-[var(--edge)] bg-white shadow-xl"><ul>
      {best.map((h) => <li key={h.href} className="border-b border-line"><a href={h.href} onClick={() => setQ('')} className="block px-4 py-2.5 text-ink no-underline hover:bg-teal-wash hover:no-underline"><span className="block font-semibold leading-snug">{h.name}</span><span className="block text-sm text-muted">{h.text}</span></a></li>)}
      <li><a href={url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 px-4 py-2.5 no-underline hover:bg-teal-wash hover:no-underline"><span className="min-w-0 flex-1"><span className="block break-words font-semibold leading-snug">Search “{text}” on official websites</span><span className="block text-sm text-muted">IRS and Washington State pages only, through Google</span></span><ExternalLink size={18} aria-hidden className="shrink-0" /></a></li></ul></div>}</section>;
}
