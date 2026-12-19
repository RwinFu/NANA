import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const assetUrl = new URL('../nocturnal-public/models/luna.glb', import.meta.url);
const bytes = await readFile(assetUrl);

function readGlbDocument(buffer) {
  assert.equal(buffer.readUInt32LE(0), 0x46546c67, 'asset should use the GLB container');
  assert.equal(buffer.readUInt32LE(4), 2, 'asset should be GLB 2.0');
  assert.equal(buffer.readUInt32LE(8), buffer.length, 'header length should match the asset');

  let offset = 12;
  while (offset + 8 <= buffer.length) {
    const length = buffer.readUInt32LE(offset);
    const type = buffer.readUInt32LE(offset + 4);
    offset += 8;
    const chunk = buffer.subarray(offset, offset + length);
    offset += length;
    if (type === 0x4e4f534a) return JSON.parse(chunk.toString('utf8').trim());
  }
  throw new Error('GLB has no JSON document chunk');
}

const document = readGlbDocument(bytes);

test('Luna GLB has the complete textured character and a grounded game-sized silhouette', () => {
  assert.equal(document.asset.version, '2.0');
  const names = new Set(document.nodes.map(({ name }) => name));
  for (const name of [
    'Head', 'Jacket', 'Bag', 'Sleeve0', 'Hand0', 'Thumb0', 'Leg0', 'Shoe0',
    'Sleeve1', 'Hand1', 'Thumb1', 'Leg1', 'Shoe1',
  ]) assert.ok(names.has(name), `missing Luna model part: ${name}`);

  assert.equal(document.skins?.length ?? 0, 0, 'the supplied model is a static-pose GLB');
  assert.equal(document.animations?.length ?? 0, 0, 'the game supplies procedural movement for this model');
  assert.ok(document.images?.some(({ mimeType }) => mimeType === 'image/jpeg'), 'the character texture is embedded');

  const positionBounds = document.nodes
    .filter((node) => Number.isInteger(node.mesh))
    .map((node) => {
      const accessorIndex = document.meshes[node.mesh].primitives[0].attributes.POSITION;
      return document.accessors[accessorIndex];
    });
  const min = [0, 1, 2].map((axis) => Math.min(...positionBounds.map(({ min: bounds }) => bounds[axis])));
  const max = [0, 1, 2].map((axis) => Math.max(...positionBounds.map(({ max: bounds }) => bounds[axis])));
  assert.ok(min[1] >= -0.01 && min[1] < 0.02, `feet should be grounded, got y=${min[1]}`);
  assert.ok(max[1] > 1.6 && max[1] < 1.75, `source height should fit the guest rig, got y=${max[1]}`);
  assert.ok(max[0] - min[0] > 0.65, 'the character should have a visible body width');
});

test('the nocturnal birthday route loads the supplied animated models for both friends', async () => {
  const source = await readFile(new URL('../src/characters.js', import.meta.url), 'utf8');
  const build = await readFile(new URL('../scripts/build-nocturnal.mjs', import.meta.url), 'utf8');
  assert.match(source, /const birthdayCharacterPair = birthdayFatemeh && birthdayMahshid/);
  assert.match(source, /loader\.load\(assetUrl\('models\/fatemeh\.glb'\)/);
  assert.match(source, /loader\.load\(assetUrl\('models\/mahshid-steampunk\.glb'\)/);
  assert.match(source, /function installBirthdayCharacterModel\(/);
  assert.match(source, /function updateBirthdayCharacterAnimations\(/);
  assert.match(source, /function applyBirthdayMahshidHandIK\(weight\)/);
  assert.ok(build.includes("'models/fatemeh.glb'"), 'the production build must include Fatemeh.glb');
  assert.ok(build.includes("'models/mahshid-steampunk.glb'"), 'the production build must include Mahshid-Steampunk.glb');
});
