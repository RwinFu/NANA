// Development-only close-up of the two characters, used to tune the NAZI edition's look.
// Open /tools/nazi-media/characters.html?view=faces|full with `npm run dev:nazi`.
import * as THREE from 'three';
import { createCouple } from '/src/characters.js';
const view = new URLSearchParams(location.search).get('view') || 'faces';
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#2a2238');
scene.add(new THREE.HemisphereLight('#fff4e6', '#40304a', 1.6));
const key = new THREE.DirectionalLight('#ffffff', 2.4); key.position.set(2, 4, 5); scene.add(key);
const hero = createCouple('#ff758f');
const root = hero.group || hero.root || hero;
scene.add(root);
for (let i = 0; i < 90; i++) hero.animate(1 / 30, i / 30, false);
root.updateMatrixWorld(true);
const box = new THREE.Box3().setFromObject(root);
const camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.05, 50);
const c = box.getCenter(new THREE.Vector3());
// The couple faces +z: the camera stands in front of them. He is on the left (-x), she on the right.
const views = {
  faces: [[-0.4, 1.75, 3.6], [-0.4, 1.55, 0]],
  her: [[0.25, 1.62, 1.6], [0.25, 1.58, 0]],
  him: [[-0.95, 1.8, 1.6], [-0.95, 1.76, 0]],
  full: [[-0.4, 1.4, 7], [-0.4, 0.9, 0]],
};
let [eye, at] = views[view] || views.faces;
if (/^-?\d+$/.test(view)) { const a = (+view * Math.PI) / 180; eye = [Math.sin(a) * 6, 1.4, Math.cos(a) * 6]; at = [0, 0.9, 0]; }
camera.position.set(...eye); camera.lookAt(...at);
let frames = 0;
function loop(t) { hero.animate(1 / 30, t / 1000, false); renderer.render(scene, camera); if (++frames === 20) window.__ready = true; requestAnimationFrame(loop); }
requestAnimationFrame(loop);
window.__done = { box: [box.min.toArray(), box.max.toArray()], keys: Object.keys(hero) };
