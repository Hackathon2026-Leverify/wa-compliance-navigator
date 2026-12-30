/**
 * Saved businesses for people who signed up on the Netlify site. Each person has their own folder, named by the id that
 * Netlify Identity gives them. The id always comes from Identity itself, never from what the browser says.
 */
import type { Biz, StartNote } from '../shared/business';
import { deleted, isAdmin, stats, used, visited, visitorId } from './admin';
import { canMail, stopPage, type Wants } from './mail';
import { bizInput, businessId, mergeStart, startInput } from '../shared/business';
export interface Kept { data: any; etag?: string }
/** The few things needed from Netlify Blobs, so the rules here can be tested without it. */
export interface Shelf { get(key: string): Promise<Kept | null>; /** False when the condition was not met. */ set(key: string, data: unknown, only: { onlyIfNew: true } | { onlyIfMatch: string }): Promise<boolean>; remove(key: string): Promise<void>; keys(prefix: string): Promise<string[]> }
export interface Person { id: string; email: string; name: string; confirmed: boolean; roles: string[] }
const MOST = 100, say = (status: number, body?: unknown) => new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { ...(body === undefined ? {} : { 'content-type': 'application/json' }), 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' } }), stop = (status: number, code: string, error: string) => say(status, { code, error });

/** Asks Netlify Identity whose sign-in this is. `site` is our own address from Netlify, not from the request, so the question cannot be sent elsewhere. */
export async function whoIs(req: Request, site: string | undefined): Promise<Person | null> {
  const token = req.headers.get('cookie')?.match(/(?:^|;\s*)nf_jwt=([^;]+)/)?.[1]; if (!token || !site) return null;
  const r = await fetch(new URL('/.netlify/identity/user', site), { headers: { authorization: `Bearer ${decodeURIComponent(token)}` }, redirect: 'error', signal: AbortSignal.timeout(6000) });
  if (r.status === 401 || r.status === 403 || r.status === 404) return null; if (!r.ok) throw new Error(`identity ${r.status}`);
  const u = (await r.json()) as any; return typeof u?.id === 'string' && /^[\w-]{8,80}$/.test(u.id) ? { id: u.id, email: String(u.email ?? ''), name: String(u.user_metadata?.full_name ?? ''), confirmed: Boolean(u.confirmed_at), roles: Array.isArray(u.app_metadata?.roles) ? u.app_metadata.roles.map(String) : [] } : null;
}
export async function data(req: Request, shelf: Shelf, site: string | undefined, env: Record<string, string | undefined> = {}, countUsers?: () => Promise<number>): Promise<Response> {
  const path = new URL(req.url).pathname.replace(/^\/api/, ''), write = req.method !== 'GET';
  if (path === '/stop-reminders' && (req.method === 'GET' || req.method === 'POST')) return stopPage(req, shelf); // from an email, so without a sign-in
  if (write) { const from = req.headers.get('origin'), host = req.headers.get('host') ?? new URL(req.url).host; if (!from || !URL.canParse(from) || new URL(from).host !== host) return stop(403, 'origin', 'That request did not come from this site.'); }
  try {
    if (path === '/visit' && req.method === 'POST') { const id = (await req.text()).slice(0, 40); if (!visitorId.test(id)) return stop(400, 'bad_request', 'That could not be read.'); await visited(shelf, id); return say(204); }
    const me = await whoIs(req, site); if (!me) return stop(401, 'signed_out', 'Sign in first.');
    const mine = `u/${me.id}/`, start = `${mine}start`, id = path.match(/^\/businesses\/([^/]+)$/)?.[1], key = id && businessId.safeParse(id).success ? `${mine}b/${id}` : ''; let body: unknown;
    if (req.method === 'POST' || req.method === 'PUT') { const raw = await req.text(); if (raw.length > 900_000) return stop(413, 'too_large', 'This business has too much saved with it.'); try { body = JSON.parse(raw); } catch { return stop(400, 'bad_request', 'That could not be read.'); } }
    if (path === '/me' && !write) {
      await used(shelf, me.id).catch((e) => console.error('count', (e as Error).name)); // counting must never stop someone from opening the app
      return say(200, { email: me.email, name: me.name, assistant: 'none', ...(isAdmin(me, env.ADMIN_EMAILS) ? { admin: true } : {}), ...(canMail(env) && me.confirmed ? { mail: (await shelf.get(`m/${me.id}`)) ? 'on' : 'off' } : {}) });
    }
    if (path === '/admin' && !write) return isAdmin(me, env.ADMIN_EMAILS) ? say(200, await stats(shelf, countUsers)) : stop(403, 'not_admin', 'This page is only for the people who run this site.');
    if (path === '/reminders' && req.method === 'PUT') {
      const on = (body as { on?: unknown } | null)?.on; if (typeof on !== 'boolean') return stop(400, 'bad_request', 'That could not be read.'); const key = `m/${me.id}`; if (!on) { await shelf.remove(key); return say(200, { mail: 'off' }); }
      if (!canMail(env) || !me.confirmed) return stop(409, 'no_mail', 'This site cannot send email yet.'); await shelf.set(key, { email: me.email, stop: crypto.randomUUID().replaceAll('-', '') } satisfies Wants, { onlyIfNew: true }); return say(200, { mail: 'on' });
    }
    if (path === '/start' && !write) return say(200, (await shelf.get(start))?.data ?? { type: null, done: {} });
    if (path === '/start' && req.method === 'PUT') {
      const next = startInput.parse(body) as StartNote;
      for (let i = 0; i < 4; i++) { const cur = await shelf.get(start), all = mergeStart(cur?.data ?? null, next); if (await shelf.set(start, all, cur?.etag ? { onlyIfMatch: cur.etag } : { onlyIfNew: true })) return say(200, all); }
      return stop(409, 'busy', 'That could not be saved. Try again.');
    }
    if (path === '/businesses' && !write) return say(200, (await Promise.all((await shelf.keys(`${mine}b/`)).slice(0, MOST).map((k) => shelf.get(k)))).flatMap((x) => (x ? [x.data] : [])));
    if (path === '/businesses' && req.method === 'POST') {
      const b = bizInput.parse(body) as Biz; if ((await shelf.keys(`${mine}b/`)).length >= MOST) return stop(409, 'full', `You can save up to ${MOST} businesses.`);
      const updated = new Date().toISOString(); return (await shelf.set(`${mine}b/${b.id}`, { ...b, updated }, { onlyIfNew: true })) ? say(201, { updated }) : stop(409, 'exists', 'That business is already saved.');
    }
    if (id && !key) return stop(404, 'not_found', 'That business was not found.');
    if (key && req.method === 'PUT') {
      const seen = new URL(req.url).searchParams.get('seen') || req.headers.get('if-match')?.match(/^(?:W\/)?"(.+)"$/)?.[1]; if (!seen) return stop(428, 'no_version', 'This page is out of date. Reload it, then try again.'); // in the address, because Netlify removes If-Match on the way here
      const b = bizInput.parse(body) as Biz; if (b.id !== id) return stop(400, 'bad_request', 'That is a different business.');
      const cur = await shelf.get(key), old = 'This business was changed in another window. Reload the page to see the latest, then try again.'; if (!cur) return stop(404, 'not_found', 'That business was not found.'); if (cur.data.updated !== seen) return stop(412, 'stale', old);
      const updated = new Date(Math.max(Date.now(), Date.parse(cur.data.updated) + 1)).toISOString(); return cur.etag && (await shelf.set(key, { ...b, updated }, { onlyIfMatch: cur.etag })) ? say(200, { updated }) : stop(412, 'stale', old);
    }
    if (key && req.method === 'DELETE') { const had = await shelf.get(key); await shelf.remove(key); if (had) await deleted(shelf, id!).catch((e) => console.error('count', (e as Error).name)); return say(204); }
    return stop(404, 'not_found', 'There is nothing at this address.');
  } catch (e) {
    if ((e as Error).name === 'ZodError') return stop(400, 'bad_request', 'Some of that could not be saved. Check what you typed.');
    console.error('data', path.replace(/b[0-9a-f]{16}/, ':id'), (e as Error).name, (e as Error).message.slice(0, 120)); return stop(502, 'failed', 'The server could not do that. Try again.');
  }
}
