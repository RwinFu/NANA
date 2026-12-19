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
  for (const m of [...allMemories, { image: soloVideo.poster }, { image: edition.surprise.image }]) {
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
  assert.match(src, /else if \(HIS_LIKE\) \{[\s\S]{0,240}addHisHair[\s\S]{0,240}addHisFace[\s\S]{0,240}\} else \{[\s\S]{0,240}addBoyHair[\s\S]{0,240}addBoyFace/);
  assert.match(src, /\(HER_LIKE \? \[\] : \[-1, 1\]\)\.map/, 'braids only without a likeness');
});

test('the apology is a surprise at the end of the hall, big, and not one of the hall photos', () => {
  const s = edition.surprise;
  assert.ok(s, 'edition.surprise');
  assert.ok(existsSync(local(`nazi-public/${assetPath(s.image)}`)), s.image);
  assert.ok(!allMemories.some((m) => m.image === s.image), 'the surprise would be spoiled on the wall');
  assert.match(s.title, /غلط کردیم/);
  assert.ok(s.zoneZ < -25 && s.zoneZ > -36, 'near the end of the hall, before the letter');
  const html = read('nazi.html');
  for (const id of ['glitch', 'glitch-canvas', 'glitch-term', 'glitch-alert', 'glitch-label', 'surprise-dialog', 'surprise-photo', 'surprise-title', 'surprise-ok', 'surprise-no']) {
    assert.match(html, new RegExp(`id="${id}"`), id);
  }
  // there is no way out but to forgive: no close button, and Esc is swallowed
  const dialog = html.slice(html.indexOf('id="surprise-dialog"'), html.indexOf('</dialog>', html.indexOf('id="surprise-dialog"')));
  assert.doesNotMatch(dialog, /data-close/);
  const main = read('src/main.js');
  assert.match(main, /surpriseDialog\.addEventListener\('cancel', \(event\) => event\.preventDefault\(\)\)/);
  assert.match(main, /\$\('#surprise-ok'\)\.addEventListener\('click', forgive\)/);
  // she cannot walk on while it is up, and the game loop is what checks for it
  assert.match(main, /function startGlitch\(\) \{[^]*?setFilmRunning\?\.\(true\)/);
  assert.match(main, /function forgive\(\) \{[^]*?setFilmRunning\?\.\(false\)/);
  assert.match(main, /if \(started\) checkSurprise\(dt\);/);
  // every visit: being forgiven is not remembered on the device (that read as "it never comes")
  assert.match(main, /let forgiven = false;/);
  assert.doesNotMatch(main, /localStorage\.setItem\([^)]*forgiv/i);
  // the torn copy of the picture is drawn right after the render
  assert.match(main, /renderer\.render\(scene, camera\);\s*\/\/[^\n]*\n\s*if \(glitch\) glitchFx\?\.draw\(renderer\.domElement\);/);
  // the melted face, not the laughing one
  assert.match(s.ok, /🫠/);
  assert.doesNotMatch(s.ok, /😂/);
  // and the frames viewer is just the frames again
  assert.doesNotMatch(main, /stepMemory/);
  // when it spins away it lands upright (it stays there for the cracked and «می‌بخشم» goes)
  const spin = main.match(/step\.fx === 'tiny' \? (\d+)/);
  assert.ok(spin && Number(spin[1]) % 360 === 0, 'the button would be left upside down');
  // the emoji are written as pictures, not left to the font
  assert.match(main, /setEmojiText\(\$\('#surprise-ok'\), s\.ok, s\.emojiBase\)/);
  const css = read('src/style.css');
  assert.match(css, /dialog\.surprise-sheet\b/);
  assert.match(css, /\.glitch \{/);
});

test('a captured mouse never hides the cursor from something that has to be closed', () => {
  const main = read('src/main.js');
  const body = (name) => main.slice(main.indexOf(`function ${name}(`), main.indexOf('\n}\n', main.indexOf(`function ${name}(`)));
  assert.match(body('openDialog'), /releaseLook\(\)/);
  assert.match(body('watchLetter'), /releaseLook\(\)/);
  assert.match(body('lookBlocked'), /letterView/);
  assert.match(main, /isBlocked: lookBlocked/);
  // and no dot in the middle of the screen
  assert.doesNotMatch(read('src/style.css'), /look-locked::after/);
});

test('on a phone the stick is on the left and the right thumb turns the view', () => {
  assert.equal(edition.stickLeft, true);
  const css = read('src/style.css');
  assert.match(css, /body\.stick-left \.joystick \{[^}]*left:/);
  assert.match(css, /body\.stick-left \.jump-btn \{[^}]*right:/);
  // the rescue game's thumb buttons are bigger on touch screens
  assert.match(css, /@media \(pointer: coarse\) \{\s*\.rescue-touch[^]*?\.rescue-touch button \{ width: 88px; height: 88px;/);
});

test('no present in this house: no box, no necklace when she walks out of the castle', () => {
  assert.equal(edition.present, false);
  const main = read('src/main.js');
  // the box and the necklace are only built when the edition has a present
  assert.match(main, /if \(house\.present && edition\.present !== false\) \{\s*(\/\/[^\n]*\n\s*)*giftBox = createGiftBox/);
  // and with no necklace the walk out of the door never starts the film
  assert.match(main, /function beginGift\(\) \{\s*if \(!introFairy \|\| !necklace \|\| !giftBox\) return;/);
});

test('on a phone the surprise photo gets the screen: full-screen card, and photo beside the words when sideways', () => {
  const css = read('src/style.css');
  const phone = css.slice(css.indexOf('@media (max-width: 720px), (max-height: 520px) {\n  dialog.surprise-sheet'));
  assert.ok(phone.length > 0, 'the phone rules for the surprise');
  assert.match(phone, /dialog\.surprise-sheet \{[^}]*width: 100vw;[^}]*height: 100dvh;/);
  // sideways the photo spans every row of its own column, at the full height of the screen
  const side = css.slice(css.indexOf('@media (orientation: landscape) and (max-height: 520px) {\n  dialog.surprise-sheet'));
  assert.match(side, /display: grid;/);
  assert.match(side, /\.surprise-frame \{ grid-column: 1; grid-row: 1 \/ -1;/);
  assert.match(side, /\.surprise-frame img \{ max-height: calc\(100dvh - 26px/);
  // and the photo is centred in its frame, not stretched to it (that left bands above and below it)
  assert.match(css, /\.surprise-frame \{[^}]*align-items: center;/);
});
