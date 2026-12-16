import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { createRide, steerLimit, rpmAt, engineTorque, BENELLI_180S } from '../src/ride.js';
import { createMotorbike } from '../src/motorbike.js';
import { createCouple } from '../src/characters.js';
import { edition } from '../src/nazi-content.js';
import { edition as nocturnalEdition } from '../src/nocturnal-content.js';
import { createRideHelmet } from '../src/ride-helmet.js';
import { TRACK, trackSamples, trackInfo, rideable, trackWalkable, trackSolid, tyreStacks, createLapTimer } from '../src/moto-track.js';
import { isSolid, setTrack, bikeBlocked } from '../src/controls.js';

const read = (path) => readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), 'utf8');
const DT = 1 / 60;
const run = (ride, seconds, input, blocked) => {
  for (let i = 0; i < Math.round(seconds / DT); i++) ride.step(DT, input, blocked);
};

test('Benelli 180S: the spec is the real bike (metres, kg, kW)', () => {
  const s = BENELLI_180S;
  assert.equal(s.length, 2.03);
  assert.equal(s.width, 0.78);
  assert.equal(s.height, 1.07);
  assert.equal(s.wheelbase, 1.345);
  assert.equal(s.seatHeight, 0.81);
  assert.equal(s.massKg, 147);
  assert.equal(s.topSpeedKmh, 110);
  assert.equal(s.gears.length, 6);
  // 100/80-17 front, 130/70-17 rear: a 17-inch rim plus the sidewall
  assert.ok(Math.abs(s.frontTyreR - 0.2959) < 0.002);
  assert.ok(Math.abs(s.rearTyreR - 0.3069) < 0.002);
  // peak torque where the brochure says
  assert.ok(engineTorque(s.peakTorqueRpm) >= engineTorque(4000));
  assert.ok(engineTorque(s.peakTorqueRpm) >= engineTorque(9800));
});

test('flat out it reaches ~110 km/h in top gear, and 0-50 takes a few seconds', () => {
  const r = createRide({ x: 0, z: 0, heading: 0 });
  let t50 = null;
  for (let t = 0; t < 90; t += DT) {
    r.step(DT, { throttle: 1 });
    if (t50 === null && r.kmh >= 50) t50 = t;
  }
  assert.ok(r.kmh > 100 && r.kmh < 118, `top speed ${r.kmh}`);
  assert.equal(r.state.gear, 6);
  assert.ok(t50 > 2.5 && t50 < 7, `0-50 in ${t50}s`);
  assert.ok(r.state.rpm <= BENELLI_180S.redlineRpm + 1);
  // it went straight ahead: forward is (sin h, cos h)
  assert.ok(Math.abs(r.state.x) < 1e-6 && r.state.z > 1000);
});

test('the engine turns with the rear wheel: rpm follows speed and gear', () => {
  assert.ok(rpmAt(10, 1) > rpmAt(10, 2));
  assert.ok(rpmAt(20, 3) > rpmAt(10, 3));
});

test('the steering lock closes with speed, and the turn radius is wheelbase / tan(steer)', () => {
  const slow = steerLimit(2);
  const fast = steerLimit(20);
  assert.ok(slow > fast * 5);
  assert.ok(slow <= BENELLI_180S.maxSteer);
  const r = createRide({ x: 0, z: 0, heading: 0 });
  run(r, 3, { throttle: 0.5 });
  const v = r.state.speed;
  // hold a right turn at a steady speed and compare the yaw rate with the kinematic bicycle
  run(r, 1.5, { throttle: 0.15, steer: 1 });
  const h0 = r.state.heading;
  const speed = r.state.speed;
  const steer = r.state.steer;
  r.step(DT, { throttle: 0.15, steer: 1 });
  const yawRate = (r.state.heading - h0) / DT;
  const expected = (speed * Math.tan(steer)) / BENELLI_180S.wheelbase;
  assert.ok(v > 3);
  assert.ok(Math.abs(Math.abs(yawRate) - expected) < expected * 0.15 + 0.02, `${yawRate} vs ${expected}`);
  // positive steer turns right (toward -x when facing +z), and the bike leans into it, within its limit
  assert.ok(r.state.heading < 0);
  assert.ok(r.state.lean > 0.15 && r.state.lean <= BENELLI_180S.maxLean + 1e-6);
});

