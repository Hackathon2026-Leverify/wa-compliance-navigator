import { useEffect, useRef } from 'react';
import { DOR_ACTIVITIES, OTHER_ACTIVITIES } from '@shared/knowledge/activities';
import { KINDS } from '@shared/knowledge/kinds';
import { START, type StartType } from '@shared/knowledge/start';
import { Flyout, type Choice } from './flyout';
import { companyName } from './questions';
import { go } from './route';
import { iconFor, planHref, TYPE_ICON } from './start';
import { saveStart, startNote } from './store';

/** The companies people choose from, each with the facts that help decide. */
const COMPANIES: { id: string; t: StartType; tax?: 's' | 'c'; line: string; pays: string }[] = [
  { id: 'llc', t: 'llc', line: 'The most common choice for a small business.', pays: 'You pay, on your own return' },
  { id: 'corp-s', t: 'corp', tax: 's', line: 'A corporation whose owners pay the income tax. Up to 100 owners.', pays: 'Owners pay on their share' },
  { id: 'corp-c', t: 'corp', tax: 'c', line: 'Best for outside investors and shares.', pays: 'The company pays its own tax' },
  { id: 'gp', t: 'gp', line: 'Two or more owners, with no company between you and the debts.', pays: 'Partners pay on their share' },
  { id: 'sole', t: 'sole', line: 'Just you. The simplest way to start.', pays: 'You pay, on your own return' }];
/** Which company, then which business. The businesses stay hidden until a company is pointed at. */
export function Picker({ onPick }: { onPick?: () => void }) {
  const items = COMPANIES.map((c): Choice => { const x = START[c.t], href = (kind: string) => planHref({ kind, type: c.t }), keep = () => { if (c.tax) void saveStart({ ...startNote(), done: { ...startNote().done, 'corp-tax': [c.tax] } }).catch(() => undefined); };
    return { id: c.id, name: companyName(c.t, c.tax), icon: TYPE_ICON[c.t], two: true, items: KINDS.map((k) => ({ id: k.key, name: k.name, icon: iconFor(k), href: href(k.key), act: keep })),
      lead: <div className="mx-3 mb-3 rounded-xl bg-teal-wash px-4 py-3 text-sm"><p className="font-semibold">{c.line}</p><dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5"><dt className="text-muted">Protects your money</dt><dd>{x.protects ? 'Usually' : 'No'}</dd><dt className="text-muted">Income tax</dt><dd>{c.pays}</dd><dt className="text-muted">State fees</dt><dd>{x.fees}</dd></dl><p className="mt-2.5 font-semibold text-navy">Now choose your business:</p></div>,
      foot: <label className="mt-2 block px-3 pb-2"><span>Another business</span><select value="" onChange={(e) => { if (e.target.value) { keep(); onPick?.(); go(href(`dor:${e.target.value}`)); } }}><option value="">Choose from the full list</option>{[...DOR_ACTIVITIES, ...OTHER_ACTIVITIES].map((a) => <option key={a.name}>{a.name}</option>)}</select></label> }; });
  return <Flyout title="Which company?" items={items} onPick={onPick} />;
}
/** The same choices under the header button. */
export function StartMenu({ onClose, onStay, onLeave }: { onClose: () => void; onStay?: () => void; onLeave?: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose(), out = (e: Event) => { const t = e.target as Element; if (!box.current?.contains(t) && !t.closest?.('[data-start-menu]')) onClose(); }; document.addEventListener('keydown', key); document.addEventListener('click', out); return () => { document.removeEventListener('keydown', key); document.removeEventListener('click', out); }; }, [onClose]);
  return <div ref={box} id="start-menu" onPointerEnter={onStay} onPointerLeave={(e) => { if (e.pointerType === 'mouse' && !(document.activeElement?.tagName === 'SELECT' && box.current?.contains(document.activeElement))) onLeave?.(); }} className="absolute inset-x-0 top-full z-30 max-h-[calc(100dvh-90px)] overflow-y-auto border-y-2 border-teal bg-teal-wash shadow-2xl"><div className="mx-auto max-w-5xl p-5"><Picker onPick={onClose} /></div></div>;
}
