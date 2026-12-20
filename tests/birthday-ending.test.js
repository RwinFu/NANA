import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { END_TIME, veilAt, shotAt, orbitAt, startEnding } from '../src/birthday-ending.js';
import { OPEN_TIME } from '../src/letter-open.js';

test('the rooftop and the original envelope share a 45-second timeline', () => {
  assert.equal(END_TIME + OPEN_TIME / 2, 45);
  assert.deepEqual([0, 24, 39, 79, 80].map(shotAt), ['path', 'rise', 'terrace', 'terrace', 'castle']);
});

test('both the full film and skip restore the hall, camera, sound and players exactly once', t => {
  const gradient = { addColorStop() {} };
  const ctx = new Proxy({}, { get: () => () => gradient });
  const canvas = { getContext: () => ctx };
  const globals = {
    document: { createElement: () => canvas, body: { classList: { add() {}, remove() {} } } },
    innerWidth: 390, innerHeight: 844, devicePixelRatio: 2,
  };
  for (const [k, v] of Object.entries(globals)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, k);
    Object.defineProperty(globalThis, k, { value: v, configurable: true });
    t.after(() => old ? Object.defineProperty(globalThis, k, old) : delete globalThis[k]);
  }
  const button = {};
  const dialog = { showModal() {}, close() {}, querySelector: s => s === 'canvas' ? canvas : s === 'button' ? button : { style: {} } };
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
  const lamp = new THREE.PointLight(0xffcc88, 8);
  scene.add(lamp);
  let holding = false, facing = 3, finished = 0;
  const hero = {
    root: new THREE.Group(), lead: () => 'boy', animate(dt, t, moving, airborne, cinematic) { assert.equal(cinematic, true); }, settle() {},
    isHolding: () => holding, toggleHolding() { holding = !holding; },
    facing: () => facing, setFacing(angle) { facing = angle; },
  };
  hero.root.position.set(1, 0, -36);
  const levels = [];
  const audio = { duck: active => levels.push(active), musicOn: false };
  for (const skip of [false, true]) {
    const film = startEnding({ scene, camera, hero, audio, dialog, world: { frames: [] }, finish() { finished++; } });
    film.update(5);
    assert.ok(lamp.intensity < 2);
    film.update(23);
    assert.ok(holding && hero.root.position.y > 10);
    if (skip) button.onclick();
    else film.update(END_TIME - 28);
    film.stop();
    assert.equal(scene.children.length, 1);
    assert.equal(lamp.intensity, 8);
    assert.equal(holding, false);
    assert.equal(facing, 3);
    assert.deepEqual(hero.root.position.toArray(), [1, 0, -36]);
    assert.deepEqual(camera.position.toArray(), [0, 0, 0]);
  }
  assert.equal(finished, 2);
  assert.deepEqual(levels, [true, false, true, false]);
});

test('the orbit clears the rooftop lanterns in portrait and landscape', () => {
  for (const phone of [false, true]) {
    for (let t = 39; t < 80; t += 0.1) {
      const [x, y, z] = orbitAt(t, phone);
      assert.ok(Math.hypot(x, z + 10) < 4 && y > 11.7);
    }
  }
});

test('only the cut itself is opaque, with short ramps and no blackout hold', () => {
  for (const cut of [24, 39, 80]) {
    assert.equal(veilAt(cut), 1);
    for (const sign of [-1, 1]) {
      assert.ok(veilAt(cut + sign * 0.1) < 0.6);
      assert.equal(veilAt(cut + sign * 0.23), 0);
    }
  }
  assert.deepEqual([0, 0.41, END_TIME * 2 - 0.36, END_TIME * 2].map(veilAt), [1, 0, 0, 1]);
});
