// Build the stylized birthday Mahshid GLB used by the game and its optional character preview.
// The model is an approximation, not a photorealistic likeness. Its relaxed arm rest pose keeps the hands
// attached to the sleeves, and the face-framing locks stay clear of the eyes.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { edition } from '../../src/nocturnal-content.js';
import { GUEST_LOOK } from '../../src/nocturnal-guest.js';

const mahshidLikeness = edition.likeness.him;
const mahshidLook = GUEST_LOOK.him;

class FileReaderShim {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((result) => {
      this.result = result;
      this.onloadend?.({ target: this });
    });
  }
  readAsDataURL(blob) {
    blob.arrayBuffer().then((result) => {
      this.result = `data:${blob.type};base64,${Buffer.from(result).toString('base64')}`;
      this.onloadend?.({ target: this });
    });
  }
}
globalThis.FileReader = FileReaderShim;

const model = new THREE.Group();
model.name = 'Mahshid_Reference_GLTF';
const bones = new Map();

function bone(name, parent, position, rotation = [0, 0, 0]) {
  const node = new THREE.Bone();
  node.name = name;
  node.position.set(...position);
  node.rotation.set(...rotation);
  parent.add(node);
  bones.set(name, node);
  return node;
}

const root = bone('Root', model, [0, 0, 0]);
const hips = bone('Hips', root, [0, 0.915, 0]);
const spine = bone('Spine', hips, [0, 0.08, 0]);
const chest = bone('Chest', spine, [0, 0.30, 0]);
const neck = bone('Neck', chest, [0, 0.16, 0]);
const head = bone('Head', neck, [0, 0.14, 0]);
const eyes = {};
const arms = {};
const legs = {};

for (const [side, sign] of [['L', 1], ['R', -1]]) {
  eyes[side] = bone(`Eye_${side}`, head, [sign * 0.059, 0.045, 0.124]);
  const shoulder = bone(`Shoulder_${side}`, chest, [sign * 0.14, 0.055, 0]);
  const upper = bone(`UpperArm_${side}`, shoulder, [sign * 0.055, 0, 0], [0, 0, -sign * 1.28]);
  const forearm = bone(`ForeArm_${side}`, upper, [sign * 0.235, 0, 0], [0, 0, -sign * 0.36]);
  const hand = bone(`Hand_${side}`, forearm, [sign * 0.205, -0.004, 0], [0, 0, -sign * 0.025]);
  arms[side] = { shoulder, upper, forearm, hand, sign };

  const upperLeg = bone(`UpperLeg_${side}`, hips, [sign * 0.105, -0.10, 0]);
  const lowerLeg = bone(`LowerLeg_${side}`, upperLeg, [0, -0.37, 0]);
  const foot = bone(`Foot_${side}`, lowerLeg, [0, -0.36, 0.025]);
  legs[side] = { upper: upperLeg, lower: lowerLeg, foot };
}

