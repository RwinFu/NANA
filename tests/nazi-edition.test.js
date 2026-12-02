import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { edition, defaults, memories, soloMemories, allMemories, letterParagraphs, soloVideo } from '../src/nazi-content.js';
import { defaults as original } from '../src/memories.js';

const local = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const read = (path) => readFileSync(local(path), 'utf8');
const assetPath = (url) => url.slice(url.indexOf('NAZI/memories/'));

test('NAZI edition: from Danial to Nazanin, with the possessive mim', () => {
  assert.equal(defaults.fromName, 'دانیال');
  assert.equal(defaults.toName, 'نازنینم');
  assert.equal(defaults.toNameJoint, 'نازنین');
  assert.match(letterParagraphs[0], /نازنینم/);
  assert.notEqual(edition.storageKey, 'our-home-v10');
  assert.notEqual(edition.storageKey, 'mehr-house-sale-v1');
  assert.equal(edition.songUrl, null);
  for (const name of [original.fromName, original.toName, original.toNameJoint, 'نیکا', 'سامان']) {
    assert.ok(!JSON.stringify({ edition, defaults, letterParagraphs, allMemories }).includes(name), name);
  }
});

test('NAZI edition fills all 27 frames from its own media folder', () => {
  assert.equal(memories.length, 18);
  assert.equal(soloMemories.length, 9);
  assert.equal(new Set(allMemories.map((m) => m.id)).size, 27);
  for (const m of [...allMemories, { image: soloVideo.src }, { image: soloVideo.poster }]) {
    assert.match(assetPath(m.image), /^NAZI\/memories\//);
    assert.ok(existsSync(local(`nazi-public/${assetPath(m.image)}`)), m.image);
  }
  for (const cat of Object.values(edition.cats)) assert.ok(existsSync(local(`nazi-public/${cat.image}`)), cat.image);
});

test('both NAZI pages preload exactly their own gallery', () => {
  for (const file of ['nazi.html', 'nazi-guest.html']) {
    const html = read(file);
    const preloaded = [...html.matchAll(/<link rel="preload" as="(?:image|video)" href="\/(NAZI\/memories\/[^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(preloaded.sort(), [...allMemories.map((m) => assetPath(m.image)), assetPath(soloVideo.src), assetPath(soloVideo.poster)].sort());
    assert.match(html, /نازنین/);
    assert.doesNotMatch(html, /آروین|فائق|خانه‌ی مهر|نیکا|سامان|هوش مصنوعی/);
    for (const id of ['scene', 'setup', 'enter-btn', 'memory-dialog', 'letter-dialog', 'video-player', 'postcard-download', 'help-dialog']) {
      assert.ok(html.includes(`id="${id}"`), `${file} missing ${id}`);
    }
  }
});

test('the Pages build publishes the edition at /NANA/NAZI/', () => {
  assert.match(read('package.json'), /build:nazi/);
  assert.match(read('scripts/build-pages.mjs'), /join\(dist, 'NAZI'\)/);
});

test('NAZI photos are re-encoded: no EXIF (location, phone, dates) is published', () => {
  for (const m of [...allMemories, { image: soloVideo.poster }]) {
    const bytes = readFileSync(local(`nazi-public/${assetPath(m.image)}`));
    assert.equal(bytes.indexOf(Buffer.from('Exif\0\0')), -1, `${m.image} still carries EXIF`);
  }
});

test('the NAZI look: their own faces and hair, and nobody else changes', async () => {
  const { her, him } = edition.likeness;
  for (const key of ['hairRoot', 'hairMid', 'hairEnds', 'highlight', 'brow', 'iris', 'lip']) assert.match(her[key], /^#[0-9a-f]{6}$/i, key);
  for (const key of ['hair', 'beard', 'brow', 'iris', 'lip']) assert.match(him[key], /^#[0-9a-f]{6}$/i, key);
  assert.equal(edition.rescueLook.boyHair, him.hair);
  assert.match(edition.characterPalette.hairStreak, /^#[0-9a-f]{6}$/i);
  const sale = await import('../src/sale-content.js');
  const { edition: original } = await import('../src/memories.js');
  for (const other of [sale.edition, original]) {
    assert.equal(other.likeness, undefined);
    assert.equal(other.characterPalette?.hairStreak, undefined);
    assert.equal(other.rescueLook, undefined);
  }
});

test('the likeness is opt-in: characters.js keeps the storybook heads when an edition has none', () => {
  const src = readFileSync(local('src/characters.js'), 'utf8');
  assert.match(src, /if \(HER_LIKE\) \{[\s\S]{0,200}addHerHair[\s\S]{0,1200}addPrincessFace\(head\)/);
  assert.match(src, /if \(HIS_LIKE\) \{[\s\S]{0,200}addHisHair[\s\S]{0,400}addBoyFace\(boyHead, skinMat\)/);
  assert.match(src, /\(HER_LIKE \? \[\] : \[-1, 1\]\)\.map/, 'braids only without a likeness');
});
