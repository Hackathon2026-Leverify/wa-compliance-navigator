/**
 * The one small server part of the Netlify version. It keeps the Groq key, picks the facts, asks the model and checks the reply.
 * The key is read from GROQ_API_KEY, which is set on Netlify's own site. It is never in the code or sent to a browser.
 */
import { z } from 'zod';
import { brief, hidePrivate, tidy, unproven, type Ask, type Reply } from '../shared/helper';
/** Tried in order. Each has its own free limit, so the second takes over when the first is used up for the minute or the day. */
export const MODELS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b'];
const text = (n: number) => z.string().max(n), shape = z.object({
  question: text(500).trim().min(1), page: text(60).optional(), past: z.array(z.object({ role: z.enum(['user', 'assistant']), content: text(1500) })).max(4).optional(),
  about: z.object({ company: text(80).optional(), kind: text(80).optional(), staff: z.boolean().nullish(), plan: z.boolean().optional() }).optional(), dates: z.array(z.object({ key: text(60), due: z.string().regex(/^\d{4}-\d\d-\d\d$/) })).max(12).optional(),
});
const say = (status: number, body: Reply | { error: string }) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
export async function chat(req: Request, env: Record<string, string | undefined> = process.env): Promise<Response> {
  if (req.method !== 'POST') return say(405, { error: 'method' });
  const from = req.headers.get('origin'), host = req.headers.get('host') ?? new URL(req.url).host;
  if (!from || !URL.canParse(from) || new URL(from).host !== host) return say(403, { error: 'origin' }); // only this site's own pages
  const raw = await req.text(); if (raw.length > 12_000) return say(413, { error: 'too_long' });
  let body: unknown; try { body = JSON.parse(raw); } catch { return say(400, { error: 'bad_request' }); }
  const ok = shape.safeParse(body); if (!ok.success) return say(400, { error: 'bad_request' });
  const key = env.GROQ_API_KEY?.trim(); if (!key) return say(503, { error: 'not_set_up' });
  const a = { ...ok.data, question: hidePrivate(ok.data.question) } as Ask, { system, used } = brief(a), past = (a.past ?? []).map((m) => ({ role: m.role, content: hidePrivate(m.content).slice(0, 700) })), first = past.findIndex((m) => m.role === 'user');
  const messages = [{ role: 'system', content: system }, ...(first < 0 ? [] : past.slice(first)), { role: 'user', content: a.question }], url = `${env.GROQ_BASE_URL ?? 'https://api.groq.com/openai/v1'}/chat/completions`; let why = 'busy';
  for (const model of env.GROQ_MODEL ? [env.GROQ_MODEL, ...MODELS.filter((m) => m !== env.GROQ_MODEL)] : MODELS) {
    let r: Response;
    try { r = await fetch(url, { method: 'POST', signal: AbortSignal.timeout(8000), headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: JSON.stringify({ model, messages, temperature: 0.2, max_completion_tokens: 1100, ...(model.includes('gpt-oss') ? { reasoning_effort: 'low', include_reasoning: false } : {}) }) }); }
    catch (e) { console.error('groq', model, (e as Error).name); why = 'unreachable'; break; } // no time left for a second try
    if (r.status === 401 || r.status === 403) { console.error('groq', r.status, 'the key was refused'); return say(503, { error: 'bad_key' }); }
    if (!r.ok) { console.error('groq', model, r.status); why = r.status === 429 ? 'limit' : 'unreachable'; continue; }
    const out = tidy(((await r.json().catch(() => null)) as any)?.choices?.[0]?.message?.content ?? '', used); if (!out.text) { why = 'empty'; continue; }
    return say(200, { ...out, check: unproven(out.text, `${system}\n${messages.map((m) => m.content).join('\n')}`), from: 'ai' });
  }
  return say(why === 'limit' ? 429 : 502, { error: why });
}
