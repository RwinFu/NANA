// Turn the two Vite entries of the NAZANIN edition into a standalone static site:
// dist-nazi/index.html and dist-nazi/guest/index.html. scripts/build-pages.mjs nests it at /NANA/NAZI/.
import { readFile, writeFile, mkdir, rm, rename, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, extname, relative } from 'node:path';

const dist = 'dist-nazi';
const html = await readFile(join(dist, 'nazi-guest.html'), 'utf8');
await mkdir(join(dist, 'guest'), { recursive: true });
await writeFile(join(dist, 'guest/index.html'), html.replace(/(href|src)="\.\//g, '$1="../'), 'utf8');
await rm(join(dist, 'nazi-guest.html'));
await rename(join(dist, 'nazi.html'), join(dist, 'index.html'));

// Guard: this edition must not carry the original couple's names or media, nor the sale edition's.
const forbidden = ['آروین', 'فائقه', 'فائقم', 'khooneye-man', 'cats/ani.jpg', 'cats/pastil.jpg', 'our-home-v10', 'mehr-house-sale', 'نیکا', 'سامان'];
const problems = [];
async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) { await walk(path); continue; }
    const rel = relative(dist, path).replaceAll('\\', '/');
    if (/^(memories|music|cats|sale)\//.test(rel)) problems.push(`Foreign asset directory: ${rel}`);
    if (!['.html', '.js', '.css'].includes(extname(path))) continue;
    const text = await readFile(path, 'utf8');
    for (const word of forbidden) if (text.includes(word)) problems.push(`${rel}: ${word}`);
  }
}
await walk(dist);
if (!(await readFile(join(dist, 'index.html'), 'utf8')).includes('نازنین')) problems.push('Missing Nazanin page text');
if (problems.length) throw new Error(`NAZI edition check failed:\n${problems.join('\n')}`);

// Offline: the service worker (scripts/nazi-sw.js) gets the list of every file of the site and a version
// that changes whenever any of them does, so each deploy installs a fresh cache and drops the old one.
const files = [];
async function list(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) await list(path);
    else files.push(relative(dist, path).replaceAll('\\', '/'));
  }
}
await list(dist);
files.sort();
const hash = createHash('sha256');
for (const file of files) hash.update(file).update(await readFile(join(dist, file)));
const pages = files.filter((f) => f !== 'sw.js').map((f) => (f === 'index.html' ? '' : f.replace(/(^|\/)index\.html$/, '$1')));
const worker = (await readFile('scripts/nazi-sw.js', 'utf8'))
  .replace("'__NAZI_VERSION__'", JSON.stringify(hash.digest('hex').slice(0, 12)))
  .replace('__NAZI_FILES__', JSON.stringify(pages));
await writeFile(join(dist, 'sw.js'), worker, 'utf8');
console.log(`NAZI service worker: ${pages.length} files for offline use`);
console.log('NAZI site ready: dist-nazi/index.html + dist-nazi/guest/index.html');
