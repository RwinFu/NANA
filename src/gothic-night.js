// The gothic night of the nocturnal birthday house: what sits around the castle and over it.
//
// Only the nocturnal edition calls `addGothicNight` (see src/main.js). It adds, in one place:
//   - a storm that flashes now and then (a short cold lightning bloom over the whole scene),
//   - a deep snowfall in three layers (far flakes, near flakes that gust, and frost glints on the ground),
//   - white snow caps on the bare branches,
//   - a faint aurora behind the castle, moving slowly through violet and teal,
//   - violet-blue torches with flickering flames beside the garden path,
//   - bare, gnarled trees along the garden edges,
//   - a birthday touch at the fountain square: black and gold balloons and a small cake on a stone stand,
//   - a bell chime when the couple reaches the castle (`ringBells`).
//
// Everything is built from plain shapes and canvas textures, so the page needs no new files and the rest of
// the scene is not touched. The positions come from LAYOUT, so they stay inside the garden walls.

import * as THREE from 'three';
import { LAYOUT } from './world.js';

// Budget for the whole snowfall. Kept as numbers so tests/gothic-night.test.js can hold them.
export const SNOW_LAYERS = Object.freeze({ far: 2600, near: 240, glints: 520 });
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
function bareTree(seed, snowCapGeo, snowCapMat) {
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
    if (depth <= 0) {
      // a soft cap of snow on the last twig
      const cap = new THREE.Mesh(snowCapGeo, snowCapMat);
      cap.position.y = len;
      cap.scale.set(1.5 + radius * 6, 0.45, 1.5 + radius * 6);
      parent.add(cap);
      return;
    }
    for (let i = 0; i < 2 + (depth > 2 ? 1 : 0); i += 1) {
      const branch = new THREE.Group();
      branch.position.y = len * (0.7 + 0.25 * rnd());
      branch.rotation.set((rnd() - 0.5) * 0.9, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.9 + (i ? 0.5 : -0.5));
      m.add(branch);
      limb(branch, len * (0.62 + 0.15 * rnd()), radius * 0.55, depth - 1);
    }
  };
  limb(group, 3.2, 0.2, 3);
  // a crown of snow along the trunk's top
  const crown = new THREE.Mesh(snowCapGeo, snowCapMat);
  crown.position.y = 3.2;
  crown.scale.set(0.9, 0.35, 0.9);
  group.add(crown);
  return group;
}

// Footprints of the things that stand in the garden, so the couple walks round them: the cake stand by the fountain.
export const GARDEN_SOLIDS = Object.freeze([
  { x: LAYOUT.fountainSquare.x + 2.1, z: LAYOUT.fountainSquare.z + 0.6, r: 0.6, h: 1.4 },
]);