const materials = {
  skin: new THREE.MeshStandardMaterial({ color: mahshidLook.skin, roughness: 0.76 }),
  hair: new THREE.MeshPhysicalMaterial({ color: mahshidLikeness.hairRoot, roughness: 0.48, clearcoat: 0.14, clearcoatRoughness: 0.48 }),
  hairMid: new THREE.MeshPhysicalMaterial({ color: mahshidLikeness.hairMid, roughness: 0.5, clearcoat: 0.12, clearcoatRoughness: 0.5 }),
  hairEnds: new THREE.MeshPhysicalMaterial({ color: mahshidLikeness.hairEnds, roughness: 0.54, clearcoat: 0.1, clearcoatRoughness: 0.52 }),
  hairHighlight: new THREE.MeshStandardMaterial({ color: mahshidLikeness.highlight, roughness: 0.58 }),
  hairPart: new THREE.MeshStandardMaterial({ color: '#100d10', roughness: 0.66 }),
  jacket: new THREE.MeshPhysicalMaterial({ color: mahshidLook.suit, roughness: 0.34, clearcoat: 0.84, clearcoatRoughness: 0.2 }),
  jacketTrim: new THREE.MeshPhysicalMaterial({ color: mahshidLook.suitLight, roughness: 0.36, clearcoat: 0.78, clearcoatRoughness: 0.22 }),
  shirt: new THREE.MeshStandardMaterial({ color: mahshidLook.shirt, roughness: 0.62 }),
  trousers: new THREE.MeshPhysicalMaterial({ color: mahshidLook.suit, roughness: 0.38, clearcoat: 0.72, clearcoatRoughness: 0.24 }),
  tie: new THREE.MeshStandardMaterial({ color: mahshidLook.tie, roughness: 0.5 }),
  hardware: new THREE.MeshStandardMaterial({ color: '#514c53', metalness: 0.48, roughness: 0.52 }),
  shoe: new THREE.MeshPhysicalMaterial({ color: mahshidLook.shoe, roughness: 0.38, clearcoat: 0.58, clearcoatRoughness: 0.24 }),
  eyeWhite: new THREE.MeshStandardMaterial({ color: '#f0e7e1', roughness: 0.42 }),
  iris: new THREE.MeshPhysicalMaterial({ color: mahshidLikeness.iris, roughness: 0.3, clearcoat: 0.3, clearcoatRoughness: 0.24 }),
  pupil: new THREE.MeshStandardMaterial({ color: '#100b0a', roughness: 0.3 }),
  brow: new THREE.MeshStandardMaterial({ color: mahshidLikeness.brow, roughness: 0.82 }),
  eyeliner: new THREE.MeshStandardMaterial({ color: mahshidLikeness.eyeliner, roughness: 0.72 }),
  nostril: new THREE.MeshStandardMaterial({ color: '#754d44', roughness: 0.86 }),
  lip: new THREE.MeshStandardMaterial({ color: mahshidLikeness.lip, roughness: 0.56 }),
  lipLine: new THREE.MeshStandardMaterial({ color: '#81474b', roughness: 0.7 }),
  sole: new THREE.MeshStandardMaterial({ color: '#0d0c11', roughness: 0.72 }),
};

function mesh(parent, geometry, material, name, position = [0, 0, 0], rotation = [0, 0, 0], scale = [1, 1, 1]) {
  const object = new THREE.Mesh(geometry, material);
  object.name = name;
  object.position.set(...position);
  object.rotation.set(...rotation);
  object.scale.set(...scale);
  object.castShadow = true;
  object.receiveShadow = true;
  parent.add(object);
  return object;
}

function capsuleAlongX(radius, cylinderLength, sign = 1) {
  const geometry = new THREE.CapsuleGeometry(radius, cylinderLength, 7, 14);
  geometry.rotateZ(sign > 0 ? -Math.PI / 2 : Math.PI / 2);
  return geometry;
}

function tube(parent, points, radius, material, name) {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)), false, 'centripetal');
  const object = mesh(parent, new THREE.TubeGeometry(curve, 26, radius, 7, false), material, name);
  return object;
}

function taperedTube(parent, points, radius, material, name, segments = 32, radialSegments = 8) {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)), false, 'centripetal');
  const geometry = new THREE.TubeGeometry(curve, segments, radius, radialSegments, false);
  const positions = geometry.attributes.position;
  const ring = radialSegments + 1;
  const center = new THREE.Vector3();
  const vertex = new THREE.Vector3();
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    curve.getPointAt(t, center);
    const taper = 0.12 + 0.88 * Math.pow(1 - t, 0.78);
    for (let j = 0; j <= radialSegments; j += 1) {
      const index = i * ring + j;
      vertex.fromBufferAttribute(positions, index).sub(center).multiplyScalar(taper).add(center);
      positions.setXYZ(index, vertex.x, vertex.y, vertex.z);
    }
  }
  positions.needsUpdate = true;
  geometry.computeVertexNormals();
  return mesh(parent, geometry, material, name);
}

function makeFaceGeometry() {
  const geometry = new THREE.SphereGeometry(1, 48, 32);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i += 1) {
    const y = positions.getY(i);
    const lowerJaw = 1 - THREE.MathUtils.smoothstep(y, -0.82, 0.44);
    const width = 1 - 0.1 * lowerJaw;
    positions.setX(i, positions.getX(i) * width);
    positions.setZ(i, positions.getZ(i) * (1 - 0.035 * lowerJaw));
  }
  positions.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

function faceFrontZ(x, y) {
  const radius = Math.max(0.02, 1 - (x / 0.15) ** 2 - ((y - 0.085) / 0.19) ** 2);
  return 0.014 + 0.126 * Math.sqrt(radius);
}

