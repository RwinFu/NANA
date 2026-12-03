// The NAZI edition's link preview, offline mode and lighter photos (follow-up 30).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { allMemories, soloVideo, edition } from '../src/nazi-content.js';

const local = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const read = (path) => readFileSync(local(path), 'utf8');
const meta = (html, key) => (new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`).exec(html) || [])[1];

function jpegSize(bytes) {
  for (let i = 2; i < bytes.length;) {
    const marker = bytes[i + 1];
    if (marker >= 0xc0 && marker <= 0xc3) return { height: bytes.readUInt16BE(i + 5), width: bytes.readUInt16BE(i + 7) };
    i += 2 + bytes.readUInt16BE(i + 2);
  }
  return null;
}

test('a shared link shows a card: title, description and a 1200x630 image at an absolute URL', () => {
  for (const [file, url] of [['nazi.html', 'https://rwinfu.github.io/NANA/NAZI/'], ['nazi-guest.html', 'https://rwinfu.github.io/NANA/NAZI/guest/']]) {
    const html = read(file);
    assert.equal(meta(html, 'og:url'), url, file);
    assert.match(meta(html, 'og:title'), /خانه‌ی ما/);
    assert.ok(meta(html, 'og:description').length > 20);
    assert.equal(meta(html, 'og:image'), 'https://rwinfu.github.io/NANA/NAZI/og.jpg');
    assert.equal(meta(html, 'twitter:card'), 'summary_large_image');
    assert.equal(meta(html, 'og:locale'), 'fa_IR');
    assert.match(html, /<link rel="apple-touch-icon" href="\/apple-touch-icon.png" \/>/);
  }
  const card = readFileSync(local('nazi-public/og.jpg'));
  assert.deepEqual(jpegSize(card), { width: 1200, height: 630 });
  assert.ok(card.length < 300_000, 'messengers drop big preview images');
  for (const icon of ['icon-192.png', 'icon-512.png', 'apple-touch-icon.png']) assert.ok(existsSync(local(`nazi-public/${icon}`)), icon);
});

test('only her page can go on the home screen; the guest page has no manifest', () => {
  assert.match(read('nazi.html'), /<link rel="manifest" href="\/manifest.webmanifest" \/>/);
  assert.doesNotMatch(read('nazi-guest.html'), /rel="manifest"/);
  const manifest = JSON.parse(read('nazi-public/manifest.webmanifest'));
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  for (const icon of manifest.icons) assert.ok(existsSync(local(`nazi-public/${icon.src}`)), icon.src);
});

test('offline: only the NAZI pages register the worker, and only in a built site', async () => {
  for (const file of ['nazi.html', 'nazi-guest.html']) assert.match(read(file), /<script type="module" src="\/src\/nazi-offline.js"><\/script>/);
  for (const file of ['index.html', 'guest.html', 'sale.html', 'sale-guest.html']) {
    if (existsSync(local(file))) assert.doesNotMatch(read(file), /nazi-offline/, file);
  }
  const { registerOffline } = await import('../src/nazi-offline.js');
  const registered = [];
  const nav = { serviceWorker: { register: (url) => { registered.push(url); return Promise.resolve(); } } };
  let onload = null;
  const win = { document: { readyState: 'loading' }, addEventListener: (_e, fn) => { onload = fn; }, setTimeout: (fn) => fn() };
  assert.equal(registerOffline({ env: { PROD: false }, nav, win }), false, 'never in development');
  assert.equal(registerOffline({ env: { PROD: true }, nav: {}, win }), false, 'no service workers, nothing to do');
  assert.equal(registerOffline({ env: { PROD: true }, nav, win }), true);
  assert.equal(registered.length, 0, 'waits for the page to load');
  onload();
  assert.equal(registered.length, 1);
  assert.match(registered[0], /sw\.js$/);
});

test('the worker gets the full file list and a content version from the build', () => {
  const build = read('scripts/build-nazi.mjs');
  assert.match(build, /scripts\/nazi-sw\.js/);
  assert.match(build, /__NAZI_FILES__/);
  assert.match(build, /'__NAZI_VERSION__'/);
  assert.match(build, /join\(dist, 'sw\.js'\)/);
  const sw = read('scripts/nazi-sw.js');
  assert.match(sw, /const FILES = __NAZI_FILES__;/);
  assert.match(sw, /status: 206/, 'Safari needs real range answers for the clip');
  assert.match(sw, /ignoreSearch: true/);
  assert.match(sw, /key !== CACHE/, 'old versions are cleaned up');
});

test('lighter photos: WebP where it helps, never both copies, every name points at a real file', () => {
  const dir = 'nazi-public/NAZI/memories';
  const files = readdirSync(local(dir));
  const webp = files.filter((f) => f.endsWith('.webp'));
  assert.ok(webp.length >= 10, `only ${webp.length} WebP photos`);
  for (const f of webp) assert.ok(!files.includes(f.replace(/\.webp$/, '.jpg')), `${f} has a leftover JPEG twin`);
  const used = [...allMemories.map((m) => m.image), soloVideo.poster, edition.surprise.image, ...Object.values(edition.cats).map((c) => c.image)];
  for (const url of used) {
    const path = url.slice(url.indexOf('NAZI/'));
    assert.ok(existsSync(local(`nazi-public/${path}`)), path);
    assert.ok(statSync(local(`nazi-public/${path}`)).size > 1000, path);
  }
  for (const f of webp) assert.equal(readFileSync(local(`${dir}/${f}`)).subarray(8, 12).toString(), 'WEBP', f);
});
