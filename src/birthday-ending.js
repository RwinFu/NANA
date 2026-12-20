import * as THREE from 'three';
import { OPEN_TIME } from './letter-open.js';

// Preserve the original cue sheet in score seconds.
const SCORE_END = 90 - OPEN_TIME;
export const END_TIME = SCORE_END / 2;
const ease = (t, a, b) => THREE.MathUtils.smoothstep(t, a, b);
const pulse = (t, a, b, d) => ease(t, a, a + d) * (1 - ease(t, b - d, b));
const tau = Math.PI * 2;
// The friends face the real moon, away from the keep. Stay inside the 4.35 m balustrade.
const heading = Math.PI + 0.26;
export function orbitAt(t, portrait) {
  const turn = ease(t, 43, 53);
  const arc = heading - Math.PI * turn;
  const radius = (portrait ? 3.38 : 2.85) + (portrait ? 0.48 : 1.01) * ease(t, 47, 60);
  return [Math.sin(arc) * radius, 12.52 - turn * 0.46, -10 + Math.cos(arc) * radius];
}
const gold = '#ffdb91';

export function shotAt(t) {
  if (t < 24) return 'path';
  if (t < 39) return 'rise';
  if (t < 80) return 'terrace';
  return 'castle';
}

export function veilAt(t) {
  const nearestCut = Math.min(Math.abs(t - 24), Math.abs(t - 39), Math.abs(t - 80));
  return Math.max(1 - ease(t, 0, 0.4), ease(t, SCORE_END - 0.35, SCORE_END),
    1 - ease(nearestCut, 0, 0.22));
}

function stage(scene) {
  const root = new THREE.Group();
  scene.add(root);
  const terrace = new THREE.Group(), path = new THREE.Group();
  root.add(terrace, path);
  terrace.position.set(0, 10.95, -10);
  const metal = new THREE.MeshStandardMaterial({ color: '#b67e47', metalness: 0.4, roughness: 0.5, emissive: '#502e1b' });
  const basalt = new THREE.MeshStandardMaterial({ color: '#52416a', roughness: 0.65 });
  const amber = new THREE.MeshBasicMaterial({ color: gold, toneMapped: false });
  const wax = new THREE.MeshStandardMaterial({ color: '#fff2de', emissive: '#563a39' });
  const cube = new THREE.BoxGeometry(), globe = new THREE.SphereGeometry(1, 12, 8);
  function add(parent, geo, mat, x, y, z, w, h, d) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    parent.add(mesh);
    return mesh;
  }
  const flare = document.createElement('canvas');
  flare.width = flare.height = 96;
  const c = flare.getContext('2d');
  const g = c.createRadialGradient(48, 48, 0, 48, 48, 48);
  g.addColorStop(0, '#fff3bfff'); g.addColorStop(0.23, '#ffa25370'); g.addColorStop(1, '#ff862000');
  c.fillStyle = g; c.fillRect(0, 0, 96, 96);
  const map = new THREE.CanvasTexture(flare);
  const glow = new THREE.SpriteMaterial({ map, blending: THREE.AdditiveBlending, depthWrite: false });
  function light(parent, x, y, z, size) {
    const sprite = new THREE.Sprite(glow);
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(size);
    parent.add(sprite);
  }
  const candles = [];
  const pillar = new THREE.CylinderGeometry(0.068, 0.078, 0.37, 10);
  for (let i = 0; i < 10; i++) {
    for (const sign of [-1, 1]) {
      const x = sign * 1.24, z = -36.8 + i * 1.16;
      add(path, pillar, wax, x, 0.25, z, 1, 1, 1);
      const flame = new THREE.Group();
      path.add(flame);
      flame.position.set(x, 0.51, z);
      add(flame, globe, amber, 0, 0, 0, 0.044, 0.11, 0.044);
      light(flame, 0, 0.02, 0, 1.4);
      candles.push(flame);
    }
  }
  const deck = new THREE.CylinderGeometry(4.6, 4.35, 1.15, 16);
  add(terrace, deck, basalt, 0, -0.575, 0, 1, 1, 1);
  for (const r of [1.32, 1.39, 3.78, 4.38]) {
    const ring = new THREE.TorusGeometry(r, 0.018, 6, 80);
    add(terrace, ring, metal, 0, 0.009, 0, 1, 1, 1).rotation.x = Math.PI / 2;
  }
  for (let i = 0; i < 16; i++) {
    const angle = tau * i / 16;
    const post = new THREE.Group();
    post.rotation.y = angle;
    terrace.add(post);
    add(post, cube, basalt, 0, 0.34, 4.35, 0.27, 0.68, 0.27);
    add(post, cube, metal, 0, 0.7, 4.35, 0.33, 0.06, 0.33);
    add(post, globe, amber, 0, 0.87, 4.35, 0.09, 0.15, 0.09);
    light(post, 0, 0.88, 4.35, 1.25);
    for (const s of [-1, 1]) {
      add(post, cube, metal, s * 0.855, 0.46, 4.18, 1.74, 0.045, 0.05).rotation.y = s * Math.PI / 16;
      add(post, cube, metal, 0, 0.018, 2.45, 0.023, 0.014, 1.45).rotation.y = s * 0.16;
    }
  }
  const pool = new THREE.PointLight('#ffcfac', 12, 8);
  pool.position.set(-1, 3.2, -1.6);
  terrace.add(pool);
  return {
    update(t) {
      path.visible = t < 24;
      terrace.visible = t >= 24;
      candles.forEach((f, i) => {
        f.visible = t >= 8 + Math.floor(i / 2) * 1.12;
        f.scale.y = 1 + 0.13 * Math.sin(i + 8 * t);
      });
    },
    dispose() {
      root.removeFromParent();
      const resources = new Set([map]);
      root.traverse(o => {
        if (o.isMesh) resources.add(o.geometry);
        if (o.material) resources.add(o.material);
      });
      resources.forEach(o => o.dispose());
    },
  };
}

