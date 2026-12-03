import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  TRIP, PORTAL, TRIP_ORIGIN, STAGING, smooth, easeInOut, approachDistance, coverRect, lerpRect, rectTransform, besideHer,
  viewYaw, shotPullBack, faceToward, phaseAt, lineOf,
} from '../src/memory-trips.js';
import { WORLD_BUILDERS } from '../src/memory-worlds.js';
import { isSolid, setSolidOverride } from '../src/controls.js';
import { edition, memories } from '../src/nazi-content.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const trips = edition.trips;
const close = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;

test('seven of the hall photos are doors, each into a place that exists, with two lines from Danial', () => {
  const ids = Object.keys(trips.places);
  assert.deepEqual(ids.sort(), ['autumn-park', 'fog', 'long-road', 'moon-street', 'mountain-hug', 'mountain-wind', 'spring-kiss']);
  // the second, the fourth and the sixth photo in the hall too
  assert.deepEqual([1, 3, 5].map((i) => memories[i].id).filter((id) => trips.places[id]), ['autumn-park', 'mountain-wind', 'long-road']);
  const hall = new Set(memories.map((m) => m.id));
  ids.forEach((id) => {
    const p = trips.places[id];
    assert.ok(hall.has(id), `${id} is a hall photo`);
    assert.ok(WORLD_BUILDERS[p.world], `${id}: place ${p.world} is built`);
    assert.ok(STAGING[p.world], `${id}: place ${p.world} is staged`);
    assert.equal(p.lines.length, 2, `${id}: two lines`);
    const said = p.lines.map(lineOf);
    assert.deepEqual(said.map((l) => l.her), [false, false], `${id}: Danial's, both (no lines for Nazanin)`);
    said.forEach((l) => assert.ok(l.text.length > 6));
    // Danial says them on his own (Nazanin says nothing): no line opens as an answer to something she said
    said.forEach((l) => assert.doesNotMatch(l.text, /^(ولی|و |منم|آره|نه[، ])/, `${id}: «${l.text}» is not an answer`));
    assert.ok(p.title);
  });
  ['hint', 'walk', 'enter', 'viewer', 'back', 'sit', 'stand', 'count', 'allDone'].forEach((k) => assert.ok(trips[k], k));
  assert.match(trips.count, /\{n\}.*\{total\}/);
});

test('every place is staged: a pose, a spot, the photo\'s shot and a golden frame home away from them', () => {
  Object.entries(STAGING).forEach(([name, s]) => {
    assert.ok(['sit', 'hold', 'close'].includes(s.pose), name);
    assert.equal(s.shot.pos.length, 3);
    assert.equal(s.shot.look.length, 3);
    assert.ok(Math.hypot(s.gate.x - s.spot.x, s.gate.z - s.spot.z) > 4, `${name}: the frame home is a walk away`);
    if (s.pose === 'sit') assert.ok(s.stand, `${name}: a place to stand up to`);
    assert.ok(['wind', 'fog', 'birds', 'city'].includes(s.ambience));
  });
  // the seats: the mountain's rock (its middle at x 0.43) faces the valley; the spring log (at x 0) faces the meadow
  const m = STAGING.mountain.spot;
  assert.ok(close(besideHer(m).x, 0.86, 1e-9) && close(besideHer(m).z, m.z, 1e-9), 'he sits on the rock beside her');
  const sp = STAGING.spring.spot;
  assert.ok(close(besideHer(sp).x, -0.43, 1e-9), 'he sits on the log beside her');
});

test('the places lie far from everything in the castle that reacts to where she is', () => {
  assert.ok(Math.hypot(TRIP_ORIGIN.x, TRIP_ORIGIN.z) > 400);
});

test('the photo comes out of its frame to cover the screen, and keeps its own shape', () => {
  const r = coverRect(0.75, 390, 844);
  assert.ok(r.w >= 390 - 1e-9 && r.h >= 844 - 1e-9);
  assert.ok(close(r.w / r.h, 0.75));
  assert.ok(close(r.x + r.w / 2, 195) && close(r.y + r.h / 2, 422));
  const wide = coverRect(0.5625, 1280, 720);
  assert.ok(close(wide.w, 1280) && wide.h > 720);
  const a = { x: 0, y: 0, w: 100, h: 200 };
  const b = { x: 50, y: 100, w: 300, h: 600 };
  assert.deepEqual(lerpRect(a, b, 0), a);
  assert.deepEqual(lerpRect(a, b, 1), b);
  assert.equal(rectTransform(a, b), 'translate(50.00px, 100.00px) scale(3.00000)');
});

test('the camera walks up to a frame until the photo fills most of the screen', () => {
  const near = approachDistance(1.2, 1.6, 55, 1.6, 0.74);
  assert.ok(near > 1 && near < 3);
  assert.ok(approachDistance(1.2, 1.6, 66, 0.46, 0.74) > near, 'further back on a phone held upright');
  assert.ok(approachDistance(1.2, 1.6, 55, 1.6, 0.5) > near, 'further back for a smaller fill');
});

