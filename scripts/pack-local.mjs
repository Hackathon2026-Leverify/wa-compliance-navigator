// After npm run build: node scripts/pack-local.mjs <folder>  -> app.cjs, the whole local test app in one file
import { readdirSync, readFileSync } from 'node:fs'; import path from 'node:path'; import { build } from 'esbuild';
const pages = Object.fromEntries(readdirSync('dist/client').map((n) => [n, readFileSync(`dist/client/${n}`).toString('base64')]));
await build({ entryPoints: ['scripts/local.ts'], bundle: true, platform: 'node', target: 'node20.12', format: 'cjs', outfile: path.join(process.argv[2], 'app.cjs'), define: { __PAGES__: JSON.stringify(pages) }, logLevel: 'warning' });
