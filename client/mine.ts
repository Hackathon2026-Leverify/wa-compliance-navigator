/** What Penny may know about the owner's own businesses: the type, what is done and what is next. Names stay in this browser: each one is sent as “Business 1”, and put back in the answer. */
import { activity } from '@shared/knowledge/activities';
import { planFor, type Pick } from '@shared/journey';
import { card, inGuides, type Mine, type Todo } from '@shared/helper';
import { today } from '@shared/repository';
import { remindBiz } from '@shared/reminders';
import { SIGNUPS } from '@shared/knowledge/register';
import { countOf } from './dash';
import { dutiesOf, structureOf } from './duties';
import { here } from './route';
import { progressOf } from './start';
import { biz, businesses, plans, type Plan } from './store';
import { compute } from './view';
export interface Own { id: string; name: string; plan?: Plan }
export const owned = (): Own[] => [...businesses().map((b) => ({ id: b.id, name: b.name })), ...plans().flatMap((p) => { const x = progressOf(p); return x ? [{ id: p.id, name: x.name, plan: p }] : []; })].slice(0, 12);
/** Penny's card for a registration step. */
export const cardOfStep = (t: string, s: string) => card(s)?.key ?? (s.startsWith('p-') ? `permit.${s.slice(2)}` : card(`start.${t}.${s}`)?.key ?? card(`reg.${SIGNUPS.find((x) => (x.stage ?? x.id) === s)?.id}`)?.key);
const KEY = 'penny-about'; let last = (() => { try { return sessionStorage.getItem(KEY) ?? ''; } catch { return ''; } })();
export const talkAbout = (id: string) => { last = id; try { sessionStorage.setItem(KEY, id); } catch { /* remembered until the page closes */ } };
/** The business on the screen. */
export const onScreen = () => { const r = here(), id = r.path.match(/^\/b\/([^/]+)/)?.[1] ?? (r.path === '/start' ? new URLSearchParams(r.query).get('id') ?? '' : ''); return owned().find((o) => o.id === id); };
/** The one Penny speaks about: on the screen, or else opened last, or else changed last. */
export function active(): Own | undefined {
  const now = onScreen(); if (now) { if (last !== now.id) talkAbout(now.id); return now; }
  const all = owned(), when = (o: Own) => o.plan?.updated ?? biz(o.id)?.updated ?? ''; return all.find((o) => o.id === last) ?? [...all].sort((a, b) => when(b).localeCompare(when(a)))[0];
}
/** Each duty once, with its next open date. Late ones come first. Nothing further away than a year. */
function todoOf(id: string): Todo[] { const seen = new Set<string>(); return remindBiz(biz(id)!, 365).filter((r) => { const k = `${r.title}${r.days !== null && r.days < 0 ? r.due : ''}`; if (r.days === null || seen.has(k)) return false; seen.add(k); return true; }).slice(0, 30).map((r) => ({ title: r.title, due: r.due!, kind: r.kind, key: r.href.match(/[?&]req=([^&]+)/)?.[1] && decodeURIComponent(r.href.match(/[?&]req=([^&]+)/)![1]) })); }
function facts(o: Own, tag: string, on: boolean): Mine {
  if (o.plan) {
    const p = o.plan, x = progressOf(p)!, plan = planFor(Object.fromEntries(new URLSearchParams(p.pick)) as Pick, p.done)!, steps = x.phases.flatMap((f) => f.steps), n = x.next, prev = steps.find((s) => s.s.id === p.last?.id && s.done) ?? steps.filter((s) => s.done).at(-1);
    return { tag, on, fresh: true, type: x.what, staff: plan.staff, starts: plan.began, done: x.done, all: x.all, last: prev?.s.title, next: n && { title: n.s.title, key: cardOfStep(plan.t, n.s.id) }, did: steps.filter((s) => s.done).map((s) => s.s.title), todo: steps.filter((s) => !s.done).map(({ s }): Todo => ({ title: s.title, key: cardOfStep(plan.t, s.id), time: s.time, cost: s.cost, kind: 'step', optional: s.optional })), dates: [...new Map([...plan.dates].reverse().filter((d) => d.due_date >= today()).map((d) => [d.requirement?.code ?? d.title, d])).values()].reverse().slice(0, 12).map((d) => ({ title: d.requirement?.name ?? d.title, due: d.due_date, key: d.requirement?.code })), list: plan.returns.map((r) => r.c).slice(0, 30) };
  }
  const v = compute(o.id), t = countOf(o.id), s = structureOf(o.id), open = v.tasks.filter((k) => k.status === 'open'), next = open.find((k) => k.due_date >= v.today), week = new Date(Date.parse(`${v.today}T12:00:00Z`) + 7 * 864e5).toISOString().slice(0, 10), did = v.tasks.filter((k) => k.status === 'completed').sort((a, b) => (b.completed_at ?? '').localeCompare(a.completed_at ?? '')), title = (k: (typeof open)[number]) => k.requirement?.name ?? 'A task of your own';
  return { tag, on, fresh: false, type: [activity(biz(o.id)!.profile.sub_industry)?.name, s.name].filter(Boolean).join(', '), staff: s.staff, done: t.done, all: t.all, late: open.filter((k) => k.due_date < v.today).length, week: open.filter((k) => k.due_date >= v.today && k.due_date <= week).length, last: did[0] && title(did[0]), next: next && { title: title(next), key: next.requirement?.code, due: next.due_date }, did: [...new Set(did.map(title))].slice(0, 10), todo: todoOf(o.id), check: remindBiz(biz(o.id)!).filter((r) => r.days === null).map((r) => r.title), list: [...new Set(dutiesOf(o.id).groups.flatMap((g) => g.xs.map((d) => d.o.requirement.code)))].slice(0, 30) };
}
const safe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), tagOf = (i: number) => `Business ${i + 1}`;
const ENDING = /[\s,]+(l\.?l\.?c\.?|p\.?l\.?l\.?c\.?|inc\.?|corp(oration)?\.?|co\.?|company|ltd\.?|llp)$/i;
/** Swaps names for labels, and back. “ABC LLC” is also found as “abc”, when it stands before a word such as “company” or keeps its capitals, so that “tax” in a question stays “tax”. */
export function labels(all = owned()) {
  /** Words that only this business has, so “cedar” finds “Cedar Pharmacy”. */
  const own = (core: string, i: number) => core.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 3 && !inGuides(w) && !all.some((o, j) => j !== i && o.name.toLowerCase().includes(w.toLowerCase())));
  const byLength = all.flatMap((o, i) => { const whole = o.name.trim(), core = whole.replace(ENDING, ''); return [{ name: whole, tag: tagOf(i), loose: /\s/.test(whole) }, ...(core !== whole && core.length > 2 ? [{ name: core, tag: tagOf(i), loose: /\s/.test(core) }] : []), ...own(core, i).map((w) => ({ name: w, tag: tagOf(i), loose: true }))]; }).filter((x) => x.name.length > 2).sort((a, b) => b.name.length - a.name.length);
  return {
    hide: (t: string) => byLength.reduce((s, x) => { const at = `(?<![\\p{L}\\p{N}])${safe(x.name)}(?![\\p{L}\\p{N}])`; return s.replace(new RegExp(`${at}(?=\\s+(llc|inc|corp|company|business|ki|ka|ke|mein|me)\\b)`, 'giu'), x.tag).replace(new RegExp(at, x.loose ? 'giu' : 'gu'), x.tag); }, t).replace(/(\bBusiness \d{1,2}\b)(\s+\1)+/g, '$1'),
    show: (t: string) => t.replace(/\*{0,2}\bBusiness (\d{1,2})\b\*{0,2}/g, (m, n) => { const o = all[Number(n) - 1]; return o ? `**${o.name.replace(/[*_`[\]]/g, '')}**` : m; }),
    mine: (about?: string): Mine[] => all.map((o, i) => facts(o, tagOf(i), o.id === about)),
  };
}
