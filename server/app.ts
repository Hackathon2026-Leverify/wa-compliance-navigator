import path from 'node:path';
import compression from 'compression';
import express, { type NextFunction, type Request, type Response } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { askInput, bizInput, businessId, planInput, startInput, type Biz, type ChatMsg } from '../shared/business';
import { planFor, type Case } from '../shared/journey';
import { assumedFor, computeFor, profileFor } from '../shared/view';
import { answer, assistantFor, Refused } from './assistant';
import type { Config } from './config';
import { auth, sameSite, verifyWithGoogle, type Verify } from './session';
import type { Saved, Store } from './store';

export function createApp(c: Config, store: Store, opts: { client: string; verify?: Verify }) {
  const app = express(), a = auth(c, opts.verify ?? verifyWithGoogle), ai = assistantFor(c), G = 'https://accounts.google.com/gsi/';
  app.disable('x-powered-by'); app.set('trust proxy', 1); // Cloud Run puts exactly one proxy in front
  app.use(helmet({
    contentSecurityPolicy: { directives: { defaultSrc: ["'self'"], scriptSrc: ["'self'", `${G}client`], frameSrc: [G], connectSrc: ["'self'", G], styleSrc: ["'self'", "'unsafe-inline'", `${G}style`], imgSrc: ["'self'", 'data:'], fontSrc: ["'self'", 'data:'], frameAncestors: ["'none'"], upgradeInsecureRequests: c.NODE_ENV === 'production' ? [] : null } },
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' }, // Google's sign-in window needs this
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' }, strictTransportSecurity: c.NODE_ENV === 'production',
  }));

  const api = express.Router(), me = (res: Response) => res.locals.person!, stop = (res: Response, status: number, code: string, error: string) => { res.status(status).json({ code, error }); };
  const limited = (_: Request, res: Response) => stop(res, 429, 'rate_limited', 'Too many requests. Try again later.');
  api.use((_, res, next) => { res.set('Cache-Control', 'no-store'); next(); }, sameSite, express.json({ limit: '900kb' })); // Firestore holds at most 1 MiB in one document
  api.get('/health', (_, res) => { res.json({ ok: true }); });
  const door = rateLimit({ windowMs: 15 * 60_000, limit: 60, standardHeaders: true, legacyHeaders: false, handler: limited });
  api.get('/config', a.config); api.post('/auth/google', door, a.signIn); api.post('/auth/logout', a.signOut);

  api.use(a.required); // nothing below this line runs without a team sign-in
  api.use(rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: true, legacyHeaders: false, keyGenerator: (_, res) => me(res).sub, handler: limited }));
  api.get('/me', (_, res) => { const p = me(res); res.json({ email: p.email, name: p.name, assistant: !ai ? 'none' : ai.live ? 'search' : 'basic' }); });
  api.get('/start', async (_, res) => { res.json(await store.start(me(res).sub)); });
  api.put('/start', async (req, res) => { await store.setStart(me(res).sub, startInput.parse(req.body)); res.status(204).end(); });

  api.param('id', (_req, res, next, id) => { if (businessId.safeParse(id).success) next(); else stop(res, 404, 'not_found', 'That business was not found.'); });
  const reply = (res: Response, r: Saved, ok: number) => { if (r === 'missing') stop(res, 404, 'not_found', 'That business was not found.'); else if (r === 'exists') stop(res, 409, 'exists', 'That business is already saved.'); else if (r === 'stale') stop(res, 412, 'stale', 'This business was changed in another window. Reload the page to see the latest, then try again.'); else res.status(ok).json(r); };
  api.get('/businesses', async (_, res) => { res.json(await store.list(me(res).sub)); });
  api.post('/businesses', async (req, res) => { reply(res, await store.create(me(res).sub, bizInput.parse(req.body) as Biz), 201); });
  api.get('/businesses/:id', async (req, res) => { const b = await store.get(me(res).sub, req.params.id); if (b) res.json(b); else reply(res, 'missing', 200); });
  api.put('/businesses/:id', async (req, res) => {
    const seen = req.get('if-match')?.match(/^"(.+)"$/)?.[1]; if (!seen) return stop(res, 428, 'no_version', 'Send the version you last saw in If-Match.');
    reply(res, await store.update(me(res).sub, bizInput.parse({ ...req.body, id: req.params.id }) as Biz, seen), 200);
  });
  api.delete('/businesses/:id', async (req, res) => { await store.remove(me(res).sub, req.params.id); res.status(204).end(); });

  const askLimit = rateLimit({ windowMs: 3600_000, limit: c.ASSISTANT_HOURLY_LIMIT, standardHeaders: true, legacyHeaders: false, keyGenerator: (_, res) => me(res).sub, handler: limited });
  /** Streams one answer, a JSON line at a time. */
  async function talk(res: Response, basis: Case, chat: ChatMsg[], { question, live, short, topic }: { question: string; live: boolean; short: boolean; topic?: string }) {
    const ctl = new AbortController(), line = (x: object) => { if (!res.writableEnded) res.write(`${JSON.stringify(x)}\n`); };
    res.on('close', () => ctl.abort()); res.type('application/x-ndjson').set('X-Accel-Buffering', 'no'); res.flushHeaders();
    try { line({ answer: await answer(ai!, basis, chat, question, { live, short, topic, signal: ctl.signal, onStage: (stage) => line({ stage }), onText: (text) => line({ text }) }) }); }
    catch (e: any) { if (!ctl.signal.aborted) { if (!(e instanceof Refused)) log('assistant', e); line({ error: e instanceof Refused ? 'refused' : e?.status === 429 ? 'rate_limited' : 'failed' }); } }
    res.end();
  }
  api.post('/businesses/:id/ask', askLimit, async (req, res) => {
    const q = askInput.parse(req.body); if (!ai) return stop(res, 503, 'not_set_up', 'The assistant is not set up.');
    const b = await store.get(me(res).sub, String(req.params.id)); if (!b) return reply(res, 'missing', 200);
    await talk(res, { v: computeFor(b), profile: profileFor(b), assumed: assumedFor(b) }, b.chat, q);
  });
  api.post('/start/ask', askLimit, async (req, res) => {
    const q = askInput.parse(req.body), plan = planInput.parse(req.body.plan); if (!ai) return stop(res, 503, 'not_set_up', 'The assistant is not set up.');
    const p = planFor(plan, (await store.start(me(res).sub)).done); if (!p) return stop(res, 400, 'invalid', 'That plan was not found.');
    await talk(res, p.basis(), [], q);
  });
  api.use((_, res) => stop(res, 404, 'not_found', 'There is nothing at this address.'));
  app.use('/api', api);

  app.use(compression(), express.static(opts.client, { etag: true, setHeaders: (res) => { res.setHeader('Cache-Control', 'no-cache'); } }));
  app.use((_, res) => { res.status(404).sendFile(path.join(opts.client, 'index.html')); });
  app.use((e: any, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) return next(e);
    if (e?.name === 'ZodError') return stop(res, 400, 'invalid', 'Some of that information is not in the expected form.');
    if (e?.type === 'entity.too.large') return stop(res, 413, 'too_large', 'This business has too much saved text. Clear its conversation, then try again.');
    if (e?.status >= 400 && e.status < 500) return stop(res, e.status, 'bad_request', 'The request could not be read.');
    log('request', e); stop(res, 500, 'failed', 'The server could not do that. Try again.');
  });
  return app;
}
/** One line that Cloud Logging understands. It holds the error only, never answers or questions. */
function log(where: string, e: any) { console.error(JSON.stringify({ severity: 'ERROR', where, message: `${e?.name ?? 'Error'}: ${String(e?.message ?? e).slice(0, 500)}`, code: e?.status ?? e?.code, stack: e?.stack?.split('\n').slice(1, 6).join('\n') })); }
