import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// the car paints its plate on a canvas: a canvas that takes any drawing and keeps none of it
const ctx = new Proxy({}, {
  get: (_, k) => (k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}),
  set: () => true,
});
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };

const THREE = await import('three');
const { buildDena, DENA, plan } = await import('../src/dena.js');
const { WORLD_BUILDERS, PLAIN_CAR } = await import('../src/memory-worlds.js');
const { STAGING } = await import('../src/memory-trips.js');

test('the Dena is a sedan of its size, standing on its wheels', () => {
  const car = buildDena();
  const box = new THREE.Box3().setFromObject(car.children.find((m) => m.isMesh));
  const size = box.getSize(new THREE.Vector3());
  assert.ok(Math.abs(size.z - DENA.length) < 0.12, `length ${size.z}`);
  assert.ok(Math.abs(size.x - DENA.width) < 0.04, `width ${size.x}`);
  const whole = new THREE.Box3().setFromObject(car);
  assert.ok(whole.max.y > 1.4 && whole.max.y < 1.55, `height ${whole.max.y}`);
  assert.ok(Math.abs(whole.min.y) < 0.01, 'its tyres on the ground');
  // nose and tail drawn in from above, the doors full width
  assert.equal(plan(0), 1);
  assert.ok(plan(2.3) < 0.93 && plan(-2.3) < 0.95);
});

test('it stands in the middle of the long road, ahead of them, and she walks round it', () => {
  const built = WORLD_BUILDERS.plain();
  const car = built.group.getObjectByName('dena');
  assert.ok(car, 'the car is in the plain');
  assert.ok(Math.abs(car.position.x) < 0.6, 'in the middle of the 4.6 m road');
  const s = STAGING.plain;
  assert.ok(car.position.z - s.spot.z > 6, 'a few steps from where they stand');
  // it faces them, near enough
  assert.ok(Math.cos(car.rotation.y - Math.PI) > 0.9);
  // not on the way to the golden frame home
  const dx = s.gate.x - PLAIN_CAR.x;
  const dz = s.gate.z - PLAIN_CAR.z;
  assert.ok(Math.hypot(dx, dz) > 4.5);
  // a solid for her feet, and room to walk all round it inside the walk
  const box = built.solids[0];
  assert.ok(box.x0 < PLAIN_CAR.x && box.x1 > PLAIN_CAR.x && !box.tall);
  assert.ok(built.walk(box.x0 - 0.8, PLAIN_CAR.z, 0.3) && built.walk(box.x1 + 0.8, PLAIN_CAR.z, 0.3));
  assert.ok(built.walk(PLAIN_CAR.x, box.z1 + 0.8, 0.3), 'and behind it');
});

test('the plain builds it in its own slice', () => {
  const src = readFileSync(new URL('../src/memory-worlds.js', import.meta.url), 'utf8');
  assert.match(src, /const car = buildDena\(\);[\s\S]{0,200}group\.add\(car\);\s*yield;/);
});