function makeHairCapGeometry() {
  const width = 0.164;
  const height = 0.214;
  const depth = 0.151;
  const centerY = 0.085;
  const centerZ = 0.014;
  const rings = 28;
  const segments = 72;
  const hairline = (phi) => {
    const front = Math.max(0, Math.sin(phi));
    const back = Math.max(0, -Math.sin(phi));
    const temple = Math.abs(Math.cos(phi));
    return THREE.MathUtils.clamp(Math.PI * (0.49 - 0.13 * front + 0.19 * back) + temple * 0.025, Math.PI * 0.34, Math.PI * 0.8);
  };
  const pointOnCap = (theta, phi) => [
    width * Math.sin(theta) * Math.cos(phi),
    centerY + height * Math.cos(theta),
    centerZ + depth * Math.sin(theta) * Math.sin(phi),
  ];
  const positions = [];
  const indices = [];
  for (let row = 0; row <= rings; row += 1) {
    const v = row / rings;
    for (let col = 0; col <= segments; col += 1) {
      const phi = (col / segments) * Math.PI * 2;
      positions.push(...pointOnCap(v * hairline(phi), phi));
    }
  }
  for (let row = 0; row < rings; row += 1) {
    for (let col = 0; col < segments; col += 1) {
      const a = row * (segments + 1) + col;
      const b = a + 1;
      const c = a + segments + 1;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  // A near-center part runs from the hairline over the crown and toward the back, slightly to her right.
  const partPoints = [];
  const frontPhi = Math.PI / 2 - 0.075;
  const frontEnd = hairline(frontPhi);
  for (let i = 0; i <= 16; i += 1) partPoints.push(pointOnCap(frontEnd * (1 - i / 16), frontPhi));
  const backPhi = Math.PI * 1.5 - 0.075;
  const backEnd = hairline(backPhi);
  for (let i = 1; i <= 16; i += 1) partPoints.push(pointOnCap(backEnd * (i / 16), backPhi));
  return { geometry, partPoints };
}

function makeAlmondEyeGeometry() {
  const geometry = new THREE.SphereGeometry(1, 24, 16);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i += 1) {
    const x = Math.abs(positions.getX(i));
    const taper = 0.34 + 0.66 * Math.sqrt(Math.max(0, 1 - x * x));
    positions.setY(i, positions.getY(i) * taper);
    positions.setZ(i, positions.getZ(i) * 0.88);
  }
  positions.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

function makeLipsGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.044, 0);
  shape.bezierCurveTo(-0.032, 0.009, -0.014, 0.011, 0, 0.004);
  shape.bezierCurveTo(0.015, 0.011, 0.032, 0.009, 0.044, 0);
  shape.bezierCurveTo(0.034, -0.019, 0.014, -0.027, 0, -0.025);
  shape.bezierCurveTo(-0.015, -0.027, -0.034, -0.019, -0.044, 0);
  return new THREE.ShapeGeometry(shape, 16);
}

// The dark shirt and plain tie stay visible beneath a fitted black leather jacket.
mesh(chest, new THREE.CapsuleGeometry(0.19, 0.36, 8, 20), materials.jacket, 'Mahshid_Black_Jacket', [0, -0.13, 0]);
mesh(chest, new RoundedBoxGeometry(0.11, 0.41, 0.03, 4, 0.015), materials.shirt, 'Mahshid_Dark_Shirt', [0, -0.14, 0.177]);
mesh(chest, new RoundedBoxGeometry(0.032, 0.34, 0.02, 3, 0.008), materials.tie, 'Mahshid_Black_Tie', [0.006, -0.19, 0.197]);
mesh(chest, new THREE.BoxGeometry(0.008, 0.31, 0.006), materials.hardware, 'Mahshid_Jacket_Zip', [0.072, -0.19, 0.188]);
for (const sign of [-1, 1]) {
  const lapel = new THREE.Shape();
  lapel.moveTo(sign * 0.035, 0.12);
  lapel.lineTo(sign * 0.15, 0.09);
  lapel.lineTo(sign * 0.185, -0.02);
  lapel.lineTo(sign * 0.08, -0.07);
  lapel.closePath();
  const lapelMesh = mesh(chest, new THREE.ShapeGeometry(lapel), materials.jacketTrim, `Mahshid_Jacket_Lapel_${sign}`);
  lapelMesh.position.z = 0.178;
  for (let button = 0; button < 2; button += 1) {
    mesh(chest, new THREE.SphereGeometry(0.007, 10, 8), materials.hardware, `Mahshid_Jacket_Snap_${sign}_${button}`, [sign * 0.145, -0.17 - button * 0.09, 0.185]);
  }
}
mesh(hips, new THREE.TorusGeometry(0.20, 0.012, 8, 40), materials.jacketTrim, 'Mahshid_Jacket_Hem', [0, 0.02, 0], [Math.PI / 2, 0, 0]);

