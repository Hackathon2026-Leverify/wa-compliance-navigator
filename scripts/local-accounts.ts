/**
 * Sign-up, sign-in and saved businesses on one computer, for testing only. It stands in for Netlify Identity and Netlify Blobs,
 * so the app's own pages and rules run unchanged. Everything is in one file, TEST-ACCOUNTS.json. Passwords are kept only as salted hashes.
 * The first account made here is the admin.
 */
import { createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto'; import { copyFileSync, existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { data, type Shelf } from '../netlify/data';
interface User { id: string; email: string; salt: string; hash: string; /** Goes up when a reset link is used, so older sign-ins end. */ v: number; at: string; name: string; roles: string[] }
interface File { secret: string; users: User[]; shelf: Record<string, { data: unknown; etag: string }> }
const b64 = (x: unknown) => Buffer.from(JSON.stringify(x)).toString('base64url'), same = (a: Buffer, b: Buffer) => a.length === b.length && timingSafeEqual(a, b);
const reply = (status: number, body?: unknown) => new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export function localAccounts(file: string, tell: (line: string) => void = console.log) {
  let f: File = { secret: randomBytes(32).toString('base64url'), users: [], shelf: {} }, n = 0;
  if (existsSync(file)) try { const x = JSON.parse(readFileSync(file, 'utf8')); if (!x.secret || !Array.isArray(x.users) || !x.shelf) throw new Error(); f = x; } catch { copyFileSync(file, `${file}.damaged`); tell(`  ${file} could not be read. A copy was kept beside it, and a new one was started.`); }
  const save = () => { writeFileSync(`${file}.tmp`, JSON.stringify(f), { mode: 0o600 }); renameSync(`${file}.tmp`, file); };
  const hash = (p: string, salt: string) => scryptSync(p, salt, 32), sign = (s: string) => createHmac('sha256', f.secret).update(s).digest('base64url');
  const make = (u: User, use: string, seconds: number) => { const s = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: u.id, email: u.email, use, v: u.v, exp: Math.floor(Date.now() / 1000) + seconds })}`; return `${s}.${sign(s)}`; };
  const who = (t: string | null | undefined, use: string) => { const m = t?.match(/^([\w-]+\.([\w-]+))\.([\w-]+)$/); if (!m || !same(Buffer.from(sign(m[1])), Buffer.from(m[3]))) return null; const c = JSON.parse(Buffer.from(m[2], 'base64url').toString()); return c.use === use && c.exp * 1000 > Date.now() ? f.users.find((u) => u.id === c.sub && u.v === c.v) ?? null : null; };
  const tokens = (u: User) => ({ access_token: make(u, 'in', 3600), token_type: 'bearer', expires_in: 3600, refresh_token: make(u, 'again', 30 * 86400) });
  const show = (u: User) => ({ id: u.id, email: u.email, confirmed_at: u.at, created_at: u.at, user_metadata: { full_name: u.name }, app_metadata: { provider: 'email', roles: u.roles } });
  const setPass = (u: User, p: string) => { u.salt = randomBytes(16).toString('hex'); u.hash = hash(p, u.salt).toString('hex'); };
  const shelf: Shelf = { get: async (k) => (Object.hasOwn(f.shelf, k) ? structuredClone(f.shelf[k]) : null), set: async (k, d, only) => { const c = Object.hasOwn(f.shelf, k) ? f.shelf[k] : undefined; if ('onlyIfNew' in only ? c : c?.etag !== only.onlyIfMatch) return false; f.shelf[k] = { data: structuredClone(d), etag: `${Date.now().toString(36)}-${++n}` }; save(); return true; }, remove: async (k) => { delete f.shelf[k]; save(); }, keys: async (p) => Object.keys(f.shelf).filter((k) => k.startsWith(p)) };

  /** Sign-up and sign-in, in the words Netlify Identity uses. */
  async function identity(req: Request): Promise<Response> {
    const at = new URL(req.url).pathname.slice('/.netlify/identity/'.length), raw = req.method === 'GET' ? '' : await req.text(), form = new URLSearchParams(raw); let body: any = {}; if (raw.startsWith('{')) try { body = JSON.parse(raw); } catch { return reply(400, { msg: 'That could not be read.' }); }
    const find = (e: unknown) => f.users.find((u) => u.email === String(e ?? '').trim().toLowerCase()), me = () => who(req.headers.get('authorization')?.replace(/^Bearer /, ''), 'in');
    if (at === 'settings') return reply(200, { external: { email: true, google: false }, disable_signup: false, autoconfirm: true });
    if (at === 'signup' && req.method === 'POST') {
      const email = String(body.email ?? '').trim().toLowerCase(), pass = body.password; if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 200 || typeof pass !== 'string' || pass.length < 8 || pass.length > 200) return reply(422, { msg: 'invalid email or password' });
      if (find(email)) return reply(400, { msg: 'A user with this email address has already been registered' });
      const u: User = { id: randomUUID(), email, salt: '', hash: '', v: 0, at: new Date().toISOString(), name: String(body.data?.full_name ?? '').slice(0, 120), roles: f.users.length ? [] : ['admin'] }; setPass(u, pass); f.users.push(u); save(); if (u.roles.length) tell(`  ${email} made the first account, so it is the admin.`); return reply(200, show(u));
    }
    if (at === 'token' && req.method === 'POST') {
      if (form.get('grant_type') === 'refresh_token') { const u = who(form.get('refresh_token'), 'again'); return u ? reply(200, tokens(u)) : reply(400, { error: 'invalid_grant', error_description: 'Invalid Refresh Token' }); }
      const u = find(form.get('username')), ok = u && same(hash(form.get('password') ?? '', u.salt), Buffer.from(u.hash, 'hex')); return ok ? reply(200, tokens(u)) : reply(400, { error: 'invalid_grant', error_description: 'No user found with that email, or password invalid.' });
    }
    // no email can be sent from here, so the link is shown in the black window
    if (at === 'recover' && req.method === 'POST') { const u = find(body.email); if (u) tell(`\n  To choose a new password for ${u.email}, open this link within 15 minutes:\n  ${new URL(req.url).origin}/#recovery_token=${make(u, 'reset', 900)}\n`); return reply(200, {}); }
    if (at === 'verify' && req.method === 'POST') { const u = who(body.token, 'reset'); if (u) { u.v++; save(); } /* the link works once, and older sign-ins end */ return u ? reply(200, tokens(u)) : reply(404, { msg: 'Token not found' }); }
    if (at === 'user') { const u = me(); if (!u) return reply(401, { msg: 'Sign in first.' }); if (req.method !== 'PUT') return reply(200, show(u)); if (body.password !== undefined) { if (typeof body.password !== 'string' || body.password.length < 8 || body.password.length > 200) return reply(422, { msg: 'invalid password' }); setPass(u, body.password); save(); } return reply(200, show(u)); }
    if (at === 'logout') return reply(204); return reply(404, { msg: 'Not found' });
  }
  return { count: () => f.users.length, admin: () => f.users.find((u) => u.roles.includes('admin'))?.email, handle: (req: Request, own: string): Promise<Response> | null => { const p = new URL(req.url).pathname; return p.startsWith('/.netlify/identity/') ? identity(req) : /^\/api\/(me|start|businesses|visit|admin|reminders)(\/|$)/.test(p) ? data(req, shelf, own, {}, async () => f.users.length) : null; } };
}
