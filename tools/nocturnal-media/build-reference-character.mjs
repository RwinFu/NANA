// Build the stylized, image-referenced birthday Mahshid GLB used by the game and its character preview.
// It is a carefully rigged game model, not a photogrammetric likeness. The relaxed arms, fitted joints,
// face-framing hair and attached accessories are designed to stay readable during the game's animations.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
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
  const upper = bone(`UpperArm_${side}`, shoulder, [sign * 0.055, 0, 0], [0, 0, -sign * 0.60]);
  const forearm = bone(`ForeArm_${side}`, upper, [sign * 0.235, 0, 0], [0, 0, -sign * 0.18]);
  const hand = bone(`Hand_${side}`, forearm, [sign * 0.205, -0.004, 0], [0, 0, -sign * 0.025]);
  arms[side] = { shoulder, upper, forearm, hand, sign };

  const upperLeg = bone(`UpperLeg_${side}`, hips, [sign * 0.105, -0.10, 0]);
  const lowerLeg = bone(`LowerLeg_${side}`, upperLeg, [0, -0.37, 0]);
  const foot = bone(`Foot_${side}`, lowerLeg, [0, -0.36, 0.025]);
  legs[side] = { upper: upperLeg, lower: lowerLeg, foot };
}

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
  const geometry = new THREE.CapsuleGeometry(radius, cylinderLength, 5, 10);
  geometry.rotateZ(sign > 0 ? -Math.PI / 2 : Math.PI / 2);
  return geometry;
}

function tube(parent, points, radius, material, name) {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)), false, 'centripetal');
  const object = mesh(parent, new THREE.TubeGeometry(curve, 18, radius, 6, false), material, name);
  return object;
}

// Mahshid's target look: a softly stylized, natural-proportioned young woman with long brunette hair,
// caramel face-framing highlights, a cropped black leather jacket over a frilled white blouse, relaxed
// wide-leg jeans, black low-top sneakers, and her burgundy shoulder bag with a striped hanging ribbon.
// Every piece stays under its animated rig bone; the model remains lightweight and self-contained.
const fabric = {
  skin: new THREE.MeshPhysicalMaterial({ color: '#e9bda9', roughness: 0.68, metalness: 0, sheen: 0.22, sheenColor: '#f4c9b5', sheenRoughness: 0.8 }),
  hair: new THREE.MeshPhysicalMaterial({ color: '#29201d', roughness: 0.43, metalness: 0, sheen: 0.38, sheenColor: '#6b5042', sheenRoughness: 0.48 }),
  hairSoft: new THREE.MeshPhysicalMaterial({ color: '#44332c', roughness: 0.48, sheen: 0.3, sheenColor: '#8a6755', sheenRoughness: 0.55 }),
  caramel: new THREE.MeshPhysicalMaterial({ color: '#c7a16e', roughness: 0.48, sheen: 0.24, sheenColor: '#f0d09c', sheenRoughness: 0.55 }),
  jacket: new THREE.MeshPhysicalMaterial({ color: '#171719', roughness: 0.34, metalness: 0.04, clearcoat: 0.42, clearcoatRoughness: 0.28, sheen: 0.18, sheenColor: '#77777c', sheenRoughness: 0.4 }),
  jacketEdge: new THREE.MeshPhysicalMaterial({ color: '#303035', roughness: 0.48, metalness: 0.08, clearcoat: 0.16, clearcoatRoughness: 0.42 }),
  stitch: new THREE.MeshStandardMaterial({ color: '#77777b', roughness: 0.72 }),
  blouse: new THREE.MeshStandardMaterial({ color: '#f5f2ed', roughness: 0.82 }),
  blouseShade: new THREE.MeshStandardMaterial({ color: '#dedbd8', roughness: 0.78 }),
  denim: new THREE.MeshPhysicalMaterial({ color: '#6f9fbd', roughness: 0.86, sheen: 0.14, sheenColor: '#b7d1df', sheenRoughness: 0.8 }),
  denimLight: new THREE.MeshStandardMaterial({ color: '#93b9d0', roughness: 0.84 }),
  denimDark: new THREE.MeshStandardMaterial({ color: '#527f9d', roughness: 0.88 }),
  burgundy: new THREE.MeshPhysicalMaterial({ color: '#852d49', roughness: 0.48, clearcoat: 0.2, clearcoatRoughness: 0.42 }),
  bagEdge: new THREE.MeshStandardMaterial({ color: '#c4a3a1', roughness: 0.5, metalness: 0.12 }),
  stripe: new THREE.MeshStandardMaterial({ color: '#f3e9e2', roughness: 0.72 }),
  silver: new THREE.MeshStandardMaterial({ color: '#bfc2c5', metalness: 0.72, roughness: 0.28 }),
  eyeWhite: new THREE.MeshStandardMaterial({ color: '#fffaf5', roughness: 0.28 }),
  iris: new THREE.MeshPhysicalMaterial({ color: '#4a3429', roughness: 0.32, clearcoat: 0.25 }),
  pupil: new THREE.MeshStandardMaterial({ color: '#171316', roughness: 0.2 }),
  lash: new THREE.MeshStandardMaterial({ color: '#35251f', roughness: 0.58 }),
  lip: new THREE.MeshStandardMaterial({ color: '#b97d76', roughness: 0.62 }),
  blush: new THREE.MeshStandardMaterial({ color: '#d88d87', roughness: 0.82 }),
  sole: new THREE.MeshStandardMaterial({ color: '#eeeae3', roughness: 0.78 }),
  rubber: new THREE.MeshStandardMaterial({ color: '#29272a', roughness: 0.78 }),
};
Object.entries(fabric).forEach(([name, material]) => { material.name = `Mahshid_${name}`; });

