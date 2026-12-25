// The current screen lives after the # in the address, so Back, reload and bookmarks work as people expect.
import { useSyncExternalStore } from 'react';
export interface Route { path: string; query: string; anchor: string }
const parse = (href: string, from?: Route): Route => { const m = href.match(/^([^?#]*)(\?[^#]*)?(#.*)?$/)!; return { path: m[1] || from?.path || '/businesses', query: (m[2] ?? (m[1] ? '' : `?${from?.query ?? ''}`)).slice(1), anchor: (m[3] ?? '').slice(1) }; };
const text = (r: Route) => `${r.path}${r.query ? `?${r.query}` : ''}${r.anchor ? `#${r.anchor}` : ''}`;
const read = () => { const h = location.hash.slice(1); return parse(h.startsWith('/') ? h : '/businesses'); };
let route = read(), depth: number = history.state?.depth ?? 0;
const subs = new Set<() => void>(), tell = () => subs.forEach((f) => f());
addEventListener('popstate', () => { depth = history.state?.depth ?? 0; route = read(); tell(); });
/** The address now, for code that is not on a screen. */
export const here = () => route;
export const useRoute = () => useSyncExternalStore((f: () => void) => { subs.add(f); return () => { subs.delete(f); }; }, () => route);
export function go(href: string, replace = false) {
  const next = parse(href, route), same = next.path === route.path && next.query === route.query;
  route = next;
  if (replace || same) history.replaceState({ depth }, '', `#${text(route)}`); else history.pushState({ depth: ++depth }, '', `#${text(route)}`);
  if (!route.anchor && !/^[?#]/.test(href)) window.scrollTo(0, 0);
  tell();
}
/** Returns to the previous screen, or to the given one when this is the first. */
export function goBack(home: string) { if (depth > 0) history.back(); else go(home, true); }