test('the follow camera comes round behind her, and the photo\'s shot steps back on a narrow screen', () => {
  // the camera's yaw is the direction from her to it: behind a heading of PI (down the hall, -z) is 0 (+z)
  assert.ok(close(Math.cos(viewYaw(Math.PI)), 1) && close(Math.sin(viewYaw(Math.PI)), 0, 1e-9));
  assert.ok(close(Math.cos(viewYaw(0)), -1));
  assert.ok(viewYaw(3, 2) <= Math.PI && viewYaw(-3, -2) >= -Math.PI);
  assert.equal(shotPullBack(1.6), 1);
  assert.ok(shotPullBack(0.46) > 1.5 && shotPullBack(0.46) <= 1.75);
  assert.ok(close(faceToward(0, 0, 0, 5), 0) && close(faceToward(0, 0, 5, 0), Math.PI / 2));
});

test('the way in and out is a fixed schedule, and the stay is open-ended', () => {
  const order = [['a', 1], ['b', 2], ['stay', Infinity]];
  assert.deepEqual(phaseAt(order, 0.5), { name: 'a', k: 0.5, start: 0 });
  assert.equal(phaseAt(order, 2).name, 'b');
  assert.ok(close(phaseAt(order, 2).k, 0.5));
  assert.equal(phaseAt(order, 99).name, 'stay');
  const inLen = TRIP.approach + TRIP.grow + TRIP.white + TRIP.reveal + TRIP.still + TRIP.pull;
  assert.ok(inLen > 6 && inLen < 10, `the way in takes ${inLen}s`);
  const portalIn = PORTAL.approach + PORTAL.awaken + PORTAL.dive + PORTAL.still + PORTAL.pull;
  assert.ok(portalIn > 6 && portalIn < 10, `the way in through the portal takes ${portalIn}s`);
  assert.ok(PORTAL.appear < PORTAL.dive + PORTAL.still, 'they are back before the shot lets go');
  const out = PORTAL.gather + PORTAL.through + PORTAL.emerge + PORTAL.settle;
  assert.ok(out > 4 && out < 6.5, `the way home takes ${out}s`);
  assert.ok(TRIP.line2 > TRIP.lineFor, 'the second line waits for the first to go');
  [smooth, easeInOut].forEach((f) => { assert.equal(f(0), 0); assert.equal(f(1), 1); assert.ok(close(f(0.5), 0.5)); });
});

test('in a memory, its own walls replace the castle\'s, and are handed back after', () => {
  const inWall = isSolid(LAYOUT_WALL.x, 1, LAYOUT_WALL.z);
  setSolidOverride(() => false);
  assert.equal(isSolid(LAYOUT_WALL.x, 1, LAYOUT_WALL.z), false);
  setSolidOverride((x) => x > 600);
  assert.equal(isSolid(601, 1, 0), true);
  setSolidOverride(null);
  assert.equal(isSolid(LAYOUT_WALL.x, 1, LAYOUT_WALL.z), inWall);
});
// a point inside the hall's west wall
const LAYOUT_WALL = { x: -3.9, z: -10 };

test('the game hands the screen to a trip, and the house\'s own events wait while she is in one', () => {
  const main = read('src/main.js');
  assert.match(main, /import \{ createTrips \} from '\.\/memory-trips\.js';/);
  assert.match(main, /if \(birds\) placeBirds\(dt\);[\s\S]{0,200}if \(trips\) trips\.update\(dt, t\);/, 'after the follow camera and the birds');
  assert.match(main, /if \(trips\?\.scene\) renderer\.render\(trips\.scene, camera\);/);
  assert.match(main, /if \(trips\?\.active\) return; \/\/ not while she is in a photo/, 'the surprise waits');
  assert.match(main, /townVisited \|\| benchSeated \|\| trips\?\.active\) return;/);
  assert.match(main, /if \(trips\?\.active\) \{\s*leftThroughFrontDoor = false;/, 'the present waits');
  assert.match(main, /!!trips\?\.active;\n/, 'the birds count it as busy');
  assert.match(main, /type: 'enter'/);
  const content = read('src/nazi-content.js');
  assert.match(content, /trip: \[\{ who: 'boomer'/, 'Joli and Boomer have a word for it');
});

test('the overlay sits over the birds\' film and under the dialogs', () => {
  const css = read('src/style.css');
  const z = +css.match(/\.trip \{ position: fixed; inset: 0; z-index: (\d+);/)[1];
  assert.ok(z > 32 && z < 40);
});

test('the lines are subtitles: who is speaking (Danial or Nazanin, each in their colour) and the words, low on the screen', () => {
  assert.deepEqual(lineOf('سلام'), { her: false, text: 'سلام' });
  assert.deepEqual(lineOf({ who: 'her', text: 'سلام' }), { her: true, text: 'سلام' });
  assert.deepEqual(lineOf(null), { her: false, text: '' });
  assert.equal(trips.who, 'دانیال');
  assert.equal(trips.whoHer, 'نازنین');
  const css = read('src/style.css');
  const block = css.slice(css.indexOf('.trip-line {'), css.indexOf('.trip .emoji'));
  assert.match(block, /color: #fffdf6/);
  assert.match(block, /text-shadow:/);
  assert.doesNotMatch(block, /box-shadow/, 'no bubble');
  assert.match(block, /\.trip-line\.is-her \.trip-who \{ color:/);
  const src = read('src/memory-trips.js');
  assert.match(src, /ui\.line\.classList\.toggle\('is-her', her\)/);
  assert.match(src, /TRIP\.line2 \+ \(n - 1\) \* TRIP\.lineGap/);
  assert.ok(TRIP.lineGap > TRIP.lineFor, 'one line is gone before the next');
});
