import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { edition } from '../src/nocturnal-content.js';
import { addHerFace } from '../src/likeness.js';

test('the birthday natural face can build its single outer lash without non-finite geometry', () => {
  const head = new THREE.Group();
  const skin = new THREE.MeshPhysicalMaterial({ color: '#a87564' });
  const blinks = addHerFace(head, edition.likeness.him, 0.23, skin);
  assert.equal(edition.likeness.him.natural, true);
  assert.equal(blinks.length, 2);

  let meshCount = 0;
  head.traverse((node) => {
    if (!node.isMesh) return;
    meshCount += 1;
    const positions = node.geometry?.attributes?.position;
    if (!positions) return;
    for (let i = 0; i < positions.count; i += 1) {
      assert.ok(Number.isFinite(positions.getX(i)), `${node.name || 'face mesh'} vertex ${i} x should be finite`);
      assert.ok(Number.isFinite(positions.getY(i)), `${node.name || 'face mesh'} vertex ${i} y should be finite`);
      assert.ok(Number.isFinite(positions.getZ(i)), `${node.name || 'face mesh'} vertex ${i} z should be finite`);
    }
  });
  assert.ok(meshCount > 20, 'the natural eyes, face, lips and lashes should all be built');
});
