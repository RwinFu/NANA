import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { createZoneCull, portalPlanes, seenThroughDoor, sphereTouches, sphereWithin, zoneOf } from '../src/zone-cull.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

// A hall like the castle's: x -4..4, z 0..-40, 10 m high, with a 3 m wide, 6 m high doorway in its front wall at z = 0.
const hall = new THREE.Box3(new THREE.Vector3(-4, -1, -40), new THREE.Vector3(4, 10, 0));
const door = { x0: -1.5, x1: 1.5, y0: 0, y1: 6, z: 0 };
const sphere = (x, y, z, r = 0.5) => new THREE.Sphere(new THREE.Vector3(x, y, z), r);

function seen(eye, s) {
  return seenThroughDoor(s, eye, door, portalPlanes(eye, door));
}

test('zone: inside the hall, out in the garden, and nothing decided in the doorway itself', () => {
  assert.equal(zoneOf(new THREE.Vector3(0, 1.6, -10), [hall], door), 'in');
  assert.equal(zoneOf(new THREE.Vector3(0, 1.6, 12), [hall], door), 'out');
  assert.equal(zoneOf(new THREE.Vector3(0, 1.6, 0.3), [hall], door), null);
  assert.equal(zoneOf(new THREE.Vector3(0, 1.6, -0.3), [hall], door), null);
  // just outside a side wall (in the wall's thickness): undecided, so nothing is hidden
  assert.equal(zoneOf(new THREE.Vector3(4.1, 1.6, -10), [hall], door), null);
});

test('the view through the doorway: straight ahead is seen, round the corner is not', () => {
  const eye = new THREE.Vector3(0, 1.6, -10); // in the hall, looking out
  assert.equal(seen(eye, sphere(0, 1, 10)), true); // straight out through the door
  assert.equal(seen(eye, sphere(0, 1, 40)), true);
  assert.equal(seen(eye, sphere(15, 1, 5)), false); // off to the side, behind the front wall
  assert.equal(seen(eye, sphere(-20, 1, -30)), false); // behind the hall's own side wall
  assert.equal(seen(eye, sphere(0, 30, 3)), false); // above the door, behind the facade
  assert.equal(seen(eye, sphere(0, 1, -50)), false); // on the eye's own side of the doorway
  // a big thing whose edge reaches into the view is drawn (the test is conservative)
  assert.equal(seen(eye, sphere(6, 1, 10, 5)), true);
});

test('from close to the doorway the view opens wide', () => {
  const near = new THREE.Vector3(0, 1.6, -1);
  const far = new THREE.Vector3(0, 1.6, -30);
  const s = sphere(12, 1, 10);
  assert.equal(seen(near, s), true);
  assert.equal(seen(far, s), false);
});

test('sphere tests against the room boxes', () => {
  assert.equal(sphereWithin(sphere(0, 2, -10), [hall]), true);
  assert.equal(sphereWithin(sphere(3.8, 2, -10), [hall]), false); // pokes through the wall
  assert.equal(sphereTouches(sphere(4.3, 2, -10), [hall]), true);
  assert.equal(sphereTouches(sphere(6, 2, -10), [hall]), false);
  assert.equal(sphereTouches(sphere(6, 2, -10), [hall], 2), true);
});

function scene() {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshBasicMaterial();
  const mk = (name, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.name = name; m.position.set(x, y, z); return m; };
  const root = new THREE.Group();
  const lamp = mk('lamp', 0, 2, -20); // inside the hall
  const shop = mk('shop', -20, 1, -30); // out beside the hall, behind its wall
  const gate = mk('gate', 0, 1, 15); // straight out of the door
  const jamb = mk('jamb', 1.5, 1, 0); // in the doorway itself
  const wall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 10, 40), mat); // a wall: big, never touched
  wall.position.set(4, 5, -20);
  const sky = mk('sky', 0, 1, 15);
  sky.frustumCulled = false;
  root.add(lamp, shop, gate, jamb, wall, sky);
  return { root, lamp, shop, gate, jamb, wall, sky };
}