// Face and hair. The selected portrait has a soft oval face, espresso hair, a near-centre part and one warm
// brown face-framing streak on the viewer's left; keep the lock strands curved to the head instead of rod-like.
mesh(head, makeFaceGeometry(), materials.skin, 'Mahshid_Face', [0, 0.085, 0.014], [0, 0, 0], [0.15, 0.19, 0.126]);
const cap = makeHairCapGeometry();
mesh(head, cap.geometry, materials.hair, 'Mahshid_Hair_Cap');
taperedTube(head, cap.partPoints, 0.0016, materials.hairPart, 'Mahshid_Hair_Part', 36, 6);
mesh(head, new THREE.SphereGeometry(1, 36, 28), materials.hairEnds, 'Mahshid_Long_Back_Hair', [0, -0.17, -0.068], [0, 0, 0], [0.178, 0.30, 0.126]);

for (const sign of [-1, 1]) {
  const lockPoints = [
    [sign * 0.04, 0.17, 0.158], [sign * 0.082, 0.13, 0.121], [sign * 0.108, 0.06, 0.086],
    [sign * 0.122, -0.015, 0.045], [sign * 0.15, -0.12, 0.028], [sign * 0.17, -0.245, 0.008], [sign * 0.18, -0.36, -0.014],
  ];
  taperedTube(head, lockPoints, 0.016, materials.hairMid, `Mahshid_Side_Lock_${sign}`, 38, 8);
  if (sign === -1) {
    const streakPoints = lockPoints.map(([x, y, z]) => [x + sign * 0.012, y, z + 0.006]);
    taperedTube(head, streakPoints, 0.0045, materials.hairHighlight, 'Mahshid_Hair_Streak_Left', 38, 6);
  }

  const eyeSide = sign > 0 ? 'L' : 'R';
  const eye = eyes[eyeSide];
  mesh(eye, makeAlmondEyeGeometry(), materials.eyeWhite, `Mahshid_Eye_White_${sign}`, [0, 0, 0], [0, 0, 0], [0.03, 0.0145, 0.007]);
  mesh(eye, new THREE.SphereGeometry(1, 20, 14), materials.iris, `Mahshid_Iris_${sign}`, [sign * 0.001, 0, 0.0055], [0, 0, 0], [0.012, 0.011, 0.004]);
  mesh(eye, new THREE.SphereGeometry(1, 16, 12), materials.pupil, `Mahshid_Pupil_${sign}`, [sign * 0.001, 0, 0.008], [0, 0, 0], [0.0055, 0.007, 0.002]);
  tube(eye, [[-0.03, 0.001, 0.006], [-0.019, 0.009, 0.008], [0, 0.011, 0.009], [0.019, 0.008, 0.008], [0.03, 0.001, 0.006]], 0.0014, materials.eyeliner, `Mahshid_Upper_Lid_${eyeSide}`);

  const browPoints = [[0.028, 0.076], [0.045, 0.084], [0.071, 0.086], [0.098, 0.077]]
    .map(([x, y]) => [sign * x, y, faceFrontZ(sign * x, y) + 0.003]);
  taperedTube(head, browPoints, 0.0052, materials.brow, `Mahshid_Eyebrow_${sign}`, 20, 6);
  mesh(head, new THREE.SphereGeometry(0.026, 16, 12), materials.skin, `Mahshid_Ear_${sign}`, [sign * 0.146, 0.058, 0.002], [0, 0, 0], [0.36, 0.72, 0.5]);
}

mesh(head, new THREE.SphereGeometry(1, 24, 16), materials.skin, 'Mahshid_Nose_Bridge', [0, 0.032, 0.139], [0, 0, 0], [0.009, 0.022, 0.007]);
mesh(head, new THREE.SphereGeometry(1, 20, 14), materials.skin, 'Mahshid_Nose_Tip', [0, 0.005, 0.142], [0, 0, 0], [0.012, 0.009, 0.008]);
for (const sign of [-1, 1]) {
  mesh(head, new THREE.SphereGeometry(1, 10, 8), materials.nostril, `Mahshid_Nostril_${sign}`, [sign * 0.0075, -0.003, 0.147], [0, 0, 0], [0.003, 0.002, 0.001]);
}

