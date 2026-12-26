// The registration process of a business that is already open: its own answers, and which steps are done.
import { useEffect } from 'react';
import { KINDS } from '@shared/knowledge/kinds';
import type { StartType } from '@shared/knowledge/start';
import { phasesFor, read, type Pick, type Step } from '@shared/journey';
import { today } from '@shared/repository';
import { biz, openedFrom, save } from './store';
import { compute } from './view';

type Ticks = Record<string, string[]>;
const TYPE: Record<string, StartType> = { llc: 'llc', corporation: 'corp', partnership: 'gp', sole_proprietorship: 'sole' };
/** Steps that are also kept as a registration of the business, on its other pages. Two steps can share one. */
const CODE: Record<string, string> = { file: 'wa.sos.formation', ein: 'fed.ein', license: 'wa.dor.business_license', reseller: 'wa.dor.reseller_permit', contractor: 'wa.lni.contractor', lni: 'wa.dor.employer_accounts', esd: 'wa.dor.employer_accounts' };
export const codeOf = (s: string): string | undefined => CODE[s];

/** The answers of a saved business, in the shape the plan of a new one uses. Null while its type or its work is not known. */
export function pickOf(id: string): { q: Pick; tax: Ticks } | null {
  const p = biz(id)?.profile as any, t = p && TYPE[p.entity_type]; if (!t || !p.sub_industry) return null;
  const was = new URLSearchParams(openedFrom(id)?.pick ?? '').get('kind'), old = KINDS.find((k) => k.key === was && k.activity === p.sub_industry);
  const fits = (sells?: string[]) => !sells || (sells.includes('marketplace') ? p.sells_marketplace : p.direct_retail_sales), kind = old ?? KINDS.find((k) => k.activity === p.sub_industry && fits(k.sells)), cls = p.tax?.federal_tax_class;
  const q: Pick = { type: t, kind: kind?.key ?? `dor:${p.sub_industry}`, staff: String(p.has_employees ? p.employee_count || 1 : 0), began: p.formation_date ?? today(), ...(p.wa_gross_receipts != null ? { sales: String(p.wa_gross_receipts) } : {}), ...(p.uses_contractors != null ? { pay: String(p.uses_contractors ? p.max_contractor_payment || 1 : 0) } : {}), ...(t === 'llc' && (cls === 'partnership' || (p.owners_count ?? 0) > 1) ? { many: '1' } : {}) };
  return read(q).k ? { q, tax: { [`${t}-tax`]: [cls === 's_corp' ? 's' : cls === 'c_corp' || t === 'corp' ? 'c' : 'std'] } } : null;
}
const stepsOf = (q: Pick) => { const { t, k } = read(q); return t && k ? phasesFor(k, t, Number(q.staff) > 0).flatMap((p) => p.steps) : []; };
/** The registrations that already have a step in the list. */
export const shownIn = (q: Pick) => new Set(stepsOf(q).map((s) => CODE[s.id]).filter(Boolean));
/** The steps that are done. Only what the owner said: a tick here, on another page, before the move, or “registered” in the answers. */
export function doneOf(id: string, q: Pick): Ticks {
  const b = biz(id)!, v = compute(id), kept: Ticks = b.reg ?? openedFrom(id)?.done ?? {}, out: Ticks = {};
  for (const s of stepsOf(q)) {
    const code = CODE[s.id], note = code ? b.done[code] : undefined, own = (kept[s.key] ?? []).includes(s.id), shared = Object.values(CODE).filter((c) => c === code).length > 1;
    const yes = note ? note.done || (shared && own) : own || (!!code && v.obligations.some((o) => o.requirement.code === code && o.user_status === 'done'));
    if (yes) (out[s.key] ??= []).push(s.id);
  }
  return out;
}
/** Saves which steps are done, and the same registrations for the other pages of this business. Dates stay. */
export function setSteps(id: string, q: Pick, change: Step[], on: boolean): Promise<void> { const done = doneOf(id, q), ids = new Set(change.map((s) => s.id)); return write(id, q, (s) => (ids.has(s.id) ? on : (done[s.key] ?? []).includes(s.id))); }
/** Puts the ticks back exactly as they were. */
export const putBack = (id: string, q: Pick, was: Ticks) => write(id, q, (s) => (was[s.key] ?? []).includes(s.id));
function write(id: string, q: Pick, yes: (s: Step) => boolean): Promise<void> {
  const v = compute(id), all = stepsOf(q), reg: Ticks = {};
  for (const s of all) if (yes(s)) (reg[s.key] ??= []).push(s.id);
  return save(id, (b) => { b.reg = reg; for (const code of new Set(all.map((s) => CODE[s.id]).filter(Boolean))) { const o = b.done[code], now = all.filter((s) => CODE[s.id] === code).every(yes); if (o || now !== v.obligations.some((x) => x.requirement.code === code && x.user_status === 'done')) b.done[code] = { issued_on: o?.issued_on ?? null, expires_on: o?.expires_on ?? null, done: now }; } });
}
/** A business that came from a plan brings its ticks along, once. */
export const bringTicks = (id: string) => { const p = biz(id) && !biz(id)!.reg && openedFrom(id) ? pickOf(id) : null; return p ? setSteps(id, p.q, [], true).catch(() => undefined) : Promise.resolve(); };
export const useTicks = (id: string) => useEffect(() => { void bringTicks(id); }, [id]);