function softBox(parent, name, size, material, position, radius = 0.025, rotation = [0, 0, 0]) {
  return mesh(parent, new RoundedBoxGeometry(...size, 2, radius), material, name, position, rotation);
}
function seam(parent, points, radius, material, name) {
  return tube(parent, points, radius, material, name);
}

// Blouse foundation beneath the jacket panels. A softly rounded shirt front stays visible down the middle.
mesh(chest, new THREE.CapsuleGeometry(0.205, 0.37, 10, 24), fabric.blouse, 'Mahshid_White_Blouse', [0, -0.13, 0.005], [0, 0, 0], [0.91, 1, 0.76]);
softBox(chest, 'Mahshid_Blouse_Plunging_Placket', [0.115, 0.48, 0.026], fabric.blouse, [0, -0.145, 0.151], 0.015);
// Cropped jacket: a shaped back shell and two separate fronts leave a clean white center line.
softBox(chest, 'Mahshid_Black_Leather_Jacket_Back', [0.47, 0.52, 0.13], fabric.jacket, [0, -0.14, -0.025], 0.075);
for (const sign of [-1, 1]) {
  softBox(chest, `Mahshid_Leather_Front_Panel_${sign}`, [0.195, 0.51, 0.055], fabric.jacket, [sign * 0.115, -0.145, 0.125], 0.035, [0, 0, sign * -0.012]);
  // Front facing, subtle stitched panel seams, and a fine center zipper tape.
  seam(chest, [[sign * 0.19, 0.105, 0.154], [sign * 0.19, -0.11, 0.154], [sign * 0.18, -0.365, 0.154]], 0.0034, fabric.jacketEdge, `Mahshid_Jacket_Outer_Seam_${sign}`);
  seam(chest, [[sign * 0.028, 0.08, 0.166], [sign * 0.028, -0.14, 0.166], [sign * 0.028, -0.36, 0.166]], 0.003, fabric.silver, `Mahshid_Jacket_Zipper_${sign}`);
  // Slanted chest welt pocket and lower zip pocket, with tiny bright zip pulls.
  softBox(chest, `Mahshid_Chest_Welt_${sign}`, [0.105, 0.018, 0.012], fabric.jacketEdge, [sign * 0.13, -0.04, 0.164], 0.007, [0, 0, sign * -0.18]);
  softBox(chest, `Mahshid_Chest_Zip_${sign}`, [0.082, 0.006, 0.008], fabric.silver, [sign * 0.13, -0.04, 0.173], 0.002, [0, 0, sign * -0.18]);
  softBox(chest, `Mahshid_Lower_Welt_${sign}`, [0.11, 0.017, 0.012], fabric.jacketEdge, [sign * 0.13, -0.315, 0.164], 0.006, [0, 0, sign * 0.1]);
  softBox(chest, `Mahshid_Lower_Zip_${sign}`, [0.084, 0.006, 0.008], fabric.silver, [sign * 0.13, -0.315, 0.173], 0.002, [0, 0, sign * 0.1]);
  softBox(chest, `Mahshid_Zip_Pull_${sign}`, [0.014, 0.028, 0.009], fabric.silver, [sign * 0.18, -0.055, 0.176], 0.004, [0, 0, sign * 0.18]);
  // Fine leather panel seams running from the shoulder to the jacket hem.
  seam(chest, [[sign * 0.19, 0.12, 0.06], [sign * 0.22, -0.01, 0.12], [sign * 0.21, -0.16, 0.13]], 0.0026, fabric.jacketEdge, `Mahshid_Jacket_Shoulder_Seam_${sign}`);
}
// Cropped hem and cuffs: a small raised leather welt gives the jacket a finished edge.
softBox(chest, 'Mahshid_Jacket_Hem_Welt', [0.445, 0.035, 0.048], fabric.jacketEdge, [0, -0.405, 0.12], 0.014);
seam(chest, [[-0.19, -0.408, 0.153], [-0.09, -0.415, 0.158], [0, -0.412, 0.158], [0.09, -0.415, 0.158], [0.19, -0.408, 0.153]], 0.0024, fabric.stitch, 'Mahshid_Jacket_Hem_Stitch');