const mouthY = -0.04;
const lipsGeometry = makeLipsGeometry();
const lipPositions = lipsGeometry.attributes.position;
for (let i = 0; i < lipPositions.count; i += 1) {
  const x = lipPositions.getX(i);
  const y = mouthY + lipPositions.getY(i);
  lipPositions.setZ(i, faceFrontZ(x, y) + 0.004);
}
lipPositions.needsUpdate = true;
lipsGeometry.computeVertexNormals();
mesh(head, lipsGeometry, materials.lip, 'Mahshid_Lips', [0, mouthY, 0]);
const mouthLinePoints = [-0.042, -0.021, 0, 0.021, 0.042].map((x, i) => {
  const y = mouthY + (i === 1 || i === 3 ? 0.002 : -0.001);
  return [x, y, faceFrontZ(x, y) + 0.008];
});
tube(head, mouthLinePoints, 0.0009, materials.lipLine, 'Mahshid_Lip_Line');

// The portrait does not show the outfit, so keep the edition's defined black leather jacket and matching trousers.
for (const [side, sign] of [['L', 1], ['R', -1]]) {
  mesh(hips, new RoundedBoxGeometry(0.38, 0.07, 0.24, 4, 0.025), materials.trousers, 'Mahshid_Leather_Trousers_Waist', [0, -0.055, 0]);
  mesh(legs[side].upper, new THREE.CapsuleGeometry(0.104, 0.19, 7, 16), materials.trousers, `Mahshid_Leather_Trousers_Upper_${side}`, [0, -0.17, 0]);
  mesh(legs[side].lower, new THREE.CapsuleGeometry(0.095, 0.19, 7, 16), materials.trousers, `Mahshid_Leather_Trousers_Lower_${side}`, [0, -0.17, 0]);
  mesh(legs[side].lower, new THREE.CylinderGeometry(0.098, 0.098, 0.028, 18), materials.jacketTrim, `Mahshid_Leather_Trousers_Cuff_${side}`, [0, -0.30, 0]);
  mesh(legs[side].foot, new RoundedBoxGeometry(0.18, 0.08, 0.27, 4, 0.025), materials.shoe, `Mahshid_Leather_Shoe_${side}`, [0, -0.02, 0.075]);
  mesh(legs[side].foot, new RoundedBoxGeometry(0.185, 0.024, 0.28, 3, 0.008), materials.sole, `Mahshid_Shoe_Sole_${side}`, [0, -0.069, 0.08]);
  mesh(legs[side].foot, new RoundedBoxGeometry(0.1, 0.008, 0.022, 3, 0.003), materials.jacketTrim, `Mahshid_Shoe_Seam_${side}`, [0, 0.025, 0.14]);
}

// Relaxed sleeves bend gently toward the body; the palm overlaps the cuff and follows the same hand bone.
for (const [side, sign] of [['L', 1], ['R', -1]]) {
  const { upper, forearm, hand } = arms[side];
  mesh(upper, capsuleAlongX(0.068, 0.15, sign), materials.jacket, `Mahshid_Sleeve_Upper_${side}`, [sign * 0.11, 0, 0]);
  mesh(forearm, capsuleAlongX(0.059, 0.115, sign), materials.jacket, `Mahshid_Sleeve_Fore_${side}`, [sign * 0.093, 0, 0]);
  mesh(forearm, new THREE.CylinderGeometry(0.061, 0.061, 0.045, 16), materials.jacketTrim, `Mahshid_Sleeve_Cuff_${side}`, [sign * 0.18, 0, 0], [0, 0, sign * Math.PI / 2]);
  mesh(hand, new THREE.SphereGeometry(1, 20, 14), materials.skin, `Mahshid_Palm_${side}`, [sign * 0.025, -0.003, 0.012], [0, 0, 0], [0.057, 0.031, 0.037]);
  for (let finger = 0; finger < 4; finger += 1) {
    const offset = (finger - 1.5) * 0.016;
    mesh(hand, capsuleAlongX(0.007, 0.046 - Math.abs(finger - 1.5) * 0.006, sign), materials.skin, `Mahshid_Finger_${side}_${finger}`, [sign * 0.082, offset, 0.014]);
  }
  mesh(hand, capsuleAlongX(0.008, 0.036, sign), materials.skin, `Mahshid_Thumb_${side}`, [sign * 0.05, -sign * 0.042, 0.012], [0, 0, -sign * 0.55]);
}

