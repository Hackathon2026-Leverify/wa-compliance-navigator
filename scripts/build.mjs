// npm run build -> dist/client (the pages) and dist/server.js
// npm run build:site -> dist/site (pages for Netlify) and dist/functions (the chat helper)
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'; import { build } from 'esbuild'; import postcss from 'postcss'; import tailwind from '@tailwindcss/postcss';
const site = process.argv.includes('--site'), out = site ? 'dist/site' : 'dist/client';
rmSync(site ? out : 'dist', { recursive: true, force: true }); mkdirSync(out, { recursive: true });
await Promise.all([
  build({ entryPoints: ['client/main.tsx'], bundle: true, format: 'iife', target: 'es2022', jsx: 'automatic', minify: true, outfile: `${out}/app.js`, define: { __LOCAL__: String(site), __MINT__: 'true', 'process.env.NODE_ENV': '"production"' }, legalComments: 'none' }),
  !site && build({ entryPoints: ['server/index.ts'], bundle: true, packages: 'external', platform: 'node', format: 'esm', target: 'node22', outfile: 'dist/server.js', sourcemap: true }),
]);
if (site) { await build({ entryPoints: ['netlify/chat.ts'], bundle: true, platform: 'node', format: 'esm', target: 'node22', outfile: 'dist/functions/chat/lib/chat.mjs', legalComments: 'none' }); copyFileSync('netlify/entry.mjs', 'dist/functions/chat/chat.mjs'); await build({ entryPoints: ['netlify/shelf.ts'], bundle: true, platform: 'node', format: 'esm', target: 'node22', outfile: 'dist/functions/data/lib/data.mjs', legalComments: 'none', banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" } }); copyFileSync('netlify/entry-data.mjs', 'dist/functions/data/data.mjs'); }
const css = readFileSync('client/styles.css', 'utf8') + readFileSync('client/look.css', 'utf8'); writeFileSync(`${out}/app.css`, (await postcss([tailwind({ optimize: true })]).process(css, { from: 'client/styles.css', to: `${out}/app.css` })).css);
copyFileSync('node_modules/@fontsource-variable/lexend/files/lexend-latin-wght-normal.woff2', `${out}/lexend.woff2`);
for (const f of ['index.html', 'icon.svg']) copyFileSync(`client/${f}`, `${out}/${f}`);
console.log(`Built ${site ? out : 'dist'}`);
