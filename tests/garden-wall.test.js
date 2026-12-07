import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const { GARDEN_WALL, wallRuns, pierSpots, gardenWallSolid, blockCanvases, BLOCK_TILE } = await import('../src/garden-wall.js');
const { TRACK } = await import('../src/moto-track.js');
const { STREET } = await import('../src/town-night.js');
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('the wall closes the garden\'s south end and its east and west sides', () => {
  const runs = wallRuns();
  assert.ok(runs.some((r) => r.z0 === GARDEN_WALL.south && r.z1 === GARDEN_WALL.south && r.x1 - r.x0 > 40), 'the south end');
  assert.ok(runs.filter((r) => r.x0 === GARDEN_WALL.east && r.x1 === GARDEN_WALL.east).length === 2, 'the east side, in two');
  assert.ok(runs.some((r) => r.x0 === GARDEN_WALL.west && r.x1 === GARDEN_WALL.west), 'the west side');
  // the west side is in line with the lane's own low wall, and stops where that wall starts (z 16, src/town.js)
  assert.equal(GARDEN_WALL.west, STREET.x - (STREET.halfWidth + 0.85));
  assert.equal(GARDEN_WALL.westEnd, 16);
});

test('she cannot walk through it, but can walk through the opening to the track, and along the lane', () => {
  assert.ok(gardenWallSolid(0, 0, GARDEN_WALL.south));
  assert.ok(gardenWallSolid(GARDEN_WALL.east, 0, 10));
  assert.ok(gardenWallSolid(GARDEN_WALL.west, 0, 20));
  // the opening, in line with the gate in the track's fence and at least as wide, the path through it
  const mid = (TRACK.gate.z0 + TRACK.gate.z1) / 2;
  for (let z = TRACK.gate.z0 + 0.3; z < TRACK.gate.z1 - 0.3; z += 0.2) assert.ok(!gardenWallSolid(GARDEN_WALL.east, 0, z), `opening at z ${z}`);
  assert.ok(!gardenWallSolid(GARDEN_WALL.east, 0, mid));
  // the lane runs inside the west side
  for (let z = 16.5; z < 24; z += 0.5) assert.ok(!gardenWallSolid(STREET.x - STREET.halfWidth + 0.3, 0, z));
  // the garden itself, and where they come in, are open
  assert.ok(!gardenWallSolid(0, 0, 19) && !gardenWallSolid(-14, 0, 8) && !gardenWallSolid(20, 0, 15));
  // the camera passes over it
  assert.ok(!gardenWallSolid(0, 2, GARDEN_WALL.south));
});

test('piers along it, and a lamp pier either side of the opening', () => {
  const piers = pierSpots();
  assert.ok(piers.length > 20);
  const gate = piers.filter((p) => p.gate);
  assert.equal(gate.length, 2);
  gate.forEach((p) => assert.equal(p.x, GARDEN_WALL.east));
});

test('the block texture: courses of 20 cm blocks, joints darker than the faces, and it tiles', () => {
  const store = [];
  globalThis.document = { createElement: () => { const c = { width: 0, height: 0, getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData: (img) => { c.data = img.data; } }) }; store.push(c); return c; } };
  const size = 128;
  blockCanvases(size);
  const [colour, height] = store;
  const at = (c, x, y) => c.data[(y * size + x) * 4];
  // the middle of a block's face against the joint under it
  assert.ok(at(colour, size / 8, size / 16) > at(colour, size / 8, 0) + 20, 'a joint is darker');
  assert.ok(at(height, size / 8, size / 16) > at(height, size / 8, 0) + 100, 'and deep');
  // eight courses a tile of BLOCK_TILE metres: 20 cm blocks
  assert.equal(BLOCK_TILE / 8, 0.2);
  delete globalThis.document;
});

test('it is built into the garden and walked against', () => {
  assert.match(read('src/world.js'), /buildGardenWall\(scene, track\);/);
  assert.match(read('src/controls.js'), /if \(gardenWallSolid\(x, y, z, margin\)\) return true;/);
});
