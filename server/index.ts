import path from 'node:path';
import { createApp } from './app';
import { readConfig } from './config';
import { firestore, Store } from './store';
let config; try { config = readConfig(); } catch (e) { console.error((e as Error).message); process.exit(1); }
const db = firestore(config.FIRESTORE_DATABASE), server = createApp(config, new Store(db), { client: path.resolve('dist/client') }).listen(config.PORT, '0.0.0.0', (e?: Error) => { if (e) { console.error(e.message); process.exit(1); } console.log(`WA Compliance Navigator is on port ${config.PORT}`); });
// Cloud Run sends SIGTERM and allows ten seconds.
process.on('SIGTERM', () => { setTimeout(() => process.exit(0), 9000).unref(); server.close(() => void db.terminate().finally(() => process.exit(0))); });