// Long sleeves are segmented at the existing shoulder, upper-arm and forearm bones so elbows bend cleanly.
for (const [side, sign] of [['L', 1], ['R', -1]]) {
  mesh(arms[side].shoulder, new THREE.SphereGeometry(0.105, 20, 16), fabric.jacket, `Mahshid_Jacket_Shoulder_${side}`, [0, 0, 0], [0, 0, 0], [1.05, 0.95, 0.95]);
  mesh(arms[side].upper, capsuleAlongX(0.084, 0.20, sign), fabric.jacket, `Mahshid_Leather_Sleeve_Upper_${side}`, [sign * 0.12, 0, 0]);
  mesh(arms[side].forearm, capsuleAlongX(0.073, 0.20, sign), fabric.jacket, `Mahshid_Leather_Sleeve_Forearm_${side}`, [sign * 0.115, 0, 0]);
  // Wide turned cuffs, each with two raised stitch rows.
  const cuff = mesh(arms[side].forearm, new THREE.CylinderGeometry(0.079, 0.078, 0.083, 24), fabric.jacketEdge, `Mahshid_Sleeve_Cuff_${side}`, [sign * 0.205, 0, 0]);
  cuff.rotation.z = sign * Math.PI / 2;
  seam(arms[side].forearm, [[sign * 0.17, -0.035, 0.01], [sign * 0.205, -0.035, 0.01], [sign * 0.24, -0.035, 0.01]], 0.0024, fabric.stitch, `Mahshid_Cuff_Stitch_${side}`);
  // Hands extend naturally beyond the cuff, with separated fingers and a curved thumb.
  mesh(arms[side].hand, new THREE.SphereGeometry(0.061, 18, 14), fabric.skin, `Mahshid_Palm_${side}`, [sign * 0.018, -0.002, 0.005], [0, 0, 0], [1.15, 0.64, 0.58]);
  for (let finger = 0; finger < 4; finger += 1) {
    const spread = (finger - 1.5) * 0.017;
    const length = 0.050 - Math.abs(finger - 1.5) * 0.006;
    mesh(arms[side].hand, capsuleAlongX(0.008, length, sign), fabric.skin, `Mahshid_Finger_${side}_${finger}`, [sign * (0.068 + length * 0.5), spread - 0.014, 0.004]);
  }
  mesh(arms[side].hand, capsuleAlongX(0.009, 0.038, -sign), fabric.skin, `Mahshid_Thumb_${side}`, [sign * 0.043, -0.035, 0.012], [0, 0, sign * 0.72]);
}

