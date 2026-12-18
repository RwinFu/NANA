import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const assetUrl = new URL('../nocturnal-public/models/reference-character.glb', import.meta.url);
const bytes = await readFile(assetUrl);
const arrayBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
const gltf = await new Promise((resolve, reject) => {
  new GLTFLoader().parse(arrayBuffer, '', resolve, reject);
});
const nodes = new Map();
gltf.scene.traverse((node) => { if (node.name) nodes.set(node.name, node); });

const expectedAnimations = ['Idle', 'Walk', 'Run', 'Jump', 'Turn', 'Sit', 'HandGesture', 'Blink', 'Smile', 'Talk'];

test('the nocturnal character GLB parses, has a grounded silhouette, and includes its game animation set', () => {
  assert.equal(gltf.asset.version, '2.0');
  assert.ok(nodes.has('Head'));
  assert.ok(nodes.has('UpperArm_L'));
  assert.ok(nodes.has('ForeArm_L'));
  assert.ok(nodes.has('Hand_L'));
  assert.ok(nodes.has('UpperLeg_L'));
  assert.deepEqual(gltf.animations.map((clip) => clip.name), expectedAnimations);

  gltf.scene.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(gltf.scene);
  assert.ok(bounds.min.y >= -0.01, `feet should rest on the floor, got y=${bounds.min.y}`);
  assert.ok(bounds.max.y > 1.7 && bounds.max.y < 2.1, `head should fit the game character scale, got y=${bounds.max.y}`);
  assert.ok(bounds.getSize(new THREE.Vector3()).x > 0.45, 'the model should have a visible body width');
});

test('the face stays clear of the framing locks and hands remain attached to their sleeves', () => {
  for (const side of ['L', 'R']) {
    assert.equal(nodes.get(`Mahshid_Palm_${side}`)?.parent, nodes.get(`Hand_${side}`));
    assert.equal(nodes.get(`Mahshid_Sleeve_Cuff_${side}`)?.parent, nodes.get(`ForeArm_${side}`));
    assert.equal(nodes.get(`Mahshid_Side_Lock_${side === 'L' ? 1 : -1}`)?.parent, nodes.get('Head'));
    assert.equal(nodes.get(`Mahshid_Caramel_Face_Frame_${side === 'L' ? 1 : -1}`)?.parent, nodes.get('Head'));
    assert.ok(nodes.has(`Eye_${side}`), `${side} eye bone should exist`);
    const sideSign = side === 'L' ? 1 : -1;
    const lock = nodes.get(`Mahshid_Caramel_Face_Frame_${sideSign}`);
    const eye = nodes.get(`Eye_${side}`);
    assert.ok(Math.abs(lock.position.x) - Math.abs(eye.position.x) > 0.08, 'face-framing locks should sit outside the eyes');
  }
  for (const name of ['Mahshid_Finger_L_0', 'Mahshid_Thumb_L', 'Mahshid_Finger_R_3', 'Mahshid_Thumb_R']) {
    assert.equal(nodes.get(name)?.parent?.name, name.includes('_L_') || name.includes('_L') ? 'Hand_L' : 'Hand_R');
  }
});

test('walk and idle clips update the named nodes used by the game', () => {
  const mixer = new THREE.AnimationMixer(gltf.scene);
  const hips = nodes.get('Hips');
  const upperLeg = nodes.get('UpperLeg_L');
  const restHips = hips.position.clone();
  const restLeg = upperLeg.quaternion.clone();

  mixer.clipAction(gltf.animations.find((clip) => clip.name === 'Idle')).play();
  mixer.update(0.5);
  assert.notEqual(hips.position.y, restHips.y, 'idle should animate the character breathing/bobbing');

  mixer.stopAllAction();
  mixer.clipAction(gltf.animations.find((clip) => clip.name === 'Walk')).play();
  mixer.update(0.125);
  assert.ok(upperLeg.quaternion.angleTo(restLeg) > 0.05, 'walk should animate the leg joints');
});

test('the birthday game loads the GLB only for the nocturnal feminine guest and keeps its hand interaction rig', async () => {
  const source = await readFile(new URL('../src/characters.js', import.meta.url), 'utf8');
  const build = await readFile(new URL('../scripts/build-nocturnal.mjs', import.meta.url), 'utf8');
  assert.match(source, /const birthdayMahshid = birthdayTattoo && guest && HIS_LIKE\?\.feminine === true/);
  assert.match(source, /loader\.load\(assetUrl\('models\/reference-character\.glb'\)/);
  assert.match(source, /new THREE\.AnimationMixer\(model\)/);
  assert.match(source, /boyBody\.add\(model\)/);
  assert.match(source, /applyReferenceMahshidHandIK\(holdAmount\)/);
  assert.ok(build.includes("'models/reference-character.glb'"), 'the nocturnal build must fail if the GLB is not copied');
});

test('the reference-inspired jacket, blouse, bag and striped ribbon stay edition-local and within a small draw-call budget', async () => {
  const builder = await readFile(new URL('../tools/nocturnal-media/build-reference-character.mjs', import.meta.url), 'utf8');
  for (const detail of [
    'Mahshid_Leather_Front_Panel_', 'Mahshid_Ruffled_Collar_', 'Mahshid_Black_Sneaker_',
    'Mahshid_Bag_Body', 'Mahshid_Long_Burgundy_Ribbon', 'Mahshid_Ribbon_Stripe_',
    'Mahshid_Caramel_Face_Frame_', 'Mahshid_Center_Hair_Part',
  ]) assert.ok(builder.includes(detail), `the procedural reference model should build ${detail}`);

  const meshes = [];
  gltf.scene.traverse((node) => { if (node.isMesh) meshes.push(node); });
  assert.ok(meshes.length <= 70, `rigid detail should merge without excessive draw calls (${meshes.length})`);
  assert.ok(meshes.some((node) => node.name === 'MahshidMerged_Chest_Mahshid_jacket'));
  assert.ok(meshes.some((node) => node.name === 'MahshidMerged_Chest_Mahshid_blouse'));
  assert.ok(meshes.some((node) => node.name === 'MahshidMerged_Hips_Mahshid_burgundy'));
  const ribbon = nodes.get('Mahshid_Long_Burgundy_Ribbon');
  assert.equal(ribbon.parent, nodes.get('Hips'), 'the ribbon follows the pelvis rather than floating in world space');
  assert.ok(ribbon.position.x > 0.1 && ribbon.position.y < 0, 'the accessory hangs from her left waistband');
});
