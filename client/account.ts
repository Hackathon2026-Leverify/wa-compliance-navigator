/** Sign-up on the Netlify site. Netlify Identity keeps the passwords; this app never sees or stores them. */
import { AuthError, getSettings, getUser, handleAuthCallback, login, logout, oauthLogin, refreshSession, requestPasswordRecovery, signup, updateUser } from '@netlify/identity';
/** 'browser' until sign-up is switched on for the site. Then nothing changes for visitors, and everything stays in their browser. */
export type Mode = 'browser' | 'account';
let mode: Mode = 'browser', google = false, message = '', reset = false, asked: Promise<void> | null = null;
/** The pretend email in the copy shown before going live, or null in the real app. */
export const preview = (): string | null => null;
export const accountMode = () => mode, hasGoogle = () => google, needsPassword = () => reset;
export const notice = () => { const m = message; message = ''; return m; };
async function look() {
  const r = await fetch('/.netlify/identity/settings', { cache: 'no-store' });
  if (r.status === 404 || (r.ok && !r.headers.get('content-type')?.includes('json'))) { mode = 'browser'; return; }
  if (!r.ok) throw new Error('identity'); mode = 'account'; google = (await getSettings().catch(() => null))?.providers.google ?? false;
  if (/^#(?!\/)/.test(location.hash) && /token|error/.test(location.hash)) { // back from Google, or from a link in an email
    try { const done = await handleAuthCallback(); if (done?.type === 'recovery') reset = true; } catch { message = 'That link has expired or was already used. Sign in, or ask for a new one.'; }
    if (/error/.test(location.hash)) message ||= 'That sign-in did not finish. Try again.'; history.replaceState(history.state, '', `${location.pathname}#/businesses`);
  }
}
export const ready = () => (asked ??= look().catch((e) => { asked = null; throw e; }));
export const signedIn = async () => Boolean(await getUser());
export const fresh = () => refreshSession().catch(() => null);
const plain = (e: unknown, other: string) => { const m = e instanceof Error ? e.message : '', s = e instanceof AuthError ? e.status : 0; return /already|registered|exists/i.test(m) ? 'That email already has an account. Choose Sign in.' : /confirm/i.test(m) ? 'Confirm your email first. Open the link we sent you.' : /grant|invalid|password|no user/i.test(m) || s === 400 || s === 401 ? other : /signup.*(disabled|not allowed)/i.test(m) ? 'New sign-ups are closed on this site.' : s === 429 ? 'Too many tries. Wait a few minutes.' : 'That did not work. Check your connection and try again.'; };
/** True when the person is in. False when they must open the link in their email first. */
export async function join(name: string, email: string, password: string): Promise<boolean> { try { const u = await signup(email, password, { full_name: name }); if (u.confirmedAt && !(await signedIn())) await login(email, password); return signedIn(); } catch (e) { throw new Error(plain(e, 'Check your email address, and use a longer password.')); } }
export async function enter(email: string, password: string) { try { await login(email, password); } catch (e) { throw new Error(plain(e, 'That email and password do not match.')); } }
export async function forgot(email: string) { try { await requestPasswordRecovery(email); } catch (e) { if (!/not found|no user/i.test((e as Error).message)) throw new Error(plain(e, 'Check your email address.')); } }
export async function setPassword(password: string) { try { await updateUser({ password }); reset = false; } catch (e) { throw new Error(plain(e, 'Choose a longer password.')); } }
export const withGoogle = () => oauthLogin('google');
export const leave = async () => { try { await logout(); } catch { /* the cookies are cleared either way */ } };
