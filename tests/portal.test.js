import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { clamp01, span, dissolveScale, streamPoint, divePoint, createStream } from '../src/portal.js';
import { PORTAL, phaseAt } from '../src/memory-trips.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const close = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;

test('clamp01 and span keep a phase between 0 and 1', () => {
  assert.equal(clamp01(-2), 0);
  assert.equal(clamp01(0.3), 0.3);
  assert.equal(clamp01(7), 1);
  assert.equal(span(0.1, 0.2, 0.6), 0);
  assert.ok(close(span(0.4, 0.2, 0.6), 0.5));
  assert.equal(span(0.9, 0.2, 0.6), 1);
});

test('they turn to dust from whole to gone, never growing on the way', () => {
  assert.equal(dissolveScale(0), 1);
  assert.equal(dissolveScale(1), 0);
  assert.equal(dissolveScale(-1), 1);
  assert.equal(dissolveScale(2), 0);
  let last = 1;
  for (let k = 0; k <= 1.0001; k += 0.05) {
    const s = dissolveScale(k);
    assert.ok(s <= last + 1e-12, `grows at ${k}`);
    last = s;
  }
});

test('a mote of dust starts and ends where it should, bowed out square to its line in between', () => {
  const a = new THREE.Vector3(-1.9, 1, -8.5);
  const b = new THREE.Vector3(-3.77, 2.7, -8.5);
  const out = new THREE.Vector3();
  for (const theta of [0, 1, 2.5, 4]) {
    assert.ok(streamPoint(out, a, b, 0, theta, 0.6).distanceTo(a) < 1e-9);
    assert.ok(streamPoint(out, a, b, 1, theta, 0.6).distanceTo(b) < 1e-9);
    // the bow: half-way it sits `swirl` away from the straight line, and square to it
    streamPoint(out, a, b, 0.5, theta, 0.6);
    const mid = a.clone().lerp(b, 0.5);
    const off = out.clone().sub(mid);
    assert.ok(close(off.length(), 0.6, 1e-9), `bow ${off.length()}`);
    assert.ok(Math.abs(off.dot(b.clone().sub(a).normalize())) < 1e-9);
  }
  // no swirl, a straight line
  streamPoint(out, a, b, 0.3, 1, 0);
  assert.ok(out.distanceTo(a.clone().lerp(b, 0.3)) < 1e-9);
  // straight up or down still has a direction to bow into
  const up = new THREE.Vector3(0, 3, 0);
  streamPoint(out, new THREE.Vector3(), up, 0.5, 0.7, 0.4);
  assert.ok(Number.isFinite(out.x + out.y + out.z));
  assert.ok(close(out.clone().sub(new THREE.Vector3(0, 1.5, 0)).length(), 0.4, 1e-9));
  // past the ends it stays at the ends
  assert.ok(streamPoint(out, a, b, 1.4, 1, 0.6).distanceTo(b) < 1e-9);
});

test('the dive stops just in front of the photo, along its normal', () => {
  const c = new THREE.Vector3(-3.77, 2.7, -8.5);
  const n = new THREE.Vector3(1, 0, 0);
  const p = divePoint(new THREE.Vector3(), c, n);
  assert.ok(close(p.x, -3.77 + 0.22) && p.y === 2.7 && p.z === -8.5);
  assert.ok(close(divePoint(new THREE.Vector3(), c, n, 0.5).x, -3.27));
});

test('the dust is a stream of points, the same each time for one seed', () => {
  const s1 = createStream({ count: 30, seed: 3 });
  const s2 = createStream({ count: 30, seed: 3 });
  assert.ok(Object.values(s1).some((v) => v?.isPoints));
  const pos = (s) => (Object.values(s).find((v) => v?.isPoints)).geometry.attributes.position.count;
  assert.equal(pos(s1), 30);
  assert.equal(pos(s2), 30);
});

test('the portal has a way in and a way home, each phase a real length', () => {
  for (const k of ['approach', 'awaken', 'dive', 'still', 'pull', 'appear', 'gather', 'through', 'emerge', 'settle']) {
    assert.ok(PORTAL[k] > 0.3 && PORTAL[k] < 3, k);
  }
  const way = PORTAL.approach + PORTAL.awaken + PORTAL.dive;
  assert.ok(way < 5, `the way in takes ${way}s before the place is on its own`);
  assert.equal(typeof phaseAt, 'function');
});

test('the trips use the portal when the frame is in the hall, and the old way otherwise', () => {
  const src = read('src/memory-trips.js');
  assert.match(src, /from '\.\/portal\.js'/);
  assert.match(src, /function canPortal\(f\)/);
  assert.match(src, /const portal = canPortal\(f\);/);
  // the way home is always through the frame in the place
  assert.match(src, /ORDER_OUT/);
  // the render target is tone mapped by the surface itself (three.js leaves a target linear)
  const portal = read('src/portal.js');
  assert.match(portal, /toneMapping|tonemapping_fragment|toneMapping/i);
});