test('the brakes stop it, and holding the brake at a standstill only paddles it backwards, slowly', () => {
  const r = createRide({ x: 0, z: 0, heading: 0 });
  while (r.kmh < 50) r.step(DT, { throttle: 1 });
  const z0 = r.state.z;
  let t = 0;
  while (r.state.speed > 0.01 && t < 10) { r.step(DT, { brake: 1 }); t += DT; }
  assert.ok(t < 3.5, `50-0 in ${t}s`);
  assert.ok(r.state.z - z0 < 25);
  run(r, 2, { brake: 1 });
  assert.ok(r.state.speed < 0 && r.state.speed > -1.5);
  // no steering into a lean when crawling backwards
  assert.ok(Math.abs(r.state.lean) < 0.05);
});

test('a wall stops the bike: it never moves into a blocked spot', () => {
  const r = createRide({ x: 0, z: 0, heading: 0 });
  const wall = (x, z) => z > 5;
  run(r, 6, { throttle: 1 }, wall);
  assert.ok(r.state.z <= 5);
  assert.ok(Math.abs(r.state.speed) < 0.5);
});

test('the model is built at 1:1 scale: length, width and height of the real bike', () => {
  const bike = createMotorbike({ color: '#bfd62a' });
  bike.setStand(false);
  bike.pose({ x: 0, z: 0, heading: 0, lean: 0, steer: 0, frontSpin: 0, rearSpin: 0 }, 1);
  bike.group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(bike.model);
  const size = box.getSize(new THREE.Vector3());
  assert.ok(Math.abs(size.z - BENELLI_180S.length) < 0.04, `length ${size.z}`);
  assert.ok(Math.abs(size.x - BENELLI_180S.width) < 0.05, `width ${size.x}`);
  assert.ok(Math.abs(box.max.y - BENELLI_180S.height) < 0.04, `height ${box.max.y}`);
  assert.ok(box.min.y > -0.05, `below the ground: ${box.min.y}`);
  // the two seats: his over the frame, hers behind and higher, at the real seat height
  assert.ok(Math.abs(bike.seats.rider.y - BENELLI_180S.seatHeight) < 0.04);
  assert.ok(bike.seats.pillion.y > bike.seats.rider.y);
  assert.ok(bike.seats.pillion.z < bike.seats.rider.z - 0.25);
  assert.equal(bike.grips.length, 2);
});

