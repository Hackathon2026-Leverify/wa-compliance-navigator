import { GUIDES } from './knowledge/guides';
import { z } from 'zod';
import type { ProfileRows } from './engine/facts';
import { profileInput } from './profile';
/** One saved business. Dates and requirements are never stored: they are worked out again from the answers. */
export interface TaskNote { status?: 'open' | 'completed' | 'not_needed'; notes?: string | null; assignee?: string | null; confirmation?: string; completed_at?: string | null; extended?: boolean; steps?: number[]; snapshot?: { title: string; due_date: string; period_label: string | null; code: string | null; kinds: string[] } }
export interface ChatMsg { id: string; role: 'user' | 'assistant'; content: string; citations: { source_url: string; title: string; locator: string | null; kind: string; retrieved_at: string | null }[]; at: string }
export interface Biz { id: string; name: string; profile: any; tracking_start: string; /** The day it was added, kept when the owner counts from an earlier day. */ added?: string; tasks: Record<string, TaskNote>; custom: { id: string; title: string; due_date: string; kinds: string[]; period_label: string | null }[]; done: Record<string, { done: boolean; issued_on: string | null; expires_on: string | null }>; chat: ChatMsg[]; updated: string }
/** Progress on starting a business that does not exist yet. */
export interface StartNote { type: string | null; done: Record<string, string[]> }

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
export const bizInput = z.object({
  id: businessId, name: z.string().trim().min(1).max(200), profile: profileInput, tracking_start: day, added: day.optional(), tasks: z.record(key, taskNote), updated: text(40),
  custom: z.array(z.object({ id: text(100), title: text(300), due_date: day, kinds, period_label: text(200).nullable() })).max(500),
  done: z.record(key, z.object({ done: z.boolean(), issued_on: day.nullable(), expires_on: day.nullable() })), chat: z.array(chatMsg).max(24),
});
export const startInput = z.object({ type: text(1000).nullable(), done: z.record(key, z.array(text(60)).max(100)) });
export const askInput = z.object({ question: z.string().trim().min(1).max(2000), live: z.boolean(), short: z.boolean().default(false), topic: z.enum(Object.keys(GUIDES) as [string, ...string[]]).optional() });
/** The answers on the plan page. Everything else about the plan is worked out again on the server. */
export const planInput = z.object({ type: text(10), kind: text(200), staff: z.string().regex(/^\d{0,6}$/).optional(), many: text(1).optional(), began: day.optional(), sales: z.string().regex(/^\d{0,13}(\.\d+)?$/).optional(), pay: z.string().regex(/^\d{0,13}(\.\d+)?$/).optional() });
