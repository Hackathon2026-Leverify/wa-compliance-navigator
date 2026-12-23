import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../server/app';
import { readConfig } from '../../server/config';
import { isAllowed, open, seal } from '../../server/session';
import { demoProfiles } from '../../shared/knowledge/demo-profiles';
import { profileInput } from '../../shared/profile';
import { fakeClaude } from '../fake-claude';
import { testStore } from '../test-store';

const SECRET = 'test-secret-test-secret-test-secret-1', env = { NODE_ENV: 'test', GOOGLE_CLIENT_ID: 'x.apps.googleusercontent.com', SESSION_SECRET: SECRET, ALLOWED_DOMAINS: 'team.example', ALLOWED_EMAILS: 'guest@gmail.com', ANTHROPIC_API_KEY: 'k', ASSISTANT_HOURLY_LIMIT: '4' };
const run = Date.now().toString(36), person = (n: string, x = {}) => ({ sub: `${run}-${n}`, email: `${n}@team.example`, name: n, hd: 'team.example', ...x });
let base = '', server: Server, claude: Awaited<ReturnType<typeof fakeClaude>>, token: any = null;
beforeAll(async () => {
  claude = await fakeClaude(); process.env.ANTHROPIC_BASE_URL = claude.url;
  const app = createApp(readConfig(env as any), testStore(), { client: 'dist/client', verify: async () => { if (!token) throw new Error('bad signature'); return token; } });
  await new Promise<void>((r) => { server = app.listen(0, '127.0.0.1', () => r()); }); base = `http://127.0.0.1:${(server.address() as any).port}`;
});
afterAll(() => { server.close(); claude.server.close(); });
const cookie = (p: object) => `session=${seal(SECRET, 'session', p, 60)}`;
const call = (who: object | null, method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => fetch(`${base}/api${path}`, { method, headers: { ...(who ? { cookie: cookie(who) } : {}), ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
const ana = person('ana'), bo = person('bo'), idOf = (n: number) => `b${n.toString(16).padStart(16, '0')}`;
const make = (n: number, name = 'Cedar') => ({ id: idOf(n), name, profile: profileInput.parse({ ...demoProfiles.retail, name }), tracking_start: '2026-12-01', tasks: { 'fed.941|2026Q4|filing+payment': { status: 'completed', notes: null, steps: [0, 1] } }, custom: [], done: { 'wa.dor.reseller_permit': { done: true, issued_on: null, expires_on: '2028-01-01' } }, chat: [], updated: '' });

describe('sign-in', () => {
  it('refuses every data route without a session', async () => {
    for (const [m, p] of [['GET', '/me'], ['GET', '/businesses'], ['POST', '/businesses'], ['GET', `/businesses/${idOf(1)}`], ['PUT', `/businesses/${idOf(1)}`], ['DELETE', `/businesses/${idOf(1)}`], ['GET', '/start'], ['PUT', '/start'], ['POST', `/businesses/${idOf(1)}/ask`], ['POST', '/start/ask'], ['GET', '/anything']]) expect((await call(null, m, p, m === 'GET' || m === 'DELETE' ? undefined : {})).status, `${m} ${p}`).toBe(401);
  });
  it('refuses changed, expired, wrong-purpose and removed sessions', async () => {
    const good = seal(SECRET, 'session', ana, 60), bad = [good.slice(0, -3) + 'abc', `${Buffer.from(JSON.stringify({ ...bo, kind: 'session', exp: 9e9 })).toString('base64url')}.${good.split('.')[1]}`, seal(SECRET, 'session', ana, -1), seal(SECRET, 'nonce', ana, 60), seal('another-secret-another-secret-12345', 'session', ana, 60), seal(SECRET, 'session', person('x', { hd: 'other.example', email: 'x@other.example' }), 60)];
    for (const t of bad) expect((await fetch(`${base}/api/me`, { headers: { cookie: `session=${t}` } })).status).toBe(401);
    expect(open(SECRET, 'session', good)).toMatchObject({ sub: ana.sub });
  });
  it('lets in the team domain and listed people only', () => {
    const c = { ALLOWED_DOMAINS: ['team.example'], ALLOWED_EMAILS: ['guest@gmail.com', 'me@custom.example'] };
    expect(isAllowed(c, { email: 'a@team.example', hd: 'team.example' })).toBe(true); expect(isAllowed(c, { email: 'Guest@gmail.com', hd: null })).toBe(true);
    expect(isAllowed(c, { email: 'a@team.example', hd: null })).toBe(false); expect(isAllowed(c, { email: 'me@custom.example', hd: null })).toBe(false); expect(isAllowed(c, { email: 'z@gmail.com', hd: null })).toBe(false);
  });
  it('completes Google sign-in only with the matching one-time value', async () => {
    const r = await fetch(`${base}/api/config`), { nonce } = await r.json() as any, jar = r.headers.getSetCookie()[0].split(';')[0], sign = () => fetch(`${base}/api/auth/google`, { method: 'POST', headers: { cookie: jar, 'content-type': 'application/json' }, body: '{"credential":"x"}' });
    token = null; expect((await sign()).status).toBe(401);
    token = { ...ana, email_verified: true, nonce: 'other' }; expect((await sign()).status).toBe(401);
    token = { ...ana, email_verified: false, nonce }; expect((await sign()).status).toBe(401);
    token = { ...ana, hd: 'other.example', email: 'a@other.example', email_verified: true, nonce }; expect((await sign()).status).toBe(403);
    token = { ...ana, email_verified: true, nonce }; const ok = await sign(), set = ok.headers.getSetCookie().find((x) => x.startsWith('session='))!; expect(ok.status).toBe(204); expect(set).toMatch(/HttpOnly/); expect(set).toMatch(/SameSite=Lax/);
    expect(await (await fetch(`${base}/api/me`, { headers: { cookie: set.split(';')[0] } })).json()).toEqual({ email: 'ana@team.example', name: 'ana', assistant: 'search' });
  });
  it('refuses changes sent from another site', async () => {
    expect((await call(ana, 'POST', '/businesses', make(9), { origin: 'https://evil.example' })).status).toBe(403); expect((await call(ana, 'DELETE', `/businesses/${idOf(9)}`, undefined, { 'sec-fetch-site': 'cross-site' })).status).toBe(403);
  });
  it('will not start without safe settings', () => {
    for (const x of [{ SESSION_SECRET: 'short' }, { GOOGLE_CLIENT_ID: '' }, { ALLOWED_DOMAINS: '', ALLOWED_EMAILS: '' }]) expect(() => readConfig({ ...env, ...x } as any)).toThrow(/Settings problem/);
    expect(() => readConfig({ ...env, SESSION_SECRET: 'my-short-secret' } as any)).not.toThrow(/my-short-secret/);
  });
});
describe('businesses', () => {
  it('creates, reads, changes, lists and deletes, unchanged by the round trip', async () => {
    const b = make(1), c = await call(ana, 'POST', '/businesses', b); expect(c.status).toBe(201); const { updated } = await c.json() as any;
    expect(await (await call(ana, 'GET', `/businesses/${b.id}`)).json()).toEqual({ ...b, updated }); expect((await call(ana, 'POST', '/businesses', b)).status).toBe(409);
    const u = await call(ana, 'PUT', `/businesses/${b.id}`, { ...b, name: 'Cedar 2' }, { 'if-match': `"${updated}"` }); expect(u.status).toBe(200);
    expect((await call(ana, 'PUT', `/businesses/${b.id}`, { ...b, name: 'Old tab' }, { 'if-match': `"${updated}"` })).status).toBe(412); expect((await call(ana, 'PUT', `/businesses/${b.id}`, b)).status).toBe(428);
    expect((await (await call(ana, 'GET', '/businesses')).json() as any[]).map((x) => x.name)).toEqual(['Cedar 2']);
    expect((await call(ana, 'DELETE', `/businesses/${b.id}`)).status).toBe(204); expect((await call(ana, 'GET', `/businesses/${b.id}`)).status).toBe(404); expect((await call(ana, 'PUT', `/businesses/${b.id}`, b, { 'if-match': `"${updated}"` })).status).toBe(404);
  });
  it('keeps each person’s businesses apart', async () => {
    const b = make(2, 'Private'); await call(ana, 'POST', '/businesses', b);
    expect((await call(bo, 'GET', `/businesses/${b.id}`)).status).toBe(404); expect(await (await call(bo, 'GET', '/businesses')).json()).toEqual([]); await call(bo, 'DELETE', `/businesses/${b.id}`); expect((await call(ana, 'GET', `/businesses/${b.id}`)).status).toBe(200);
  });
  it('refuses malformed or oversized data', async () => {
    const b = make(3); for (const x of [{ ...b, id: '../x' }, { ...b, name: '' }, { ...b, tracking_start: 'soon' }, { ...b, profile: { ...b.profile, employee_count: -1 } }, { ...b, tasks: { __proto_x__: {} } }]) expect((await call(ana, 'POST', '/businesses', x)).status).toBe(400);
    expect((await call(ana, 'GET', '/businesses/..%2Fx')).status).toBe(404); expect((await call(ana, 'POST', '/businesses', { ...b, pad: 'x'.repeat(950_000) })).status).toBe(413); expect((await fetch(`${base}/api/businesses`, { method: 'POST', headers: { cookie: cookie(ana), 'content-type': 'application/json' }, body: '{' })).status).toBe(400);
  });
  it('accepts every example business and the start notes', async () => {
    let n = 100; for (const [k, p] of Object.entries(demoProfiles)) expect((await call(bo, 'POST', '/businesses', { ...make(n++), profile: profileInput.parse(p) })).status, k).toBe(201);
    expect(await (await call(bo, 'GET', '/start')).json()).toEqual({ type: null, done: {} }); const s = { type: 'kind=ecommerce&type=llc', done: { llc: ['name'] } }; expect((await call(bo, 'PUT', '/start', s)).status).toBe(204); expect(await (await call(bo, 'GET', '/start')).json()).toEqual(s);
  });
});
describe('assistant', () => {
  const ask = async (q: string, live = true) => (await (await call(ana, 'POST', `/businesses/${idOf(2)}/ask`, { question: q, live })).text()).trim().split('\n').map((x) => JSON.parse(x));
  it('searches without the profile, answers from the rules, and drops unofficial links', async () => {
    const out = await ask('What is the rate?'), a = out.at(-1).answer; expect(out.some((x) => x.stage)).toBe(true); expect(out.some((x) => x.text)).toBe(true);
    expect(JSON.stringify(claude.calls[0])).not.toContain('Private'); expect(claude.calls[0].tools[0].allowed_domains).toContain('irs.gov'); expect(claude.calls[1].system).toContain('APPROVED RESULTS'); expect(claude.calls[1].tools).toBeUndefined();
    expect(a.content).toContain('dor.wa.gov'); expect(a.content).not.toContain('taxblog'); expect(a.citations[0]).toMatchObject({ kind: 'live', source_url: 'https://dor.wa.gov/live-page' });
  });
  it('answers about a plan that is not saved yet, worked out on the server', async () => {
    // a plan that is not saved yet: worked out on the server, and bad plans are refused before Claude is asked
    const plan = { type: 'llc', kind: 'ecommerce', staff: '2', began: '2026-12-23', sales: '200000' }, before = claude.calls.length, planned = (plan: object, who = 'cy') => call(person(who), 'POST', '/start/ask', { question: 'What first?', live: false, short: true, plan });
    for (const bad of [{ ...plan, type: 'nope' }, { ...plan, kind: 'nope' }, { ...plan, staff: '-1' }, {}]) expect((await planned(bad)).status).toBe(400); expect(claude.calls.length).toBe(before);
    expect((await (await planned(plan, 'dee')).text()).trim().split('\n').map((x) => JSON.parse(x)).at(-1).answer.content).toBeTruthy(); expect(claude.calls.at(-1).system).toContain('REGISTRATION STEPS, in order'); expect(claude.calls.at(-1).system).toContain('under 90 words');
  });
  it('says plainly when Claude refuses or is busy, then holds the hourly limit', async () => {
    expect((await ask('REFUSE', false)).at(-1)).toEqual({ error: 'refused' }); expect((await ask('OVERLOAD', false)).at(-1)).toEqual({ error: 'rate_limited' }); await ask('ok', false);
    expect((await call(ana, 'POST', `/businesses/${idOf(2)}/ask`, { question: 'more', live: false })).status).toBe(429);
  });
});
describe('pages', () => { it('sends the app with a strict content policy', async () => { const r = await fetch(base); expect(r.status).toBe(200); expect(r.headers.get('content-security-policy')).toContain("frame-ancestors 'none'"); expect(r.headers.get('x-powered-by')).toBeNull(); expect(await r.text()).toContain('WA Compliance Navigator'); }); });
