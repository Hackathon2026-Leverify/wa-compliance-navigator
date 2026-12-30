import { api, ApiError, FAILED } from './api';
import type { Biz, ChatMsg, Plan, StartNote, TaskNote } from '@shared/business';
import { accountMode, leave, preview, ready, signedIn } from './account';
import { clearHere, leftHere } from './browser';
import { go, here } from './route';
export type { Biz, ChatMsg, Plan, StartNote, TaskNote };
export interface Me { email: string; name: string; assistant: 'none' | 'basic' | 'search'; /** Runs this site, so may see its numbers. */ admin?: boolean; /** Reminder emails. Missing when the site cannot send email. */ mail?: 'on' | 'off' }

let list: Biz[] = [], where: 'loading' | 'signin' | 'account' | 'error' = 'loading', problem = '', person: Me | null = null;
const subs = new Set<() => void>(); let version = 0;
export const onStore = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const storeVersion = () => version;
const changed = () => { version++; subs.forEach((f) => f()); };
export const businesses = () => [...list].sort((a, b) => a.name.localeCompare(b.name));
export const biz = (id: string) => list.find((b) => b.id === id);
export const status = () => ({ where, problem });
export const me = () => person;
export const mail = () => person?.mail;
export async function setMail(on: boolean) { const r = await api<{ mail: 'on' | 'off' }>('/reminders', { method: 'PUT', body: { on } }); if (person) { person = { ...person, mail: r.mail }; changed(); } }

/** The version of each business the server last confirmed. A save is refused if someone saved a newer one. */
const confirmed = new Map<string, string>(), queue = new Map<string, Promise<void>>();
export async function load() {
  where = 'loading'; problem = ''; changed();
  try {
    if (__LOCAL__) { await ready(); if (accountMode() === 'account' && !(await signedIn())) { person = null; list = []; begun = NONE; where = 'signin'; changed(); return; } }
    person = await api<Me>('/me');
    const [all, note] = await Promise.all([api<Biz[]>('/businesses'), api<StartNote>('/start')]);
    list = all; begun = tidyStart(note); confirmed.clear(); for (const b of all) confirmed.set(b.id, b.updated);
    where = 'account';
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) { person = null; list = []; where = 'signin'; }
    else { where = 'error'; problem = 'Your saved businesses could not be loaded. Nothing was changed.'; }
  }
  changed();
}
export async function signOut() { if (__LOCAL__) await leave(); else await api('/auth/logout', { method: 'POST' }); person = null; list = []; begun = NONE; where = 'signin'; changed(); }

