import { createServer, type Server } from 'node:http'; import { readFileSync } from 'node:fs'; import path from 'node:path'; import { expect, test, type Page } from '@playwright/test';
// The Netlify version: only files, sent with the headers written in netlify.toml.
const URL = 'http://localhost:4102', toml = readFileSync('netlify.toml', 'utf8'), csp = toml.match(/Content-Security-Policy = "(.+)"/)![1], TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }; let s: Server;
test.beforeAll(async () => { const dir = toml.match(/publish = "(.+)"/)![1]; s = createServer((q, r) => { const f = q.url === '/' ? '/index.html' : q.url!; try { const b = readFileSync(path.join(dir, path.basename(f))); r.writeHead(200, { 'content-type': TYPES[path.extname(f)], 'content-security-policy': csp }); r.end(b); } catch { r.writeHead(404); r.end(); } }); await new Promise<void>((ok) => s.listen(4102, ok)); });
test.afterAll(() => { s.close(); });
const next = (p: Page) => p.getByRole('button', { name: 'Next', exact: true }).click(), pick = (p: Page, g: string, o: string) => p.getByRole('group', { name: g }).getByText(o, { exact: true }).click(), now = (p: Page) => expect(p.getByRole('heading', { name: 'Do now' })).toBeVisible();

test('works with no server: add, reload, tick, two windows, delete', async ({ page: p, context }) => {
  const bad: string[] = [], outside: string[] = []; p.on('pageerror', (e) => bad.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') bad.push(m.text()); }); p.on('request', (r) => { const u = r.url(); if (!u.startsWith(URL) || u.includes('/api')) outside.push(u); });
  await p.goto(URL); await expect(p.getByText('Sign out')).toHaveCount(0); await p.getByRole('button', { name: /^Already a Business/ }).click();
  await p.getByLabel('Business name').fill('Net Co'); await p.getByLabel(/Department of Revenue’s list/).selectOption('Construction'); await next(p); await pick(p, 'Business type', 'LLC'); await pick(p, 'How many owners?', 'One'); await pick(p, 'How does the IRS tax it?', 'Standard'); await pick(p, 'Registered with Washington State?', 'Yes');
  await p.getByLabel('Start date').fill('2024-03-01'); await next(p); await p.getByLabel('Employees').fill('3'); await p.getByLabel('Yearly sales').fill('300000'); await p.getByRole('button', { name: 'Show my deadlines' }).click(); await now(p);
  await expect(p.getByLabel('Ask a question')).toHaveCount(0); if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/n-home.png` });
  await p.reload(); await now(p); await expect(p.getByRole('heading', { level: 1 })).toHaveText('Net Co');
  // a second window with an older copy cannot overwrite a newer one
  const two = await context.newPage(); await two.goto(p.url()); await now(two);
  const rows = (q: Page) => q.getByRole('region', { name: 'Do now' }).getByRole('listitem'), done = (q: Page) => q.getByRole('region', { name: 'Do now' }).getByRole('button', { name: /^Done:/ }).first().click(), n = await rows(p).count();
  if (n) { await done(p); await expect(rows(p)).toHaveCount(n - 1); await done(two); await expect(two.getByText(/changed in another window/)).toBeVisible(); await p.reload(); await now(p); await expect(rows(p)).toHaveCount(n - 1); }
  await p.locator('nav ul').first().getByRole('link', { name: 'Settings', exact: true }).click(); await expect(p.getByText(/saved only in this browser/)).toBeVisible();
  // starting a business keeps its place too
  await p.goto(URL); await p.getByRole('button', { name: /^Start a Business/ }).click(); await expect(p.getByText('Which company?').first()).toBeVisible(); await p.goto(URL);
  await p.reload(); await p.getByRole('button', { name: 'Delete Net Co' }).click(); await p.getByRole('button', { name: 'Yes, delete it' }).click(); await expect(p.getByText('Net Co')).toHaveCount(0); await p.reload(); await expect(p.getByRole('button', { name: /^Already a Business/ })).toBeVisible(); await expect(p.getByText('Net Co')).toHaveCount(0);
  expect(outside).toEqual([]); expect(bad).toEqual([]);
});
