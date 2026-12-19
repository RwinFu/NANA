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
const chartDuel = read('src/chart-duel.js');
const gardenLantern = read('src/garden-lantern.js');

const birthdayCopy = [
  edition.brand,
  edition.hudSubtitle,
  edition.fairyLines,
  edition.finaleTitle,
  edition.postcardNames,
  edition.postcardSubtitle,
  edition.letterGreeting,
  Object.values(edition.interactionCopy),
  edition.danceNames,
  Object.values(edition.lantern),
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

test('the final letter alone carries the personal signature, independent of saved names', () => {
  assert.equal(edition.letterGreeting, 'فاطمه و مهشید عزیزم...');
  assert.equal(`${edition.letterSignPrefix} ${edition.letterAuthor}.`, 'ساخته شده با عشق؛ ماهان.');
  assert.equal(letterParagraphs.length, 5);
  assert.equal(letterParagraphs[3], 'تولدتون مبارک.');
});

test('birthday-facing copy names Fatemeh and Mahshid without romantic or unrelated-person wording', () => {
  assert.match(birthdayCopy, /فاطمه/);
  assert.match(birthdayCopy, /مهشید/);
  assert.doesNotMatch(birthdayCopy, /ماهان|دانیال|نازنین|آروین|فائق|سامان/);
  assert.doesNotMatch(birthdayCopy, /با عشق|عاشق|پرنسسِ من|عزیزترینم|فقط برای ما دوتا/);
  assert.equal(defaults.fromName, 'یه دوست');
  assert.equal(defaults.toName, 'فاطمه و مهشید');
  assert.equal(edition.envelopeTheme, 'moonlit-birthday');
});


test('the birthday character selector uses clear, illustrated portraits instead of the poorly framed source photos', () => {
  assert.match(main, /const NOCTURNAL_PERSON_ART =/);
  assert.match(main, /edition\.id === 'nocturnal-think' && NOCTURNAL_PERSON_ART\[who\]/);
  assert.match(main, /person-illustration/);
  assert.match(main, /person-nocturnal/);
  assert.match(main, /fatemeh-check/);
  assert.match(main, /mahshid-leather/);
  const styles = read('src/style.css');
  assert.match(styles, /#person-row \.person-nocturnal \.person-art\.person-illustration/);
  assert.match(styles, /#person-row \.person-nocturnal\.person-her\[aria-pressed='true'\]/);
  assert.match(styles, /#person-row \.person-nocturnal\.person-him\[aria-pressed='true'\]/);
});


test('the nocturnal birthday route has one cat for each friend to follow and pet', () => {
  assert.deepEqual(edition.houseCats, ['barfi', 'ani']);
  const cats = read('src/cats.js');
  const main = read('src/main.js');
  assert.match(cats, /function pet\(raycaster, maxDistance = 9\)/);
  assert.match(cats, /cat\.state = 'petting'/);
  assert.match(main, /cats\?\.pet\(raycaster\)/);
  assert.match(main, /audio\.catPurr/);
});

test('the birthday page offers friendly hand and dance interactions with birthday-specific copy', () => {
  assert.equal(edition.trips, undefined, 'the memory-trip dialogue and its name fallbacks are not part of this build');
  assert.equal(edition.lantern.storageKey, 'fatemeh-mahshid-birthday-v2:wishes');
  assert.equal(edition.lantern.who, 'فاطمه و مهشید');
  assert.deepEqual(edition.danceNames, ['گام‌های رفاقتی', 'چرخش دوستانه', 'دست‌ها بالا']);
  assert.match(html, /برای رفاقتِ شما دوتا/);
  assert.match(html, /دوست داری با کدومشون بازی کنی/);
  assert.match(html, /دست هم را بگیرید یا رها کنید/);
  assert.match(html, /رقص‌های دوستانه را شروع یا عوض کنید/);
  assert.match(html, /جعبه‌ی فانوس آرزو منتظر است/);
  assert.doesNotMatch(html, /در این بخش غیرفعال است/);
  assert.match(main, /if \(house\.person && edition\.keepPair !== true\)/);
  assert.match(main, /if \(edition\.lantern && \(!house\.person \|\| edition\.keepPair === true\)\)/);
  assert.match(main, /copy\.holdOn/);
  assert.match(main, /copy\.danceStartLead/);
  assert.match(main, /if \(edition\.hudSubtitle\) dom\.hudSub\.textContent = edition\.hudSubtitle/);
  assert.match(main, /edition\.interactionCopy\?\.bench/);
  assert.match(main, /copy\.holdLabel/);
  assert.match(main, /copy\.danceLabel/);
  assert.match(main, /edition\.postcardNames \?\?/);
  assert.match(main, /edition\.letterSignPrefix \?\?/);
  assert.match(envelope, /edition\.letterSignPrefix \?\?/);
  assert.match(gift, /edition\.giftCopy\?\.lines/);
  assert.match(gift, /edition\.giftCopy\?\.after/);
  assert.match(flowerShop, /edition\.flowerShopCopy\?\.buy/);
  assert.match(flowerShop, /edition\.flowerShopCopy\?\.sign/);
  assert.match(world, /edition\.townGreeting\?\.\(now\)/);
});

test('the birthday scene and lantern dialogue are exposed through accessible landmarks', () => {
  assert.match(html, /<main id="app">/);
  assert.doesNotMatch(chartDuel, /<main\b/, 'the chart region must not nest a second main landmark');
  assert.match(chartDuel, /root\.setAttribute\('aria-label', 'چارت شب؛ معامله‌ی دونفره'\)/);
  assert.match(gardenLantern, /line\.setAttribute\('role', 'status'\)/);
  assert.match(gardenLantern, /line\.setAttribute\('aria-live', 'polite'\)/);
  assert.match(gardenLantern, /\(document\.querySelector\('#app'\) \?\? document\.body\)\.append\(film\)/);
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


test('the nocturnal birthday edition keeps its intro fairy but disables the return necklace present', () => {
  assert.equal(edition.present, false);
  assert.ok(main.includes('if (edition.present === false) return;'));
  assert.ok(main.includes('if (house.present) introFairy = createFairy(scene)'));
});