// Soft white collar and a lightly ruffled button placket, matching the image without overloading the silhouette.
for (const sign of [-1, 1]) {
  softBox(chest, `Mahshid_Blouse_Collar_${sign}`, [0.105, 0.095, 0.035], fabric.blouse, [sign * 0.055, 0.10, 0.174], 0.027, [0, 0, sign * 0.36]);
  for (let i = 0; i < 5; i += 1) {
    const y = 0.035 - i * 0.052;
    const x = sign * (0.071 + 0.012 * Math.sin(i * 0.62));
    const ruffle = mesh(chest, new THREE.SphereGeometry(0.028, 14, 10), i % 2 ? fabric.blouse : fabric.blouseShade, `Mahshid_Placket_Ruffle_${sign}_${i}`, [x, y - 0.12, 0.178]);
    ruffle.scale.set(0.58, 1.25, 0.28);
  }
}
for (let i = 0; i < 6; i += 1) {
  const y = 0.035 - i * 0.071;
  mesh(chest, new THREE.SphereGeometry(0.009, 12, 10), fabric.blouseShade, `Mahshid_Blouse_Button_${i}`, [0, y - 0.12, 0.181]);
}
// A small softly scalloped collar, built from overlapping cloth petals that follow the neckline.
for (let i = 0; i < 9; i += 1) {
  const a = Math.PI * 0.08 + (i / 8) * Math.PI * 0.84;
  const x = Math.cos(a) * 0.115;
  const y = 0.12 - Math.sin(a) * 0.075;
  const petal = mesh(chest, new THREE.SphereGeometry(0.035, 16, 12), fabric.blouse, `Mahshid_Ruffled_Collar_${i}`, [x, y, 0.161]);
  petal.scale.set(0.92, 0.48, 0.32);
  petal.rotation.z = -Math.cos(a) * 0.25;
}

// Face: a tapered, softly rounded shape; clear warm eyes, restrained liner, a tiny nose and a gentle neutral smile.
mesh(head, new THREE.SphereGeometry(1, 48, 36), fabric.skin, 'Mahshid_Face', [0, 0.045, 0.012], [0, 0, 0], [0.151, 0.188, 0.127]);
for (const sign of [-1, 1]) {
  const eyeGroup = eyes[sign > 0 ? 'L' : 'R'];
  const eyeY = 0.045;
  const eyeX = sign * 0.056;
  const faceZ = 0.012 + 0.127 * Math.sqrt(Math.max(0.2, 1 - (eyeX / 0.151) ** 2 - ((eyeY - 0.045) / 0.188) ** 2));
  eyeGroup.position.set(eyeX, eyeY, faceZ - 0.006);
  const white = mesh(eyeGroup, new THREE.SphereGeometry(1, 24, 18), fabric.eyeWhite, `Mahshid_Eye_White_${sign}`, [0, 0, 0], [0, 0, 0], [0.031, 0.019, 0.012]);
  const iris = mesh(eyeGroup, new THREE.SphereGeometry(1, 20, 16), fabric.iris, `Mahshid_Iris_${sign}`, [sign * 0.002, -0.002, 0.010], [0, 0, 0], [0.014, 0.015, 0.006]);
  mesh(eyeGroup, new THREE.SphereGeometry(1, 16, 12), fabric.pupil, `Mahshid_Pupil_${sign}`, [sign * 0.002, -0.002, 0.014], [0, 0, 0], [0.007, 0.010, 0.003]);
  mesh(eyeGroup, new THREE.SphereGeometry(0.004, 10, 8), fabric.eyeWhite, `Mahshid_Eye_Glint_${sign}`, [-0.004, 0.006, 0.018]);
  // Fine upper lash line, deliberately kept close to the eye so the face remains soft rather than heavily made up.
  seam(head, [[sign * 0.027, 0.053, faceZ + 0.005], [sign * 0.055, 0.065, faceZ + 0.009], [sign * 0.083, 0.053, faceZ + 0.002]], 0.0025, fabric.lash, `Mahshid_Upper_Eyeliner_${sign}`);
  seam(head, [[sign * 0.029, 0.091, faceZ - 0.008], [sign * 0.055, 0.101, faceZ - 0.004], [sign * 0.082, 0.091, faceZ - 0.01]], 0.0045, fabric.hairSoft, `Mahshid_Eyebrow_${sign}`);
  const cheek = mesh(head, new THREE.SphereGeometry(0.026, 16, 12), fabric.blush, `Mahshid_Cheek_${sign}`, [sign * 0.096, -0.025, faceZ - 0.008]);
  cheek.scale.set(1.25, 0.55, 0.25);
  mesh(head, new THREE.SphereGeometry(0.018, 16, 12), fabric.skin, `Mahshid_Ear_${sign}`, [sign * 0.145, -0.005, 0.005], [0, 0, sign * 0.12], [0.45, 0.75, 0.42]);
  const earring = mesh(head, new THREE.TorusGeometry(0.018, 0.003, 8, 20), fabric.silver, `Mahshid_Silver_Hoop_${sign}`, [sign * 0.15, -0.035, 0.015]);
  earring.rotation.x = Math.PI / 2;
}
mesh(head, new THREE.SphereGeometry(0.012, 16, 12), fabric.skin, 'Mahshid_Nose', [0, -0.005, 0.139], [0, 0, 0], [0.7, 1.5, 0.7]);
seam(head, [[-0.029, -0.055, 0.13], [-0.014, -0.062, 0.14], [0, -0.063, 0.143], [0.014, -0.062, 0.14], [0.029, -0.055, 0.13]], 0.0036, fabric.lip, 'Mahshid_Soft_Smile');

