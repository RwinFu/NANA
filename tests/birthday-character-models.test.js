import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createMotorbike } from '../src/motorbike.js';
import { createRidePose } from '../src/ride-pose.js';
import { readFile } from 'node:fs/promises';

const modelFiles = [
  ['Fatemeh', new URL('../nocturnal-public/models/fatemeh.glb', import.meta.url)],
  ['Mahshid-Steampunk', new URL('../nocturnal-public/models/mahshid-steampunk.glb', import.meta.url)],
];
const expectedClips = ['Idle', 'Walk', 'Run', 'Wave'];
const requiredBones = [
  'Hips', 'Head', 'Shoulder_R', 'UpperArm_R', 'ForeArm_R', 'Hand_R', 'UpperLeg_R', 'LowerLeg_R', 'Foot_R',
  'Shoulder_L', 'UpperArm_L', 'ForeArm_L', 'Hand_L', 'UpperLeg_L', 'LowerLeg_L', 'Foot_L',
];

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

for (const [name, url] of modelFiles) {
  test(`${name} GLB keeps its textured skinned rig, authored movement clips and grounded scale`, async () => {
    const document = readGlbDocument(await readFile(url));
    const nodeNames = new Set(document.nodes.map(({ name: nodeName }) => nodeName));
    const meshPositionAccessors = document.nodes
      .filter((node) => Number.isInteger(node.mesh))
      .flatMap((node) => document.meshes[node.mesh].primitives.map(({ attributes }) => document.accessors[attributes.POSITION]));

    assert.equal(document.asset.version, '2.0');
    assert.equal(document.skins?.length, 1, 'the model should retain its armature skin');
    assert.deepEqual(document.animations.map(({ name: clipName }) => clipName), expectedClips);
    const wave = document.animations.find(({ name: clipName }) => clipName === 'Wave');
    assert.ok(wave.channels.some(({ target }) => document.nodes[target.node].name === 'Head' && target.path === 'rotation'),
      'the authored wave clip animates the head as well as the arm');
    assert.ok(document.images?.some(({ mimeType }) => mimeType === 'image/jpeg'), 'portrait and fabric atlas should be embedded');
    for (const bone of requiredBones) assert.ok(nodeNames.has(bone), `missing rig bone ${bone}`);
    assert.ok(meshPositionAccessors.length > 10, 'the model should contain its full character mesh set');

    const minY = Math.min(...meshPositionAccessors.map(({ min }) => min[1]));
    const maxY = Math.max(...meshPositionAccessors.map(({ max }) => max[1]));
    const minX = Math.min(...meshPositionAccessors.map(({ min }) => min[0]));
    const maxX = Math.max(...meshPositionAccessors.map(({ max }) => max[0]));
    assert.ok(minY > -0.01 && minY < 0.02, `feet should be grounded, got y=${minY}`);
    assert.ok(maxY > 1.6 && maxY < 1.85, `source height should suit the game, got y=${maxY}`);
    assert.ok(maxX - minX > 1.0, 'the skinned character should have a visible full-body silhouette');
  });
}

test('the wave clip owns its head pose instead of layering the game follower-look over it', async () => {
  const source = await readFile(new URL('../src/characters.js', import.meta.url), 'utf8');
  assert.match(source, /const activeClipName = rig\.clips\.has\(clipName\) \? clipName : 'Idle'/);
  assert.match(source, /rig\.headBone && headMotion && activeClipName !== 'Wave'/);
});

test('the film and holding hands suppress Mahshid’s idle wave so her free hand stays down', async () => {
  const source = await readFile(new URL('../src/characters.js', import.meta.url), 'utf8');
  assert.match(source, /idleTime = cinematic \|\| moving \|\| dancing \|\| sitting \|\| ride \|\| holding \? 0 : idleTime \+ dt;/);
  assert.match(source, /const mahshidWaves = waveAmount > 0\.22 && !moving && !airborne && !dancing && !holding;/);
});

