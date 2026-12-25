import { getStore } from '@netlify/blobs';
import { data, type Shelf } from './data';
/** Netlify's own storage. Strong reads, so a page opened right after a save shows it. */
function blobs(): Shelf {
  const s = getStore({ name: 'accounts', consistency: 'strong' });
  return { get: async (k) => { const x = await s.getWithMetadata(k, { type: 'json' }); return x ? { data: x.data, etag: x.etag } : null; }, set: async (k, d, only) => (await s.setJSON(k, d, only as any)).modified, remove: (k) => s.delete(k), keys: async (prefix) => (await s.list({ prefix })).blobs.map((b) => b.key) };
}
export const serve = (req: Request) => data(req, blobs(), process.env.URL);
