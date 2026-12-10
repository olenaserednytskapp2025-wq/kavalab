/*
 * Production-збірка в папку dist/ (виконується в GitHub Actions або на Netlify):
 *  1) копіює сторінки, ресурси й дані;
 *  2) компілює Tailwind CSS через CLI (лише використані класи, мініфікація);
 *  3) замінює в HTML підключення Tailwind Play CDN на зібраний файл assets/css/tailwind.css.
 */
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const DIST = 'dist';
rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST);

const rootFiles = readdirSync('.').filter((f) => /\.(html|txt|xml)$/.test(f));
rootFiles.forEach((f) => cpSync(f, join(DIST, f)));
['assets', 'data'].forEach((dir) => cpSync(dir, join(DIST, dir), { recursive: true }));

const cli = join('node_modules', 'tailwindcss', 'lib', 'cli.js');
if (!existsSync(cli)) throw new Error('Tailwind CLI не знайдено. Спершу виконайте npm install.');
execFileSync(process.execPath, [cli, '-c', 'tailwind.config.js', '-i', 'src/input.css',
  '-o', join(DIST, 'assets/css/tailwind.css'), '--minify'], { stdio: 'inherit' });

const CDN = /<script src="https:\/\/cdn\.tailwindcss\.com[^"]*"><\/script>\s*<script src="(\/?)assets\/js\/tw-config\.js"><\/script>/;
let replaced = 0;
rootFiles.filter((f) => f.endsWith('.html')).forEach((f) => {
  const file = join(DIST, f);
  const html = readFileSync(file, 'utf8');
  if (!CDN.test(html)) return;
  writeFileSync(file, html.replace(CDN, (_, slash) => `<link rel="stylesheet" href="${slash}assets/css/tailwind.css">`));
  replaced += 1;
});
rmSync(join(DIST, 'assets/js/tw-config.js'));
console.log(`Готово: ${rootFiles.length} файлів, Tailwind CDN замінено у ${replaced} сторінках.`);