test('both supplied arms reach the clasp from their real bone axes and a shared midpoint', async () => {
  const source = await readFile(new URL('../src/characters.js', import.meta.url), 'utf8');
  assert.match(source, /holdPointWorld\.copy\(handWorld\)\.add\(holdShoulderWorld\)\.multiplyScalar\(0\.5\)/);
  assert.match(source, /holdPointWorld\.y -= HOLD_HAND_DROP/);
  assert.match(source, /function applyBirthdayCharacterHandIK\(rig, side, weight\)/);
  assert.match(source, /mahshidIKPole\.set\(side === 'L' \? 1 : -1, 0, -0\.2\)/);
  assert.match(source, /mahshidIKBendDirection\.copy\(mahshidIKPole\)\.addScaledVector\(mahshidIKDirection, -mahshidIKPole\.dot\(mahshidIKDirection\)\)/);
  assert.match(source, /\.addScaledVector\(mahshidIKBendDirection, height\)/);
  assert.match(source, /mahshidIKUpperAxis\.copy\(forearm\.position\)\.normalize\(\)/);
  assert.match(source, /mahshidIKForeAxis\.copy\(hand\.position\)\.normalize\(\)/);
  assert.match(source, /setFromUnitVectors\(mahshidIKUpperAxis, mahshidIKUpperDirection\)/);
  assert.match(source, /setFromUnitVectors\(mahshidIKForeAxis, mahshidIKForeDirection\)/);
  assert.match(source, /applyBirthdayCharacterHandIK\(birthdayMahshidRig, 'L', weight\)/);
  assert.match(source, /applyBirthdayCharacterHandIK\(birthdayFatemehRig, 'R', weight\)/);
});

test('the nocturnal production build ships both new character models', async () => {
  const build = await readFile(new URL('../scripts/build-nocturnal.mjs', import.meta.url), 'utf8');
  for (const path of ['models/fatemeh.glb', 'models/mahshid-steampunk.glb']) {
    assert.ok(build.includes(`'${path}'`), `build should verify and ship ${path}`);
  }
});


test('both imported character rigs use peg-targeted leg IK while riding, and Fatemeh starts with an empty hand', async () => {
  const source = await readFile(new URL('../src/characters.js', import.meta.url), 'utf8');
  assert.ok(source.includes('function applyBirthdayCharacterLegIK(rig, pegs, weight)'));
  assert.ok(source.includes('ride.bike.pegs.pillion'));
  assert.ok(source.includes('ride.bike.pegs.rider'));
  const pose = await readFile(new URL('../src/ride-pose.js', import.meta.url), 'utf8');
  assert.ok(pose.includes('pegs[i].getWorldPosition(target)'));
  assert.ok(source.includes('clipPose:'));
  assert.ok(source.includes('pose.copy(bone.quaternion)'));
  assert.equal(source.includes('handBouquet.add(rose)'), false);
});

// Use the actual GLB joints without loading textures or needing a WebGL context.
test('Ninja riders stay on their seats and the correct pegs through a leaning turn', async () => {
  const bike = createMotorbike({ style: 'ninja', color: '#42e500' });
  bike.pose({ x: 7, z: -16, heading: 1.45, lean: 0.4, steer: 0.1 });
  const pose = createRidePose();
  const local = bone => bike.group.worldToLocal(bone.getWorldPosition(new THREE.Vector3()));
  for (const [name, url] of modelFiles) {
    const driver = name === 'Mahshid-Steampunk';
    const { nodes, scenes } = readGlbDocument(await readFile(url));
    const root = new THREE.Group();
    const mount = new THREE.Group();
    bike.group.add(mount);
    mount.add(root);
    const objects = nodes.map(node => {
      const o = new THREE.Object3D();
      if (node.translation) o.position.fromArray(node.translation);
      if (node.rotation) o.quaternion.fromArray(node.rotation);
      if (node.scale) o.scale.fromArray(node.scale);
      return o;
    });
    nodes.forEach((node, i) => node.children?.forEach(j => objects[i].add(objects[j])));
    for (const i of scenes[0].nodes) root.add(objects[i]);
    const bones = new Map(nodes.map((n, i) => [n.name, objects[i]]));
    const rig = { root, bones, headBone: bones.get('Head') };
    const seat = driver ? 'rider' : 'pillion';
    pose.seat(rig, bike, driver, 1, 0.8);
    pose.hands(rig, bike, driver, 1);
    pose.legs(rig, bike.pegs[seat], bike, 1);
    const hips = local(bones.get('Hips')).sub(bike.seats[seat]);
    assert.ok(Math.abs(hips.x) < 0.001 && Math.abs(hips.z) < 0.05 && hips.y > 0.1 && hips.y < 0.14);
    for (const [i, side] of ['R', 'L'].entries()) {
      const foot = local(bones.get('Foot_' + side));
      assert.ok(foot.distanceTo(local(bike.pegs[seat][i])) < 0.14, name + ' foot ' + side);
      const hand = local(bones.get('Hand_' + side));
      if (driver) assert.ok(hand.distanceTo(local(bike.grips[i])) < 0.075, 'hand ' + side);
      else assert.ok(hand.z > bike.seats.pillion.z + 0.25);
    }
  }
});
