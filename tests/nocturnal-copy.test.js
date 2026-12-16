import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { defaults, edition, letterParagraphs, memories, soloMemories } from '../src/nocturnal-content.js';
import outline from '../src/nocturnal-sign-outline.js';
import { createSignGeometry, shapesFromOutline } from '../src/sign.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const html = read('nocturnal-guest.html');
const main = read('src/main.js');
const envelope = read('src/envelope.js');
const gift = read('src/gift.js');
const flowerShop = read('src/flower-shop.js');
const world = read('src/world.js');
const motoTrack = read('src/moto-track.js');
const motorbike = read('src/motorbike.js');
const nocturnalConfig = read('vite.nocturnal.config.js');

const birthdayCopy = [
  edition.brand,
  edition.hudSubtitle,
  edition.fairyLines,
  edition.finaleTitle,
  edition.postcardNames,
  edition.postcardSubtitle,
  edition.letterSignPrefix,
  Object.values(edition.interactionCopy),
  Object.values(edition.giftCopy.lines),
  edition.giftCopy.after,
  edition.flowerShopCopy.sign,
  edition.flowerShopCopy.empty,
  edition.flowerShopCopy.buy,
  Object.values(defaults),
  letterParagraphs,
  [...memories, ...soloMemories].flatMap(({ title, caption, chapter, frame }) => [title, caption, chapter, frame.name]),
  html,
].flat(Infinity).filter((value) => typeof value === 'string').join('\n');

test('birthday-facing copy names Fatemeh and Mahshid without romantic or unrelated-person wording', () => {
  assert.match(birthdayCopy, /فاطمه/);
  assert.match(birthdayCopy, /مهشید/);
  assert.doesNotMatch(birthdayCopy, /ماهان|دانیال|نازنین|آروین|فائق|سامان/);
  assert.doesNotMatch(birthdayCopy, /با عشق|عاشق|پرنسسِ من|عزیزترینم|فقط برای ما دوتا/);
  assert.equal(defaults.fromName, 'یه دوست');
  assert.equal(defaults.toName, 'فاطمه و مهشید');
});

test('the start page, active HUD, guide, letter, garden copy and interactive notices use the birthday edition overrides', () => {
  assert.equal(edition.trips, undefined, 'the memory-trip dialogue and its name fallbacks are not part of this build');
  assert.equal(edition.lantern, undefined, 'the garden-lantern dialogue and its name fallback are not part of this build');
  assert.match(html, /برای رفاقتِ شما دوتا/);
  assert.match(html, /دوست داری با کدومشون بازی کنی/);
  assert.match(html, /دست‌گرفتن در این بخش غیرفعال است/);
  assert.match(html, /رقص در این بخش غیرفعال است/);
  assert.match(main, /if \(edition\.hudSubtitle\) dom\.hudSub\.textContent = edition\.hudSubtitle/);
  assert.match(main, /edition\.interactionCopy\?\.bench/);
  assert.match(main, /edition\.interactionCopy\?\.holdUnavailable/);
  assert.match(main, /edition\.interactionCopy\?\.danceUnavailable/);
  assert.match(main, /edition\.postcardNames \?\?/);
  assert.match(main, /edition\.letterSignPrefix \?\?/);
  assert.match(envelope, /edition\.letterSignPrefix \?\?/);
  assert.match(gift, /edition\.giftCopy\?\.lines/);
  assert.match(gift, /edition\.giftCopy\?\.after/);
  assert.match(flowerShop, /edition\.flowerShopCopy\?\.buy/);
  assert.match(flowerShop, /edition\.flowerShopCopy\?\.sign/);
  assert.match(world, /edition\.townGreeting\?\.\(now\)/);
});

test('the nocturnal castle sign says FRIENDS’ CASTLE and only the birthday build uses its outline', () => {
  assert.equal(outline.text, "FRIENDS' CASTLE");
  assert.match(nocturnalConfig, /src\/sign-outline\.js'.*src\/nocturnal-sign-outline\.js/);
  assert.equal(shapesFromOutline(outline).length, 14);
  const geometry = createSignGeometry(outline);
  geometry.computeBoundingBox();
  const width = geometry.boundingBox.max.x - geometry.boundingBox.min.x;
  const triangles = (geometry.getIndex()?.count ?? geometry.getAttribute('position').count) / 3;
  assert.ok(width > 3 && width < 11, `sign width ${width}`);
  assert.ok(triangles > 1000 && triangles < 25000, `sign triangles ${triangles}`);
});

test('birthday motorbike markings use friendship copy instead of the unrelated couple names', () => {
  assert.match(motoTrack, /const birthdayRide = edition\.id === 'nocturnal-think'/);
  assert.match(motoTrack, /birthdayRide \? 'جشن تولد فاطمه و مهشید'/);
  assert.match(motorbike, /ninja \? 'رفاقت' : 'N ❤ D'/);
});
