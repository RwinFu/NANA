// The way between the castle and a memory froze the screen: the place was built, its pictures sent and some sixty
// shaders compiled all in the moment it was first needed. Now it is got ready beforehand, a little a frame
// (src/warmup.js, src/memory-worlds.js WORLD_STEPS, src/memory-trips.js prepare).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';

const ctx = new Proxy({}, {
  get: (_, k) => (k === 'createRadialGradient' || k === 'createLinearGradient' || k === 'createPattern' ? () => ({ addColorStop() {} }) : k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : k === 'measureText' ? () => ({ width: 10 }) : () => {}),
  set: () => true,
});
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };

const { createWarmup, lightsOf, drawablesOf, texturesOf, FRAME } = await import('../src/warmup.js');
const { WORLD_STEPS, WORLD_BUILDERS, buildInSlices } = await import('../src/memory-worlds.js');

/** A renderer stand-in: compile makes a "program" for every material it has not seen for that target. */
function fakeRenderer({ parallel = true } = {}) {
  const programs = [];
  const props = new WeakMap();
  const seen = new Map();
  let target = null;
  const calls = { compile: 0, init: 0 };
  return {
    calls,
    programs,
    info: { programs },
    extensions: { has: (n) => parallel && n === 'KHR_parallel_shader_compile' },
    properties: { get: (m) => { if (!props.has(m)) props.set(m, {}); return props.get(m); } },
    getRenderTarget: () => target,
    setRenderTarget: (t) => { target = t; },
    initTexture: () => { calls.init += 1; },
    compile(obj, camera, lights) {
      calls.compile += 1;
      assert.equal(obj.children.length, 0, 'one thing at a time');
      assert.ok(lights.isScene);
      const key = `${obj.material.id}|${target ? 'rt' : 'screen'}`;
      if (!seen.has(key)) {
        const p = { ready: false, used: 0, isReady() { return this.ready; }, getUniforms() { this.used += 1; } };
        seen.set(key, p);
        programs.push(p);
      }
      this.properties.get(obj.material).currentProgram = seen.get(key);
      // a see-through material showing both sides gets a second shader, for its back
      if (obj.material.transparent && obj.material.side === THREE.DoubleSide && !seen.has(`${key}|back`)) {
        const b = { ready: false, used: 0, isReady() { return this.ready; }, getUniforms() { this.used += 1; } };
        seen.set(`${key}|back`, b);
        programs.push(b);
      }
    },
  };
}

test('every place builds a slice at a time, and the same place as built all at once', () => {
  for (const [name, steps] of Object.entries(WORLD_STEPS)) {
    const it = steps();
    let slices = 0;
    let r = it.next();
    while (!r.done) { slices += 1; r = it.next(); }
    assert.ok(slices >= 3, `${name}: in slices (${slices})`);
    const w = r.value;
    assert.ok(w.group && w.sky && typeof w.height === 'function' && typeof w.walk === 'function', name);
    // the all-at-once builder is the same steps run to the end
    let a = 0;
    let b = 0;
    w.group.traverse(() => { a += 1; });
    WORLD_BUILDERS[name]().group.traverse(() => { b += 1; });
    assert.equal(a, b, `${name}: the same place`);
  }
});

test('building in slices keeps to its budget a call, and finishes with the place', () => {
  let clock = 0;
  const steps = (function* () { for (let i = 0; i < 10; i += 1) { clock += 1; yield; } return 'place'; })();
  const job = buildInSlices(steps, () => clock);
  assert.equal(job.step(3), null);
  assert.ok(clock <= 4);
  assert.equal(job.finish(), 'place');
  assert.equal(job.done, true);
});

test('the queue builds one new shader at a time, and the next only once the last is ready', () => {
  const r = fakeRenderer();
  const cam = new THREE.PerspectiveCamera();
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight());
  const mats = [0, 1, 2].map(() => new THREE.MeshLambertMaterial());
  mats.forEach((m) => scene.add(new THREE.Mesh(new THREE.BoxGeometry(), m)));
  const warm = createWarmup(r, cam, { now: () => 0 });
  warm.add('a', function* () {
    const lights = lightsOf(scene);
    for (const [o, m] of drawablesOf(scene)) yield* warm.compile(o, m, lights, null);
    return 'done';
  });
  warm.tick(() => 'a', 1000);
  assert.equal(r.programs.length, 1, 'one new shader in the first frame');
  warm.tick(() => 'a', 1000);
  assert.equal(r.programs.length, 1, 'waits while it is not ready');
  r.programs[0].ready = true;
  warm.tick(() => 'a', 1000);
  assert.equal(r.programs[0].used, 1, 'taken into use once ready (its checks done now, not on its first draw)');
  assert.equal(r.programs.length, 2);
  assert.equal(warm.finish('a'), 'done', 'and the rest at once when it is needed now');
  assert.equal(r.programs.length, 3);
  assert.ok(warm.done('a'));
});

