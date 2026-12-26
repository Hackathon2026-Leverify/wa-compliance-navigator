/**
 * Stands in for our server when the app is hosted as plain files, for example on Netlify (npm run build:site).
 * Used until sign-up is switched on for the site. Everything stays in this browser, and nothing is sent anywhere.
 */
import { preview } from './account';
import type { Stats } from '../netlify/admin';
import { mergeStart, type Biz, type StartNote } from '@shared/business';
const KEY = 'wa-compliance-v1', FULL = 'This browser would not save that. Its storage may be full or turned off.';
type Data = { businesses: Record<string, Biz>; start: StartNote };
let spare = ''; // only for the preview copy, where a browser may refuse to store anything
const stored = () => { try { return localStorage.getItem(KEY); } catch (e) { if (preview() === null) throw e; return spare; } };
const read = (): Data => { const t = stored(); return t ? JSON.parse(t) : { businesses: {}, start: { type: null, done: {} } }; };
/** What was saved here before the person signed up, to move into their account. */
export const leftHere = (): Data | null => { try { const d = read(); return Object.keys(d.businesses).length || d.start.plans?.length || d.start.type ? d : null; } catch { return null; } };
export const clearHere = () => { try { localStorage.removeItem(KEY); } catch { /* nothing to clear */ } };
const say = (status: number, body?: unknown) => new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const stop = (status: number, code: string, error: string) => say(status, { code, error });
/** Made-up numbers for the copy that is looked at before going live. The page says so. */
const sample = (): Stats => { const days = Array.from({ length: 30 }, (_, i) => ({ day: new Date(Date.now() - (29 - i) * 864e5).toISOString().slice(0, 10), visitors: 6 + ((i * 7) % 11) + Math.floor(i / 3), users: 2 + ((i * 5) % 6) })); return { sample: true, at: new Date().toISOString(), visitors: { total: 412, month: 268, today: days[29].visitors }, users: { registered: 64, seen: 57, week: 23, month: 41, left: 16 }, profiles: { deleted: 9, total: 83, fresh: 35, existing: 48, owners: 52 }, days }; };
export async function answer(path: string, method: string, body: any, seen?: string): Promise<Response> {
  const d = read(), id = path.match(/^\/businesses\/([^/]+)$/)?.[1];
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(d)); return null; } catch { if (preview() !== null) { spare = JSON.stringify(d); return null; } return stop(413, 'full', FULL); } };
  if (path === '/me') return say(200, { email: preview() ?? '', name: '', assistant: 'none', ...(preview() === null ? {} : { admin: true, mail: 'off' }) });
  if (preview() !== null && path === '/admin') return say(200, sample());
  if (preview() !== null && path === '/reminders') return say(200, { mail: body.on ? 'on' : 'off' });
  if (path === '/start') { if (method === 'GET') return say(200, d.start); d.start = mergeStart(d.start, body); return keep() ?? say(200, d.start); }
  if (path === '/businesses' && method === 'GET') return say(200, Object.values(d.businesses));
  if (path === '/businesses' || (id && method === 'PUT')) {
    const key = id ?? (body as Biz).id, cur = d.businesses[key];
    if (id && !cur) return stop(404, 'not_found', 'That business was not found.');
    if (id && `"${cur.updated}"` !== seen) return stop(412, 'stale', 'This business was changed in another window. Reload the page to see the latest, then try again.');
    if (!id && cur) return stop(409, 'exists', 'That business is already saved.');
    const updated = new Date(Math.max(Date.now(), (cur ? Date.parse(cur.updated) : 0) + 1)).toISOString();
    d.businesses[key] = { ...body, updated }; return keep() ?? say(200, { updated });
  }
  if (id && method === 'DELETE') { delete d.businesses[id]; return keep() ?? say(204); }
  return stop(404, 'not_found', 'There is nothing at this address.');
}