// The rockets climb, lose speed, then throw a shell of sparks under gravity.
export function firework(c, age, seed, w, h) {
  if (age < 0 || age > 3.5) return;
  const x = w * ((seed % 2 ? 0.68 : 0.11) + (seed * 0.137 % 0.21)), y = h * (0.15 + (seed * 0.17 % 0.25));
  const size = Math.min(w * 0.23, h * 0.22);
  c.save();
  c.translate(x, y);
  c.globalCompositeOperation = 'lighter';
  c.strokeStyle = [gold, '#d296ff', '#ff96be', '#a8dfff'][seed % 4];
  c.lineWidth = 2.4;
  c.lineCap = 'round';
  if (age < 1) {
    c.beginPath();
    c.moveTo(0, h * 0.58 * (1 - age) ** 2);
    c.lineTo(0, h * 0.58 * (1.09 - age) ** 2);
    c.stroke();
  } else {
    const u = age - 1;
    c.globalAlpha = 1 - ease(u, 0.45, 2.5);
    c.beginPath();
    for (let i = 0; i < 116; i++) {
      const a = i * 2.39996 + seed;
      const r = size * Math.sqrt(1 - (i / 58 - 1) ** 2);
      const d = r * (1 - Math.exp(-2.3 * u));
      const prev = Math.max(0, u - 0.13);
      const back = r * (1 - Math.exp(-2.3 * prev));
      c.moveTo(Math.cos(a) * back, Math.sin(a) * back + size * prev * prev * 0.18);
      c.lineTo(Math.cos(a) * d, Math.sin(a) * d + size * u * u * 0.18);
    }
    c.stroke();
    if (u < 0.35) {
      c.globalAlpha = 1 - u / 0.35;
      const flash = c.createRadialGradient(0, 0, 0, 0, 0, size * 0.6);
      flash.addColorStop(0, '#fff3d4');
      flash.addColorStop(1, '#ffa05500');
      c.fillStyle = flash;
      c.fillRect(-size, -size, size * 2, size * 2);
    }
  }
  c.restore();
}

function photograph(c, img, x, y, width, height, angle, opacity) {
  if (!img?.width || !opacity) return;
  const scale = Math.min(width / img.width, height / img.height);
  const w = img.width * scale, h = img.height * scale;
  c.save();
  c.globalAlpha = opacity;
  c.translate(x, y); c.rotate(angle);
  c.shadowBlur = 24; c.shadowColor = '#e3b1ff';
  c.fillStyle = '#190f25';
  c.fillRect(-w / 2 - 6, -h / 2 - 6, w + 12, h + 12);
  c.shadowBlur = 0;
  c.strokeStyle = gold;
  for (const pad of [2, 7]) c.strokeRect(-w / 2 - pad, -h / 2 - pad, w + pad * 2, h + pad * 2);
  c.drawImage(img, -w / 2, -h / 2, w, h);
  for (const sign of [-1, 1]) {
    c.save();
    c.translate(0, sign * (h / 2 + 7)); c.rotate(Math.PI / 4);
    c.fillStyle = gold; c.fillRect(-4, -4, 8, 8);
    c.restore();
  }
  c.restore();
}

function sky(c, t, w, h, frames) {
  c.clearRect(0, 0, w, h);
  if (t < 39) return;
  c.fillStyle = '#ffe4a8';
  for (let i = 0; i < 135; i++) {
    c.globalAlpha = 0.55 + 0.44 * Math.sin(t * 2 + i);
    const r = 0.8 + i % 4 * 0.45;
    c.fillRect((0.618 * i + t * 0.003) % 1 * w, ((i * 0.387 + 2 - t * 0.011) % 1) * h * 0.72, r, r);
  }
  c.globalAlpha = 1;
  if (t >= 53 && t < 71) {
    const pairs = Math.ceil(frames.length / 2);
    const period = 17.4 / Math.max(1, pairs);
    for (let i = 0; i < frames.length; i++) {
      const age = t - 53 - Math.floor(i / 2) * period;
      const sign = i % 2 ? 1 : -1;
      const img = frames[i].loaded && frames[i].photo.material.map?.image;
      photograph(c, img, w * (0.5 + sign * 0.232), h * (0.274 - age * 0.018 + sign * 0.021),
        w * 0.395, h * 0.29, sign * (0.07 - age * 0.024), pulse(age, 0, period + 0.32, 0.34));
    }
  }
  for (let i = 0; i < 18; i++) firework(c, t - 69 - i * 0.87, i, w, h);
}

