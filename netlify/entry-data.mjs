// Netlify reads the settings below without running the file, so they stay in plain sight here. The code is in data.ts.
import { serve } from './lib/data.mjs';
export default (req) => serve(req);
export const config = { path: ['/api/me', '/api/start', '/api/businesses', '/api/businesses/:id', '/api/visit', '/api/admin', '/api/reminders', '/api/stop-reminders'], rateLimit: { windowLimit: 180, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