// Layered, long dark-brown hair with warm caramel face-framing ribbons, sculpted as smooth curves instead of blocks.
mesh(head, new THREE.SphereGeometry(1, 40, 28, 0, Math.PI * 2, 0, Math.PI * 0.61), fabric.hair, 'Mahshid_Hair_Cap', [0, 0.17, -0.008], [0, 0, 0], [0.177, 0.226, 0.155]);
mesh(head, new THREE.SphereGeometry(1, 36, 26), fabric.hair, 'Mahshid_Long_Back_Hair', [0, -0.19, -0.071], [0, 0, 0], [0.184, 0.32, 0.126]);
for (const sign of [-1, 1]) {
  const outerLock = new THREE.Group();
  outerLock.name = `Mahshid_Side_Lock_${sign}`;
  outerLock.position.set(sign * 0.17, 0, 0);
  head.add(outerLock);
  seam(outerLock, [[-sign * 0.12, 0.185, 0.105], [-sign * 0.075, 0.11, 0.115], [-sign * 0.031, 0.00, 0.088], [-sign * 0.016, -0.15, 0.045], [-sign * 0.026, -0.31, 0.01], [-sign * 0.05, -0.39, -0.018]], 0.021, fabric.hair, `Mahshid_Long_Face_Lock_Strand_${sign}`);
  const faceFrame = new THREE.Group();
  faceFrame.name = `Mahshid_Caramel_Face_Frame_${sign}`;
  faceFrame.position.set(sign * 0.15, 0, 0);
  head.add(faceFrame);
  seam(faceFrame, [[-sign * 0.107, 0.185, 0.112], [-sign * 0.072, 0.125, 0.125], [-sign * 0.045, 0.035, 0.115], [-sign * 0.028, -0.09, 0.083], [-sign * 0.025, -0.235, 0.04], [-sign * 0.043, -0.33, 0.012]], 0.012, fabric.caramel, `Mahshid_Caramel_Face_Frame_Strand_${sign}`);
  seam(head, [[sign * 0.065, 0.20, 0.085], [sign * 0.13, 0.09, 0.067], [sign * 0.171, -0.04, 0.035], [sign * 0.179, -0.22, -0.005], [sign * 0.16, -0.37, -0.025]], 0.018, fabric.hairSoft, `Mahshid_Wavy_Outer_Lock_${sign}`);
  seam(head, [[sign * 0.018, 0.218, 0.07], [sign * 0.064, 0.155, 0.11], [sign * 0.11, 0.055, 0.095]], 0.006, fabric.hairSoft, `Mahshid_Crown_Highlight_${sign}`);
}
seam(head, [[0, 0.385, 0.035], [0, 0.33, 0.09], [0, 0.25, 0.12], [0, 0.18, 0.135]], 0.0035, fabric.hairSoft, 'Mahshid_Center_Hair_Part');

