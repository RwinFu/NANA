// Development-only views of the motorbike (src/motorbike.js), alone or with the couple riding it.
// Open /tools/nazi-media/bike.html?view=side|left|34|front|rear|top, or ride-side|ride-34|ride-rear|ride-left
// (add &lean=0.4&steer=0.2 to see it leaning into a turn).
import * as THREE from 'three';
import { createMotorbike } from '/src/motorbike.js';
import { createCouple } from '/src/characters.js';
import { edition } from '/src/memories.js';
const q = new URLSearchParams(location.search);
const view = q.get('view') || '34';
const riding = view.startsWith('ride');
const lean = +(q.get('lean') || 0);
const steerA = +(q.get('steer') || 0);
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene();
scene.background = new THREE.Color(q.get('bg') || '#e9e9ec');
scene.add(new THREE.HemisphereLight('#ffffff', '#8a8590', 1.5));
const key = new THREE.DirectionalLight('#ffffff', 2.6);
key.position.set(-3, 5, 4);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2 });
scene.add(key);
const fill = new THREE.DirectionalLight('#ffffff', 0.9);
fill.position.set(3, 2, -3);
scene.add(fill);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: 0.25 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);
const bike = createMotorbike({ color: edition.motorbike?.color });
scene.add(bike.group);
bike.setStand(!riding);
const pose = { x: 0, z: 0, heading: 0, lean, steer: steerA, frontSpin: 0, rearSpin: 0 };
bike.pose(pose);
let hero = null;
if (riding) {
  hero = createCouple('#ff758f');
  scene.add(hero.root);
}
function rideFrame(dt, t) {
  if (!hero) return;
  hero.root.position.set(0, 0, 0);
  hero.setFacing(0);
  bike.group.updateMatrixWorld(true);
  hero.setRide({ amount: 1, lean, bike });
  hero.animate(dt, t, false);
}
for (let i = 0; i < 60; i++) rideFrame(1 / 30, i / 30);
const camera = new THREE.PerspectiveCamera(24, innerWidth / innerHeight, 0.05, 60);
const tall = riding ? 0.95 : 0.55;
const D = riding ? 6.4 : 5.2;
const views = {
  side: [[-D, tall, 0.02], [0, tall, 0]],
  left: [[D, tall, 0.02], [0, tall, 0]],
  34: [[-D * 0.72, tall + 0.9, D * 0.62], [0, tall - 0.05, 0.05]],
  front: [[0, tall + 0.4, D], [0, tall, 0]],
  rear: [[0, tall + 0.6, -D], [0, tall, 0]],
  top: [[0, 7, 0.01], [0, 0, 0]],
};
const v = views[view.replace(/^ride-?/, '')] || views['34'];
camera.position.set(...v[0]);
camera.lookAt(...v[1]);
let frames = 0;
function loop(t) {
  rideFrame(1 / 30, t / 1000);
  renderer.render(scene, camera);
  if (++frames === 20) window.__ready = true;
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
bike.group.updateMatrixWorld(true);
const box = new THREE.Box3().setFromObject(bike.model);
window.__done = { size: box.getSize(new THREE.Vector3()).toArray().map((n) => +n.toFixed(3)), min: box.min.toArray().map((n) => +n.toFixed(3)), max: box.max.toArray().map((n) => +n.toFixed(3)) };
