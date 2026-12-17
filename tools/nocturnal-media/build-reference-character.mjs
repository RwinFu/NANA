// Build the stylized birthday Mahshid GLB used by the game and its optional character preview.
// The model is an approximation, not a photorealistic likeness. Its relaxed arm rest pose keeps the hands
// attached to the sleeves, and the face-framing locks stay clear of the eyes.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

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
  eyes[side] = bone(`Eye_${side}`, head, [sign * 0.057, 0.026, 0.126]);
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
  skin: new THREE.MeshStandardMaterial({ color: '#e3b39e', roughness: 0.78 }),
  hair: new THREE.MeshStandardMaterial({ color: '#584138', roughness: 0.66 }),
  hairLight: new THREE.MeshStandardMaterial({ color: '#765747', roughness: 0.68 }),
  blonde: new THREE.MeshStandardMaterial({ color: '#b79a70', roughness: 0.7 }),
  jacket: new THREE.MeshStandardMaterial({ color: '#17171b', roughness: 0.72 }),
  jacketTrim: new THREE.MeshStandardMaterial({ color: '#34343a', roughness: 0.68 }),
  shirt: new THREE.MeshStandardMaterial({ color: '#f3f0ea', roughness: 0.86 }),
  denim: new THREE.MeshStandardMaterial({ color: '#86afc2', roughness: 0.82 }),
  denimLight: new THREE.MeshStandardMaterial({ color: '#a4c5d2', roughness: 0.78 }),
  tie: new THREE.MeshStandardMaterial({ color: '#873348', roughness: 0.72 }),
  tieStripe: new THREE.MeshStandardMaterial({ color: '#eee4d7', roughness: 0.8 }),
  bag: new THREE.MeshStandardMaterial({ color: '#8b3046', roughness: 0.66 }),
  gold: new THREE.MeshStandardMaterial({ color: '#c3a66a', metalness: 0.62, roughness: 0.45 }),
  eyeWhite: new THREE.MeshStandardMaterial({ color: '#fff9f1', roughness: 0.55 }),
  iris: new THREE.MeshStandardMaterial({ color: '#574039', roughness: 0.5 }),
  pupil: new THREE.MeshStandardMaterial({ color: '#171316', roughness: 0.38 }),
  lip: new THREE.MeshStandardMaterial({ color: '#a35b66', roughness: 0.68 }),
  sole: new THREE.MeshStandardMaterial({ color: '#e4ddd2', roughness: 0.86 }),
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

// Torso, blouse and open jacket. The blouse and striped tie sit on the front of the jacket shell.
mesh(chest, new THREE.CapsuleGeometry(0.19, 0.36, 8, 20), materials.jacket, 'Mahshid_Black_Jacket', [0, -0.13, 0]);
mesh(chest, new RoundedBoxGeometry(0.105, 0.43, 0.028, 4, 0.015), materials.shirt, 'Mahshid_White_Blouse_Placket', [0, -0.14, 0.173]);
mesh(chest, new RoundedBoxGeometry(0.035, 0.40, 0.018, 3, 0.008), materials.tie, 'Mahshid_Burgundy_Tie', [0.014, -0.20, 0.195]);
for (let stripe = 0; stripe < 4; stripe += 1) {
  const y = -0.055 - stripe * 0.092;
  const bar = mesh(chest, new THREE.BoxGeometry(0.034, 0.012, 0.006), materials.tieStripe, `Mahshid_Tie_Stripe_${stripe + 1}`, [0.014, y, 0.207]);
  bar.rotation.z = -0.42;
}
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
    mesh(chest, new THREE.SphereGeometry(0.009, 10, 8), materials.gold, `Mahshid_Jacket_Button_${sign}_${button}`, [sign * 0.145, -0.17 - button * 0.09, 0.185]);
  }
}
mesh(hips, new THREE.TorusGeometry(0.20, 0.012, 8, 40), materials.jacketTrim, 'Mahshid_Jacket_Hem', [0, 0.02, 0], [Math.PI / 2, 0, 0]);