test('without parallel compiling the shaders are still a couple of frames apart', () => {
  const r = fakeRenderer({ parallel: false });
  const scene = new THREE.Scene();
  [0, 1].forEach(() => scene.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial())));
  const warm = createWarmup(r, new THREE.PerspectiveCamera(), { now: () => 0 });
  warm.add('a', function* () { for (const [o, m] of drawablesOf(scene)) yield* warm.compile(o, m, lightsOf(scene), null); });
  let frames = 0;
  while (!warm.done('a') && frames < 50) { warm.tick(() => 'a', 1000); frames += 1; }
  assert.ok(frames >= 5, `spread (${frames} frames)`);
});

test('both shaders of a two-sided see-through material are waited for and taken into use', () => {
  const r = fakeRenderer();
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide })));
  const warm = createWarmup(r, new THREE.PerspectiveCamera(), { now: () => 0 });
  warm.add('a', function* () { for (const [o, m] of drawablesOf(scene)) yield* warm.compile(o, m, lightsOf(scene), null); });
  warm.tick(() => 'a', 1000);
  assert.equal(r.programs.length, 2);
  r.programs[0].ready = true;
  warm.tick(() => 'a', 1000);
  assert.equal(r.programs[0].used, 0, 'not before both are ready');
  r.programs[1].ready = true;
  warm.tick(() => 'a', 1000);
  assert.deepEqual(r.programs.map((p) => p.used), [1, 1]);
});

test('a texture goes to the graphics card one a frame, and drawables are listed once per shader', () => {
  const r = fakeRenderer();
  const tex = [0, 1, 2].map(() => { const t = new THREE.Texture(); t.image = { width: 4, height: 4 }; return t; });
  const scene = new THREE.Scene();
  const shared = new THREE.MeshBasicMaterial({ map: tex[0], alphaMap: tex[1] });
  scene.add(new THREE.Mesh(new THREE.BoxGeometry(), shared), new THREE.Mesh(new THREE.BoxGeometry(), shared));
  scene.add(new THREE.Sprite(new THREE.SpriteMaterial({ map: tex[2] })));
  const pairs = drawablesOf(scene);
  assert.equal(pairs.length, 2, 'the shared material once');
  assert.equal(texturesOf(pairs).length, 3);
  const warm = createWarmup(r, new THREE.PerspectiveCamera(), { now: () => 0 });
  warm.add('t', function* () { for (const t of texturesOf(pairs)) yield* warm.upload(t); });
  warm.tick(() => 't', 1000);
  assert.equal(r.calls.init, 1);
  warm.tick(() => 't', 1000);
  warm.tick(() => 't', 1000);
  assert.equal(r.calls.init, 3);
  assert.equal(FRAME.constructor, Symbol);
});

test('a cube texture (six faces: the sky the car reflects) goes up ahead too, once its faces are drawn', () => {
  const r = fakeRenderer();
  const cube = new THREE.CubeTexture(Array.from({ length: 6 }, () => ({ width: 64, height: 64 })));
  const blank = new THREE.CubeTexture(Array.from({ length: 6 }, () => ({ width: 0, height: 0 })));
  const warm = createWarmup(r, new THREE.PerspectiveCamera(), { now: () => 0 });
  warm.add('c', function* () { yield* warm.upload(blank); yield* warm.upload(cube); });
  for (let i = 0; i < 3; i += 1) warm.tick(() => 'c', 1000);
  assert.equal(r.calls.init, 1, 'the drawn cube, not the blank one');
});

test('the trips get every place and the hall ready ahead, and the way in waits for its place instead of freezing', () => {
  const src = readFileSync(new URL('../src/memory-trips.js', import.meta.url), 'utf8');
  assert.match(src, /prep\.tick\(nextJob,/);
  assert.match(src, /yield\* place\.steps\(\)/);
  assert.match(src, /prep\.add\('hall'/);
  assert.match(src, /function holdForPlace\(\)/);
  assert.match(src, /for \(const target of \[rt, null\]\)/);
  assert.doesNotMatch(src, /compileAsync\(/, 'no burst of shaders all at once');
  assert.doesNotMatch(src, /renderer\.compile\(w\.scene/);
});