export function addGothicNight(scene) {
  const disposables = [];
  const track = (o) => {
    disposables.push(o);
    return o;
  };

  // ---- 1. storm: a cold ambient flash that blooms and fades ----------------------------------
  const flash = new THREE.AmbientLight('#dfe6ff', 0);
  flash.userData.noDim = true; // the candle show's hall dimming leaves the storm alone
  scene.add(flash);
  let nextFlash = 6;
  let flashLevel = 0;
  let flashTime = 0;

  // ---- 4. snow: far flakes, near gusting flakes, and frost glints on the ground ----------------
  const flakeTex = track(glowTexture('rgba(255,255,255,1)', 'rgba(232,238,255,0.55)'));
  const makeFlakes = (count, minSpeed, spread) => {
    const pos = new Float32Array(count * 3);
    const speed = new Float32Array(count);
    for (let i = 0; i < count; i += 1) {
      pos[i * 3] = (Math.random() * 2 - 1) * SNOW_BOX.x;
      pos[i * 3 + 1] = Math.random() * SNOW_BOX.yTop;
      pos[i * 3 + 2] = SNOW_BOX.zFar + Math.random() * (SNOW_BOX.zNear - SNOW_BOX.zFar);
      speed[i] = minSpeed + Math.random() * spread;
    }
    return { pos, speed, count };
  };
  const far = makeFlakes(SNOW_LAYERS.far, 0.8, 0.5);
  const near = makeFlakes(SNOW_LAYERS.near, 1.9, 0.9);
  const flakeLayer = (layer, size, opacity) => {
    const geo = track(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(layer.pos, 3));
    const mat = track(new THREE.PointsMaterial({
      color: '#f4f6ff', size, map: flakeTex, transparent: true, opacity, depthWrite: false, sizeAttenuation: true,
    }));
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    scene.add(points);
    return { geo, mat, layer };
  };
  const farLayer = flakeLayer(far, 0.07, 0.75);
  const nearLayer = flakeLayer(near, 0.22, 0.9);

  // frost glints: small bright points lying on the garden ground, twinkling through their colour
  const glintPos = new Float32Array(SNOW_LAYERS.glints * 3);
  const glintPhase = new Float32Array(SNOW_LAYERS.glints);
  const glintColor = new Float32Array(SNOW_LAYERS.glints * 3);
  for (let i = 0; i < SNOW_LAYERS.glints; i += 1) {
    glintPos[i * 3] = (Math.random() * 2 - 1) * LAYOUT.gardenHalfWidth;
    glintPos[i * 3 + 1] = 0.04;
    glintPos[i * 3 + 2] = Math.random() * LAYOUT.gardenDepth;
    glintPhase[i] = Math.random() * Math.PI * 2;
  }
  const glintGeo = track(new THREE.BufferGeometry());
  glintGeo.setAttribute('position', new THREE.BufferAttribute(glintPos, 3));
  glintGeo.setAttribute('color', new THREE.BufferAttribute(glintColor, 3));
  const glintMat = track(new THREE.PointsMaterial({
    size: 0.12, vertexColors: true, map: flakeTex, transparent: true, opacity: 0.9, depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  const glints = new THREE.Points(glintGeo, glintMat);
  glints.frustumCulled = false;
  scene.add(glints);

  // a faint aurora far behind the castle: a shaded curtain that drifts through violet and teal
  const auroraMat = track(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      float wave(float x, float t) {
        return sin(x * 3.1 + t) * 0.5 + sin(x * 7.3 - t * 1.7) * 0.25 + sin(x * 13.1 + t * 0.6) * 0.125;
      }
      void main() {
        float ridge = 0.55 + wave(vUv.x * 6.283, uTime * 0.35) * 0.35;
        float band = smoothstep(ridge - 0.28, ridge, vUv.y) * (1.0 - smoothstep(ridge, ridge + 0.32, vUv.y));
        float shimmer = 0.6 + 0.4 * sin(vUv.x * 40.0 + uTime * 2.0 + vUv.y * 9.0);
        vec3 violet = vec3(0.45, 0.30, 0.85);
        vec3 teal = vec3(0.25, 0.85, 0.80);
        vec3 col = mix(violet, teal, smoothstep(0.2, 0.8, vUv.x + 0.15 * sin(uTime * 0.4)));
        float fadeEdges = smoothstep(0.0, 0.15, vUv.x) * (1.0 - smoothstep(0.85, 1.0, vUv.x));
        gl_FragColor = vec4(col * band * shimmer * fadeEdges * 0.55, band * fadeEdges * 0.5);
      }`,
  }));
  const aurora = new THREE.Mesh(track(new THREE.PlaneGeometry(340, 90, 1, 1)), auroraMat);
  aurora.position.set(0, 60, -170);
  scene.add(aurora);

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
  const capGeo = track(new THREE.SphereGeometry(0.22, 12, 8));
  const capMat = track(new THREE.MeshStandardMaterial({ color: '#eef2ff', roughness: 0.85 }));
  treeSpots.forEach(([x, z], i) => {
    const tree = bareTree(31 + i * 97, capGeo, capMat);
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

    // wind: a slow base with occasional gusts that push the near flakes sideways
    const gust = Math.max(0, Math.sin(t * 0.23) * 0.5 + Math.sin(t * 0.61) * 0.3 + 0.2);
    const drift = (layer, wind) => {
      const { pos, speed, count } = layer;
      for (let i = 0; i < count; i += 1) {
        const k = i * 3;
        pos[k + 1] -= speed[i] * dt;
        pos[k] += (wind + Math.sin(t * 0.7 + i) * 0.12) * dt;
        if (pos[k + 1] < 0) pos[k + 1] = SNOW_BOX.yTop;
        if (pos[k] > SNOW_BOX.x) pos[k] -= SNOW_BOX.x * 2;
        else if (pos[k] < -SNOW_BOX.x) pos[k] += SNOW_BOX.x * 2;
      }
    };
    drift(far, 0.3 + gust * 0.4);
    drift(near, 0.6 + gust * 1.6);
    farLayer.geo.attributes.position.needsUpdate = true;
    nearLayer.geo.attributes.position.needsUpdate = true;

    // glints: each one twinkles on its own phase, the same white-blue as frost in the moon
    for (let i = 0; i < SNOW_LAYERS.glints; i += 1) {
      const b = Math.pow(Math.max(0, Math.sin(t * 2.2 + glintPhase[i])), 6);
      const k = i * 3;
      glintColor[k] = 0.35 + 0.65 * b;
      glintColor[k + 1] = 0.45 + 0.55 * b;
      glintColor[k + 2] = 0.7 + 0.3 * b;
    }
    glintGeo.attributes.color.needsUpdate = true;

    auroraMat.uniforms.uTime.value = t;

    // torches: each flame breathes at its own rhythm
    for (const { flame, phase } of torches) {
      const f = 1 + 0.12 * Math.sin(t * 9 + phase) + 0.08 * Math.sin(t * 17.3 + phase * 2);
      flame.scale.set(1.6 * f, 1.6 * f * (1 + 0.1 * Math.sin(t * 6 + phase)), 1);
    }
    cakeFlame.scale.setScalar(0.35 * (1 + 0.1 * Math.sin(t * 11)));
    farLayer.mat.opacity = 0.7 + flashLevel * 0.2;
  }

  return {
    update,
    dispose() {
      scene.remove(flash, ...scene.children.filter((o) => disposables.includes(o.geometry)));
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
