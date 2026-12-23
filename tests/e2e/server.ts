// The real app for browser tests: only Claude is replaced, and the database when no emulator is running.
import path from 'node:path'; import { createApp } from '../../server/app'; import { readConfig } from '../../server/config'; import { fakeClaude } from '../fake-claude'; import { testStore } from '../test-store'; import { TEST_ENV } from './env';
const claude = await fakeClaude(4199); process.env.ANTHROPIC_BASE_URL = claude.url;
createApp(readConfig({ ...TEST_ENV, PORT: '4100' } as any), testStore(), { client: path.resolve('dist/client') }).listen(4100, '127.0.0.1');
