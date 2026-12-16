import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { memories, soloMemories, allMemories } from '../src/nocturnal-content.js';

const selectedPhotos = [
  'friends-sunflowers.jpg',
  'friends-mirror.jpg',
  'friends-plaid-selfie.jpg',
  'friends-white-sweater.jpg',
];
const localPhoto = (name) => fileURLToPath(new URL(`../nocturnal-public/memories/${name}`, import.meta.url));

test('the birthday hall uses four distinct shared photos, with Fatemeh and Mahshid portraits in the photo room', () => {
  assert.deepEqual(memories.map((memory) => basename(new URL(memory.image).pathname)), selectedPhotos);
  assert.equal(new Set(memories.map((memory) => memory.image)).size, memories.length);
  assert.deepEqual(soloMemories.map((memory) => basename(new URL(memory.image).pathname)), ['fatemeh.jpg', 'mahshid.jpg']);
  assert.equal(allMemories.length, 6, 'the birthday gallery stays a small, curated set');
  for (const filename of [...selectedPhotos, 'fatemeh.jpg', 'mahshid.jpg']) {
    assert.ok(existsSync(localPhoto(filename)), `missing nocturnal-public/memories/${filename}`);
  }
  for (const filename of selectedPhotos) {
    const sharedPublicCopy = fileURLToPath(new URL(`../public/memories/${filename}`, import.meta.url));
    assert.equal(existsSync(sharedPublicCopy), false, `${filename} must stay in the isolated birthday edition`);
  }
});
