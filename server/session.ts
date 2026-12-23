import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { OAuth2Client } from 'google-auth-library';
import type { Config } from './config';
export interface Person { sub: string; email: string; name: string; hd: string | null }
declare module 'express-serve-static-core' { interface Locals { person?: Person } }
const HOURS = 12;

const mac = (secret: string, body: string) => createHmac('sha256', secret).update(body).digest();
/** A signed value with an end time. It is readable but cannot be changed or made without the secret. */
export function seal(secret: string, kind: 'session' | 'nonce', data: object, seconds: number, now = Date.now()) {
  const body = Buffer.from(JSON.stringify({ ...data, kind, exp: Math.floor(now / 1000) + seconds })).toString('base64url');
  return `${body}.${mac(secret, body).toString('base64url')}`;
}
export function open<T>(secret: string, kind: 'session' | 'nonce', token: string | undefined, now = Date.now()): T | null {
  const [body, sig, extra] = (token ?? '').split('.'); if (!body || !sig || extra !== undefined) return null;
  const want = mac(secret, body), got = Buffer.from(sig, 'base64url');
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  try { const d = JSON.parse(Buffer.from(body, 'base64url').toString()); return d.kind === kind && d.exp > now / 1000 ? d : null; } catch { return null; }
}
/**
 * Who may enter. A company domain is matched on Google's own "hd" claim, because an email ending alone can belong to a
 * personal account. Listed emails count only where Google vouches for the address: Gmail or a company account.
 */
export function isAllowed(c: Pick<Config, 'ALLOWED_DOMAINS' | 'ALLOWED_EMAILS'>, p: Pick<Person, 'email' | 'hd'>) {
  const email = p.email.toLowerCase(), hd = p.hd?.toLowerCase() ?? null;
  if (hd && c.ALLOWED_DOMAINS.includes(hd)) return true;
  return c.ALLOWED_EMAILS.includes(email) && (hd !== null || email.endsWith('@gmail.com'));
}
const cookieOf = (req: Request, name: string) => req.headers.cookie?.split(';').map((x) => x.trim()).find((x) => x.startsWith(`${name}=`))?.slice(name.length + 1);
export type Verify = (credential: string, clientId: string) => Promise<{ sub: string; email?: string; email_verified?: boolean; name?: string; hd?: string; nonce?: string } | undefined>;
const google = new OAuth2Client();
/** Checks the signature, audience, issuer and expiry against Google's published keys. */
export const verifyWithGoogle: Verify = async (idToken, audience) => (await google.verifyIdToken({ idToken, audience })).getPayload();

export function auth(c: Config, verify: Verify) {
  const live = c.NODE_ENV === 'production', name = (n: string) => (live ? `__Host-${n}` : n), opts = { httpOnly: true, secure: live, sameSite: 'lax' as const, path: '/' };
  return {
    config(_: Request, res: Response) {
      const nonce = randomBytes(24).toString('base64url');
      res.cookie(name('nonce'), seal(c.SESSION_SECRET, 'nonce', { nonce }, 3600), { ...opts, maxAge: 3600_000 }).json({ clientId: c.GOOGLE_CLIENT_ID, nonce });
    },
    async signIn(req: Request, res: Response) {
      const credential = req.body?.credential, saved = open<{ nonce: string }>(c.SESSION_SECRET, 'nonce', cookieOf(req, name('nonce')));
      if (typeof credential !== 'string' || credential.length > 8000 || !saved) { res.status(400).json({ code: 'bad_request', error: 'Start signing in again.' }); return; }
      const t = await verify(credential, c.GOOGLE_CLIENT_ID).catch(() => undefined);
      if (!t?.sub || !t.email || !t.email_verified || t.nonce !== saved.nonce) { res.status(401).json({ code: 'not_verified', error: 'Google could not confirm that sign-in.' }); return; }
      const p: Person = { sub: t.sub, email: t.email, name: t.name ?? t.email, hd: t.hd ?? null };
      if (!isAllowed(c, p)) { res.status(403).json({ code: 'not_allowed', error: 'That account is not on the team list.' }); return; }
      res.clearCookie(name('nonce'), opts).cookie(name('session'), seal(c.SESSION_SECRET, 'session', p, HOURS * 3600), { ...opts, maxAge: HOURS * 3600_000 }).status(204).end();
    },
    signOut(_: Request, res: Response) { res.clearCookie(name('session'), opts).status(204).end(); },
    /** Every data route passes through here. The team list is checked each time, so removing someone works at once. */
    required(req: Request, res: Response, next: NextFunction) {
      const p = open<Person>(c.SESSION_SECRET, 'session', cookieOf(req, name('session')));
      if (!p?.sub || !isAllowed(c, p)) { res.status(401).json({ code: 'signed_out', error: 'Sign in first.' }); return; }
      res.locals.person = p; next();
    },
  };
}
/** Refuses changes sent from another website, even if the browser attached the cookie. */
export function sameSite(req: Request, res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.get('origin'), from = req.get('sec-fetch-site'); let ok = !from || from === 'same-origin';
  if (origin) try { ok &&= new URL(origin).host === req.get('host'); } catch { ok = false; }
  if (ok) return next();
  res.status(403).json({ code: 'cross_site', error: 'This request came from another site.' });
}