test('NAZI: the bike stands in its track\'s pit, and riding is wired in the game for two only', () => {
  assert.equal(edition.motorbike.model, 'Benelli 180S');
  assert.equal(edition.motorbike.track, true);
  assert.ok(rideable(TRACK.pit.x, TRACK.pit.z), 'the pit is inside the fence');
  const main = read('src/main.js');
  assert.match(main, /if \(edition\.motorbike && \(!house\.person \|\| edition\.keepPair === true\)\)/);
  assert.match(main, /type: 'bike'/);
  assert.match(main, /سوار موتور بشیم/);
  assert.match(main, /پیاده شدن/);
  assert.match(main, /if \(riding\) \{ toast\('برای رقص اول از موتور پیاده شو/);
  assert.match(main, /hero\.setRide\(riding \?/);
  // he drives, she rides behind him
  const chars = read('src/characters.js');
  assert.match(chars, /bike\.grips\[0\]/);
  assert.match(chars, /lastBike\.grips\[1\]/);
  assert.match(chars, /seats\.pillion/);
  assert.match(chars, /seats\.rider/);
});

test('nocturnal-think uses a real Ninja-style full fairing, twin lights, Kawasaki decals and gothic trim', () => {
  assert.deepEqual(nocturnalEdition.motorbike, {
    model: 'Kawasaki Ninja', style: 'ninja', color: '#42e500', track: true,
  });
  assert.equal(nocturnalEdition.keepPair, true, 'the guest start screen keeps both people present for riding');
  assert.equal(edition.motorbike.model, 'Benelli 180S', 'the other riding edition keeps its existing bike');
  const bike = createMotorbike({ color: nocturnalEdition.motorbike.color, style: nocturnalEdition.motorbike.style });
  assert.equal(bike.model.name, 'classic-kawasaki-ninja');
  assert.equal(bike.spec.name, 'Kawasaki Ninja');
  const names = [];
  bike.model.traverse((object) => { if (object.name) names.push(object.name); });
  for (const part of ['ninja-fairing-left', 'ninja-fairing-right', 'ninja-green-shoulder-1', 'ninja-green-front-flank-1', 'ninja-green-lower-flank-1', 'ninja-side-light-housing-1', 'ninja-side-led-1', 'ninja-black-lower-cowl-1', 'ninja-dual-headlight', 'ninja-smoked-windscreen', 'ninja-wordmark-1', 'kawasaki-tank-mark-1', 'ninja-green-tail-cowl', 'ninja-tail-graphic-1', 'gothic-fairing-sigil-1']) {
    assert.ok(names.includes(part), `missing ${part}`);
  }
  assert.ok(!names.some((name) => name.includes('benelli')));
  const forwardFairing = bike.model.getObjectByName('ninja-fairing-left');
  forwardFairing.geometry.computeBoundingBox();
  assert.ok(forwardFairing.geometry.boundingBox.max.z > 0.98, 'the nose reaches ahead of the front axle');
  bike.group.updateMatrixWorld(true);
  const headlightPosition = bike.model.getObjectByName('ninja-dual-headlight').getWorldPosition(new THREE.Vector3());
  assert.ok(headlightPosition.z > 0.78, `the front lamp sits in the nose, at z=${headlightPosition.z}`);
  const main = read('src/main.js');
  assert.match(main, /if \(edition\.motorbike && \(!house\.person \|\| edition\.keepPair === true\)\)/);
  assert.match(main, /style: edition\.motorbike\.style/);
  assert.match(main, /createRide\(\{ x: park\.x, z: park\.z, heading: park\.heading \}, motorbike\.spec\)/);
});

test('the two birthday helmets stay hidden on foot and are shown together only for the nocturnal ride', () => {
  const helmet = createRideHelmet();
  assert.equal(helmet.visible, false);
  assert.equal(helmet.name, 'ride-helmet');
  const parts = [];
  helmet.traverse((object) => {
    parts.push(object);
    assert.equal(object.userData.noMerge, true, `${object.name || object.type} must remain independently hideable`);
  });
  for (const part of ['ride-helmet-shell', 'ride-helmet-clear-visor', 'ride-helmet-chin-guard', 'ride-helmet-crown-stripe', 'ride-helmet-gothic-sigil-1']) {
    assert.ok(parts.some((object) => object.name === part), `missing ${part}`);
  }
  assert.equal(helmet.getObjectByName('ride-helmet-clear-visor').material.transparent, true);
  const chars = read('src/characters.js');
  assert.match(chars, /const birthdayTattoo = edition\.id === 'nocturnal-think'/);
  assert.match(chars, /const princessHelmet = birthdayTattoo \? createRideHelmet/);
  assert.match(chars, /const boyHelmet = birthdayTattoo \? createRideHelmet/);
  assert.match(chars, /const helmetsOn = rideAmount > 0\.08/);
  assert.match(chars, /princessHelmet\.visible = helmetsOn;\s*boyHelmet\.visible = helmetsOn/);
});

test('NAZI: she is closer to his height than the storybook princess', () => {
  assert.equal(edition.likeness.her.scale, 0.8);
  assert.match(read('src/characters.js'), /const PRINCESS_SCALE = HER_LIKE\?\.scale \?\? 0\.68;/);
});

test('the track: a closed 7 m loop of about 145 m, every corner wide enough to ride, never crossing itself', () => {
  const { samples, length } = trackSamples();
  assert.ok(length > 130 && length < 160, `lap ${length}`);
  const minR = Math.min(...samples.map((p) => 1 / Math.max(1e-9, Math.abs(p.k))));
  assert.ok(minR > 5.5, `tightest corner ${minR}`);
  // two stretches of track a long way apart along it never come within a track's width plus kerbs of each other
  const n = samples.length;
  for (let i = 0; i < n; i += 6) for (let j = i + 6; j < n; j += 6) {
    const sep = (Math.min(j - i, n - (j - i)) / n) * length;
    if (sep < 30) continue;
    assert.ok(Math.hypot(samples[i].x - samples[j].x, samples[i].z - samples[j].z) > TRACK.width + 2 * TRACK.kerb + 1);
  }
  // all of it inside the fence
  const Z = TRACK.zone;
  for (const p of samples) {
    for (const side of [-1, 1]) {
      const x = p.x + p.nx * side * (TRACK.width / 2 + TRACK.kerb);
      const z = p.z + p.nz * side * (TRACK.width / 2 + TRACK.kerb);
      assert.ok(x > Z.x0 + 1 && x < Z.x1 - 1 && z > Z.z0 + 1 && z < Z.z1 - 1);
    }
  }
  // the start line is on the main straight, and the loop runs down it toward the castle (-z)
  assert.ok(Math.abs(samples[0].z - TRACK.startZ) < 0.5 && samples[0].tz < -0.9);
  // nothing solid stands on the asphalt
  for (const t of tyreStacks()) assert.ok(Math.abs(trackInfo(t.x, t.z).off) > TRACK.width / 2 + TRACK.kerb);
});

test('the track is east of the garden, the couple walk in through its gate, and the bike never leaves the fence', () => {
  assert.ok(TRACK.zone.x0 > 22, 'outside the garden, on their right');
  setTrack({ walkable: trackWalkable, solid: trackSolid, rideable, offroad: (x, z) => !trackInfo(x, z).onTrack });
  try {
    const gz = (TRACK.gate.z0 + TRACK.gate.z1) / 2;
    // the walk from the garden to the gate and through it is open
    for (let x = 18; x <= 32; x += 0.25) assert.equal(isSolid(x, 0, gz), false, `walk blocked at x=${x}`);
    // the fence beside the gate is not
    assert.equal(isSolid(TRACK.zone.x0, 0, TRACK.gate.z0 - 1.5), true);
    assert.equal(isSolid(TRACK.zone.x1, 0, 20), true);
    // past the fence is still off limits
    assert.equal(isSolid(TRACK.zone.x1 + 3, 0, 20), true);
    // the bike: inside the fence yes, the garden or the gate no
    assert.equal(bikeBlocked(50, 20), false);
    assert.equal(bikeBlocked(10, 18), true);
    assert.equal(bikeBlocked(TRACK.zone.x0 - 0.2, gz), true);
  } finally {
    setTrack(null);
  }
});

test('riding on grass bogs the bike down; the asphalt does not', () => {
  const road = createRide({ x: 0, z: 0, heading: 0 });
  const grass = createRide({ x: 0, z: 0, heading: 0 });
  run(road, 8, { throttle: 1 });
  run(grass, 8, { throttle: 1, offroad: true });
  assert.ok(road.kmh > 60);
  assert.ok(grass.kmh < 40 && grass.kmh > 15, `on grass ${grass.kmh}`);
});

test('the corner assist: holding full lock at speed slows the bike to a pace it can turn at', () => {
  const r = createRide({ x: 0, z: 0, heading: 0 });
  while (r.kmh < 60) r.step(DT, { throttle: 1 });
  run(r, 2.5, { throttle: 1, steer: 1 });
  assert.ok(r.kmh < 40, `still ${r.kmh} km/h`);
  const off = createRide({ x: 0, z: 0, heading: 0 });
  while (off.kmh < 60) off.step(DT, { throttle: 1 });
  run(off, 2.5, { throttle: 1, steer: 1, assist: false });
  assert.ok(off.kmh > r.kmh + 15);
});

test('a glancing blow slides the bike along a wall instead of stopping it dead', () => {
  const r = createRide({ x: 0, z: 0, heading: 0.5 });
  const wall = (x) => x > 3;
  run(r, 5, { throttle: 0.6 }, wall);
  assert.ok(r.state.x <= 3);
  assert.ok(r.state.z > 10, `slid to z=${r.state.z}`);
});

test('laps: the timer starts over the line and counts a lap only after the whole way round', () => {
  const { samples } = trackSamples();
  const t = createLapTimer();
  const events = [];
  const path = [...samples.slice(650), ...samples, ...samples, ...samples.slice(0, 10)];
  for (const p of path) { const e = t.update(p.x, p.z, 0.05); if (Object.keys(e).length) events.push(e); }
  assert.equal(events[0].start, true);
  assert.equal(events[1].lap, 1);
  assert.equal(events[1].record, true);
  assert.equal(events[2].lap, 2);
  // cutting back over the line does not count
  const cut = createLapTimer();
  const ev2 = [];
  for (const p of [...samples.slice(700), ...samples.slice(0, 40), ...samples.slice(0, 40).reverse(), ...samples.slice(700).reverse(), ...samples.slice(700), ...samples.slice(0, 20)]) {
    const e = cut.update(p.x, p.z, 0.05);
    if (e.lap) ev2.push(e);
  }
  assert.equal(ev2.length, 0);
});

test('NAZI: the mouse turns the view without a button held (pointer lock), and a click then acts', () => {
  assert.equal(edition.mouseLook, true);
  const controls = read('src/controls.js');
  assert.match(controls, /requestPointerLock/);
  assert.match(controls, /movementX/);
  assert.match(controls, /LOOK_EASE/);
  assert.match(read('src/main.js'), /mouseLook: !!edition\.mouseLook/);
});

// A canvas that draws nothing, so the couple can be built under node (as in turning.test.js)
function stubCanvas() {
  const gradient = { addColorStop() {} };
  const ctx = new Proxy({}, {
    get: (target, key) => {
      if (key === 'createLinearGradient' || key === 'createRadialGradient') return () => gradient;
      if (key === 'createImageData') return (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
      if (key === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
      if (key === 'measureText') return () => ({ width: 10 });
      if (key in target) return target[key];
      return () => {};
    },
    set: (target, key, value) => { target[key] = value; return true; },
  });
  return { width: 1, height: 1, getContext: () => ctx, toDataURL: () => 'data:,' };
}
function withCanvas(fn) {
  const previous = globalThis.document;
  const never = new Promise(() => {});
  globalThis.document = { createElement: () => stubCanvas(), fonts: { ready: never, load: () => never } };
  try { return fn(); } finally { globalThis.document = previous; }
}

test('after a ride his legs close again and she is back on her feet: nothing the ride set is left behind', () => {
  const hero = withCanvas(() => createCouple('#ff758f'));
  const bike = createMotorbike({ color: '#bfd62a' });
  hero.root.add(bike.group); // (as in the game, the bike is where they are)
  // his hip joints: the two groups at (+-0.13, 0.62) in his body
  const hips = [];
  hero.root.traverse((o) => { if (o.isGroup && Math.abs(Math.abs(o.position.x) - 0.13) < 1e-6 && Math.abs(o.position.y - 0.62) < 1e-6) hips.push(o); });
  assert.equal(hips.length, 2);
  const dt = 1 / 60;
  let t = 0;
  for (let i = 0; i < 120; i++) { hero.setRide({ bike, lean: 0.2 }); hero.animate(dt, (t += dt), false, false); }
  assert.ok(hips.some((h) => Math.abs(h.rotation.z) > 0.15), 'on the bike his knees are round the tank');
  for (let i = 0; i < 240; i++) { hero.setRide(null); hero.animate(dt, (t += dt), true, false); }
  for (const h of hips) assert.ok(Math.abs(h.rotation.z) < 1e-6, `his leg is still splayed: ${h.rotation.z}`);
  const fresh = withCanvas(() => createCouple('#ff758f'));
  for (let i = 0; i < 240; i++) fresh.animate(dt, i * dt, true, false);
  // her body, the first thing under the root, is where a couple that never rode has it
  const bodyOf = (h) => h.root.children.find((c) => c.isGroup);
  assert.ok(Math.abs(bodyOf(hero).position.z - bodyOf(fresh).position.z) < 1e-3);
  assert.ok(Math.abs(bodyOf(hero).position.x - bodyOf(fresh).position.x) < 1e-3);
});
