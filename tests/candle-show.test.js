import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CANDLE_TIMING, WALL_CANDLE_COUNT, candleLitAt, hallLightAt, HALL_LIGHT, wallCandleSpots,
} from '../src/candle-show.js';

// «هزار شمع» is the birthday hall's show: the order of its beats is the whole idea, so it is held here.

test('the wall candles light in order, from the nearest to the farthest, one after another', () => {
  let prev = -Infinity;
  for (let i = 0; i < WALL_CANDLE_COUNT; i += 1) {
    const at = candleLitAt(i);
    assert.ok(at > prev, `candle ${i} lights at ${at}, not after ${prev}`);
    prev = at;
  }
});

test('the beats come in order: dark, candles, cake, words, veil, end', () => {
  const lastWall = candleLitAt(WALL_CANDLE_COUNT - 1);
  assert.ok(CANDLE_TIMING.darkEnd <= candleLitAt(0));
  assert.ok(lastWall < CANDLE_TIMING.cakeLit, 'the cake is lit after the wall candles');
  assert.ok(CANDLE_TIMING.cakeLit < CANDLE_TIMING.reveal, 'the words come after the cake is lit');
  assert.ok(CANDLE_TIMING.reveal < CANDLE_TIMING.veilOut, 'the veil lifts after the words appear');
  assert.ok(CANDLE_TIMING.starsEnd <= CANDLE_TIMING.end, 'the stars have settled before the camera is handed back');
  assert.ok(CANDLE_TIMING.veilOut <= CANDLE_TIMING.end);
});

test('the show is started only for the nocturnal edition, after crossing the open front door', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /candleShow = edition\.id === 'nocturnal-think' \? createCandleShow\(scene\) : null/);
  assert.match(main, /candleShow\.start\(camera, t\)/);
  assert.match(main, /controls\.position\.z < -0\.35 && world\.frontDoorOpen\) candleShow\.start/);
});

test('the camera is never pushed through the cake: points inside the clearance are moved out to it', async () => {
  const { keepClear } = await import('../src/candle-show.js');
  const { Vector3 } = await import('three');
  const inside = keepClear(new Vector3(0.5, 1.5, -24.5));
  assert.ok(Math.hypot(inside.x - 0, inside.z - -24) >= 3.39, 'a point near the cake is pushed out');
  const far = new Vector3(1.2, 2.2, -19);
  keepClear(far);
  assert.deepEqual([far.x, far.y, far.z], [1.2, 2.2, -19], 'a point already clear of the cake is left alone');
  const centre = keepClear(new Vector3(0, 1, -24));
  assert.ok(Math.hypot(centre.x, centre.z + 24) >= 3.39, 'a point at the very centre is still pushed out');
});

test('the hall starts dark when the door opens and comes up as the candles are lit', () => {
  assert.ok(hallLightAt(0) <= 0.1, 'the hall is dark at the door');
  assert.equal(hallLightAt(HALL_LIGHT.to + 1), 1, 'the hall is fully lit once the cake is lit');
  let prev = -Infinity;
  for (let L = 0; L <= 10; L += 0.25) {
    const v = hallLightAt(L);
    assert.ok(v >= prev - 1e-9, `the light goes down at ${L}s`);
    prev = v;
  }
  assert.ok(HALL_LIGHT.from < candleLitAt(0) + 1, 'the light starts to rise as the first candle is lit');
  assert.ok(HALL_LIGHT.to <= CANDLE_TIMING.cakeLit + 0.5, 'the hall is lit by the time the cake is lit');
});

test('the wall candles stay clear of all picture frames and both bedroom doors', async () => {
  const { birthdayBays } = await import('../src/room-frame-layout.js');
  const { LAYOUT } = await import('../src/world.js');
  for (const { side, door } of LAYOUT.privateRooms) {
    const { frames } = birthdayBays(door);
    const spots = wallCandleSpots().filter(spot => spot.side === side);
    assert.ok(spots.length >= 6);
    assert.equal(new Set(frames).size, 7);
    for (const z of frames) {
      assert.ok(z + 1.8 < door.z0 || z - 1.8 > door.z1);
      assert.ok(z < -2 && z > -LAYOUT.hallLength + 2);
    }
    for (const { z } of spots) {
      assert.ok(frames.every(fz => Math.abs(z - fz) >= 1.75));
      assert.ok(z + 0.45 < door.z0 || z - 0.45 > door.z1);
      assert.ok(z <= -5.5 && z >= -33);
    }
  }
});

test('the cake is a solid footprint, so the couple walks round it instead of through it', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /addSolidProp\(\{ x: 0, z: -24, r: 0\.78, h: 1\.2 \}\)/);
  const controls = readFileSync(new URL('../src/controls.js', import.meta.url), 'utf8');
  assert.match(controls, /for \(const p of extraProps\)/);
});
