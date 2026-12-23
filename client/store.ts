import { api, ApiError, FAILED } from './api';
import type { Biz, ChatMsg, StartNote, TaskNote } from '@shared/business';
export type { Biz, ChatMsg, StartNote, TaskNote };
export interface Me { email: string; name: string; assistant: 'none' | 'basic' | 'search' }

let list: Biz[] = [], where: 'loading' | 'signin' | 'account' | 'error' = 'loading', problem = '', person: Me | null = null;
const subs = new Set<() => void>(); let version = 0;
export const onStore = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const storeVersion = () => version;
const changed = () => { version++; subs.forEach((f) => f()); };
export const businesses = () => [...list].sort((a, b) => a.name.localeCompare(b.name));
export const biz = (id: string) => list.find((b) => b.id === id);
export const status = () => ({ where, problem });
export const me = () => person;

/** The version of each business the server last confirmed. A save is refused if someone saved a newer one. */
const confirmed = new Map<string, string>(), queue = new Map<string, Promise<void>>();
export async function load() {
  where = 'loading'; problem = ''; changed();
  try {
    person = await api<Me>('/me');
    const [all, note] = await Promise.all([api<Biz[]>('/businesses'), api<StartNote>('/start')]);
    list = all; begun = note; confirmed.clear(); for (const b of all) confirmed.set(b.id, b.updated);
    where = 'account';
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) { person = null; list = []; where = 'signin'; }
    else { where = 'error'; problem = 'Your saved businesses could not be loaded. Nothing was changed.'; }
  }
  changed();
}
export async function signOut() { await api('/auth/logout', { method: 'POST' }); person = null; list = []; begun = { type: null, done: {} }; where = 'signin'; changed(); }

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
    throw new Error(e instanceof ApiError && [400, 401, 409, 412, 413].includes(e.status) ? e.message : FAILED);
  });
}
/** Progress on starting a business that does not exist yet. Kept beside the businesses, never mixed with them. */
let begun: StartNote = { type: null, done: {} };
export const startNote = () => begun;
export async function saveStart(next: StartNote) { const old = begun; begun = next; changed(); try { await api('/start', { method: 'PUT', body: next }); } catch { if (begun === next) { begun = old; changed(); } throw new Error('That could not be saved. Try again.'); } }
export async function remove(id: string) { await (queue.get(id) ?? Promise.resolve()).catch(() => undefined); await api(`/businesses/${id}`, { method: 'DELETE' }); confirmed.delete(id); queue.delete(id); list = list.filter((b) => b.id !== id); changed(); }
