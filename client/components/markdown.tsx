import type { ReactNode } from 'react';
/** A small, safe subset of Markdown: no HTML from an answer is ever rendered. */
function inline(t: string): ReactNode[] { return t.split(/(\*\*[^*]+\*\*|\[(?:\[\d+\]|[^\]]+)\]\(https:\/\/(?:[^()\s]|\([^()\s]*\))+\))/g).map((x, i) => { const b = x.match(/^\*\*(.+)\*\*$/), l = x.match(/^\[(.+?)\]\((https:\/\/.+)\)$/); return b ? <strong key={i}>{b[1]}</strong> : l ? <a key={i} href={l[2]} target="_blank" rel="noopener noreferrer" className="underline">{l[1]}</a> : x; }); }
export function Md({ text }: { text: string }) {
  const out: ReactNode[] = []; let list: string[] = [], ord = false; const flush = () => { if (list.length) { const L = ord ? 'ol' : 'ul'; out.push(<L key={out.length} className={`${ord ? 'list-decimal' : 'list-disc'} space-y-1 pl-5`}>{list.map((x, i) => <li key={i}>{inline(x)}</li>)}</L>); list = []; } };
  for (const l of text.split('\n')) { const u = l.match(/^\s*[-*] (.+)/), o = l.match(/^\s*\d+[.)] (.+)/), h = l.match(/^#{1,4} (.+)/); if (u || o) { if (list.length && ord !== Boolean(o)) flush(); ord = Boolean(o); list.push((u ?? o)![1]); continue; } flush(); if (h) out.push(<h3 key={out.length}>{inline(h[1])}</h3>); else if (l.trim()) out.push(<p key={out.length}>{inline(l)}</p>); } flush();
  return <div className="space-y-2">{out}</div>;
}