test('inside: the shop behind the wall is not drawn, the gate through the door is; the hall is untouched', () => {
  const s = scene();
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 1.6, -10);
  const cull = createZoneCull({ camera, roots: [s.root], interior: [hall], doors: [door] });
  cull.update();
  assert.equal(cull.zone, 'in');
  assert.equal(s.shop.layers.mask, 0);
  assert.equal(s.gate.layers.mask, 1);
  for (const o of [s.lamp, s.jamb, s.wall, s.sky]) assert.equal(o.layers.mask, 1, o.name);
  assert.equal(cull.hidden, 1);
  // a camera only draws what its own layers share, so a hidden thing is also out of the click raycasts
  assert.equal(s.shop.layers.test(camera.layers), false);
});

test('outside: the hall\'s inside is drawn only through the door; walking in gives everything back', () => {
  const s = scene();
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(14, 1.6, 6); // in the garden, off to the side of the door
  const cull = createZoneCull({ camera, roots: [s.root], interior: [hall], doors: [door] });
  cull.update();
  assert.equal(cull.zone, 'out');
  assert.equal(s.lamp.layers.mask, 0);
  camera.position.set(0, 1.6, 12); // straight in front of the door: the lamp is in view down the hall
  cull.update();
  assert.equal(s.lamp.layers.mask, 1);
  camera.position.set(0, 1.6, 0.2); // in the doorway: nothing culled at all
  cull.update();
  assert.equal(cull.zone, null);
  for (const o of [s.lamp, s.shop, s.gate]) assert.equal(o.layers.mask, 1, o.name);
});

test('switching it off gives every object its own layers back', () => {
  const s = scene();
  s.shop.layers.set(3);
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 1.6, -10);
  const cull = createZoneCull({ camera, roots: [s.root], interior: [hall], doors: [door] });
  cull.update();
  assert.equal(s.shop.layers.mask, 0);
  cull.enabled = false;
  assert.equal(s.shop.layers.mask, 1 << 3);
  cull.update();
  assert.equal(s.shop.layers.mask, 1 << 3);
});

test('a second opening (the slot above the front wall) also lets things be seen', () => {
  const s = scene();
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 9, -12);
  const tower = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
  tower.position.set(0, 10.5, 8);
  s.root.add(tower);
  const slot = { x0: -4, x1: 4, y0: 8, y1: 10, z: 0 };
  const one = createZoneCull({ camera, roots: [s.root], interior: [hall], doors: [door] });
  one.update();
  assert.equal(tower.layers.mask, 0);
  one.enabled = false;
  const two = createZoneCull({ camera, roots: [s.root], interior: [hall], doors: [door, slot] });
  two.update();
  assert.equal(tower.layers.mask, 1);
});

test('the game culls the castle before it draws it, and only the castle as built (not the couple or the cats)', () => {
  const main = read('src/main.js');
  const built = main.indexOf('world = buildWorld(scene, camera);');
  const made = main.indexOf('zoneCull = createZoneCull(');
  assert.ok(built > 0 && made > built, 'the cull is made right after the world is built');
  assert.ok(made < main.indexOf('scene.add(hero.root)'), 'before the couple join the scene');
  assert.match(main, /if \(!trips\?\.scene\) zoneCull\?\.update\(\);\n/);
  assert.ok(main.indexOf('zoneCull?.update();') < main.indexOf('else renderer.render(scene, camera);'));
});


test('side-door portals show the annex through its opening from both the hall and the room', () => {
  const westDoor = { axis: 'x', x: -4, y0: 0, y1: 5, z0: -11, z1: -8 };
  const eyeInHall = new THREE.Vector3(0, 1.6, -9.5);
  const roomObject = sphere(-8, 1, -9.5);
  assert.equal(zoneOf(eyeInHall, [hall], [door, westDoor]), 'in');
  assert.equal(seenThroughDoor(roomObject, eyeInHall, westDoor, portalPlanes(eyeInHall, westDoor)), true);
  assert.equal(zoneOf(new THREE.Vector3(-4.1, 1.6, -9.5), [hall], [door, westDoor]), null);
  const eyeInRoom = new THREE.Vector3(-8, 1.6, -9.5);
  const hallObject = sphere(0, 1, -9.5);
  assert.equal(seenThroughDoor(hallObject, eyeInRoom, westDoor, portalPlanes(eyeInRoom, westDoor)), true);
});
