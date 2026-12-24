// npm run build -> dist/client (the pages) and dist/server.js
// npm run build:site -> dist/site (pages only, for a plain file host such as Netlify)
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'; import { build } from 'esbuild'; import postcss from 'postcss'; import tailwind from '@tailwindcss/postcss';
const site = process.argv.includes('--site'), out = site ? 'dist/site' : 'dist/client';
rmSync(site ? out : 'dist', { recursive: true, force: true }); mkdirSync(out, { recursive: true });
await Promise.all([
  build({ entryPoints: ['client/main.tsx'], bundle: true, format: 'iife', target: 'es2022', jsx: 'automatic', minify: true, outfile: `${out}/app.js`, define: { __LOCAL__: String(site), __MINT__: 'true', 'process.env.NODE_ENV': '"production"' }, legalComments: 'none' }),
  !site && build({ entryPoints: ['server/index.ts'], bundle: true, packages: 'external', platform: 'node', format: 'esm', target: 'node22', outfile: 'dist/server.js', sourcemap: true }),
]);
const css = readFileSync('client/styles.css', 'utf8') + readFileSync('client/look.css', 'utf8'); writeFileSync(`${out}/app.css`, (await postcss([tailwind({ optimize: true })]).process(css, { from: 'client/styles.css', to: `${out}/app.css` })).css);
copyFileSync('node_modules/@fontsource-variable/public-sans/files/public-sans-latin-wght-normal.woff2', `${out}/public-sans.woff2`);
for (const [from, to] of [['@fontsource-variable/fraunces/files/fraunces-latin-wght-normal', 'fraunces'], ['@fontsource/poppins/files/poppins-latin-400-normal', 'poppins-400'], ['@fontsource/poppins/files/poppins-latin-500-normal', 'poppins-500']]) copyFileSync(`node_modules/${from}.woff2`, `${out}/${to}.woff2`);
for (const f of ['index.html', 'icon.svg']) copyFileSync(`client/${f}`, `${out}/${f}`);
console.log(`Built ${site ? out : 'dist'}`);
