// Netlify reads the settings below without running the file, so they stay in plain sight here. The code is in chat.ts.
import { chat } from './lib/chat.mjs';
export default (req) => chat(req);
export const config = { path: '/api/chat', rateLimit: { windowLimit: 12, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
