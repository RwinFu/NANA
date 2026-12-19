import test from 'node:test';
import assert from 'node:assert/strict';
import { LAYOUT } from '../src/world.js';
import { createPuzzle, deskLocation } from '../src/bedroom-pc.js';
import { isSolid } from '../src/controls.js';

test('Fatemeh and Mahshid have separate rooms opposite each other with matching doorway alignment', () => {
  const [mahshid, fatemeh] = LAYOUT.privateRooms;
  assert.equal(mahshid.id, 'mahshid');
  assert.equal(fatemeh.id, 'fatemeh');
  assert.ok(mahshid.side < 0 && fatemeh.side > 0);
  assert.equal(mahshid.door.z0, fatemeh.door.z0);
  assert.equal(mahshid.door.z1, fatemeh.door.z1);
  assert.notEqual(mahshid.name, fatemeh.name);
});

test('both private rooms are enterable through the hall and block their outside walls', () => {
  for (const room of LAYOUT.privateRooms) {
    const z = (room.door.z0 + room.door.z1) / 2;
    assert.equal(isSolid(room.side * 3.9, 1, z), false, room.id + ' doorway should be open');
    assert.equal(isSolid(room.innerX + room.side * 0.7, 1, z), false, room.id + ' interior should be walkable');
    assert.equal(isSolid(room.outerX - room.side * 0.1, 1, z), true, room.id + ' outer wall should block');
    assert.equal(isSolid(room.innerX + room.side * 0.7, 1, room.z0 - 0.1), true, room.id + ' rear wall should block');
  }
});

test('each bedroom has a separate, persistent puzzle and a reachable desk', () => {
  const stars = createPuzzle('fatemeh'), clock = createPuzzle('mahshid');
  assert.equal(stars.press(3), false);
  assert.equal(stars.state.stars, 0);
  for (const i of [0, 1, 2, 3, 4]) assert.ok(stars.press(i));
  assert.ok(stars.solved && !clock.solved);
  for (const i of [0, 1, 1, 2, 2, 2]) assert.ok(clock.press(i));
  assert.ok(clock.solved && stars.solved);
  assert.equal(clock.press(0), false);
  for (const room of LAYOUT.privateRooms) {
    const { x, z } = deskLocation(room);
    assert.equal(isSolid(x, 1, z - 2.5), false);
    assert.ok(Math.abs(x) > LAYOUT.hallHalfWidth + 3.35);
  }
});
