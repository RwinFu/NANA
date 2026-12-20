// The wish lantern on the little cobbled square round the fountain (src/garden-lantern.js, src/wish-lantern.js,
// edition.lantern).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ctx = new Proxy({}, {
  get: (_, k) => (k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}),
  set: () => true,
});
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };

const L = await import('../src/wish-lantern.js');
const G = await import('../src/garden-lantern.js');
const { LAYOUT } = await import('../src/world.js');
const { isSolid, setGardenProps } = await import('../src/controls.js');
const { grassAllowed } = await import('../src/garden-grass.js');
const { edition } = await import('../src/nazi-content.js');
const { edition: birthdayEdition } = await import('../src/nocturnal-content.js');
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), map: m };
}

test('the NAZI edition has its lantern in the garden (not in a memory), with Danial\'s two lines', () => {
  const data = edition.lantern;
  assert.equal(edition.trips.lantern, undefined, 'no longer on the long road');
  assert.match(data.storageKey, /^nazanin-house-v1:/);
  assert.equal(data.lines.length, 2);
  // his own words, not an answer (as the places' lines)
  data.lines.forEach((line) => assert.doesNotMatch(line, /^(ولی|و |منم|آره|نه[، ])/));
  for (const key of ['label', 'title', 'release', 'done', 'hint']) assert.ok(data[key], key);
  assert.match(data.hint, /فواره/);
  // nothing on the sheet about where the wish is kept: he tells her himself
  assert.equal(data.note, undefined);
  assert.doesNotMatch(JSON.stringify(data), /گوشی/);
  // there is no present in this house: the lantern is a wish, not a gift
  assert.doesNotMatch(JSON.stringify(data), /کادو|هدیه|گردنبند/);
});

test('the birthday edition has a friendship-focused wish lantern and its own versioned wish key', () => {
  const data = birthdayEdition.lantern;
  assert.ok(data, 'the birthday house includes the garden lantern');
  assert.equal(data.storageKey, 'fatemeh-mahshid-birthday-v2:wishes');
  assert.equal(data.who, 'فاطمه و مهشید');
  assert.match(data.label, /با هم/);
  assert.match(data.hint, /فواره/);
  assert.deepEqual(data.lines, [
    'فاطمه، مهشید، با سه ولش کنین… یه، دو، سه!',
    'اینم برای همه‌ی عکسایی که هنوز با هم نگرفتین.',
  ]);
  assert.doesNotMatch(JSON.stringify(data), /دانیال|نازنین|عاشق|با عشق/);
  assert.match(read('src/main.js'), /if \(edition\.lantern && \(!house\.person \|\| edition\.keepPair === true\)\)/,
    'the two-person birthday route builds the lantern, while a solo guest route stays excluded');
});

test('the little cobbled square round the fountain: the crate on it, by the basin, on the path\'s side', () => {
  const sq = LAYOUT.fountainSquare;
  const fountain = { x: -14, z: 8, r: 1.6 }; // src/decor.js
  assert.deepEqual([sq.x, sq.z], [fountain.x, fountain.z], 'round the fountain');
  assert.ok(sq.inner < fountain.r, 'the cobbles run in under the basin\'s wall');
  assert.ok(sq.x - sq.r >= -17.1 - 0.15, 'stops at the lane to town (STREET in src/town-night.js)');
  const crate = G.crateSpot(sq);
  const d = Math.hypot(crate.x - sq.x, crate.z - sq.z);
  assert.ok(d + crate.r < sq.r, 'the crate is on the square');
  assert.ok(d - crate.r > fountain.r + 0.6, 'with room to walk between it and the basin');
  assert.ok(crate.x > sq.x + 1.5, 'on the side the path is');
  // the bench (src/decor.js) is clear of it
  assert.ok(Math.abs(crate.x - -14) > 1.15 + crate.r + 0.3 || Math.abs(crate.z - 11.4) > 0.38 + crate.r + 0.3);
  // the grass keeps off the square
  assert.equal(grassAllowed(sq.x + 2.6, sq.z), false);
  assert.equal(grassAllowed(crate.x, crate.z), false);
  assert.match(read('src/world.js'), /new THREE\.RingGeometry\(plaza\.inner, plaza\.r, 72, 1\)/);
  // solid, low: she walks round it, the camera passes over it
  assert.equal(isSolid(crate.x, 0.3, crate.z), false);
  setGardenProps([crate]);
  assert.equal(isSolid(crate.x, 0.3, crate.z), true);
  assert.equal(isSolid(crate.x, 1.2, crate.z), false);
  assert.equal(isSolid(LAYOUT.spawn.x, 0.3, LAYOUT.spawn.z), false);
  setGardenProps([]);
});

