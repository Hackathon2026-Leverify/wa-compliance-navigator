/**
 * The app on your own computer, for testing only: npm run local.
 * There is no Google sign-in and no cloud database. It answers this computer only, and data is kept in one file.
 * The hosted app never uses this file: the Dockerfile builds server/index.ts, and .dockerignore leaves this out.
 */
import { spawn } from 'node:child_process'; import { existsSync, mkdtempSync, readFileSync, renameSync, writeFileSync } from 'node:fs'; import { createServer } from 'node:http'; import { randomBytes } from 'node:crypto'; import { tmpdir } from 'node:os'; import path from 'node:path';
import express from 'express'; import { createApp } from '../server/app'; import { readConfig } from '../server/config'; import { seal } from '../server/session'; import type { Store } from '../server/store';
import type { Biz, StartNote } from '../shared/business';
if (process.env.NODE_ENV === 'production') { console.error('This is for testing on your own computer. It does not run in production.'); process.exit(1); }
declare const __PAGES__: Record<string, string> | undefined;
/** In the one-file version the pages travel inside the program. They are written to a temporary folder at start. */
function unpack() { if (typeof __PAGES__ === 'undefined') { console.error('The pages are missing. Run: npm run build'); process.exit(1); } const to = mkdtempSync(path.join(tmpdir(), 'wa-compliance-')); for (const [n, b] of Object.entries(__PAGES__)) writeFileSync(path.join(to, n), Buffer.from(b, 'base64')); return to; }
const at = path.dirname(path.resolve(process.argv[1])), client = [path.join(at, 'client'), path.resolve('dist/client')].find((p) => existsSync(path.join(p, 'index.html'))) ?? unpack(), file = path.resolve('local-data.json');
if (existsSync('.env')) process.loadEnvFile('.env');

type Data = { businesses: Record<string, Biz>; start: StartNote | null };
let data: Data = { businesses: {}, start: null };
if (existsSync(file)) try { data = JSON.parse(readFileSync(file, 'utf8')); } catch { console.error(`${file} could not be read. Move or fix it, then start again. Nothing was changed.`); process.exit(1); }
const keep = () => { writeFileSync(`${file}.new`, JSON.stringify(data, null, 1)); renameSync(`${file}.new`, file); }, copy = <T>(x: T) => structuredClone(x);
const store: Pick<Store, keyof Store> = {
  async list() { return copy(Object.values(data.businesses)); },
  async get(_, id) { return copy(data.businesses[id] ?? null); },
  async create(_, b) { if (data.businesses[b.id]) return 'exists'; const updated = new Date().toISOString(); data.businesses[b.id] = JSON.parse(JSON.stringify({ ...b, updated })); keep(); return { updated }; },
  async update(_, b, seen) { const cur = data.businesses[b.id]; if (!cur) return 'missing'; if (cur.updated !== seen) return 'stale'; const updated = new Date(Math.max(Date.now(), Date.parse(cur.updated) + 1)).toISOString(); data.businesses[b.id] = JSON.parse(JSON.stringify({ ...b, updated })); keep(); return { updated }; },
  async remove(_, id) { delete data.businesses[id]; keep(); },
  async start() { return copy(data.start ?? { type: null, done: {} }); },
  async setStart(_, n) { data.start = copy(n); keep(); },
};
const secret = randomBytes(32).toString('base64url'), me = { sub: 'local', email: 'test@local.test', name: 'Local test', hd: 'local.test' };
const config = readConfig({ ...process.env, NODE_ENV: 'development', GOOGLE_CLIENT_ID: 'local.apps.googleusercontent.com', SESSION_SECRET: secret, ALLOWED_DOMAINS: 'local.test', ALLOWED_EMAILS: '' });
const app = express();
app.use((req, res, next) => {
  // Only this computer, and only by its own name, so another website cannot reach it.
  if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host ?? '')) { res.status(403).send('Open http://localhost instead.'); return; }
  req.headers.cookie = `session=${seal(secret, 'session', me, 3600)}`; next();
});
app.use(createApp(config, store as Store, { client }));
const listen = (port: number, left: number) => { const s = createServer(app); s.once('error', (e: NodeJS.ErrnoException) => { if (e.code === 'EADDRINUSE' && left) listen(port + 1, left - 1); else { console.error(e.message); process.exit(1); } });
  s.listen(port, '127.0.0.1', () => { const url = `http://localhost:${port}`; console.log(`\n  WA Compliance Navigator is running: ${url}\n  Your test data: ${file}\n  Ask Claude: ${config.ANTHROPIC_API_KEY ? 'on' : 'off (needs ANTHROPIC_API_KEY in .env)'}\n  To stop: close this window, or press Ctrl+C.\n`);
    if (!process.argv.includes('--no-open')) { const [c, a] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : [process.platform === 'darwin' ? 'open' : 'xdg-open', [url]]; spawn(c as string, a as string[], { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); } }); };
listen(config.PORT, 10);
