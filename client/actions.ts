import { ZodError } from 'zod';
import type { ActionResult } from './components/action-form';
import { profileInput } from '@shared/profile';
import { nextDayDeposit } from '@shared/engine/deadlines';
import { biz, save, type Biz, type TaskNote } from './store';
import { today } from '@shared/repository';
import { TAX_FACTS } from '@shared/usual';
import { compute } from './view';
const s = (fd: FormData, n: string, max = 2000) => String(fd.get(n) ?? '').trim().slice(0, max);
const iso = (v: string) => (/^\d{4}-\d\d-\d\d$/.test(v) ? v : null);
const attempt = async (f: () => Promise<ActionResult>): Promise<ActionResult> => { try { return await f(); } catch (e) { return { error: (e as Error).message }; } };
export async function saveBusiness(input: unknown, id?: string): Promise<{ error?: string; field?: string; id?: string }> {
  try {
    const p = profileInput.parse(input);
    if (p.tax.fiscal_year_end_month === null && (['sole_proprietor', 'disregarded'].includes(p.tax.federal_tax_class ?? '') || p.entity_type === 'sole_proprietorship')) p.tax.fiscal_year_end_month = 12;
    const set = (b: Biz) => { b.profile = p; b.name = p.name; };
    if (id) { await save(id, set); return { id }; }
    const nid = `b${crypto.randomUUID().replaceAll('-', '').slice(0, 16)}`;
    await save(nid, set, { id: nid, name: p.name, profile: p, tracking_start: today(), tasks: {}, custom: [], done: {}, chat: [], updated: '' }); return { id: nid };
  } catch (e) { return e instanceof ZodError ? { error: e.issues[0].message, field: e.issues[0].path.join('.') } : { error: (e as Error).message }; }
}
/** Saves single answers from the screen where they matter. */
export const setFact = (id: string, facts: Record<string, any>) => saveBusiness((() => { const p = structuredClone(biz(id)!.profile); for (const [k, v] of Object.entries(facts)) { if (k === 'entity_registered') p.registrations = [...p.registrations.filter((r: any) => r.code !== 'sos'), { code: 'sos', status: v ? 'yes' : 'no', issued_on: null, expires_on: null }]; else if (TAX_FACTS.includes(k)) p.tax[k] = v; else p[k] = v; } return p; })(), id);
export const updateTask = (id: string, key: string, _: ActionResult, fd: FormData) => attempt(async () => {
  const t = compute(id).tasks.find((x) => x.id === key), intent = s(fd, 'intent'), notes = s(fd, 'notes') || null; if (!t) return { error: 'That task is no longer on your list.' };
  if (intent === 'not_needed' && !notes) return { error: 'Add a note saying why this is not needed.' };
  const n: TaskNote = { notes, assignee: s(fd, 'assignee', 100) || null };
  if (intent === 'complete') Object.assign(n, { status: 'completed', completed_at: new Date().toISOString(), snapshot: { title: t.title, due_date: t.due_date, period_label: t.period_label, code: t.requirement?.code ?? null, kinds: t.kinds } });
  if (intent === 'reopen') Object.assign(n, { status: 'open', completed_at: null }); if (intent === 'not_needed') n.status = 'not_needed';
  const c = s(fd, 'confirmation', 100); if (c) n.confirmation = c;
  await save(id, (b) => { b.tasks[key] = { ...b.tasks[key], ...n }; }); return { ok: intent === 'complete' ? 'Marked complete.' : intent === 'reopen' ? 'Reopened.' : 'Saved.' };
});
/** Marks deadlines done or not done, keeping their notes. */
export const tick = (id: string, keys: string[], on: boolean) => { const ts = compute(id).tasks.filter((t) => keys.includes(t.id)); return save(id, (b) => { for (const t of ts) b.tasks[t.id] = { ...b.tasks[t.id], ...(on ? { status: 'completed', completed_at: new Date().toISOString(), snapshot: { title: t.title, due_date: t.due_date, period_label: t.period_label, code: t.requirement?.code ?? null, kinds: t.kinds } } : { status: 'open', completed_at: null }) }; }); };
/** Starts counting deadlines from an earlier day, or from the day the business was added. */
export const countFrom = (id: string, day: string) => save(id, (b) => { b.added ??= b.tracking_start; b.tracking_start = day; });
export const recordExtension = (id: string, key: string, _: ActionResult, _fd: FormData) => attempt(async () => { await save(id, (b) => { b.tasks[key] = { ...b.tasks[key], extended: true }; }); return { ok: 'The filing date moved. The payment date did not.' }; });
export const addTask = (id: string, _: ActionResult, fd: FormData) => attempt(async () => { const title = s(fd, 'title', 200), due = iso(s(fd, 'due_date')); if (!title || !due) return { error: 'Enter a title and a due date.' }; const key = `custom-${crypto.randomUUID()}`; await save(id, (b) => { b.custom.push({ id: key, title, due_date: due, kinds: ['registration'], period_label: null }); const a = s(fd, 'assignee', 100); if (a) b.tasks[key] = { assignee: a }; }); return { ok: 'Added to your calendar.' }; });
export const addNextDayDeposit = (id: string, _: ActionResult, fd: FormData) => attempt(async () => { const on = iso(s(fd, 'reached_on')); if (!on) return { error: 'Enter the date the amount was reached.' }; const due = nextDayDeposit(on); await save(id, (b) => { if (!b.custom.some((c) => c.id === `next-day-${on}`)) b.custom.push({ id: `next-day-${on}`, title: 'Deposit: Next-day payroll tax deposit', due_date: due, kinds: ['deposit'], period_label: `$100,000 reached ${on}` }); b.profile.tax.irs_deposit_schedule = 'semiweekly'; }); return { ok: `Deposit due ${due}. You are now on the semiweekly schedule for the rest of this year and all of next year.` }; });
export const updateObligation = (id: string, code: string, _: ActionResult, fd: FormData) => attempt(async () => { const i = s(fd, 'intent'), done = i === 'done' || (i === 'save' && s(fd, 'was_done') === '1'), issued_on = iso(s(fd, 'issued_on')), expires_on = iso(s(fd, 'expires_on')); if (issued_on && expires_on && expires_on < issued_on) return { error: 'The expiration date is before the issue date.' }; await save(id, (b) => { b.done[code] = { done, issued_on, expires_on }; }); return { ok: expires_on ? 'Saved. A renewal was added to your calendar.' : 'Saved.' }; });
export const setStep = (id: string, key: string, i: number, on: boolean) => save(id, (b) => { const t = (b.tasks[key] ??= {}), x = new Set(t.steps ?? []); if (on) x.add(i); else x.delete(i); t.steps = [...x].sort((a, z) => a - z); });
export { biz };