test('the lantern climbs, faster as it goes, and fades into a star right where its star is', () => {
  const start = L.lanternPath(0);
  assert.equal(start.y, 0);
  assert.ok(start.scale < 0.5 && start.glow === 0);
  const lit = L.lanternPath(L.LANTERN.light);
  assert.equal(lit.y, 0);
  assert.equal(lit.scale, 1);
  let lastY = 0;
  let lastStep = 0;
  for (let t = L.LANTERN.light + 1; t <= L.LANTERN.light + L.LANTERN.rise; t += 1) {
    const p = L.lanternPath(t);
    assert.ok(p.y > lastY && p.y - lastY > lastStep, `climbs faster at ${t}`);
    assert.ok(p.z < 0, 'drifts ahead');
    lastStep = p.y - lastY;
    lastY = p.y;
  }
  const top = L.lanternPath(L.LANTERN.light + L.LANTERN.rise);
  assert.ok(top.y > 30, `high up (${top.y.toFixed(1)} m)`);
  assert.equal(L.lanternPath(L.LANTERN.light + L.LANTERN.rise + L.LANTERN.star).fade, 1);
  assert.deepEqual(['light', 'rise', 'star', 'back', 'done'].map((ph) => ph), [0.1, 3, L.LANTERN.light + L.LANTERN.rise + 0.1, L.LANTERN_TOTAL - 0.1, L.LANTERN_TOTAL + 1].map(L.lanternPhase));
  assert.ok(L.LANTERN.line1 < L.LANTERN.line2 && L.LANTERN.line2 < L.LANTERN.light + L.LANTERN.rise);
  // from where the camera watches (behind them), it goes out where its star is in the garden's sky
  for (const i of [0, 7, 23, 59]) {
    const sq = LAYOUT.fountainSquare;
    const star = G.gardenStarPosition(i, sq);
    const c = G.crateSpot(sq);
    const her = { x: c.x + 1, z: c.z };
    const fwd = { x: star.x - her.x, z: star.z - her.z };
    const n = Math.hypot(fwd.x, fwd.z);
    fwd.x /= n; fwd.z /= n;
    const cam = { x: her.x - fwd.x * 5, y: 1.45, z: her.z - fwd.z * 5 };
    const elevStar = Math.atan2(star.y - cam.y, Math.hypot(star.x - cam.x, star.z - cam.z));
    const k = G.driftFor(elevStar, 5);
    const ahead = 0.8 + -top.z * k;
    const end = { x: her.x + fwd.x * ahead, y: 1.05 + top.y, z: her.z + fwd.z * ahead };
    const elevEnd = Math.atan2(end.y - cam.y, Math.hypot(end.x - cam.x, end.z - cam.z));
    assert.ok(Math.abs(elevEnd - elevStar) < 0.06, `star ${i}: lantern ends at ${elevEnd.toFixed(2)}, star at ${elevStar.toFixed(2)}`);
  }
});

test('wishes are kept on her phone only: trimmed, capped, and anything broken is no wishes', () => {
  const s = memoryStorage();
  const key = 'k';
  assert.deepEqual(L.loadWishes(s, key), []);
  L.saveWish(s, key, '  یه   سفر  دو نفره  ', 1000);
  const list = L.saveWish(s, key, '', 2000);
  assert.deepEqual(list, [{ at: 1000, text: 'یه سفر دو نفره' }, { at: 2000, text: '' }]);
  assert.deepEqual(L.loadWishes(s, key), list);
  assert.equal(L.cleanWish('x'.repeat(500)).length, L.MAX_WISH);
  s.setItem(key, '{broken');
  assert.deepEqual(L.loadWishes(s, key), []);
  s.setItem(key, JSON.stringify({ not: 'a list' }));
  assert.deepEqual(L.loadWishes(s, key), []);
  for (let i = 0; i < L.MAX_STARS + 5; i += 1) L.saveWish(s, key, String(i), i);
  assert.equal(L.loadWishes(s, key).length, L.MAX_STARS);
  // storage that throws (private mode): the wish still counts for the visit
  const broken = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); } };
  assert.equal(L.saveWish(broken, key, 'a').length, 1);
  // nothing in the module talks to the network
  assert.doesNotMatch(read('src/wish-lantern.js'), /fetch\(|XMLHttpRequest|sendBeacon|navigator\.share/);
});