export function startEnding({ scene, camera, hero, world, audio, crow, dialog, finish }) {
  const canvas = dialog.querySelector('canvas'), c = canvas.getContext('2d');
  const title = dialog.querySelector('.ending-title'), veil = dialog.querySelector('.ending-veil');
  const origin = hero.root.position.clone(), rotation = camera.quaternion.clone(), eye = camera.position.clone();
  const facing = hero.facing(), holding = hero.isHolding();
  const lights = [];
  scene.traverse(o => { if (o.isLight && !o.userData.noDim) lights.push([o, o.intensity]); });
  const set = stage(scene);
  const frames = world.frames.filter(f => Math.abs(f.center.x) < 4);
  const startVisible = hero.root.visible;
  let time = 0, lastBeat = -1, ended = false, onRoof = false;
  function stop() {
    if (ended) return;
    ended = true;
    dialog.close();
    dialog.oncancel = null;
    dialog.querySelector('button').onclick = null;
    document.body.classList.remove('birthday-film');
    audio.duck(false);
    crow?.reset();
    set.dispose();
    lights.forEach(([light, base]) => { light.intensity = base; });
    hero.root.visible = startVisible;
    hero.root.position.copy(origin);
    hero.setFacing(facing);
    if (hero.isHolding() !== holding) hero.toggleHolding();
    hero.settle();
    camera.position.copy(eye);
    camera.quaternion.copy(rotation);
    finish();
  }
  dialog.oncancel = e => { e.preventDefault(); stop(); };
  dialog.querySelector('button').onclick = stop;
  document.body.classList.add('birthday-film');
  dialog.showModal();
  audio.duck(true);
  function update(dt) {
    if (ended || document.hidden) return;
    time += dt;
    if (time >= END_TIME) { stop(); return; }
    const t = time * 2, shot = shotAt(t);
    const beat = Math.floor(t * 2);
    if (beat !== lastBeat && audio.musicOn) audio.endingNote(beat);
    lastBeat = beat;
    set.update(t);
    const brightness = 1 - 0.89 * pulse(t, 0, 24, 7);
    lights.forEach(([light, base]) => { light.intensity = base * brightness; });
    const portrait = camera.aspect < 0.85;
    const root = hero.root;
    root.visible = shot === 'terrace' || shot === 'castle';
    if (root.visible) {
      if (!onRoof) {
        hero.setFacing(heading);
        const side = hero.lead() === 'boy' ? -0.475 : 0.375;
        root.position.set(side * Math.cos(heading), 10.95, -10 - side * Math.sin(heading));
        hero.settle();
        // Finish fading any hall wave before the first visible rooftop frame.
        for (let i = 0; i < 5; i++) hero.animate(0.04, t, false, false, true);
        onRoof = true;
      }
      if (t >= 44 && !hero.isHolding()) hero.toggleHolding();
      hero.animate(Math.min(dt, 0.05), t, false, false, true);
    }
    if (shot === 'path') {
      const k = ease(t, 0, 23);
      camera.position.set(0.38 * Math.sin(t * 0.24), 2.45 - k * 1.56, -38 + k * 10);
      camera.lookAt(0, 0.7 + 4 * ease(t, 18, 24), camera.position.z + 5);
    } else if (shot === 'rise') {
      const k = ease(t, 24, 39);
      camera.position.set(4.25 + 2 * (1 - k), 2.5 + k * 20, THREE.MathUtils.lerp(portrait ? 31 : 23, -5, k));
      camera.lookAt(0, 5 + k * 7, -10 * k);
    } else if (shot === 'terrace') {
      camera.position.set(...orbitAt(t, portrait));
      camera.lookAt(0, 11.95 + ease(t, 48, 54) * (portrait ? 0.84 : 0.59), -10);
    } else {
      const k = ease(t, 80, SCORE_END);
      camera.position.set(4 + 8 * k, 14 + 10 * k, (portrait ? 32 : 21) + 14 * k);
      camera.lookAt(0, 10, -5);
    }
    crow?.ending(t, camera);
    const w = innerWidth, h = innerHeight;
    const ratio = Math.min(1.5, devicePixelRatio, 1600 / Math.max(w, h));
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio);
    }
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    sky(c, t, w, h, frames);
    title.style.opacity = pulse(t, 71, SCORE_END, 1.5);
    veil.style.opacity = veilAt(t);
  }
  update(0);
  return { update, stop };
}
