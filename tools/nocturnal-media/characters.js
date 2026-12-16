// Development-only solo viewer for the birthday edition. It deliberately bypasses the story and gameplay.
// Open /nocturnal-think/tools/characters while `npm run dev:nocturnal` is running.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createCouple } from '/src/characters.js';

const canvas = document.querySelector('#stage');
const status = document.querySelector('#status');
const error = document.querySelector('#error');
const params = new URLSearchParams(location.search);
let selected = params.get('character') === 'him' ? 'him' : 'her';
let renderer;
let hero;
let controls;
let targetGroup;
let frameCenter = new THREE.Vector3();
let frameDistance = 4;
let previousTime = performance.now();

function fail(message) {
  error.textContent = message;
  error.hidden = false;
  status.textContent = 'پیش‌نمایش آماده نشد.';
}

try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#211a29');
  scene.add(new THREE.HemisphereLight('#fff0f5', '#342a40', 1.5));
  const key = new THREE.DirectionalLight('#ffe6df', 2.2);
  key.position.set(-2.5, 3.4, 4);
  scene.add(key);
  const fill = new THREE.DirectionalLight('#c6b5ed', 1.05);
  fill.position.set(2.8, 1.6, 2.5);
  scene.add(fill);
  const rim = new THREE.DirectionalLight('#d99abd', 1.45);
  rim.position.set(-1, 2.8, -3);
  scene.add(rim);
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(1.45, 72),
    new THREE.MeshStandardMaterial({ color: '#28212f', roughness: 0.9 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.025;
  scene.add(floor);

  hero = createCouple('#111014');
  hero.setFacing(0);
  scene.add(hero.root);
  const boyGroup = hero.root.children.find((child) => child.name === 'boy') || hero.root.children[1];
  const girlGroup = hero.root.children.find((child) => child !== boyGroup) || hero.root.children[0];
  if (!boyGroup || !girlGroup) throw new Error('Could not find both character groups in createCouple().');
  const groups = { her: girlGroup, him: boyGroup };

  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  hero.setEnvironment(environment);
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.05, 50);
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.enablePan = false;
  controls.minPolarAngle = 0.28;
  controls.maxPolarAngle = 1.52;
  controls.minDistance = 1.4;
  controls.maxDistance = 8;
  controls.autoRotateSpeed = 0.85;

  function fitSelectedCharacter() {
    hero.root.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(targetGroup);
    if (bounds.isEmpty()) throw new Error(`The ${selected} character has no visible geometry.`);
    const size = bounds.getSize(new THREE.Vector3());
    frameCenter = bounds.getCenter(new THREE.Vector3());
    const halfFov = THREE.MathUtils.degToRad(camera.fov / 2);
    const verticalDistance = size.y / (2 * Math.tan(halfFov)) * 1.24;
    const horizontalDistance = size.x / (2 * Math.tan(halfFov) * camera.aspect) * 1.24;
    frameDistance = Math.max(verticalDistance, horizontalDistance, 2.8);
    controls.target.copy(frameCenter);
    camera.position.set(frameCenter.x, frameCenter.y + size.y * 0.035, frameCenter.z + frameDistance);
    controls.minDistance = Math.max(size.y * 0.72, 1.1);
    controls.maxDistance = Math.max(size.y * 4.2, 5.5);
    controls.update();
  }

  function selectCharacter(who) {
    selected = who === 'him' ? 'him' : 'her';
    hero.setSwap(selected === 'him');
    // `setSwap()` can move the solo character on the next animate tick. Settle its rig now so framing uses the
    // selected character's final position, not the couple's previous follow offset.
    hero.settle();
    hero.animate(0, previousTime / 1000, false);
    groups.her.visible = selected === 'her';
    groups.him.visible = selected === 'him';
    targetGroup = groups[selected];
    targetGroup.visible = true;
    fitSelectedCharacter();
    document.querySelectorAll('[data-character]').forEach((button) => {
      const active = button.dataset.character === selected;
      button.setAttribute('aria-pressed', String(active));
    });
    params.set('character', selected);
    history.replaceState(null, '', `${location.pathname}?${params.toString()}`);
    status.textContent = selected === 'her' ? 'فاطمه · نمای مستقل' : 'مهشید · نمای مستقل';
  }

  selectCharacter(selected);

  document.querySelectorAll('[data-character]').forEach((button) => {
    button.addEventListener('click', () => selectCharacter(button.dataset.character));
  });
  document.querySelector('#reset-view').addEventListener('click', () => {
    controls.autoRotate = false;
    document.querySelector('#auto-rotate').setAttribute('aria-pressed', 'false');
    fitSelectedCharacter();
  });
  document.querySelector('#auto-rotate').addEventListener('click', (event) => {
    controls.autoRotate = !controls.autoRotate;
    event.currentTarget.setAttribute('aria-pressed', String(controls.autoRotate));
  });
  document.querySelector('#save-image').addEventListener('click', () => {
    renderer.render(scene, camera);
    const link = document.createElement('a');
    link.download = `nana-${selected === 'her' ? 'fatemeh' : 'mahshid'}-preview.png`;
    link.href = renderer.domElement.toDataURL('image/png');
    link.click();
    status.textContent = 'تصویر PNG ذخیره شد.';
  });

  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
    camera.updateProjectionMatrix();
    fitSelectedCharacter();
  }
  window.addEventListener('resize', resize, { passive: true });

  renderer.setAnimationLoop((time) => {
    const dt = Math.min(Math.max((time - previousTime) / 1000, 0), 0.05);
    previousTime = time;
    hero.animate(dt, time / 1000, false);
    controls.update();
    renderer.render(scene, camera);
  });
  window.__characterPreview = { hero, renderer, controls, selectCharacter, get selected() { return selected; } };
  status.textContent = selected === 'her' ? 'فاطمه · نمای مستقل' : 'مهشید · نمای مستقل';
} catch (cause) {
  console.error('Character preview failed:', cause);
  fail('مرورگر باید WebGL داشته باشد؛ صفحه را در مرورگر دیگری باز کن یا کنسول را برای خطا بررسی کن.');
}
