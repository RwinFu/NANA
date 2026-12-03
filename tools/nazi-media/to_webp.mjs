// Lighter photos for the NAZI edition: re-encodes the house's JPEGs as WebP where that actually helps.
//
// Run after prepare_nazi.py (which writes JPEGs):
//   npm i --no-save sharp && node tools/nazi-media/to_webp.mjs
//
// For every JPEG in nazi-public/NAZI/memories and nazi-public/NAZI/cats it looks for the lowest WebP quality
// whose PSNR against the JPEG is still >= 38 dB -- i.e. no visible difference, the photos are not allowed to
// look worse -- and keeps the WebP only when it is at least 10% smaller. Grainy photos often are not (WebP
// spends its bytes on the grain), so those stay JPEG. A converted JPEG is deleted and its name is updated in
// src/nazi-content.js and in the preload lists of nazi.html and nazi-guest.html.
// Needs ImageMagick's `compare` for the PSNR.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import sharp from 'sharp';

const root = new URL('../../', import.meta.url).pathname;
const dirs = ['nazi-public/NAZI/memories', 'nazi-public/NAZI/cats'];
const QUALITIES = [66, 70, 74, 78, 82, 86, 90];
const MIN_PSNR = 40;
const MAX_RATIO = 0.9;

function psnr(a, b) {
  try {
    return parseFloat(execFileSync('compare', ['-metric', 'PSNR', a, b, 'null:'], { stdio: ['ignore', 'pipe', 'pipe'] }).toString());
  } catch (error) {
    return parseFloat(error.stderr.toString()); // compare exits 1 when the images differ at all
  }
}

const encode = (src, out, quality) => sharp(src).webp({ quality, effort: 6, smartSubsample: true }).toFile(out);
const converted = [];
const probe = join(tmpdir(), 'nazi-probe.webp');

for (const dir of dirs) {
  for (const name of readdirSync(join(root, dir)).filter((f) => f.endsWith('.jpg'))) {
    const src = join(root, dir, name);
    const out = src.replace(/\.jpg$/, '.webp');
    let quality = null;
    for (const q of QUALITIES) {
      await encode(src, probe, q);
      if (psnr(src, probe) >= MIN_PSNR) { quality = q; break; }
    }
    if (quality === null) { console.log(`${name}: kept (no quality fits)`); continue; }
    await encode(src, out, quality);
    const before = statSync(src).size;
    const after = statSync(out).size;
    if (after > before * MAX_RATIO) {
      rmSync(out);
      console.log(`${name}: kept as JPEG (WebP would be ${Math.round((100 * after) / before)}%)`);
      continue;
    }
    rmSync(src);
    converted.push(name.replace(/\.jpg$/, ''));
    console.log(`${name}: q${quality} ${Math.round(before / 1024)}K -> ${Math.round(after / 1024)}K`);
  }
}

for (const file of ['src/nazi-content.js', 'nazi.html', 'nazi-guest.html']) {
  const path = join(root, file);
  let text = readFileSync(path, 'utf8');
  for (const base of converted) text = text.replace(new RegExp(`\\b${base}\\.jpg\\b`, 'g'), `${base}.webp`);
  writeFileSync(path, text);
}
if (existsSync(probe)) rmSync(probe);
console.log(`${converted.length} photos now WebP.`);
