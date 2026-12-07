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
const { buildDena, denaSteps, DENA, halfWidth, bottom, cabinTop, belt } = await import('../src/dena.js');
const { WORLD_BUILDERS, PLAIN_CAR } = await import('../src/memory-worlds.js');
const { STAGING } = await import('../src/memory-trips.js');

test('the Dena is a sedan of its size, standing on its wheels', () => {
  const car = buildDena();
  const shadow = car.getObjectByName('dena-shadow');
  shadow.visible = false;
  const box = new THREE.Box3();
  car.traverse((o) => { if (o.isMesh && o !== shadow) box.expandByObject(o); });
  const size = box.getSize(new THREE.Vector3());
  assert.ok(Math.abs(size.z - DENA.length) < 0.1, `length ${size.z}`);
  assert.ok(size.x > DENA.width && size.x < 2.0, `width with the mirrors ${size.x}`);
  assert.ok(box.max.y > 1.4 && box.max.y < 1.5, `height ${box.max.y}`);
  assert.ok(Math.abs(box.min.y) < 0.01, 'its tyres on the ground');
  // the body itself is 1.72 m across, drawn in at the nose and the tail
  assert.equal(halfWidth(0) * 2, DENA.width);
  assert.ok(halfWidth(2.3) < 0.76 && halfWidth(-2.29) < 0.79);
  // merged by material: a few draws, not a hundred
  assert.ok(car.children.length < 20, `${car.children.length} meshes`);
});

test('the body: wheel arches cut over the wheels, the glasshouse over the doors only', () => {
  assert.ok(bottom(1.36) > 0.68 && bottom(-1.31) > 0.68, 'arches over the axles, a hand over the tyres');
  assert.ok(bottom(1.36) - (DENA.wheel * 2) < 0.1);
  assert.ok(bottom(0) < 0.3, 'the sill between them');
  assert.ok(cabinTop(-0.3) > 1.4, 'the roof');
  assert.equal(cabinTop(1.8), belt(1.8), 'no glasshouse over the bonnet');
  assert.equal(cabinTop(-2), belt(-2), 'nor over the boot');
  // the windscreen rises from the bonnet to the roof without a step
  let last = cabinTop(1.02);
  for (let z = 1.0; z > 0.2; z -= 0.02) {
    const y = cabinTop(z);
    assert.ok(y >= last - 1e-9, `rising at ${z}`);
    last = y;
  }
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

test('the plain builds it in slices of its own, none of them long: no stall on the way between the frames', () => {
  const src = readFileSync(new URL('../src/memory-worlds.js', import.meta.url), 'utf8');
  assert.match(src, /yield;[\s\S]{0,300}const car = yield\* denaSteps\(\);[\s\S]{0,200}group\.add\(car\);\s*yield;/);
  // warmed up once (the first run pays for the JIT), then timed slice by slice
  const run = () => {
    const steps = denaSteps();
    const times = [];
    let r;
    do {
      const t0 = performance.now();
      r = steps.next();
      times.push(performance.now() - t0);
    } while (!r.done);
    return { times, car: r.value };
  };
  run();
  const { times, car } = run();
  assert.ok(times.length >= 20, `${times.length} slices`);
  const total = times.reduce((a, b) => a + b, 0);
  assert.ok(Math.max(...times) < Math.max(12, total * 0.25), `longest slice ${Math.max(...times).toFixed(1)} ms of ${total.toFixed(1)}`);
  // the same car as built at once
  assert.equal(car.children.length, buildDena().children.length);
});
