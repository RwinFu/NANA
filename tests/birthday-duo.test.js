import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const content = readFileSync(new URL('../src/nocturnal-content.js', import.meta.url), 'utf8');
const characters = readFileSync(new URL('../src/characters.js', import.meta.url), 'utf8');
const likeness = readFileSync(new URL('../src/likeness.js', import.meta.url), 'utf8');
const guest = readFileSync(new URL('../src/nocturnal-guest.js', import.meta.url), 'utf8');

test('the birthday edition keeps both selected friends in the same playthrough', () => {
  assert.match(content, /keepPair:\s*true/);
  assert.match(characters, /const KEEP_PAIR = edition\.keepPair === true/);
  assert.match(characters, /if \(KEEP_PAIR\) \{\s*boy\.visible = true;\s*body\.visible = true;/);
});

test('choosing Mahshid makes her the lead and keeps Fatemeh beside her as both walk', () => {
  assert.match(characters, /activeBoy = asHim/);
  assert.match(characters, /if \(KEEP_PAIR && activeBoy\)[\s\S]{0,500}?body\.position\.set\(FOLLOW_SIDE, 0, -0\.08\)/);
  assert.match(characters, /if \(KEEP_PAIR && activeBoy\)[\s\S]{0,500}?boy\.position\.set\(0, 0, 0\)/);
  assert.match(characters, /if \(!\(KEEP_PAIR && activeBoy\)\)[\s\S]{0,120}?body\.position\.x = 0/);
  assert.match(characters, /boyTarget\.copy\(rootPos\)\.add\(offsetLocal\)/);
});

test('the birthday guest route enables friendly hand-holding and party dances for the two visible friends', async () => {
  const { edition } = await import('../src/nocturnal-content.js');
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.equal(edition.keepPair, true);
  assert.deepEqual(edition.danceNames, ['گام‌های رفاقتی', 'چرخش دوستانه', 'دست‌ها بالا']);
  assert.match(main, /if \(house\.person && edition\.keepPair !== true\)/,
    'the solo guest remains guarded, while this birthday edition can interact as a pair');
  assert.match(main, /const on = hero\.toggleHolding\(\)/);
  assert.match(main, /const name = hero\.nextDance\(\)/);
  assert.match(main, /copy\.holdOn/);
  assert.match(main, /copy\.danceStartLead/);
  assert.match(characters, /const DANCE_NAMES = edition\.danceNames \?\?/);
  assert.match(characters, /if \(KEEP_PAIR\) alone = false;/);
});

test('Fatemeh keeps a curved sternum tattoo and Mahshid wears a black leather suit with trousers', () => {
  assert.match(characters, /function addFatemehTattoo\(/);
  assert.match(characters, /fatemeh-sternum-tattoo/);
  assert.match(characters, /const peekY = 48;/);
  assert.match(characters, /const bodiceMat = birthdayTattoo \? dressMat : skinMat/);
  assert.match(characters, /leatherGuest \? 0\.24/);
  assert.match(guest, /leather:\s*true/);
  assert.match(guest, /suit:\s*'#15141a'/);
});

test('Fatemeh alone gets the gothic face, a closed sweetheart bodice with a tattoo peek, and leather boots', async () => {
  const { edition } = await import('../src/nocturnal-content.js');
  const { GUEST_LOOK } = await import('../src/nocturnal-guest.js');
  assert.equal(edition.likeness.her.gothic, true);
  assert.equal(edition.likeness.her.glasses, true);
  assert.equal(edition.likeness.her.lip, '#08070a');
  assert.equal(edition.likeness.him.gothic, undefined, 'Mahshid should keep her own face style');
  assert.equal(edition.likeness.him.glasses, undefined, 'the round glasses belong only to Fatemeh');
  assert.equal(GUEST_LOOK.her.dress, '#111014');
  assert.equal(GUEST_LOOK.her.shoe, '#101014');
  assert.equal(GUEST_LOOK.him.leather, true, 'Mahshid keeps the existing leather suit');
  assert.match(characters, /function gothicGridTexture\(/);
  assert.match(characters, /addFatemehGridBodice\(body, dressMat, skinMat\)/);
  assert.match(characters, /const neckline = \[\[0, 0\.003\]\]/);
  assert.match(characters, /const lobe = 0\.02 \* Math\.exp\(/);
  assert.match(characters, /const edgeY = 1\.555 \+ 0\.1 \* t \* t \+ lobe;/);
  assert.match(characters, /const insetBottom = 1\.555;/);
  assert.match(characters, /Math\.min\(0\.12, Math\.max\(0, openingAt\(y\) - 0\.008\) \* 0\.9\)/);
  assert.match(characters, /fatemeh-sweetheart-skin-peek/);
  assert.match(characters, /const shellRadius = radius \+ 0\.022;/);
  assert.match(characters, /fatemeh-sweetheart-neckline-/);
  assert.match(characters, /fatemeh-gothic-grid-bodice/);
  assert.match(characters, /function makeFatemehBoot\(/);
  assert.match(characters, /GOTHIC_SKIRT_SCALE|gothicSkirtScale/);
  assert.match(likeness, /if \(L\.glasses\) addRoundGlasses\(head, R, L\)/);
  assert.match(likeness, /L\.eyeliner/);
});

test('the loading fallback stays scoped to Mahshid, and the reference GLB replaces it only for her', async () => {
  const { GUEST_LOOK } = await import('../src/nocturnal-guest.js');
  const blocky = readFileSync(new URL('../src/mahshid-blocky.js', import.meta.url), 'utf8');
  assert.equal(GUEST_LOOK.him.blocky, true);
  assert.equal(GUEST_LOOK.him.shoe, '#1b1a1f');
  assert.equal(GUEST_LOOK.him.trousers, '#a9d6f0');
  assert.match(blocky, /export function buildBlockyHead\(/);
  assert.match(blocky, /export function buildBlockyGift\(/);
  assert.match(characters, /const blocky = !!\(guest && GUEST_LOOK\.him\.blocky\)/);
  assert.match(characters, /if \(blocky\) \{\n\s+boyBlinks = buildBlockyHead\(boyHead, 0\.23\);/);
  assert.match(characters, /if \(blocky\) buildBlockyGift\(innerHand\)/);
  assert.equal(GUEST_LOOK.her.blocky, undefined, 'Fatemeh keeps her own look');
});