test('the wish stars: evenly spread over the garden (away from the castle), and in the heart window', () => {
  const dirs = Array.from({ length: L.MAX_STARS }, (_, i) => L.wishStarDirection(i));
  dirs.forEach((d, i) => {
    assert.ok(Math.abs(d.length() - 1) < 1e-6);
    assert.ok(d.y > 0.26 && d.y < 0.55, `star ${i} is in the band of sky`);
    assert.ok(d.z < -0.2, `star ${i} is ahead (towards -z)`);
  });
  for (let i = 0; i < L.MAX_STARS; i += 1) {
    for (let j = 0; j < i; j += 1) assert.ok(dirs[i].angleTo(dirs[j]) > 0.03, `${i} and ${j} apart`);
  }
  // in the garden they are turned round: out over the path, where the open sky is (the castle is the other way)
  const sq = LAYOUT.fountainSquare;
  for (let i = 0; i < L.MAX_STARS; i += 1) {
    const p = G.gardenStarPosition(i, sq);
    assert.ok(p.z > sq.z + 25, `garden star ${i} out over the garden, away from the castle`);
    assert.ok(Math.atan2(p.y, Math.hypot(p.x - sq.x, p.z - sq.z)) > 0.42, `garden star ${i} high enough to clear the trees`);
    assert.ok(Math.hypot(p.x - sq.x, p.y, p.z - sq.z) < 220 - 60, 'well inside the camera\'s far plane');
  }
  const spots = Array.from({ length: L.MAX_STARS }, (_, i) => L.wishWindowSpot(i));
  spots.forEach((p, i) => assert.ok(Math.hypot(p.x, p.y) <= 1, `window star ${i} inside`));
  assert.ok(Math.hypot(spots[0].x, spots[0].y) < 0.15, 'the first near the middle of the heart');
  for (let i = 0; i < L.MAX_STARS; i += 1) {
    for (let j = 0; j < i; j += 1) assert.ok(Math.hypot(spots[i].x - spots[j].x, spots[i].y - spots[j].y) > 0.1, `${i} and ${j} apart`);
    const w = G.windowStarPosition(i, LAYOUT.hallLength);
    assert.ok(Math.abs(w.x) < 1.7 && w.y > 3.4 && w.y < 8.4, `window star ${i} in the heart`);
    assert.ok(Math.abs(w.z - (-LAYOUT.hallLength + 0.32)) < 1e-9);
  }
  const stars = L.createWishStars();
  stars.setCount(3);
  assert.equal(stars.points.geometry.drawRange.count, 3);
  stars.update(1, 1);
  stars.setCount(999);
  assert.equal(stars.count, L.MAX_STARS);
  // the same kind of points as the castle's own stars, so no new shader
  const m = stars.points.material;
  assert.ok(m.isPointsMaterial && m.vertexColors && m.map && m.sizeAttenuation && m.fog === false && m.transparent);
  // placed anywhere: bounded where they are, so they are culled like anything else
  const window = L.createWishStars({ size: 0.3, at: (i) => ({ x: L.wishWindowSpot(i).x * 2, y: 6, z: -39.7 }) });
  assert.ok(window.points.frustumCulled);
  assert.ok(Math.abs(window.points.geometry.boundingSphere.center.z + 39.7) < 0.01);
});

test('no new light anywhere: the lantern glows with unlit materials (a light would recompile every shader)', () => {
  const src = read('src/wish-lantern.js');
  assert.doesNotMatch(src, /new THREE\.(Point|Spot|Directional|Hemisphere|RectArea|Ambient)Light/);
  const lantern = L.buildLantern();
  let lights = 0;
  lantern.group.traverse((o) => { if (o.isLight) lights += 1; });
  assert.equal(lights, 0);
  const stand = L.buildLanternStand();
  stand.group.traverse((o) => { if (o.isLight) lights += 1; });
  assert.equal(lights, 0);
  // the flying lantern shares the crate's materials' kinds, so its shaders are ready with the crate's
  lantern.set(1, 0.5);
  assert.ok(lantern.paperMat.isMeshBasicMaterial);
});

test('wired in: the crate on the square, its prompt, the film, and the stars before the shader warm-up', () => {
  const main = read('src/main.js');
  assert.match(main, /lantern = createGardenLantern\(\{/);
  assert.match(main, /plaza: LAYOUT\.fountainSquare/);
  assert.match(main, /setGardenProps\(\[crateSpot\(LAYOUT\.fountainSquare\)\]\)/);
  assert.match(main, /const wish = !riding && lantern\?\.prompt\(\);/);
  assert.match(main, /promptTarget\.type === 'lantern'/);
  assert.match(main, /if \(lantern\) lantern\.update\(dt, t\);/);
  assert.match(main, /canShow: \(\) => mayWalkIntoFrame\(\) && !trips\?\.active && !transition/);
  assert.match(main, /if \(lantern\?\.flying\) return;/, 'keys wait while it flies');
  // after the follow camera and a memory's own camera: the lantern's film has the last word
  assert.ok(main.indexOf('if (lantern) lantern.update(dt, t);') > main.indexOf('if (trips) trips.update(dt, t);'));
  // built before the start-up shader compile
  assert.ok(main.indexOf('lantern = createGardenLantern({') < main.indexOf('\n  warmUpShaders();'));
  // the long road no longer has it
  assert.doesNotMatch(read('src/memory-trips.js'), /lantern/i);
  assert.match(read('src/world.js'), /heartWindow\.position\.set\(0, 0, -LAYOUT\.hallLength \+ 0\.16\)/);
  assert.doesNotMatch(read('src/garden-lantern.js'), /fetch\(|XMLHttpRequest|sendBeacon|navigator\.share/);
  assert.doesNotMatch(read('src/garden-lantern.js'), /new THREE\.(Point|Spot|Directional|Hemisphere|RectArea|Ambient)Light/);
});
