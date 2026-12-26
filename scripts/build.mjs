// npm run build -> dist/client (the pages) and dist/server.js
// npm run build:site -> dist/site (pages for Netlify) and dist/functions (the chat helper)
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'; import path from 'node:path'; import { build } from 'esbuild'; import postcss from 'postcss'; import tailwind from '@tailwindcss/postcss';
// npm run build:preview -> dist/preview (the Netlify pages with a pretend sign-up, to look at before going live)
const preview = process.argv.includes('--preview'), site = preview || process.argv.includes('--site'), out = preview ? 'dist/preview' : site ? 'dist/site' : 'dist/client';
const pretend = { name: 'pretend', setup: (b) => b.onResolve({ filter: /^\.\/account$/ }, (a) => ({ path: path.join(a.resolveDir, 'account.preview.ts') })) };
rmSync(site ? out : 'dist', { recursive: true, force: true }); mkdirSync(out, { recursive: true });
await Promise.all([
  build({ entryPoints: ['client/main.tsx'], bundle: true, format: 'iife', target: 'es2022', jsx: 'automatic', minify: true, outfile: `${out}/app.js`, plugins: preview ? [pretend] : [], define: { __LOCAL__: String(site), __MINT__: 'true', 'process.env.NODE_ENV': '"production"' }, legalComments: 'none' }),
  !site && build({ entryPoints: ['server/index.ts'], bundle: true, packages: 'external', platform: 'node', format: 'esm', target: 'node22', outfile: 'dist/server.js', sourcemap: true }),
]);
if (site && !preview) { await build({ entryPoints: ['netlify/chat.ts'], bundle: true, platform: 'node', format: 'esm', target: 'node22', outfile: 'dist/functions/chat/lib/chat.mjs', legalComments: 'none' }); copyFileSync('netlify/entry.mjs', 'dist/functions/chat/chat.mjs'); await build({ entryPoints: ['netlify/shelf.ts'], bundle: true, platform: 'node', format: 'esm', target: 'node22', outfile: 'dist/functions/data/lib/data.mjs', legalComments: 'none', banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" } }); copyFileSync('netlify/entry-data.mjs', 'dist/functions/data/data.mjs'); mkdirSync('dist/functions/reminders/lib', { recursive: true }); copyFileSync('dist/functions/data/lib/data.mjs', 'dist/functions/reminders/lib/data.mjs'); copyFileSync('netlify/entry-mail.mjs', 'dist/functions/reminders/reminders.mjs'); }
const css = readFileSync('client/styles.css', 'utf8') + readFileSync('client/look.css', 'utf8'); writeFileSync(`${out}/app.css`, (await postcss([tailwind({ optimize: true })]).process(css, { from: 'client/styles.css', to: `${out}/app.css` })).css);
copyFileSync('node_modules/@fontsource-variable/lexend/files/lexend-latin-wght-normal.woff2', `${out}/lexend.woff2`);
for (const f of ['index.html', 'icon.svg']) copyFileSync(`client/${f}`, `${out}/${f}`);
if (preview) { const at = (f) => `${out}/${f}`, font = readFileSync(at('lexend.woff2')).toString('base64'); writeFileSync(at('app.css'), readFileSync(at('app.css'), 'utf8').replace(/url\(["']?\/?lexend\.woff2["']?\)/g, `url(data:font/woff2;base64,${font})`)); writeFileSync(at('index.html'), readFileSync(at('index.html'), 'utf8').replaceAll('="/', '="').replace(/<link rel="icon"[^>]*>/, '')); for (const f of ['lexend.woff2', 'icon.svg']) rmSync(at(f)); }
console.log(`Built ${site ? out : 'dist'}`);