/** Saves one business. Writes for the same business wait for each other, so an older copy cannot win. */
export function save(id: string, edit: (b: Biz) => void, isNew?: Biz): Promise<void> {
  if (where !== 'account') return Promise.reject(new Error('Your saved data has not loaded yet. Reload it first.'));
  const old = biz(id), next = structuredClone(isNew ?? old!); edit(next); next.updated = new Date().toISOString();
  list = isNew ? [...list, next] : list.map((b) => (b.id === id ? next : b)); changed();
  const write = async () => {
    const cur = biz(id); if (!cur) return;
    const base = confirmed.get(id), r = await api<{ updated: string }>(base ? `/businesses/${id}` : '/businesses', { method: base ? 'PUT' : 'POST', body: cur, headers: base ? { 'if-match': `"${base}"` } : {} });
    confirmed.set(id, r.updated);
  };
  const p = (queue.get(id) ?? Promise.resolve()).catch(() => undefined).then(write);
  queue.set(id, p);
  return p.catch((e) => {
    if (biz(id) === next) { list = old ? list.map((b) => (b.id === id ? old : b)) : list.filter((b) => b.id !== id); changed(); }
    throw new Error(e instanceof ApiError && [400, 401, 404, 409, 412, 413, 428].includes(e.status) ? e.message : FAILED);
  });
}
/** New businesses that are still being set up, each with its own answers and ticks. Kept beside the saved businesses, never mixed with them. */
const NONE: StartNote = { type: null, done: {} }; let begun: StartNote = NONE;
export const newId = () => `p${crypto.randomUUID().replaceAll('-', '').slice(0, 16)}`;
const whole = (pick: string | null) => /(^|&)staff=/.test(pick ?? ''), clean = (pick: string) => { const q = new URLSearchParams(pick); for (const k of ['id', 'view', 'g', 's', 'edit']) q.delete(k); return String(q); };
/** An earlier version kept one unfinished plan. It becomes the first in the list. */
const tidyStart = (n: StartNote): StartNote => (n.type && whole(n.type) ? { ...n, type: null, done: {}, plans: [...(n.plans ?? []), { id: newId(), pick: clean(n.type), done: n.done, updated: new Date().toISOString() }] } : n);
export const plans = (): Plan[] => (begun.plans ?? []).filter((p) => !p.opened);
/** The owner's own name for a plan, if they gave one. */
export const planName = (id: string) => begun.plans?.find((p) => p.id === id)?.name ?? '';
/** The plan a saved business was made from, with its ticks. */
export const openedFrom = (id: string): Plan | undefined => begun.plans?.find((p) => p.opened === id);
/** The plan on the screen, from the address. */
const openPlan = () => (['/start', '/onboarding'].includes(here().path) ? new URLSearchParams(here().query).get('id') ?? undefined : undefined);
export const startNote = (id = openPlan()): StartNote => { const p = id && begun.plans?.find((x) => x.id === id); return p ? { type: p.pick, done: p.done } : { type: begun.type, done: begun.done }; };
let saving: Promise<unknown> = Promise.resolve();
async function keepStart(edit: (n: StartNote) => StartNote) {
  const old = begun, next = (begun = edit(begun)); changed();
  const p = saving.catch(() => undefined).then(() => api<StartNote | undefined>('/start', { method: 'PUT', body: begun })); saving = p;
  try { const all = await p; if (all && begun === next) { begun = all; changed(); } } catch { if (begun === next) { begun = old; changed(); } throw new Error('That could not be saved. Try again.'); }
}
const put = (p: Plan) => (n: StartNote): StartNote => ({ ...n, plans: [...(n.plans ?? []).filter((x) => x.id !== p.id), { ...p, updated: new Date().toISOString() }] });
/** The step ticked just now, or the one before when that tick is taken back. */
const lastOf = (old: Plan | undefined, done: Plan['done']): Plan['last'] => { const flat = (d: Plan['done'] = {}) => Object.entries(d).flatMap(([k, v]) => (k.endsWith('-tax') ? [] : v)), was = new Set(flat(old?.done)), now = flat(done), added = now.find((x) => !was.has(x)); return added ? { id: added, at: new Date().toISOString() } : old?.last && now.includes(old.last.id) ? old.last : undefined; };
/** Saves the answers and ticks of a plan. A finished set of answers with no plan yet starts a new one. */
export function saveStart(next: StartNote, id = openPlan()): Promise<void> {
  const old = begun.plans?.find((p) => p.id === id); if (!old && !whole(next.type)) return keepStart((n) => ({ ...n, type: next.type, done: next.done }));
  const key = old ? old.id : id && !begun.gone?.includes(id) && /^p[0-9a-f]{16}$/.test(id) ? id : newId(), p: Plan = { ...old, id: key, pick: clean(next.type ?? old!.pick), done: next.done, last: lastOf(old, next.done), updated: '' };
  const done = keepStart((n) => ({ ...put(p)(n), type: null, done: {} })), r = here();
  if (r.path === '/start' && whole(r.query) && new URLSearchParams(r.query).get('id') !== key) { const q = new URLSearchParams(r.query); q.set('id', key); go(`/start?${q}`, true); }
  return done;
}
export const editPlan = (id: string, change: Partial<Plan>) => { const p = begun.plans?.find((x) => x.id === id); return p ? keepStart(put({ ...p, ...change })) : Promise.resolve(); };
export const removePlan = (id: string) => keepStart((n) => ({ ...n, plans: (n.plans ?? []).filter((p) => p.id !== id), gone: [...(n.gone ?? []), id] }));

/** Businesses made in this browser before the person signed up. */
export const waiting = () => { if (!__LOCAL__ || accountMode() !== 'account' || preview() !== null) return null; const d = leftHere(); return d ? { count: Object.keys(d.businesses).length + (tidyStart(d.start).plans ?? []).length } : null; };
/** Moves them into the account. They leave this browser only after every one is saved. */
export async function moveIn() {
  const d = leftHere(); if (!d) return;
  for (const b of Object.values(d.businesses)) try { const r = await api<{ updated: string }>('/businesses', { method: 'POST', body: b }); confirmed.set(b.id, r.updated); if (!biz(b.id)) list = [...list, b]; } catch (e) { if (!(e instanceof ApiError && e.code === 'exists')) throw new Error('Not everything could be moved. Nothing was lost. Try again.'); }
  await keepStart((n) => ({ ...n, plans: [...(n.plans ?? []), ...(tidyStart(d.start).plans ?? [])] })); clearHere(); changed();
}
export const forgetHere = () => { clearHere(); changed(); };
export async function remove(id: string) { await (queue.get(id) ?? Promise.resolve()).catch(() => undefined); await api(`/businesses/${id}`, { method: 'DELETE' }); confirmed.delete(id); queue.delete(id); list = list.filter((b) => b.id !== id); changed(); }
