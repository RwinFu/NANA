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
  'friends-art.jpg',
  'friends-clay.jpg',
  'friends-cowboy.jpg',
  'friends-eyes.jpg',
  'friends-gilt.jpg',
  'friends-glasses.jpg',
  'friends-pixel.jpg',
  'friends-roses.jpg',
  'friends-shoes.jpg',
  'friends-swing.jpg',
];
const localPhoto = (name) => fileURLToPath(new URL(`../nocturnal-public/memories/${name}`, import.meta.url));

test('the birthday hall uses fourteen distinct shared photos, with Fatemeh and Mahshid portraits in their own bedrooms', () => {
  assert.deepEqual(memories.map((memory) => basename(new URL(memory.image).pathname)), selectedPhotos);
  assert.equal(new Set(memories.map((memory) => memory.image)).size, memories.length);
  assert.deepEqual(soloMemories.map((memory) => basename(new URL(memory.image).pathname)), ['fatemeh-wings.webp', 'mahshid-film.webp']);
  assert.equal(allMemories.length, 16, 'fourteen shared memories and two character portraits are available');
  for (const filename of [...selectedPhotos, 'fatemeh-wings.webp', 'mahshid-film.webp']) {
    assert.ok(existsSync(localPhoto(filename)), `missing nocturnal-public/memories/${filename}`);
  }
  for (const filename of selectedPhotos) {
    const sharedPublicCopy = fileURLToPath(new URL(`../public/memories/${filename}`, import.meta.url));
    assert.equal(existsSync(sharedPublicCopy), false, `${filename} must stay in the isolated birthday edition`);
  }
});
