import { z } from 'zod';
const list = z.string().default('').transform((s) => s.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean));
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(8080),
  GOOGLE_CLIENT_ID: z.string().regex(/\.apps\.googleusercontent\.com$/, 'must be an OAuth web client ID ending in .apps.googleusercontent.com'),
  SESSION_SECRET: z.string().min(32, 'must be at least 32 characters. Make one with: openssl rand -base64 48'),
  ALLOWED_DOMAINS: list, ALLOWED_EMAILS: list,
  FIRESTORE_DATABASE: z.string().default('(default)'),
  ANTHROPIC_API_KEY: z.string().trim().default(''), ANTHROPIC_MODEL: z.string().default('claude-sonnet-5-6'),
  LIVE_LOOKUP: z.enum(['on', 'off']).default('on'), ASSISTANT_HOURLY_LIMIT: z.coerce.number().int().min(1).default(30),
}).refine((c) => c.ALLOWED_DOMAINS.length + c.ALLOWED_EMAILS.length > 0, { message: 'set ALLOWED_DOMAINS or ALLOWED_EMAILS. Without one, nobody could be let in safely.', path: ['ALLOWED_DOMAINS'] });
export type Config = z.output<typeof schema>;
/** Reads the settings once. A missing one stops the app at start, with a message that never shows a value. */
export function readConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const r = schema.safeParse(Object.fromEntries(Object.entries(env).filter(([, v]) => v !== '')));
  if (!r.success) throw new Error(`Settings problem:\n${r.error.issues.map((i) => `- ${i.path.join('.')}: ${i.message}`).join('\n')}`);
  return r.data;
}
