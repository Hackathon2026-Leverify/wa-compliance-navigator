import { accountMode, fresh, preview } from './account';
import { answer } from './browser';
/** Every call to our own server goes through here. */
export class ApiError extends Error { constructor(public status: number, public code: string, message: string) { super(message); } }
export const FAILED = 'That could not be saved. Check your connection and try again.';
const SIGNED_OUT = 'Your sign-in has expired. Reload the page and sign in again.';

export async function send(path: string, init: { method?: string; body?: unknown; headers?: Record<string, string>; signal?: AbortSignal } = {}): Promise<Response> {
  const inBrowser = __LOCAL__ && (accountMode() === 'browser' || preview() !== null); if (__LOCAL__ && !inBrowser) await fresh();
  // Netlify's network takes If-Match out of a request before our server sees it. There, the version last seen goes in the address instead.
  const seen = init.headers?.['if-match'], { 'if-match': _, ...rest } = init.headers ?? {}, at = __LOCAL__ && seen ? `${path}?seen=${encodeURIComponent(seen.replace(/^"|"$/g, ''))}` : path;
  const r = inBrowser ? await answer(path, init.method ?? 'GET', init.body, seen) : await fetch(`/api${at}`, { method: init.method ?? 'GET', signal: init.signal, credentials: 'same-origin', cache: 'no-store', headers: { ...(init.body === undefined ? {} : { 'content-type': 'application/json' }), ...(__LOCAL__ ? rest : init.headers) }, body: init.body === undefined ? undefined : JSON.stringify(init.body) });
  if (r.ok) return r;
  const e = await r.json().catch(() => ({})) as { code?: string; error?: string };
  throw new ApiError(r.status, e.code ?? 'failed', r.status === 401 ? SIGNED_OUT : e.error ?? 'The server could not do that. Try again.');
}
export const api = async <T,>(path: string, init?: Parameters<typeof send>[1]): Promise<T> => { const r = await send(path, init); return r.status === 204 ? (undefined as T) : r.json(); };
