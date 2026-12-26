import { getStore } from '@netlify/blobs';
import { admin } from '@netlify/identity';
import { data, type Shelf } from './data';
import { sendAll } from './mail';
/** Netlify's own storage. Strong reads, so a page opened right after a save shows it. */
function blobs(): Shelf {
  const s = getStore({ name: 'accounts', consistency: 'strong' });
  return { get: async (k) => { const x = await s.getWithMetadata(k, { type: 'json' }); return x ? { data: x.data, etag: x.etag } : null; }, set: async (k, d, only) => (await s.setJSON(k, d, only as any)).modified, remove: (k) => s.delete(k), keys: async (prefix) => (await s.list({ prefix })).blobs.map((b) => b.key) };
}
/** Everyone who signed up, from Netlify Identity's own list. */
async function countUsers() { let n = 0; for (let page = 1; page <= 50; page++) { const xs = await admin.listUsers({ page, perPage: 100 }); n += xs.length; if (xs.length < 100) break; } return n; }
export const serve = (req: Request) => data(req, blobs(), process.env.URL, process.env, countUsers);
export const daily = () => sendAll(blobs(), process.env);
