import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { edition } from '../src/nocturnal-content.js';
import { GUEST_LOOK } from '../src/nocturnal-guest.js';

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

test('the portrait-based face has a natural part, a single left-side streak, clear eyes, and attached hands', () => {
  assert.ok(nodes.has('Mahshid_Hair_Part'));
  assert.ok(nodes.has('Mahshid_Hair_Streak_Left'));
  assert.equal(nodes.has('Mahshid_Hair_Streak_Right'), false, 'the portrait has one visible lighter lock, not matching blonde bars');
  assert.ok(nodes.has('Mahshid_Lips'));
  assert.ok(nodes.has('Mahshid_Lip_Line'));
  assert.ok(nodes.has('Mahshid_Nose_Tip'));

  for (const side of ['L', 'R']) {
    const sign = side === 'L' ? 1 : -1;
    assert.equal(nodes.get(`Mahshid_Palm_${side}`)?.parent, nodes.get(`Hand_${side}`));
    assert.equal(nodes.get(`Mahshid_Sleeve_Cuff_${side}`)?.parent, nodes.get(`ForeArm_${side}`));
    assert.equal(nodes.get(`Mahshid_Side_Lock_${sign}`)?.parent, nodes.get('Head'));
    assert.ok(nodes.has(`Eye_${side}`), `${side} eye bone should exist`);
    assert.ok(nodes.has(`Mahshid_Upper_Lid_${side}`), `${side} upper lid should be modeled`);

    const lock = nodes.get(`Mahshid_Side_Lock_${sign}`);
    const eye = nodes.get(`Eye_${side}`);
    const positions = lock.geometry.attributes.position;
    let closestEyeLine = Infinity;
    for (let i = 0; i < positions.count; i += 1) {
      if (Math.abs(positions.getY(i) - eye.position.y) > 0.025) continue;
      closestEyeLine = Math.min(closestEyeLine, Math.abs(positions.getX(i) - eye.position.x));
    }
    assert.ok(closestEyeLine > 0.025, 'curved face-framing locks should not overlap the eye line');
  }
  for (const name of ['Mahshid_Finger_L_0', 'Mahshid_Thumb_L', 'Mahshid_Finger_R_3', 'Mahshid_Thumb_R']) {
    assert.equal(nodes.get(name)?.parent?.name, name.includes('_L_') || name.includes('_L') ? 'Hand_L' : 'Hand_R');
  }
});

test('the model uses Mahshid\'s portrait palette and the edition\'s black leather outfit, not placeholder denim or a bag', () => {
  const materialColor = (name) => nodes.get(name)?.material?.color?.getHexString();
  assert.equal(edition.likeness.him.natural, true);
  assert.equal(materialColor('Mahshid_Face'), GUEST_LOOK.him.skin.slice(1));
  assert.equal(materialColor('Mahshid_Hair_Cap'), edition.likeness.him.hairRoot.slice(1));
  assert.equal(materialColor('Mahshid_Hair_Streak_Left'), edition.likeness.him.highlight.slice(1));
  assert.equal(materialColor('Mahshid_Black_Jacket'), GUEST_LOOK.him.suit.slice(1));
  assert.equal(materialColor('Mahshid_Leather_Trousers_Upper_L'), GUEST_LOOK.him.suit.slice(1));
  assert.equal(materialColor('Mahshid_Dark_Shirt'), GUEST_LOOK.him.shirt.slice(1));
  assert.equal(materialColor('Mahshid_Black_Tie'), GUEST_LOOK.him.tie.slice(1));
  assert.equal(materialColor('Mahshid_Leather_Shoe_L'), GUEST_LOOK.him.shoe.slice(1));
  assert.equal(nodes.has('Mahshid_Crossbody_Bag'), false);
  assert.equal(nodes.has('Mahshid_Jeans_Upper_L'), false);
  assert.equal(nodes.has('Mahshid_White_Blouse_Placket'), false);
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

test('the birthday game replaces both friends with their supplied animated GLBs', async () => {
  const source = await readFile(new URL('../src/characters.js', import.meta.url), 'utf8');
  const build = await readFile(new URL('../scripts/build-nocturnal.mjs', import.meta.url), 'utf8');
  assert.match(source, /const birthdayFatemeh = birthdayTattoo && guest && HER_LIKE\?\.gothic === true/);
  assert.match(source, /const birthdayMahshid = birthdayTattoo && guest && HIS_LIKE\?\.feminine === true/);
  assert.match(source, /loader\.load\(assetUrl\('models\/fatemeh\.glb'\)/);
  assert.match(source, /loader\.load\(assetUrl\('models\/mahshid-steampunk\.glb'\)/);
  assert.match(source, /parent: body,[\s\S]{0,120}?name: 'Fatemeh_GLTF'/);
  assert.match(source, /parent: boyBody,[\s\S]{0,140}?name: 'Mahshid_Steampunk_GLTF'/);
  assert.match(source, /applyBirthdayMahshidHandIK\(holdAmount\)/);
  assert.match(source, /setBirthdayCharacterClip\(rig, 'Idle'\)/);
  assert.ok(build.includes("'models/fatemeh.glb'"), 'the nocturnal build must copy Fatemeh.glb');
  assert.ok(build.includes("'models/mahshid-steampunk.glb'"), 'the nocturnal build must copy Mahshid-Steampunk.glb');
});