model.updateMatrixWorld(true);

function quaternionTrack(name, times, offsets) {
  const rest = bones.get(name).quaternion.clone();
  const values = [];
  offsets.forEach(([x, y, z]) => {
    const delta = new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'XYZ'));
    const value = rest.clone().multiply(delta);
    values.push(value.x, value.y, value.z, value.w);
  });
  return new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, times, values);
}
function positionTrack(name, times, offsets) {
  const rest = bones.get(name).position;
  return new THREE.VectorKeyframeTrack(`${name}.position`, times, offsets.flatMap(([x, y, z]) => [rest.x + x, rest.y + y, rest.z + z]));
}
function scaleTrack(name, times, values) {
  return new THREE.VectorKeyframeTrack(`${name}.scale`, times, values.flat());
}
function makeClip(name, duration, tracks) { return new THREE.AnimationClip(name, duration, tracks); }

const animations = [
  makeClip('Idle', 2, [
    positionTrack('Hips', [0, 1, 2], [[0, 0, 0], [0, 0.012, 0], [0, 0, 0]]),
    quaternionTrack('Chest', [0, 1, 2], [[-0.01, 0, 0], [0.012, 0, 0], [-0.01, 0, 0]]),
  ]),
  makeClip('Walk', 1, [
    quaternionTrack('UpperLeg_L', [0, 0.5, 1], [[0.36, 0, 0], [-0.36, 0, 0], [0.36, 0, 0]]),
    quaternionTrack('UpperLeg_R', [0, 0.5, 1], [[-0.36, 0, 0], [0.36, 0, 0], [-0.36, 0, 0]]),
    quaternionTrack('LowerLeg_L', [0, 0.5, 1], [[0, 0, 0], [0.44, 0, 0], [0, 0, 0]]),
    quaternionTrack('LowerLeg_R', [0, 0.5, 1], [[0.44, 0, 0], [0, 0, 0], [0.44, 0, 0]]),
    quaternionTrack('UpperArm_L', [0, 0.5, 1], [[0, 0, -0.15], [0, 0, 0.15], [0, 0, -0.15]]),
    quaternionTrack('UpperArm_R', [0, 0.5, 1], [[0, 0, 0.15], [0, 0, -0.15], [0, 0, 0.15]]),
  ]),
  makeClip('Run', 0.72, [
    quaternionTrack('UpperLeg_L', [0, 0.18, 0.36, 0.54, 0.72], [[0.66, 0, 0], [0, 0, 0], [-0.66, 0, 0], [0, 0, 0], [0.66, 0, 0]]),
    quaternionTrack('UpperLeg_R', [0, 0.18, 0.36, 0.54, 0.72], [[-0.66, 0, 0], [0, 0, 0], [0.66, 0, 0], [0, 0, 0], [-0.66, 0, 0]]),
    quaternionTrack('LowerLeg_L', [0, 0.18, 0.36, 0.54, 0.72], [[0, 0, 0], [0.72, 0, 0], [0, 0, 0], [0.72, 0, 0], [0, 0, 0]]),
    quaternionTrack('LowerLeg_R', [0, 0.18, 0.36, 0.54, 0.72], [[0.72, 0, 0], [0, 0, 0], [0.72, 0, 0], [0, 0, 0], [0.72, 0, 0]]),
    quaternionTrack('UpperArm_L', [0, 0.18, 0.36, 0.54, 0.72], [[0, 0, 0.32], [0, 0, 0], [0, 0, -0.32], [0, 0, 0], [0, 0, 0.32]]),
    quaternionTrack('UpperArm_R', [0, 0.18, 0.36, 0.54, 0.72], [[0, 0, -0.32], [0, 0, 0], [0, 0, 0.32], [0, 0, 0], [0, 0, -0.32]]),
  ]),
  makeClip('Jump', 1.1, [
    positionTrack('Hips', [0, 0.22, 0.65, 1.1], [[0, 0, 0], [0, 0.12, 0], [0, 0.12, 0], [0, 0, 0]]),
    quaternionTrack('UpperLeg_L', [0, 0.22, 0.65, 1.1], [[0, 0, 0], [-0.3, 0, 0], [-0.3, 0, 0], [0, 0, 0]]),
    quaternionTrack('UpperLeg_R', [0, 0.22, 0.65, 1.1], [[0, 0, 0], [-0.3, 0, 0], [-0.3, 0, 0], [0, 0, 0]]),
    quaternionTrack('LowerLeg_L', [0, 0.22, 0.65, 1.1], [[0, 0, 0], [0.45, 0, 0], [0.45, 0, 0], [0, 0, 0]]),
    quaternionTrack('LowerLeg_R', [0, 0.22, 0.65, 1.1], [[0, 0, 0], [0.45, 0, 0], [0.45, 0, 0], [0, 0, 0]]),
    quaternionTrack('UpperArm_L', [0, 0.22, 0.65, 1.1], [[0, 0, 0], [0, 0, 1.75], [0, 0, 1.75], [0, 0, 0]]),
    quaternionTrack('UpperArm_R', [0, 0.22, 0.65, 1.1], [[0, 0, 0], [0, 0, -1.75], [0, 0, -1.75], [0, 0, 0]]),
  ]),
  makeClip('Turn', 0.9, [
    quaternionTrack('Root', [0, 0.45, 0.9], [[0, 0, 0], [0, Math.PI / 2, 0], [0, Math.PI, 0]]),
  ]),
  makeClip('Sit', 1, [
    positionTrack('Hips', [0, 0.5, 1], [[0, 0, 0], [0, -0.18, 0], [0, -0.18, 0]]),
    quaternionTrack('UpperLeg_L', [0, 0.5, 1], [[0, 0, 0], [-0.82, 0, 0], [-0.82, 0, 0]]),
    quaternionTrack('UpperLeg_R', [0, 0.5, 1], [[0, 0, 0], [-0.82, 0, 0], [-0.82, 0, 0]]),
    quaternionTrack('LowerLeg_L', [0, 0.5, 1], [[0, 0, 0], [1.2, 0, 0], [1.2, 0, 0]]),
    quaternionTrack('LowerLeg_R', [0, 0.5, 1], [[0, 0, 0], [1.2, 0, 0], [1.2, 0, 0]]),
  ]),
  makeClip('HandGesture', 1.2, [
    quaternionTrack('UpperArm_L', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [0, 0, 1.32], [0, 0, 1.08], [0, 0, 1.32], [0, 0, 0]]),
    quaternionTrack('ForeArm_L', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [0, 0, 0.42], [0, 0, -0.14], [0, 0, 0.42], [0, 0, 0]]),
    quaternionTrack('Hand_L', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [0, 0, 0.22], [0, 0, -0.22], [0, 0, 0.22], [0, 0, 0]]),
  ]),
  makeClip('Blink', 0.42, [
    scaleTrack('Eye_L', [0, 0.18, 0.32, 0.42], [[1, 1, 1], [1, 0.08, 1], [1, 0.08, 1], [1, 1, 1]]),
    scaleTrack('Eye_R', [0, 0.18, 0.32, 0.42], [[1, 1, 1], [1, 0.08, 1], [1, 0.08, 1], [1, 1, 1]]),
  ]),
  makeClip('Smile', 0.8, [
    quaternionTrack('Head', [0, 0.4, 0.8], [[0, 0, 0], [0, 0.04, 0], [0, 0, 0]]),
  ]),
  makeClip('Talk', 0.6, [
    quaternionTrack('Head', [0, 0.15, 0.3, 0.45, 0.6], [[0, 0, 0], [0.04, 0, 0], [0, 0, 0], [0.04, 0, 0], [0, 0, 0]]),
  ]),
];

model.traverse((node) => {
  if (node.isMesh && node.geometry.hasAttribute('uv')) node.geometry.deleteAttribute('uv');
});

const scene = new THREE.Scene();
scene.name = 'BirthdayMahshidScene';
scene.add(model);
const exporter = new GLTFExporter();
const outputPath = resolve(process.cwd(), 'nocturnal-public/models/reference-character.glb');
await mkdir(dirname(outputPath), { recursive: true });
const result = await exporter.parseAsync(scene, { binary: true, animations, onlyVisible: true });
await writeFile(outputPath, Buffer.from(result));
console.log(`Wrote ${outputPath} (${result.byteLength} bytes; ${bones.size} bones; ${animations.length} clips).`);
