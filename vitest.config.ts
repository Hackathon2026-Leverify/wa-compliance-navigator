import path from 'node:path'; import { defineConfig } from 'vitest/config';
export default defineConfig({ resolve: { alias: { '@shared': path.resolve('shared') } }, test: { include: ['tests/{unit,api}/**/*.test.ts'], testTimeout: 20_000 } });
