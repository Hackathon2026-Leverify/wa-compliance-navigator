/** Counts for the people who run the site: visitors, users and businesses. Kept as empty marks named by day, so no page views, addresses or devices are stored. */
import type { Plan } from '../shared/business';
import { today } from '../shared/repository';
import type { Person, Shelf } from './data';
export interface Stats { at: string; visitors: { total: number; month: number; today: number }; users: { registered: number; /** Finished signing up and opened the app at least once. */ seen: number; week: number; month: number; /** Opened the app before, but not in the last 30 days. */ left: number }; profiles: { /** New and existing businesses that were deleted. */ deleted: number; total: number; fresh: number; existing: number; owners: number }; days: { day: string; visitors: number; users: number }[]; /** True for the made-up numbers of the check copy. */ sample?: boolean }
export const visitorId = /^[0-9a-f]{32}$/;
const once = (s: Shelf, key: string) => s.set(key, 1, { onlyIfNew: true });
/** One mark for the visitor, and one for the day. A second visit on the same day changes nothing. */
export const visited = async (s: Shelf, id: string) => { await Promise.all([once(s, `s/visitor/${id}`), once(s, `s/visit/${today()}/${id}`)]); };
export const used = async (s: Shelf, id: string) => { await Promise.all([once(s, `s/user/${id}`), once(s, `s/use/${today()}/${id}`)]); };
/** Remembers that a business was deleted, by its random id only. */
export const deleted = (s: Shelf, id: string) => once(s, `s/deleted/${id}`);
/** Set ADMIN_EMAILS on Netlify, or give a user the role “admin” in Netlify Identity. People cannot give themselves either. */
export const isAdmin = (p: Person, emails: string | undefined) => p.confirmed && ((emails ?? '').toLowerCase().split(/[,\s]+/).filter(Boolean).includes(p.email.toLowerCase()) || p.roles.includes('admin'));
const back = (n: number) => new Date(Date.parse(`${today()}T12:00:00Z`) - n * 864e5).toISOString().slice(0, 10);
export async function inBatches<T, R>(xs: T[], size: number, f: (x: T) => Promise<R>): Promise<R[]> { const out: R[] = []; for (let i = 0; i < xs.length; i += size) out.push(...(await Promise.all(xs.slice(i, i + size).map(f)))); return out; }
export async function stats(s: Shelf, countUsers?: () => Promise<number>): Promise<Stats> {
  const [marks, saved, known] = await Promise.all([s.keys('s/'), s.keys('u/'), countUsers?.().catch((e) => { console.error('admin users', (e as Error).message.slice(0, 120)); return 0; }) ?? 0]);
  const count = (p: string) => marks.filter((k) => k.startsWith(p)).length, people = (p: string, days: number) => new Set(marks.filter((k) => k.startsWith(p) && k.slice(p.length, p.length + 10) > back(days)).map((k) => k.slice(p.length + 11))).size;
  const owned = saved.filter((k) => /^u\/[^/]+\/b\//.test(k)), starts = await inBatches(saved.filter((k) => k.endsWith('/start')), 20, async (k) => ({ k, ...((d) => ({ n: ((d?.plans ?? []) as Plan[]).filter((p) => !p.opened).length, gone: (d?.gone ?? []).length as number }))((await s.get(k))?.data) })), fresh = starts.reduce((n, x) => n + x.n, 0), seen = count('s/user/'), month = people('s/use/', 30);
  return { at: new Date().toISOString(), visitors: { total: count('s/visitor/'), month: people('s/visit/', 30), today: count(`s/visit/${today()}/`) }, users: { registered: Math.max(known, seen), seen, week: people('s/use/', 7), month, left: Math.max(0, seen - month) },
    profiles: { deleted: count('s/deleted/') + starts.reduce((n, x) => n + x.gone, 0), total: owned.length + fresh, fresh, existing: owned.length, owners: new Set([...owned.map((k) => k.split('/')[1]), ...starts.filter((x) => x.n).map((x) => x.k.split('/')[1])]).size }, days: Array.from({ length: 30 }, (_, i) => back(29 - i)).map((day) => ({ day, visitors: count(`s/visit/${day}/`), users: count(`s/use/${day}/`) })) };
}