// Relaxed wide-leg denim: segmented at the animated knee, with stitched outer seams, pocket curves and soft folds.
softBox(hips, 'Mahshid_Jeans_Waistband', [0.39, 0.095, 0.29], fabric.denimDark, [0, -0.075, 0], 0.035);
softBox(hips, 'Mahshid_Jeans_Front_Rise', [0.035, 0.22, 0.012], fabric.denimDark, [0, -0.195, 0.149], 0.008);
for (const sign of [-1, 1]) {
  const leg = legs[sign > 0 ? 'L' : 'R'];
  softBox(leg.upper, `Mahshid_Wide_Jeans_Upper_${sign}`, [0.228, 0.39, 0.29], fabric.denim, [0, -0.185, 0], 0.065);
  softBox(leg.lower, `Mahshid_Wide_Jeans_Lower_${sign}`, [0.235, 0.385, 0.29], fabric.denim, [0, -0.185, 0], 0.065);
  // Outer and inner topstitch lines, plus a small crease detail at the knee.
  seam(leg.upper, [[sign * 0.103, 0.005, 0.145], [sign * 0.105, -0.16, 0.148], [sign * 0.105, -0.35, 0.14]], 0.0025, fabric.denimDark, `Mahshid_Jeans_Outer_Seam_Upper_${sign}`);
  seam(leg.lower, [[sign * 0.108, 0.0, 0.145], [sign * 0.108, -0.18, 0.146], [sign * 0.105, -0.35, 0.14]], 0.0025, fabric.denimDark, `Mahshid_Jeans_Outer_Seam_Lower_${sign}`);
  seam(leg.upper, [[-sign * 0.09, -0.02, 0.148], [-sign * 0.08, -0.10, 0.15], [-sign * 0.05, -0.16, 0.151]], 0.002, fabric.denimLight, `Mahshid_Jeans_Front_Fold_${sign}`);
  // Curved front pocket opening, visible above the jacket hem.
  seam(hips, [[sign * 0.04, -0.085, 0.15], [sign * 0.07, -0.13, 0.151], [sign * 0.12, -0.14, 0.146], [sign * 0.16, -0.10, 0.13]], 0.003, fabric.denimLight, `Mahshid_Jeans_Pocket_${sign}`);
}

// Low-top black sneakers with a rubber foxing band, pale sole, rounded toe and restrained laces.
for (const [side, sign] of [['L', 1], ['R', -1]]) {
  const foot = legs[side].foot;
  softBox(foot, `Mahshid_Black_Sneaker_${side}`, [0.19, 0.095, 0.30], fabric.rubber, [0, 0.005, 0.055], 0.043);
  softBox(foot, `Mahshid_Sneaker_Upper_${side}`, [0.176, 0.064, 0.245], fabric.jacket, [0, 0.037, 0.075], 0.035);
  softBox(foot, `Mahshid_White_Sole_${side}`, [0.198, 0.027, 0.31], fabric.sole, [0, -0.043, 0.055], 0.012);
  for (let lace = 0; lace < 3; lace += 1) {
    softBox(foot, `Mahshid_Sneaker_Lace_${side}_${lace}`, [0.075, 0.008, 0.012], fabric.stripe, [0, 0.066 - lace * 0.016, 0.13 - lace * 0.025], 0.003, [0, 0, (lace - 1) * 0.14]);
  }
}

// Crossbody shoulder bag on her left side, with a broad strap, stitched edges, metal adjuster and front tabs.
// The strap sits close to the body and the bag is parented to the pelvis so it follows her gait without floating.
seam(hips, [[0.14, 0.40, 0.136], [0.17, 0.25, 0.163], [0.20, 0.05, 0.176], [0.245, -0.13, 0.17]], 0.018, fabric.burgundy, 'Mahshid_Bag_Strap');
seam(hips, [[0.122, 0.40, 0.148], [0.152, 0.24, 0.176], [0.182, 0.04, 0.189]], 0.0025, fabric.bagEdge, 'Mahshid_Bag_Strap_Stitch_L');
softBox(hips, 'Mahshid_Bag_Body', [0.20, 0.255, 0.085], fabric.burgundy, [0.245, -0.085, 0.17], 0.052, [0, 0, -0.05]);
softBox(hips, 'Mahshid_Bag_Flap', [0.17, 0.105, 0.025], fabric.burgundy, [0.245, -0.015, 0.22], 0.028);
softBox(hips, 'Mahshid_Bag_Buckle', [0.055, 0.04, 0.012], fabric.silver, [0.19, 0.255, 0.17], 0.008);
for (const sign of [-1, 1]) {
  softBox(hips, `Mahshid_Bag_Pale_Tab_${sign}`, [0.035, 0.105, 0.012], fabric.stripe, [0.245 + sign * 0.045, -0.085, 0.22], 0.008);
  seam(hips, [[0.245 + sign * 0.082, -0.14, 0.218], [0.245 + sign * 0.082, -0.06, 0.22], [0.245 + sign * 0.07, 0.0, 0.214]], 0.002, fabric.bagEdge, `Mahshid_Bag_Stitch_${sign}`);
}

