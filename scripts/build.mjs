// npm run build -> dist/client (the pages) and dist/server.js
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'; import { build } from 'esbuild'; import postcss from 'postcss'; import tailwind from '@tailwindcss/postcss';
rmSync('dist', { recursive: true, force: true }); mkdirSync('dist/client', { recursive: true });
await Promise.all([
  build({ entryPoints: ['client/main.tsx'], bundle: true, format: 'iife', target: 'es2022', jsx: 'automatic', minify: true, outfile: 'dist/client/app.js', define: { __MINT__: 'true', 'process.env.NODE_ENV': '"production"' }, legalComments: 'none' }),
  build({ entryPoints: ['server/index.ts'], bundle: true, packages: 'external', platform: 'node', format: 'esm', target: 'node22', outfile: 'dist/server.js', sourcemap: true }),
]);
const css = readFileSync('client/styles.css', 'utf8') + readFileSync('client/look.css', 'utf8'); writeFileSync('dist/client/app.css', (await postcss([tailwind({ optimize: true })]).process(css, { from: 'client/styles.css', to: 'dist/client/app.css' })).css);
copyFileSync('node_modules/@fontsource-variable/public-sans/files/public-sans-latin-wght-normal.woff2', 'dist/client/public-sans.woff2');
for (const [from, to] of [['@fontsource-variable/fraunces/files/fraunces-latin-wght-normal', 'fraunces'], ['@fontsource/poppins/files/poppins-latin-400-normal', 'poppins-400'], ['@fontsource/poppins/files/poppins-latin-500-normal', 'poppins-500']]) copyFileSync(`node_modules/${from}.woff2`, `dist/client/${to}.woff2`);
for (const f of ['index.html', 'icon.svg']) copyFileSync(`client/${f}`, `dist/client/${f}`);
console.log('Built dist');
