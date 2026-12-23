import { Firestore } from '@google-cloud/firestore';
import type { Biz, StartNote } from '../shared/business';
export type Saved = { updated: string } | 'missing' | 'exists' | 'stale';
/** Everything is kept under the signed-in person: users/{Google id}/businesses/{id} and users/{Google id}/notes/start. */
export class Store {
  constructor(private db: Firestore) {}
  private all(uid: string) { return this.db.collection('users').doc(uid).collection('businesses'); }
  private note(uid: string) { return this.db.collection('users').doc(uid).collection('notes').doc('start'); }
  async list(uid: string): Promise<Biz[]> { return (await this.all(uid).limit(500).get()).docs.map((d) => d.data() as Biz); }
  async get(uid: string, id: string): Promise<Biz | null> { return ((await this.all(uid).doc(id).get()).data() as Biz | undefined) ?? null; }
  async create(uid: string, b: Biz): Promise<Saved> {
    const updated = new Date().toISOString();
    try { await this.all(uid).doc(b.id).create({ ...b, updated }); return { updated }; }
    catch (e: any) { if (e.code === 6) return 'exists'; throw e; } // 6 is gRPC ALREADY_EXISTS
  }
  /** Replaces a business only if it is still the version the caller last saw. */
  async update(uid: string, b: Biz, seen: string): Promise<Saved> {
    const ref = this.all(uid).doc(b.id);
    return this.db.runTransaction(async (t) => {
      const cur = (await t.get(ref)).data() as Biz | undefined; if (!cur) return 'missing'; if (cur.updated !== seen) return 'stale';
      const updated = new Date(Math.max(Date.now(), Date.parse(cur.updated) + 1)).toISOString(); t.set(ref, { ...b, updated }); return { updated };
    });
  }
  async remove(uid: string, id: string) { await this.all(uid).doc(id).delete(); }
  async start(uid: string): Promise<StartNote> { return ((await this.note(uid).get()).data() as StartNote | undefined) ?? { type: null, done: {} }; }
  async setStart(uid: string, n: StartNote) { await this.note(uid).set({ ...n }); }
}
export const firestore = (databaseId: string) => new Firestore({ databaseId, ignoreUndefinedProperties: true });
