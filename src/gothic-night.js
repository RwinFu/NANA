// The gothic night of the nocturnal birthday house: what sits around the castle and over it.
//
// Only the nocturnal edition calls `addGothicNight` (see src/main.js). It adds, in one place:
//   - a storm that flashes now and then (a short cold lightning bloom over the whole scene),
//   - falling snow over the garden and the front of the castle,
//   - violet-blue torches with flickering flames beside the garden path,
//   - bare, gnarled trees along the garden edges,
//   - a birthday touch at the fountain square: black and gold balloons and a small cake on a stone stand,
//   - a bell chime when the couple reaches the castle (`ringBells`).
//
// Everything is built from plain shapes and canvas textures, so the page needs no new files and the rest of
// the scene is not touched. The positions come from LAYOUT, so they stay inside the garden walls.

import * as THREE from 'three';
import { LAYOUT } from './world.js';

const SNOW_COUNT = 1400;
const SNOW_BOX = { x: 26, yTop: 18, zNear: 28, zFar: -30 };

function glowTexture(inner, outer) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, inner);
  g.addColorStop(0.35, outer);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// A gnarled tree with no leaves: a tapered trunk and branches that split, shorter each time.
function bareTree(seed) {
  const group = new THREE.Group();
  const bark = new THREE.MeshStandardMaterial({ color: '#2b2330', roughness: 0.95 });
  let s = seed;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const limb = (parent, len, radius, depth) => {
    const geo = new THREE.CylinderGeometry(radius * 0.6, radius, len, 6);
    geo.translate(0, len / 2, 0);
    const m = new THREE.Mesh(geo, bark);
    parent.add(m);
    if (depth <= 0) return;
    for (let i = 0; i < 2 + (depth > 2 ? 1 : 0); i += 1) {
      const branch = new THREE.Group();
      branch.position.y = len * (0.7 + 0.25 * rnd());
      branch.rotation.set((rnd() - 0.5) * 0.9, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.9 + (i ? 0.5 : -0.5));
      m.add(branch);
      limb(branch, len * (0.62 + 0.15 * rnd()), radius * 0.55, depth - 1);
    }
  };
  limb(group, 3.2, 0.2, 3);
  return group;
}

