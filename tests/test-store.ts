import { Firestore } from '@google-cloud/firestore';
import { firestore, Store } from '../server/store';
/**
 * The database for tests. With FIRESTORE_EMULATOR_HOST set (always in GitHub Actions) it is Google's emulator.
 * Without it, a small stand-in keeps documents in memory. Paths and data still pass through the real Firestore library's checks.
 */
export function testStore(): Store {
  if (process.env.FIRESTORE_EMULATOR_HOST) return new Store(firestore('(default)'));
  const real = new Firestore({ projectId: 'demo-wacn', ignoreUndefinedProperties: true }), docs = new Map<string, any>();
  const check = (path: string, data: any) => { real.batch().set(real.doc(path), data); return structuredClone(data); }, snap = (path: string) => ({ exists: docs.has(path), data: () => structuredClone(docs.get(path)) });
  const doc = (path: string): any => ({ path, collection: (n: string) => col(`${path}/${n}`), get: async () => snap(path), set: async (d: any) => { docs.set(path, check(path, d)); }, delete: async () => { real.doc(path); docs.delete(path); },
    create: async (d: any) => { const x = check(path, d); if (docs.has(path)) throw Object.assign(new Error('ALREADY_EXISTS'), { code: 6 }); docs.set(path, x); } });
  const all = (path: string) => [...docs.keys()].filter((k) => k.startsWith(`${path}/`) && !k.slice(path.length + 1).includes('/')).map(snap);
  const col = (path: string): any => ({ doc: (id: string) => doc(`${path}/${id}`), limit: (n: number) => ({ get: async () => ({ docs: all(path).slice(0, n) }) }) });
  let line: Promise<unknown> = Promise.resolve();
  const runTransaction = (f: (t: any) => Promise<any>) => { const p = line.then(async () => { const writes: (() => Promise<void>)[] = []; const r = await f({ get: (ref: any) => ref.get(), set: (ref: any, d: any) => { writes.push(() => ref.set(d)); } }); for (const w of writes) await w(); return r; }); line = p.catch(() => undefined); return p; };
  return new Store({ collection: col, runTransaction } as any);
}
