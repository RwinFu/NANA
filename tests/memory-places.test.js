import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// the places paint their textures on canvases: a canvas that takes any drawing and keeps none of it
const ctx = new Proxy({}, {
  get: (_, k) => (k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}),
  set: () => true,
});
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };

const { WORLD_BUILDERS } = await import('../src/memory-worlds.js');
const { STAGING } = await import('../src/memory-trips.js');
const { edition } = await import('../src/nazi-content.js');
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

const NEW = ['autumn', 'ridge', 'plain'];

test('the three new places build, and each is staged', () => {
  NEW.forEach((name) => {
    const built = WORLD_BUILDERS[name]();
    assert.ok(built.group.children.length > 5, name);
    assert.ok(built.sky && built.background && built.fog, name);
    assert.equal(typeof built.update, 'function');
    built.update(1 / 60, 1, { x: 0, y: 1.5, z: 4 });
    assert.ok(STAGING[name], `${name} is staged`);
  });
});

test('in every place: they stand on flat walkable ground, the golden frame can be walked to, the shot is above ground', () => {
  Object.entries(STAGING).forEach(([name, s]) => {
    const built = WORLD_BUILDERS[name]();
    assert.ok(built.walk(s.spot.x, s.spot.z, 0.3), `${name}: their spot`);
    assert.ok(Math.abs(built.height(s.spot.x, s.spot.z)) < 0.1, `${name}: flat where they stand`);
    // the frame home, and the ground right in front of it where she steps into it
    const yaw = Math.atan2(s.spot.x - s.gate.x, s.spot.z - s.gate.z);
    const fx = s.gate.x + Math.sin(yaw) * 0.6;
    const fz = s.gate.z + Math.cos(yaw) * 0.6;
    assert.ok(built.walk(fx, fz, 0.3), `${name}: in front of the golden frame`);
    const [x, y, z] = s.shot.pos;
    assert.ok(y > built.height(x, z) + 0.4, `${name}: the shot's camera is above the ground`);
  });
});

test('the second, fourth and sixth photos open into their own places, dressed as in the photo', () => {
  const ids = { 'autumn-park': 'autumn', 'mountain-wind': 'ridge', 'long-road': 'plain' };
  Object.entries(ids).forEach(([id, world]) => {
    const p = edition.trips.places[id];
    assert.equal(p.world, world);
    assert.ok(p.outfit.her.top && p.outfit.him.top, `${id}: an outfit for each of them`);
  });
  assert.ok(edition.trips.places['long-road'].outfit.him.leather, 'his leather jacket on the road');
});

test('on foot: she walks into a hall frame, and home through the golden frame', () => {
  const src = read('src/memory-trips.js');
  // the hall: walking into the wall under a magic frame for a moment takes her in
  assert.match(src, /function hallOnFoot\(dt, t, herPos\)/);
  assert.match(src, /enter\(f, null, \{ walked: true \}\)/);
  assert.match(src, /if \(!trip && herPos\) hallOnFoot\(dt, t, herPos\);/);
  // the place: the golden frame's picture is open from the front, and walking into it is the way home
  assert.match(src, /const opening = Math\.abs\(ax\) < gate\.picture\.w \/ 2 - 0\.08 && az > -0\.02;/);
  assert.match(src, /if \(walkOut\(\)\) return;/);
  // and she can walk about in a place at all: the ground under her feet is not a wall (it was, asked at y 0)
  assert.match(src, /if \(y > 0\.5 \? y < ground \+ 0\.25 : ground > 0\.3\) return true;/);
  // only when nothing else has her
  const main = read('src/main.js');
  assert.match(main, /canEnter: \(\) => mayWalkIntoFrame\(\),/);
  assert.match(main, /function mayWalkIntoFrame\(\) \{/);
  assert.ok(edition.trips.walk && /قاب طلایی/.test(edition.trips.walk));
});
