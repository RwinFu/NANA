import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { createRide, steerLimit, rpmAt, engineTorque, BENELLI_180S } from '../src/ride.js';
import { createMotorbike } from '../src/motorbike.js';
import { edition } from '../src/nazi-content.js';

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

test('NAZI: the bike is parked in the garden, and riding is wired in the game for two only', () => {
  assert.equal(edition.motorbike.model, 'Benelli 180S');
  const { x, z } = edition.motorbike.park;
  assert.ok(Math.abs(x) < 20 && z > 3 && z < 24, 'in the garden');
  const main = read('src/main.js');
  assert.match(main, /if \(edition\.motorbike && !house\.person\)/);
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

test('NAZI: she is closer to his height than the storybook princess', () => {
  assert.equal(edition.likeness.her.scale, 0.8);
  assert.match(read('src/characters.js'), /const PRINCESS_SCALE = HER_LIKE\?\.scale \?\? 0\.68;/);
});
