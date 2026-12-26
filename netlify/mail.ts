/**
 * Reminder emails, once a day, for people who asked for them. Sent through Brevo when BREVO_API_KEY and REMINDER_FROM are set on Netlify.
 * Without both, nothing is sent and the button is not shown.
 */
import type { Biz, StartNote } from '../shared/business';
import { inWords, KIND, remindBiz, remindPlan, type Reminder } from '../shared/reminders';
import { planFor, read, type Pick } from '../shared/journey';
import { today } from '../shared/repository';
import { inBatches } from './admin';
import type { Shelf } from './data';
type Env = Record<string, string | undefined>;
export interface Wants { email: string; /** Proves that a “stop” link is ours. */ stop: string; /** The day of the last email. */ sent?: string }
const address = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;
export const canMail = (env: Env) => Boolean(env.BREVO_API_KEY?.trim() && address.test(env.REMINDER_FROM?.trim() ?? ''));
/** An email goes out 30, 7 and 1 days before a date, on the day, and 1 day after. Registration steps come once a week, on Monday. */
export const AHEAD = [30, 7, 1, 0, -1];
export const dueNow = (xs: Reminder[], monday: boolean) => { const dated = xs.filter((r) => r.days !== null && AHEAD.includes(r.days)), steps = xs.filter((r) => r.days === null); return [...dated, ...(monday ? steps.slice(0, 3) : [])]; };
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), nice = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
export function letter(parts: { name: string; xs: Reminder[] }[], site: string, stop: string) {
  const n = parts.reduce((s, p) => s + p.xs.length, 0), line = (r: Reminder) => `${KIND[r.kind][0]}${r.due ? `, ${nice(r.due)}. ${inWords(r)}` : ', not done yet'}`, end = 'General information, not legal or tax advice. Check the date on the official website before you file or pay.';
  const subject = n === 1 && parts[0].xs[0].due ? `${inWords(parts[0].xs[0])}: ${parts[0].xs[0].title}` : `${n} compliance ${n === 1 ? 'reminder' : 'reminders'}`, link = (r: Reminder) => `${site}/#${r.href}`;
  return { subject: subject.replace(/[\r\n]+/g, ' ').slice(0, 150), text: [...parts.map((p) => `${p.name}\n${p.xs.map((r) => `- ${r.title} (${line(r)})\n  ${link(r)}`).join('\n')}`), end, `Stop these emails: ${stop}`].join('\n\n'),
    html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#151d42;max-width:560px"><h1 style="font-size:20px">Compliance reminders</h1>${parts.map((p) => `<h2 style="font-size:17px;margin:24px 0 8px">${esc(p.name)}</h2>${p.xs.map((r) => `<p style="margin:0 0 12px"><a href="${esc(link(r))}" style="color:#23418f;font-weight:bold">${esc(r.title)}</a><br>${esc(line(r))}</p>`).join('')}`).join('')}<p style="font-size:13px;color:#4b5678;margin-top:28px">${esc(end)}<br><a href="${esc(stop)}" style="color:#4b5678">Stop these emails</a></p></div>` };
}
/** One person's reminders for today, in every business they saved. */
async function forPerson(s: Shelf, id: string, monday: boolean) {
  const keys = (await s.keys(`u/${id}/b/`)).slice(0, 100), list = (await Promise.all(keys.map((k) => s.get(k)))).flatMap((x) => (x ? [x.data as Biz] : [])), start = (await s.get(`u/${id}/start`))?.data as StartNote | undefined;
  const nameOf = (p: NonNullable<StartNote['plans']>[number]) => { const { k } = read(Object.fromEntries(new URLSearchParams(p.pick)) as Pick); return p.name || (k ? `New business: ${k.name}` : 'New business'); }, safe = <T,>(f: () => T[]) => { try { return f(); } catch (e) { console.error('reminders', (e as Error).message.slice(0, 120)); return []; } };
  return [...list.map((b) => ({ name: b.name, xs: safe(() => dueNow(remindBiz(b), monday)) })), ...(start?.plans ?? []).filter((p) => !p.opened).map((p) => ({ name: nameOf(p), xs: safe(() => dueNow(remindPlan(p), monday)) }))].filter((x) => x.xs.length);
}
/** The daily run. A person is marked before the email goes, so nobody gets the same day twice. Runs stop early and carry on at the next hour. */
export async function sendAll(s: Shelf, env: Env, until = Date.now() + 22_000): Promise<{ sent: number; failed: number; left: number }> {
  const out = { sent: 0, failed: 0, left: 0 }, site = env.URL; if (!canMail(env) || !site) return out; const day = today(), monday = new Date(`${day}T12:00:00Z`).getUTCDay() === 1;
  await inBatches(await s.keys('m/'), 5, async (key) => {
    if (Date.now() > until) { out.left++; return; }
    try {
      const cur = await s.get(key), w = cur?.data as Wants | undefined, id = key.slice(2); if (!cur?.etag || !w || w.sent === day) return; const parts = await forPerson(s, id, monday);
      if (!(await s.set(key, { ...w, sent: day }, { onlyIfMatch: cur.etag })) || !parts.length) return;
      const m = letter(parts, site, `${site}/api/stop-reminders?u=${encodeURIComponent(id)}&k=${w.stop}`), r = await fetch(`${env.BREVO_BASE_URL ?? 'https://api.brevo.com/v3'}/smtp/email`, { method: 'POST', signal: AbortSignal.timeout(6000), headers: { 'api-key': env.BREVO_API_KEY!.trim(), 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ sender: { name: 'WA Compliance Navigator', email: env.REMINDER_FROM!.trim() }, to: [{ email: w.email }], subject: m.subject, htmlContent: m.html, textContent: m.text }) });
      if (r.ok) { out.sent++; return; } out.failed++; console.error('brevo', r.status); const now = await s.get(key); if (now?.etag) await s.set(key, w, { onlyIfMatch: now.etag }); // tried again at the next hour
    } catch (e) { out.failed++; console.error('reminder email', (e as Error).name); }
  });
  console.log('reminder emails', JSON.stringify(out)); return out;
}
/** The page behind “Stop these emails”. Opening it changes nothing, because mail programs open links by themselves. The button does. */
export async function stopPage(req: Request, s: Shelf): Promise<Response> {
  const q = new URL(req.url).searchParams, id = q.get('u') ?? '', k = q.get('k') ?? '', page = (body: string, status = 200) => new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>Reminder emails</title><body style="font:18px/1.5 Arial,sans-serif;max-width:32rem;margin:15vh auto;padding:0 1rem;color:#151d42">${body}</body></html>`, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'" } });
  const cur = /^[\w-]{8,80}$/.test(id) && /^[0-9a-f]{32}$/.test(k) ? await s.get(`m/${id}`) : null; if (!cur || (cur.data as Wants).stop !== k) return page('<h1>These emails are already off</h1><p>You can turn them on again inside the app.</p>');
  if (req.method === 'POST') { await s.remove(`m/${id}`); return page('<h1>Done</h1><p>You will not get reminder emails. You can turn them on again inside the app.</p>'); }
  return page('<h1>Stop reminder emails?</h1><form method="post"><button style="font:inherit;font-weight:bold;padding:.6rem 1.2rem;border:0;border-radius:.5rem;background:#23418f;color:#fff">Stop these emails</button></form>');
}