// Face and hair. The long side locks sit beyond the eye line; the slim caramel strands frame rather than cover it.
mesh(head, new THREE.SphereGeometry(1, 36, 26), materials.skin, 'Mahshid_Face', [0, 0.085, 0.014], [0, 0, 0], [0.15, 0.19, 0.126]);
mesh(head, new THREE.SphereGeometry(1, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.60), materials.hair, 'Mahshid_Hair_Cap', [0, 0.195, -0.005], [0, 0, 0], [0.174, 0.224, 0.161]);
mesh(head, new THREE.SphereGeometry(1, 28, 20), materials.hair, 'Mahshid_Long_Back_Hair', [0, -0.19, -0.068], [0, 0, 0], [0.183, 0.32, 0.128]);
for (const sign of [-1, 1]) {
  mesh(head, new THREE.CapsuleGeometry(0.027, 0.35, 7, 14), materials.hair, `Mahshid_Side_Lock_${sign}`, [sign * 0.168, -0.11, 0.035]);
  mesh(head, new THREE.CapsuleGeometry(0.015, 0.33, 7, 12), materials.blonde, `Mahshid_Caramel_Face_Frame_${sign}`, [sign * 0.176, -0.105, 0.118]);
  mesh(head, new THREE.CapsuleGeometry(0.008, 0.25, 6, 10), materials.hairLight, `Mahshid_Hair_Glint_${sign}`, [sign * 0.132, -0.16, -0.18]);
  // Eyes are inset under the cap but stay completely inside the face-framing strands.
  mesh(eyes[sign > 0 ? 'L' : 'R'], new THREE.SphereGeometry(1, 20, 14), materials.eyeWhite, `Mahshid_Eye_White_${sign}`, [0, 0, 0], [0, 0, 0], [0.034, 0.021, 0.012]);
  mesh(eyes[sign > 0 ? 'L' : 'R'], new THREE.SphereGeometry(1, 16, 12), materials.iris, `Mahshid_Iris_${sign}`, [sign * 0.002, 0, 0.010], [0, 0, 0], [0.016, 0.017, 0.006]);
  mesh(eyes[sign > 0 ? 'L' : 'R'], new THREE.SphereGeometry(1, 14, 10), materials.pupil, `Mahshid_Pupil_${sign}`, [sign * 0.002, 0, 0.015], [0, 0, 0], [0.008, 0.011, 0.004]);
  mesh(head, new THREE.CapsuleGeometry(0.004, 0.045, 3, 8), materials.hairLight, `Mahshid_Eyebrow_${sign}`, [sign * 0.057, 0.119, 0.128], [0, 0, sign * 0.12]);
  mesh(head, new THREE.SphereGeometry(0.026, 14, 10), materials.skin, `Mahshid_Ear_${sign}`, [sign * 0.146, 0.058, 0.002], [0, 0, 0], [0.36, 0.72, 0.50]);
}
mesh(head, new THREE.SphereGeometry(1, 16, 12), materials.skin, 'Mahshid_Nose', [0, 0.035, 0.139], [0, 0, 0], [0.016, 0.028, 0.018]);
tube(head, [[-0.027, -0.018, 0.127], [-0.014, -0.025, 0.139], [0, -0.023, 0.142], [0.014, -0.025, 0.139], [0.027, -0.018, 0.127]], 0.0038, materials.lip, 'Mahshid_Smile');

// Shoulder bag: the strap hugs the jacket; the bag and its pale tabs sit against the hip, not in mid-air.
tube(chest, [[-0.15, 0.12, 0.06], [-0.12, -0.02, 0.165], [-0.03, -0.20, 0.18], [0.14, -0.34, 0.12]], 0.012, materials.bag, 'Mahshid_Bag_Strap');
mesh(hips, new RoundedBoxGeometry(0.18, 0.22, 0.075, 4, 0.025), materials.bag, 'Mahshid_Crossbody_Bag', [0.245, 0.12, 0.08]);
mesh(hips, new RoundedBoxGeometry(0.15, 0.025, 0.012, 3, 0.006), materials.gold, 'Mahshid_Bag_Buckle', [0.245, 0.19, 0.122]);
for (const x of [0.20, 0.29]) {
  mesh(hips, new RoundedBoxGeometry(0.022, 0.12, 0.008, 3, 0.004), materials.tieStripe, `Mahshid_Bag_Stitch_${x}`, [x, 0.10, 0.12]);
}

// Jeans are slightly relaxed, with tapered legs under the fitted black jacket.
for (const [side, sign] of [['L', 1], ['R', -1]]) {
  mesh(hips, new RoundedBoxGeometry(0.38, 0.07, 0.24, 4, 0.025), materials.denim, 'Mahshid_Jeans_Waist', [0, -0.055, 0]);
  mesh(legs[side].upper, new THREE.CapsuleGeometry(0.104, 0.19, 7, 16), materials.denim, `Mahshid_Jeans_Upper_${side}`, [0, -0.17, 0]);
  mesh(legs[side].lower, new THREE.CapsuleGeometry(0.095, 0.19, 7, 16), materials.denim, `Mahshid_Jeans_Lower_${side}`, [0, -0.17, 0]);
  mesh(legs[side].lower, new THREE.CylinderGeometry(0.098, 0.098, 0.028, 18), materials.denimLight, `Mahshid_Jeans_Cuff_${side}`, [0, -0.30, 0]);
  mesh(legs[side].foot, new RoundedBoxGeometry(0.18, 0.08, 0.27, 4, 0.025), materials.jacket, `Mahshid_Sneaker_${side}`, [0, -0.02, 0.075]);
  mesh(legs[side].foot, new RoundedBoxGeometry(0.185, 0.024, 0.28, 3, 0.008), materials.sole, `Mahshid_Sneaker_Sole_${side}`, [0, -0.069, 0.08]);
  mesh(legs[side].foot, new RoundedBoxGeometry(0.11, 0.012, 0.025, 3, 0.004), materials.tieStripe, `Mahshid_Sneaker_Lace_${side}`, [0, 0.025, 0.14]);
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
