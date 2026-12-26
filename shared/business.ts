import { GUIDES } from './knowledge/guides';
import { z } from 'zod';
import type { ProfileRows } from './engine/facts';
import { profileInput } from './profile';
/** One saved business. Dates and requirements are never stored: they are worked out again from the answers. */
export interface TaskNote { status?: 'open' | 'completed' | 'not_needed'; notes?: string | null; assignee?: string | null; confirmation?: string; completed_at?: string | null; extended?: boolean; steps?: number[]; snapshot?: { title: string; due_date: string; period_label: string | null; code: string | null; kinds: string[] } }
export interface ChatMsg { id: string; role: 'user' | 'assistant'; content: string; citations: { source_url: string; title: string; locator: string | null; kind: string; retrieved_at: string | null }[]; at: string }
export interface Biz { /** Registration steps the owner has ticked, by list. */ reg?: Record<string, string[]>; id: string; name: string; profile: any; tracking_start: string; /** The day it was added, kept when the owner counts from an earlier day. */ added?: string; tasks: Record<string, TaskNote>; custom: { id: string; title: string; due_date: string; kinds: string[]; period_label: string | null }[]; done: Record<string, { done: boolean; issued_on: string | null; expires_on: string | null }>; chat: ChatMsg[]; updated: string }
/** Progress on starting a business that does not exist yet. */
export interface StartNote { type: string | null; done: Record<string, string[]>; /** One for each new business the person is setting up. */ plans?: Plan[]; /** Plans that were deleted, so an older window cannot bring them back. */ gone?: string[] }
/** A new business that is still being set up: the answers, and the steps that are ticked. */
export interface Plan { id: string; /** The owner's own name for it. */ name?: string; /** The answers, as in the address of the plan page. */ pick: string; done: Record<string, string[]>; updated: string; /** The step ticked last, to carry on from. */ last?: { id: string; at: string }; /** The saved business it became. */ opened?: string }
/** Joins two copies of the notes. For each plan the newer copy wins, and a deleted plan stays deleted. */
export function mergeStart(cur: StartNote | null, next: StartNote): StartNote {
  const gone = [...new Set([...(cur?.gone ?? []), ...(next.gone ?? [])])].slice(-300), all = new Map<string, Plan>();
  for (const p of [...(cur?.plans ?? []), ...(next.plans ?? [])]) { const old = all.get(p.id); if (!gone.includes(p.id) && (!old || p.updated >= old.updated)) all.set(p.id, p); }
  return { type: next.type, done: next.done, plans: [...all.values()].slice(0, 100), gone };
}

/** The business's answers in the shape the rules engine reads. */
export function rowsOf(b: Biz): ProfileRows {
  const { tax, activities, locations, owners, registrations, ...rest } = b.profile;
  return { business: { ...rest, id: b.id, tracking_start: b.tracking_start }, tax, activities: activities.map((activity_code: string) => ({ activity_code })), locations, owners, registrations };
}

// What the server accepts. Unknown fields are dropped and every text has a limit.
const day = z.string().regex(/^\d{4}-\d\d-\d\d$/), text = (n: number) => z.string().max(n), key = z.string().min(1).max(300).refine((k) => !/^__.*__$/.test(k), 'Reserved name');
const kinds = z.array(text(40)).max(6);
const taskNote = z.object({ status: z.enum(['open', 'completed', 'not_needed']), notes: text(2000).nullable(), assignee: text(100).nullable(), confirmation: text(100), completed_at: text(40).nullable(), extended: z.boolean(), steps: z.array(z.number().int().min(0).max(200)).max(200),
  snapshot: z.object({ title: text(400), due_date: day, period_label: text(200).nullable(), code: text(100).nullable(), kinds }) }).partial();
const chatMsg = z.object({ id: text(60), role: z.enum(['user', 'assistant']), content: text(40_000), at: text(40), citations: z.array(z.object({ source_url: z.url({ protocol: /^https$/ }).max(2000), title: text(500), locator: text(500).nullable(), kind: text(20), retrieved_at: text(40).nullable() })).max(60) });
export const businessId = z.string().regex(/^b[0-9a-f]{16}$/);
const ticked = z.record(key, z.array(text(60)).max(100));
export const bizInput = z.object({
  id: businessId, name: z.string().trim().min(1).max(200), profile: profileInput, tracking_start: day, added: day.optional(), tasks: z.record(key, taskNote), updated: text(40),
  custom: z.array(z.object({ id: text(100), title: text(300), due_date: day, kinds, period_label: text(200).nullable() })).max(500),
  done: z.record(key, z.object({ done: z.boolean(), issued_on: day.nullable(), expires_on: day.nullable() })), chat: z.array(chatMsg).max(24),
  /** Registration steps the owner has ticked, by list. Missing until the first tick. */ reg: ticked.optional(),
});
const planId = z.string().regex(/^p[0-9a-f]{16}$/);
export const startInput = z.object({ type: text(1000).nullable(), done: ticked, plans: z.array(z.object({ id: planId, name: z.string().trim().max(100).optional(), pick: text(1000), done: ticked, updated: text(40), last: z.object({ id: text(60), at: text(40) }).optional(), opened: businessId.optional() })).max(100).optional(), gone: z.array(planId).max(300).optional() });
export const askInput = z.object({ question: z.string().trim().min(1).max(2000), live: z.boolean(), short: z.boolean().default(false), topic: z.enum(Object.keys(GUIDES) as [string, ...string[]]).optional() });
/** The answers on the plan page. Everything else about the plan is worked out again on the server. */
export const planInput = z.object({ type: text(10), kind: text(200), staff: z.string().regex(/^\d{0,6}$/).optional(), many: text(1).optional(), began: day.optional(), sales: z.string().regex(/^\d{0,13}(\.\d+)?$/).optional(), pay: z.string().regex(/^\d{0,13}(\.\d+)?$/).optional() });
