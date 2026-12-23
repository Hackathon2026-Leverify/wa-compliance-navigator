/** Links that no tool returned are removed, so an invented address can never reach the reader. */
export function keepKnownLinks(text: string, known: Set<string>) {
  const ok = (u: string) => known.has(u) || known.has(u.replace(/\/$/, '')) || known.has(`${u}/`);
  return text.replace(/\[(\[\d+\]|[^\]]+)\]\((https?:\/\/(?:[^()\s]|\([^()\s]*\))+)\)/g, (m, label, u) => (ok(u) ? m : label)).replace(/(?<!\]\()https?:\/\/[^\s<>\])]+/g, (u) => { const c = u.replace(/[.,;:]+$/, ''); return ok(c) ? u : '[link removed: not from an approved source]'; });
}
