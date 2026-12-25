// After npm run build:site: node scripts/pack-site.mjs <folder>  -> app.cjs, the Netlify version and Penny in one file for testing
import { readdirSync, readFileSync } from 'node:fs'; import path from 'node:path'; import { build } from 'esbuild';
const pages = Object.fromEntries(readdirSync('dist/site').map((n) => [n, readFileSync(`dist/site/${n}`).toString('base64')]));
await build({ entryPoints: ['scripts/local-site.ts'], bundle: true, platform: 'node', target: 'node20.12', format: 'cjs', outfile: path.join(process.argv[2], 'app.cjs'), define: { __SITE__: JSON.stringify({ pages, toml: readFileSync('netlify.toml', 'utf8') }) }, logLevel: 'warning' });
