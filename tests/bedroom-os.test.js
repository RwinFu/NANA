import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { WALLPAPERS, isSecretCode, createMemoryDeck } from '../src/bedroom-os.js';

test('each bedroom has its own four themed desktop wallpapers', () => {
  assert.equal(WALLPAPERS.fatemeh.length, 4);
  assert.equal(WALLPAPERS.mahshid.length, 4);
  assert.notDeepEqual(WALLPAPERS.fatemeh.map((item) => item.name), WALLPAPERS.mahshid.map((item) => item.name));
  for (const owner of ['fatemeh', 'mahshid']) {
    assert.equal(new Set(WALLPAPERS[owner].map((item) => item.name)).size, 4);
    assert.ok(WALLPAPERS[owner].every((item) => item.background.includes('linear-gradient')));
  }
});

test('the private archive accepts its four-letter game key only', () => {
  assert.equal(isSecretCode('NANA'), true);
  assert.equal(isSecretCode(' nana '), true);
  assert.equal(isSecretCode('moon'), false);
  assert.equal(isSecretCode(''), false);
});

test('the memory mini-game creates twelve cards with six matching pairs and a repeatable shuffle', () => {
  const first = createMemoryDeck(42);
  const second = createMemoryDeck(42);
  assert.deepEqual(first, second);
  assert.equal(first.length, 12);
  assert.equal(new Set(first).size, 6);
  for (const symbol of new Set(first)) assert.equal(first.filter((card) => card === symbol).length, 2);
});

test('the nocturnal computer dialog contains the full OS navigation and app windows', async () => {
  const html = await readFile(new URL('../nocturnal-guest.html', import.meta.url), 'utf8');
  for (const id of [
    'pc-os-shell', 'pc-os-desktop', 'pc-os-window', 'pc-os-content', 'pc-os-viewer',
    'pc-os-clock', 'pc-os-lock', 'pc-os-taskbar-app',
  ]) assert.ok(html.includes('id="' + id + '"'), 'missing ' + id);
  for (const app of ['gallery', 'messages', 'music', 'files', 'games', 'settings']) {
    assert.ok(html.includes('data-pc-app="' + app + '"'), 'missing ' + app + ' app shortcut');
  }
});

test('the bedroom computer keeps its character puzzle and updates the physical monitor wallpaper', async () => {
  const source = await readFile(new URL('../src/bedroom-pc.js', import.meta.url), 'utf8');
  assert.match(source, /export function createPuzzle/);
  assert.match(source, /setWallpaper\(index\)/);
  assert.match(source, /openBedroomOS\(pc, dialog, show, chime\)/);
});

test('the personal library persists imported image, video and audio files locally per character', async () => {
  const source = await readFile(new URL('../src/bedroom-os.js', import.meta.url), 'utf8');
  assert.match(source, /indexedDB\.open\('nana-bedroom-media'/);
  assert.match(source, /file\.type\.startsWith\('image\/'\)/);
  assert.match(source, /file\.type\.startsWith\('video\/'\)/);
  assert.match(source, /file\.type\.startsWith\('audio\/'\)/);
  assert.match(source, /row\.owner === owner/);
  assert.match(source, /URL\.createObjectURL/);
});
