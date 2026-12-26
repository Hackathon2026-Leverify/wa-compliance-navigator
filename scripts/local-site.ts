/**
 * The Netlify version on your own computer, with Penny, sign-in and the admin page, for testing only: npm run local:site.
 * It answers this computer only. Penny's Groq key is read from GROQ-KEY.txt beside the program (or GROQ_API_KEY), and is never sent to the browser.
 */
import { spawn } from 'node:child_process'; import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'; import { createServer } from 'node:http'; import path from 'node:path';
import { chat } from '../netlify/chat'; import { localAccounts } from './local-accounts';
declare const __SITE__: { pages: Record<string, string>; toml: string } | undefined;
const site = typeof __SITE__ === 'undefined' ? { pages: Object.fromEntries(readdirSync('dist/site').map((n) => [n, readFileSync(`dist/site/${n}`).toString('base64')])), toml: readFileSync('netlify.toml', 'utf8') } : __SITE__;
const at = path.dirname(path.resolve(process.argv[1])), keyFile = path.join(at, 'GROQ-KEY.txt'), HINT = 'Paste your Groq key here in place of this line, then save.';
if (!existsSync(keyFile) && typeof __SITE__ !== 'undefined') try { writeFileSync(keyFile, `${HINT}\r\n`); } catch { /* the app still runs, from the guides */ }
/** Read for every question, so a key works as soon as the file is saved. Notepad may add a mark at the start or save as UTF-16. */
const key = () => { if (process.env.GROQ_API_KEY) return process.env.GROQ_API_KEY; try { return readFileSync(keyFile).toString('latin1').replaceAll('\0', '').match(/gsk_[A-Za-z0-9_-]+/)?.[0]; } catch { return undefined; } };
const accounts = localAccounts(path.join(at, 'TEST-ACCOUNTS.json'));
const csp = site.toml.match(/Content-Security-Policy = "(.+)"/)![1], TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const app = createServer(async (q, r) => {
  try {
    if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(q.headers.host ?? '')) { r.writeHead(403).end('Open http://localhost instead.'); return; } // so another website cannot reach it
    const url = (q.url ?? '/').split('?')[0];
    if (url === '/api/chat') {
      const parts: Buffer[] = []; let n = 0; for await (const c of q) { n += (c as Buffer).length; if (n > 50_000) { r.writeHead(413).end(); return; } parts.push(c as Buffer); }
      const a = await chat(new Request(`http://${q.headers.host}/api/chat`, { method: q.method, headers: { host: q.headers.host!, origin: q.headers.origin ?? '' }, body: q.method === 'POST' ? Buffer.concat(parts) : undefined }), { ...process.env, GROQ_API_KEY: key() });
      r.writeHead(a.status, Object.fromEntries(a.headers)).end(await a.text()); return;
    }
    if (url.startsWith('/api/') || url.startsWith('/.netlify/')) {
      const parts: Buffer[] = []; let n = 0; for await (const c of q) { n += (c as Buffer).length; if (n > 1_000_000) { r.writeHead(413).end(); return; } parts.push(c as Buffer); }
      const from = q.headers.origin; if (q.method !== 'GET' && from && from !== `http://${q.headers.host}`) { r.writeHead(403).end(); return; } // only this app's own pages
      const a = await accounts.handle(new Request(`http://${q.headers.host}${q.url}`, { method: q.method, headers: Object.entries(q.headers).flatMap(([k, v]) => (typeof v === 'string' ? [[k, v] as [string, string]] : [])), body: parts.length ? Buffer.concat(parts) : undefined }), `http://127.0.0.1:${(app.address() as { port: number }).port}`);
      if (!a) { r.writeHead(404, { 'content-type': 'application/json' }).end('{}'); return; } r.writeHead(a.status, Object.fromEntries(a.headers)).end(Buffer.from(await a.arrayBuffer())); return;
    }
    const name = url === '/' ? 'index.html' : url.slice(1), page = Object.hasOwn(site.pages, name) ? site.pages[name] : undefined; if (!page) { r.writeHead(404).end('Not found'); return; }
    r.writeHead(200, { 'content-type': TYPES[path.extname(name)] ?? 'application/octet-stream', 'content-security-policy': csp, 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' }).end(Buffer.from(page, 'base64'));
  } catch (e) { console.error((e as Error).message); if (!r.headersSent) r.writeHead(500); r.end(); }
});
const listen = (port: number, left: number) => { app.once('error', (e: NodeJS.ErrnoException) => { if (e.code === 'EADDRINUSE' && left) listen(port + 1, left - 1); else { console.error(e.message); process.exit(1); } }); app.listen(port, '127.0.0.1'); };
app.on('listening', () => { const url = `http://localhost:${(app.address() as { port: number }).port}`; console.log(`\n  Tax Compass with Penny is running: ${url}\n  Groq key: ${key() ? 'found' : `not yet. Penny answers from the guides.\n  To add it: open ${keyFile}, paste the key, save`}\n  Accounts on this computer: ${accounts.count()}. ${accounts.admin() ? `Admin: ${accounts.admin()}` : 'The first one to sign up becomes the admin.'}\n  To stop: close this window.\n`);
  if (!process.argv.includes('--no-open')) { const [c, a] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : [process.platform === 'darwin' ? 'open' : 'xdg-open', [url]]; spawn(c as string, a as string[], { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); } });
listen(Number(process.env.PORT) || 8080, 10);
