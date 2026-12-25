/** Stands in for account.ts in the copy that is looked at before going live (npm run build:preview). Nothing is checked or sent, and passwords are thrown away. */
import type * as Real from './account';
const KEY = 'preview-person'; let person = (() => { try { return localStorage.getItem(KEY) ?? ''; } catch { return ''; } })();
const keep = (e: string) => { person = e; try { if (e) localStorage.setItem(KEY, e); else localStorage.removeItem(KEY); } catch { /* kept until the page closes */ } }, wait = () => new Promise<void>((ok) => setTimeout(ok, 500));
export const preview: typeof Real.preview = () => person;
export const accountMode: typeof Real.accountMode = () => 'account', hasGoogle = () => false, needsPassword = () => false, notice = () => '';
export const ready = async () => {}, signedIn = async () => Boolean(person), fresh = async () => null;
export const join: typeof Real.join = async (_n, e) => { await wait(); keep(e); return true; };
export const enter: typeof Real.enter = async (e) => { await wait(); keep(e); };
export const forgot: typeof Real.forgot = wait, setPassword: typeof Real.setPassword = wait, withGoogle = () => undefined, leave = async () => keep('');