// The long burgundy striped ribbon hangs from her left waistband, as in the reference. A shaped tapered tip
// and clipped-in-width diagonal stripes keep the accessory crisp while the pelvis moves with her.
const ribbonShape = new THREE.Shape();
ribbonShape.moveTo(-0.046, 0.02);
ribbonShape.lineTo(0.046, 0.02);
ribbonShape.lineTo(0.044, -0.70);
ribbonShape.lineTo(0.012, -0.77);
ribbonShape.lineTo(-0.046, -0.70);
ribbonShape.closePath();
const ribbonMaterial = fabric.burgundy.clone();
ribbonMaterial.side = THREE.DoubleSide;
const ribbon = mesh(hips, new THREE.ShapeGeometry(ribbonShape), ribbonMaterial, 'Mahshid_Long_Burgundy_Ribbon', [0.13, -0.015, 0.166]);
for (let i = 0; i < 14; i += 1) {
  const y = -0.018 - i * 0.048;
  const bar = softBox(hips, `Mahshid_Ribbon_Stripe_${i}`, [0.08, 0.014, 0.006], fabric.stripe, [0.13, y, 0.172], 0.003, [0, 0, 0.46]);
  bar.material.side = THREE.DoubleSide;
}
softBox(hips, 'Mahshid_Ribbon_Waist_Tab', [0.105, 0.05, 0.018], fabric.burgundy, [0.13, 0.0, 0.17], 0.01, [0, 0, -0.10]);

// Keep the existing rig's subtle gold/silver accessory on her wrist; no extra prop is parented to world space.
for (const side of ['L', 'R']) {
  const hand = arms[side].hand;
  const bracelet = mesh(hand, new THREE.TorusGeometry(0.021, 0.003, 7, 18), fabric.silver, `Mahshid_Wrist_Bracelet_${side}`, [0, -0.01, 0]);
  bracelet.rotation.x = Math.PI / 2;
}

// Merge all rigid pieces that share an animated parent and material. This preserves the facial/limb bones,
// named inspection markers, and animation while keeping the detailed outfit to a reasonable draw-call budget.
const markerNames = new Set([
  'Mahshid_Palm_L', 'Mahshid_Palm_R',
  'Mahshid_Finger_L_0', 'Mahshid_Thumb_L', 'Mahshid_Finger_R_3', 'Mahshid_Thumb_R',
  'Mahshid_Sleeve_Cuff_L', 'Mahshid_Sleeve_Cuff_R',
  'Mahshid_Side_Lock_1', 'Mahshid_Side_Lock_-1',
  'Mahshid_Caramel_Face_Frame_1', 'Mahshid_Caramel_Face_Frame_-1',
  'Mahshid_Long_Burgundy_Ribbon',
]);
function mergeRigidParts() {
  const parents = new Set();
  model.traverse((node) => { if (node.isMesh && node.parent) parents.add(node.parent); });
  for (const parent of parents) {
    const sourceMeshes = parent.children.filter((node) => node.isMesh && node.geometry);
    const byMaterial = new Map();
    sourceMeshes.forEach((source) => {
      const key = source.material.uuid;
      if (!byMaterial.has(key)) byMaterial.set(key, { material: source.material, meshes: [] });
      byMaterial.get(key).meshes.push(source);
    });
    for (const { material, meshes } of byMaterial.values()) {
      if (meshes.length < 2) continue;
      const geometries = meshes.map((source) => {
        source.updateMatrix();
        const transformed = source.geometry.clone().applyMatrix4(source.matrix);
        return mergeVertices(transformed);
      });
      const geometry = mergeGeometries(geometries, false);
      if (!geometry) throw new Error(`Could not merge Mahshid geometry under ${parent.name || 'unnamed rig node'}`);
      const merged = new THREE.Mesh(geometry, material);
      merged.name = `MahshidMerged_${(parent.name || 'rig').replace(/[^a-zA-Z0-9_]/g, '_')}_${material.name || material.uuid.slice(0, 8)}`;
      merged.castShadow = true;
      merged.receiveShadow = true;
      parent.add(merged);
      meshes.forEach((source) => {
        if (markerNames.has(source.name)) {
          const marker = new THREE.Group();
          marker.name = source.name;
          marker.position.copy(source.position);
          marker.quaternion.copy(source.quaternion);
          marker.scale.copy(source.scale);
          parent.add(marker);
        }
        parent.remove(source);
        source.geometry.dispose();
      });
    }
  }
}
mergeRigidParts();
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