export function addGothicNight(scene) {
  const disposables = [];
  const track = (o) => {
    disposables.push(o);
    return o;
  };

  // ---- 1. storm: a cold ambient flash that blooms and fades ----------------------------------
  const flash = new THREE.AmbientLight('#dfe6ff', 0);
  scene.add(flash);
  let nextFlash = 6;
  let flashLevel = 0;
  let flashTime = 0;

  // ---- 4. snow ---------------------------------------------------------------------------------
  const snowPos = new Float32Array(SNOW_COUNT * 3);
  const snowSpeed = new Float32Array(SNOW_COUNT);
  for (let i = 0; i < SNOW_COUNT; i += 1) {
    snowPos[i * 3] = (Math.random() * 2 - 1) * SNOW_BOX.x;
    snowPos[i * 3 + 1] = Math.random() * SNOW_BOX.yTop;
    snowPos[i * 3 + 2] = SNOW_BOX.zFar + Math.random() * (SNOW_BOX.zNear - SNOW_BOX.zFar);
    snowSpeed[i] = 0.9 + Math.random() * 1.1;
  }
  const snowGeo = track(new THREE.BufferGeometry());
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowMat = track(new THREE.PointsMaterial({
    color: '#f2f4ff', size: 0.085, transparent: true, opacity: 0.85, depthWrite: false,
    map: glowTexture('rgba(255,255,255,1)', 'rgba(230,236,255,0.6)'),
  }));
  const snow = new THREE.Points(snowGeo, snowMat);
  snow.frustumCulled = false;
  scene.add(snow);

  // ---- 3. violet-blue torches along the garden path ------------------------------------------
  const flameTex = track(glowTexture('rgba(255,255,255,1)', 'rgba(150,120,255,0.55)'));
  const flameMat = (color) => track(new THREE.SpriteMaterial({
    map: flameTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  }));
  const ironMat = track(new THREE.MeshStandardMaterial({ color: '#1d1a26', roughness: 0.7, metalness: 0.4 }));
  const torchX = LAYOUT.gardenHalfWidth - 3.5;
  const torches = [];
  [[-torchX, 14], [torchX, 14], [-torchX, 3], [torchX, 3]].forEach(([x, z], i) => {
    const stand = new THREE.Group();
    stand.position.set(x, 0, z);
    const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.07, 0.11, 2.1, 8)), ironMat);
    pole.position.y = 1.05;
    const bowl = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.12, 0.25, 10)), ironMat);
    bowl.position.y = 2.2;
    stand.add(pole, bowl);
    const colour = i % 2 ? '#8fd4ff' : '#b49bff';
    const flame = new THREE.Sprite(flameMat(colour));
    flame.position.y = 2.7;
    flame.scale.setScalar(1.6);
    stand.add(flame);
    scene.add(stand);
    torches.push({ flame, phase: i * 1.7 });
  });

  // ---- 5. bare trees along the garden edges --------------------------------------------------
  const treeSpots = [[-LAYOUT.gardenHalfWidth + 2.2, 20], [LAYOUT.gardenHalfWidth - 2.2, 22], [-LAYOUT.gardenHalfWidth + 2.6, 4], [LAYOUT.gardenHalfWidth - 2.8, 6]];
  treeSpots.forEach(([x, z], i) => {
    const tree = bareTree(31 + i * 97);
    tree.position.set(x, 0, z);
    tree.rotation.y = i * 1.3;
    tree.scale.setScalar(1.1 + (i % 2) * 0.25);
    scene.add(tree);
  });

  // ---- 6. birthday touch at the fountain square: balloons and a small cake --------------------
  const sq = LAYOUT.fountainSquare;
  const balloonColours = ['#1b1622', '#d9a441', '#1b1622', '#e8c77a', '#2a2233'];
  balloonColours.forEach((c, i) => {
    const ang = (i / balloonColours.length) * Math.PI * 2;
    const bx = sq.x + Math.cos(ang) * 1.1;
    const bz = sq.z + Math.sin(ang) * 1.1;
    const by = 3.2 + (i % 2) * 0.5;
    const string = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.008, 0.008, by, 4)),
      track(new THREE.MeshBasicMaterial({ color: '#cfc6d8' }))
    );
    string.position.set(bx, by / 2, bz);
    scene.add(string);
    const ball = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.28, 16, 12)),
      track(new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0.1 }))
    );
    ball.scale.y = 1.2;
    ball.position.set(bx, by + 0.3, bz);
    scene.add(ball);
  });
  // a small stone stand with a cake: two tiers and a gold candle
  const stand = new THREE.Mesh(track(new THREE.CylinderGeometry(0.42, 0.5, 0.9, 12)), track(new THREE.MeshStandardMaterial({ color: '#5a5366', roughness: 0.9 })));
  stand.position.set(sq.x + 2.1, 0.45, sq.z + 0.6);
  scene.add(stand);
  const cakeLower = new THREE.Mesh(track(new THREE.CylinderGeometry(0.36, 0.36, 0.22, 16)), track(new THREE.MeshStandardMaterial({ color: '#f3e2e8', roughness: 0.6 })));
  cakeLower.position.set(sq.x + 2.1, 1.01, sq.z + 0.6);
  const cakeUpper = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.24, 0.18, 16)), track(new THREE.MeshStandardMaterial({ color: '#b86a8b', roughness: 0.6 })));
  cakeUpper.position.set(sq.x + 2.1, 1.2, sq.z + 0.6);
  const candle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 6)), track(new THREE.MeshStandardMaterial({ color: '#edc77d', metalness: 0.6, roughness: 0.3 })));
  candle.position.set(sq.x + 2.1, 1.38, sq.z + 0.6);
  const cakeFlame = new THREE.Sprite(flameMat('#ffd77a'));
  cakeFlame.position.set(sq.x + 2.1, 1.55, sq.z + 0.6);
  cakeFlame.scale.setScalar(0.35);
  scene.add(cakeLower, cakeUpper, candle, cakeFlame);

  // ---- update ----------------------------------------------------------------------------------
  function update(dt, t) {
    // storm: a double flicker, then a long dark wait
    if (t >= nextFlash) {
      flashTime = t;
      flashLevel = 1;
      nextFlash = t + 8 + Math.random() * 9;
    }
    const since = t - flashTime;
    let level = 0;
    if (since < 0.12) level = 1;
    else if (since < 0.22) level = 0.25;
    else if (since < 0.34) level = 0.9;
    else if (since < 0.9) level = Math.max(0, 0.9 * (1 - (since - 0.34) / 0.56));
    flash.intensity = level * 1.4;
    flashLevel = level;

    // snow: fall, drift, wrap to the top
    for (let i = 0; i < SNOW_COUNT; i += 1) {
      const k = i * 3;
      snowPos[k + 1] -= snowSpeed[i] * dt;
      snowPos[k] += Math.sin(t * 0.7 + i) * 0.12 * dt;
      if (snowPos[k + 1] < 0) snowPos[k + 1] = SNOW_BOX.yTop;
    }
    snowGeo.attributes.position.needsUpdate = true;

    // torches: each flame breathes at its own rhythm
    for (const { flame, phase } of torches) {
      const f = 1 + 0.12 * Math.sin(t * 9 + phase) + 0.08 * Math.sin(t * 17.3 + phase * 2);
      flame.scale.set(1.6 * f, 1.6 * f * (1 + 0.1 * Math.sin(t * 6 + phase)), 1);
    }
    cakeFlame.scale.setScalar(0.35 * (1 + 0.1 * Math.sin(t * 11)));
    snowMat.opacity = 0.8 + flashLevel * 0.15;
  }

  return {
    update,
    dispose() {
      scene.remove(flash, snow);
      disposables.forEach((o) => o.dispose?.());
    },
  };
}

// A soft chime for the castle's arrival: three bell strikes built from a few inharmonic partials.
// Needs a user gesture to have happened already (the portal tap does that), so it is silent if the browser refuses.
let bellCtx = null;
export function ringBells() {
  try {
    bellCtx = bellCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (bellCtx.state === 'suspended') bellCtx.resume();
    const now = bellCtx.currentTime + 0.05;
    [0, 0.9, 1.8].forEach((offset, strike) => {
      const base = strike === 1 ? 523.25 : 659.25;
      [[1, 0.35], [2.76, 0.18], [5.4, 0.08]].forEach(([ratio, gain]) => {
        const osc = bellCtx.createOscillator();
        const env = bellCtx.createGain();
        osc.type = 'sine';
        osc.frequency.value = base * ratio;
        env.gain.setValueAtTime(0, now + offset);
        env.gain.linearRampToValueAtTime(gain * 0.5, now + offset + 0.01);
        env.gain.exponentialRampToValueAtTime(0.0001, now + offset + 2.6);
        osc.connect(env).connect(bellCtx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 2.7);
      });
    });
  } catch {
    // no audio in this browser: the castle still opens
  }
}
