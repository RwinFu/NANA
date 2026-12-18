// Mahshid's blocky look for the birthday edition (nocturnal-think only), after the reference avatar:
// a round head under a flat bowl cut, two long side strands, dot eyes with a small smile and pink
// cheeks, a black jacket over a white shirt with a red-and-white striped tie, pale straight jeans,
// black sneakers with white soles, a burgundy strap, and a red gift box in her hand.
//
// Only the meshes inside her existing rig groups are rebuilt here. The groups (boy, boyBody, boyHead,
// hips, knees, freeArm, innerHand) and their names stay where characters.js put them, so the walk,
// the pose, the blink and the outfit code keep working on the same objects.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { physMat } from './charmats.js';

export const BLOCKY_LOOK = {
  skin: '#f3cdb6',
  cheek: '#f08f9c',
  lip: '#c8606e',
  eye: '#2a1a14',
  hair: '#7a5443',
  hairLight: '#6e4739',
  jacket: '#15141a',
  shirt: '#f7f4ef',
  tieRed: '#c02a44',
  tieWhite: '#f4eeea',
  gold: '#e9c26a',
  jeans: '#a9d6f0',
  jeansDeep: '#86bde0',
  shoe: '#1b1a1f',
  sole: '#f7f5f2',
  bag: '#8e1f3a',
  gift: '#d2344c',
  giftRibbon: '#f2c34b',
};

const m = (color, o = {}) => physMat({ color, roughness: 0.55, ...o });

function add(mesh, parent, x = 0, y = 0, z = 0) {
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// The head: a bowl cut, two side strands, and a face made of dots and simple shapes. Returns the eye
// meshes in the { mesh, base } form the blink loop in characters.js expects.
export function buildBlockyHead(head, R = 0.23) {
  const hairMat = m(BLOCKY_LOOK.hair, { roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3 });
  const hairLightMat = m(BLOCKY_LOOK.hairLight, { roughness: 0.45 });
  // the bowl: the top of the head and the back, down to about the ears
  add(new THREE.Mesh(new THREE.SphereGeometry(R * 1.06, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat), head, 0, 0.012, -0.01);
  // a flat fringe across the forehead
  add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.075, 0.07), hairMat), head, 0, 0.1, 0.205).rotation.x = -0.25;
  // two long side strands down to the shoulders, lighter at the ends
  [-1, 1].forEach((s) => {
    add(new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.36, 0.08), hairMat), head, s * 0.2, -0.16, -0.02);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.12, 0.082), hairLightMat), head, s * 0.2, -0.33, -0.02);
  });
  // ears
  const skin = m(BLOCKY_LOOK.skin, { roughness: 0.6, sheen: 0.4, sheenColor: new THREE.Color('#ffd9c4') });
  [-1, 1].forEach((s) => add(new THREE.Mesh(new THREE.SphereGeometry(0.04, 14, 10), skin), head, s * R * 0.98, -0.03, 0));
  // eyes: a white sclera with a dark iris and a glint, set on the skin's surface (the head is a sphere of
  // radius R, so an eye at x sits at z = sqrt(R^2 - x^2 - y^2)). Each eye is one group, so a blink squashes it whole.
  const sclera = m('#fbf8f5', { roughness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.15 });
  const irisMat = m(BLOCKY_LOOK.eye, { roughness: 0.2, clearcoat: 0.8, clearcoatRoughness: 0.1 });
  const glintMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const browMat = m(BLOCKY_LOOK.hair, { roughness: 0.6 });
  const blinks = [];
  [-1, 1].forEach((s) => {
    const x = s * 0.085;
    const y = -0.005;
    const z = Math.sqrt(R * R - x * x - y * y) - 0.006;
    const eye = new THREE.Group();
    eye.name = s < 0 ? 'mahshid-eye-r' : 'mahshid-eye-l';
    add(eye, head, x, y, z);
    const white = add(new THREE.Mesh(new THREE.SphereGeometry(0.036, 18, 14), sclera), eye, 0, 0, 0);
    white.scale.set(1.05, 1.2, 0.3);
    const iris = add(new THREE.Mesh(new THREE.SphereGeometry(0.02, 14, 12), irisMat), eye, 0, -0.002, 0.012);
    iris.scale.set(1, 1.05, 0.5);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.0065, 8, 6), glintMat), eye, 0.007, 0.008, 0.02);
    // a brow above the eye, a little tilted toward the nose
    const brow = add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.012, 0.012), browMat), head, x, 0.052, Math.sqrt(R * R - x * x - 0.052 * 0.052) - 0.004);
    brow.rotation.z = -s * 0.12;
    blinks.push({ mesh: eye, base: 1 });
  });
  // cheeks and a small smile
  const cheekMat = new THREE.MeshBasicMaterial({ color: BLOCKY_LOOK.cheek, transparent: true, opacity: 0.55 });
  [-1, 1].forEach((s) => {
    const c = add(new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), cheekMat), head, s * 0.135, -0.06, 0.19);
    c.scale.set(1, 0.6, 0.3);
  });
  const lipMat = m(BLOCKY_LOOK.lip, { roughness: 0.45 });
  add(new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.007, 8, 18, Math.PI), lipMat), head, 0, -0.085, 0.218).rotation.z = Math.PI;
  return blinks;
}

// Her torso: a rounded box for the jacket, so it reads as a jacket and not a capsule.
export function blockyTorsoGeometry() {
  return new RoundedBoxGeometry(0.46, 0.56, 0.3, 4, 0.07);
}

// The gift box in her hand. It is a child of the hand so it moves with it.
export function buildBlockyGift(hand) {
  const boxMat = m(BLOCKY_LOOK.gift, { roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.2 });
  const ribbon = m(BLOCKY_LOOK.giftRibbon, { metalness: 0.6, roughness: 0.3 });
  const gift = new THREE.Group();
  gift.name = 'mahshid-gift';
  add(new THREE.Mesh(new RoundedBoxGeometry(0.17, 0.14, 0.12, 2, 0.01), boxMat), gift, 0, 0, 0);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.182, 0.024, 0.124), ribbon), gift, 0, 0.082, 0);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.142, 0.124), ribbon), gift, 0, 0, 0);
  gift.position.set(0.02, -0.1, 0.1);
  hand.add(gift);
  return gift;
}

export function blockyJeansMaterial() {
  return m(BLOCKY_LOOK.jeans, { roughness: 0.6, sheen: 0.45, sheenColor: new THREE.Color('#e4f5ff'), sheenRoughness: 0.5 });
}
export function blockyShoeMaterials() {
  return {
    shoe: m(BLOCKY_LOOK.shoe, { roughness: 0.35, clearcoat: 0.9, clearcoatRoughness: 0.1 }),
    sole: m(BLOCKY_LOOK.sole, { roughness: 0.5 }),
  };
}
export function blockyTieMaterials() {
  return { red: m(BLOCKY_LOOK.tieRed, { roughness: 0.4, sheen: 0.5, sheenColor: new THREE.Color('#ff8a9c') }), white: m(BLOCKY_LOOK.tieWhite, { roughness: 0.4 }) };
}
