// The wish lantern on the long road (src/wish-lantern.js, edition.trips.lantern).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ctx = new Proxy({}, {
  get: (_, k) => (k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}),
  set: () => true,
});
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };

const L = await import('../src/wish-lantern.js');
const { WORLD_BUILDERS } = await import('../src/memory-worlds.js');
const { STAGING } = await import('../src/memory-trips.js');
const { edition } = await import('../src/nazi-content.js');
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), map: m };
}

test('the NAZI edition has a lantern on the long road, with Danial\'s two lines', () => {
  const data = edition.trips.lantern;
  assert.equal(data.world, 'plain');
  assert.ok(STAGING.plain);
  assert.match(data.storageKey, /^nazanin-house-v1:/);
  assert.equal(data.lines.length, 2);
  // his own words, not an answer (as the places' lines)
  data.lines.forEach((line) => assert.doesNotMatch(line, /^(ولی|و |منم|آره|نه[، ])/));
  for (const key of ['label', 'title', 'note', 'release', 'done', 'hint']) assert.ok(data[key], key);
  // there is no present in this house: the lantern is a wish, not a gift
  assert.doesNotMatch(JSON.stringify(data), /کادو|هدیه|گردنبند/);
});

test('the crate stands on walkable ground at the roadside, right beside where they arrive, clear of the golden frame', () => {
  const built = WORLD_BUILDERS.plain();
  const { spot } = edition.trips.lantern;
  const s = STAGING.plain;
  assert.ok(built.walk(spot.x, spot.z, 0.6), 'she can walk round it');
  assert.ok(Math.abs(built.height(spot.x, spot.z)) < 0.1, 'on the flat');
  const d = Math.hypot(spot.x - s.spot.x, spot.z - s.spot.z);
  assert.ok(d > 1.4, 'not where they come out of the dust');
  assert.ok(d < 1.9, 'near enough that the lantern is offered the moment they arrive (nearStand: 1.9 m)');
  assert.ok(spot.z < s.spot.z, 'ahead of them, where the follow camera looks');
  assert.ok(Math.hypot(spot.x - s.gate.x, spot.z - s.gate.z) > 3, 'not in front of the way home');
});

test('the long road turns to sunset and back without building anything new', () => {
  const built = WORLD_BUILDERS.plain();
  const u = built.sky.children[0].material.uniforms;
  const dayTop = u.top.value.getHex();
  const daySun = u.sunDir.value.y;
  const dayBg = built.background.getHex();
  const sunLight = built.group.children.filter((o) => o.isDirectionalLight)[0];
  const dayIntensity = sunLight.intensity;
  built.dusk(1);
  assert.notEqual(u.top.value.getHex(), dayTop);
  assert.ok(u.sunDir.value.y < 0.1 && u.sunDir.value.z < -0.9, 'the sun sets at the far end of the road');
  assert.ok(sunLight.intensity < dayIntensity);
  assert.equal(built.fog.color.getHex(), built.background.getHex());
  built.dusk(0);
  assert.equal(u.top.value.getHex(), dayTop, 'and the photo\'s afternoon comes back exactly');
  assert.ok(Math.abs(u.sunDir.value.y - daySun) < 1e-6);
  assert.equal(built.background.getHex(), dayBg);
  assert.equal(sunLight.intensity, dayIntensity);
});

test('the lantern climbs away down the road, faster as it goes, and fades into a star', () => {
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
    assert.ok(p.z < 0, 'down the road');
    lastStep = p.y - lastY;
    lastY = p.y;
  }
  const top = L.lanternPath(L.LANTERN.light + L.LANTERN.rise);
  assert.ok(top.y > 30, `high up (${top.y.toFixed(1)} m)`);
  // seen from behind them it ends in the evening sky above the far end of the road, where the stars are
  const elev = Math.atan2(top.y, -top.z + 4);
  assert.ok(elev > 0.4 && elev < 1.1, `elevation ${elev.toFixed(2)}`);
  assert.equal(L.lanternPath(L.LANTERN.light + L.LANTERN.rise + L.LANTERN.star).fade, 1);
  assert.deepEqual(['light', 'rise', 'star', 'back', 'done'].map((ph) => ph), [0.1, 3, L.LANTERN.light + L.LANTERN.rise + 0.1, L.LANTERN_TOTAL - 0.1, L.LANTERN_TOTAL + 1].map(L.lanternPhase));
  assert.ok(L.LANTERN.line1 < L.LANTERN.line2 && L.LANTERN.line2 < L.LANTERN.light + L.LANTERN.rise);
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

test('the wish stars: evenly spread in the sky over the far end, and in the heart window', () => {
  const dirs = Array.from({ length: L.MAX_STARS }, (_, i) => L.wishStarDirection(i));
  dirs.forEach((d, i) => {
    assert.ok(Math.abs(d.length() - 1) < 1e-6);
    assert.ok(d.y > 0.26 && d.y < 0.55, `star ${i} is in the band of sky`);
    assert.ok(d.z < -0.2, `star ${i} is ahead (towards -z)`);
  });
  for (let i = 0; i < L.MAX_STARS; i += 1) {
    for (let j = 0; j < i; j += 1) assert.ok(dirs[i].angleTo(dirs[j]) > 0.03, `${i} and ${j} apart`);
  }
  const spots = Array.from({ length: L.MAX_STARS }, (_, i) => L.wishWindowSpot(i));
  spots.forEach((p, i) => assert.ok(Math.hypot(p.x, p.y) <= 1, `window star ${i} inside`));
  assert.ok(Math.hypot(spots[0].x, spots[0].y) < 0.15, 'the first near the middle of the heart');
  for (let i = 0; i < L.MAX_STARS; i += 1) {
    for (let j = 0; j < i; j += 1) assert.ok(Math.hypot(spots[i].x - spots[j].x, spots[i].y - spots[j].y) > 0.1, `${i} and ${j} apart`);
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
  // the flying lantern shares the crate's materials' kinds, so its shaders are ready with the place
  lantern.set(1, 0.5);
  assert.ok(lantern.paperMat.isMeshBasicMaterial);
});

test('wired in: the place builds the crate, the prompt offers it, the hall\'s heart window shows the stars', () => {
  const trips = read('src/memory-trips.js');
  assert.match(trips, /lanternData\.world === place\.def\.world/);
  assert.match(trips, /if \(nearStand\(\)\) return \{ action: 'lantern', label: lanternData\.label \}/);
  assert.match(trips, /if \(!trip \|\| trip\.dir !== 'in' \|\| flight\) return false;/, 'no way home while a lantern climbs');
  assert.match(trips, /if \(ready\?\.lantern\) setDusk\(ready, 0\)/, 'the photo\'s own light every time she comes in');
  assert.match(trips, /hooks\.onWish\?\.\(wishes\.length\)/);
  const main = read('src/main.js');
  assert.match(main, /wishSky = createWishStars\(/);
  assert.match(main, /wishWindowSpot\(i\)/);
  assert.match(main, /z: -LAYOUT\.hallLength \+ 0\.32/, 'just in front of the heart window (src/world.js puts it at +0.16)');
  assert.match(read('src/world.js'), /heartWindow\.position\.set\(0, 0, -LAYOUT\.hallLength \+ 0\.16\)/);
  assert.match(main, /onWish: \(count\) => wishSky\?\.setCount\(count\)/);
  assert.match(main, /wishSky\?\.update\(t\);/);
  // the castle's stars are made before the start-up shader compile
  assert.ok(main.indexOf('wishSky = createWishStars(') < main.indexOf('\n  warmUpShaders();'));
});
