import { ApiError, send } from './api';
import type { Pick } from '@shared/journey';
import { me, type ChatMsg } from './store';
export const NO_CLAUDE = 'Questions are not set up on this server yet. Everything else works.';
/** Whether questions can be asked here, and whether the official sites can be searched. */
export const getSample = async () => (me()?.assistant ?? 'none') !== 'none';
export const canSearch = async () => me()?.assistant === 'search';
type Answer = Omit<ChatMsg, 'id' | 'role' | 'at'>;
type Line = { stage: string } | { text: string } | { answer: Answer } | { error: string };
/** Asks the server about a saved business, by its id, or about a plan. The server reads the saved conversation itself. It holds the key and builds the prompt. The reply arrives one JSON line at a time. */
export async function ask(of: string | Pick, _past: ChatMsg[], question: string, opts: { live: boolean; /** A few lines instead of a full answer. */ short?: boolean; /** The guide the question is about. */ topic?: string; signal: AbortSignal; onStage: (s: string) => void; onText: (t: string) => void }): Promise<Answer> {
  const r = await send(typeof of === 'string' ? `/businesses/${of}/ask` : '/start/ask', { method: 'POST', body: { question, live: opts.live, short: opts.short ?? false, topic: opts.topic, ...(typeof of === 'string' ? {} : { plan: of }) }, signal: opts.signal });
  const reader = r.body!.pipeThrough(new TextDecoderStream()).getReader(); let rest = '';
  for (;;) {
    const { done, value } = await reader.read(); if (done) break;
    const lines = (rest + value).split('\n'); rest = lines.pop()!;
    for (const l of lines) { if (!l) continue; const m = JSON.parse(l) as Line; if ('stage' in m) opts.onStage(m.stage); else if ('text' in m) opts.onText(m.text); else if ('answer' in m) return m.answer; else throw new ApiError(502, m.error, m.error); }
  }
  throw new Error('cut short');
}
const LOST = 'The answer did not arrive. Your question is still in the box, so you can try again.';
const SAY: Record<string, string> = { rate_limited: 'Too many questions for now. Try again later.', refused: 'Claude could not answer that question. Try wording it differently.', not_set_up: 'The assistant is not set up on this server yet.' };
export function askError(e: any): string {
  if (e?.name === 'AbortError') return '';
  if (e instanceof ApiError) return SAY[e.code] ?? (e.status === 401 ? e.message : LOST);
  return e instanceof TypeError || e?.message === 'cut short' ? LOST : e.message; // the rest come from saving the conversation
}
