// The gothic night of the nocturnal birthday house: what sits around the castle and over it.
//
// Only the nocturnal edition calls `addGothicNight` (see src/main.js). It adds, in one place:
//   - a storm that flashes now and then, with delayed, stereo-spatialised thunder,
//   - a layered night rain, wet stone and puddles that catch the garden lights,
//   - drifting ground mist between the trees,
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

// One combined far/near rain budget, kept low enough for mobile GPUs.
export const RAIN_LAYERS = Object.freeze({ far: 640, near: 240 });
export const DAWN_TIMING = Object.freeze({ waitSeconds: 360, transitionSeconds: 180 });
const WEATHER_BOX = { x: 26, yTop: 18, zNear: 28, zFar: -30 };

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

// Footprints of the things that stand in the garden, so the couple walks round them: the cake stand by the fountain.
export const GARDEN_SOLIDS = Object.freeze([
  { x: LAYOUT.fountainSquare.x + 2.1, z: LAYOUT.fountainSquare.z + 0.6, r: 0.6, h: 1.4 },
]);

export function addGothicNight(scene, world = null, audio = null) {
  const disposables = [];
  const track = (o) => {
    disposables.push(o);
    return o;
  };
  const sceneObjects = [];
  const addToScene = (...objects) => {
    scene.add(...objects);
    sceneObjects.push(...objects);
  };

  // ---- 1. storm: a cold ambient flash that blooms and fades ----------------------------------
  const flash = new THREE.AmbientLight('#dfe6ff', 0);
  flash.userData.noDim = true; // the candle show's hall dimming leaves the storm alone
  addToScene(flash);
  let nextFlash = 6;
  let flashLevel = 0;
  let flashTime = 0;
  let activeElapsed = 0;
  let dawnProgress = 0;
  const smoothstep = (value) => {
    const k = THREE.MathUtils.clamp(value, 0, 1);
    return k * k * (3 - 2 * k);
  };

  // ---- 2. rain, wet ground and low drifting mist ---------------------------------------------
  const makeRainLayer = (count, minSpeed, speedSpread, minLength, lengthSpread) => {
    const pos = new Float32Array(count * 6);
    const speed = new Float32Array(count);
    const length = new Float32Array(count);
    const x = new Float32Array(count);
    const y = new Float32Array(count);
    const z = new Float32Array(count);
    for (let i = 0; i < count; i += 1) {
      x[i] = (Math.random() * 2 - 1) * WEATHER_BOX.x;
      y[i] = Math.random() * WEATHER_BOX.yTop;
      z[i] = WEATHER_BOX.zFar + Math.random() * (WEATHER_BOX.zNear - WEATHER_BOX.zFar);
      speed[i] = minSpeed + Math.random() * speedSpread;
      length[i] = minLength + Math.random() * lengthSpread;
      const k = i * 6;
      pos[k] = x[i]; pos[k + 1] = y[i]; pos[k + 2] = z[i];
      pos[k + 3] = x[i] + 0.035; pos[k + 4] = y[i] - length[i]; pos[k + 5] = z[i];
    }
    return { pos, speed, length, x, y, z, count };
  };
  const makeRainMesh = (layer, opacity) => {
    const geometry = track(new THREE.BufferGeometry());
    geometry.setAttribute('position', new THREE.BufferAttribute(layer.pos, 3));
    const material = track(new THREE.LineBasicMaterial({
      color: '#c4d6ef', transparent: true, opacity, depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    const lines = new THREE.LineSegments(geometry, material);
    lines.frustumCulled = false;
    addToScene(lines);
    return { ...layer, geometry, material, lines };
  };
  const farRain = makeRainMesh(makeRainLayer(RAIN_LAYERS.far, 7.5, 3.8, 0.12, 0.15), 0.28);
  const nearRain = makeRainMesh(makeRainLayer(RAIN_LAYERS.near, 12, 6, 0.28, 0.26), 0.56);

  // Broad, soft sprites make the mist read as moving ribbons between tree trunks rather than a flat fog wall.
  const mistCanvas = document.createElement('canvas');
  mistCanvas.width = 256; mistCanvas.height = 96;
  const mistCtx = mistCanvas.getContext('2d');
  const mistGradient = mistCtx.createRadialGradient(128, 48, 8, 128, 48, 126);
  mistGradient.addColorStop(0, 'rgba(220,226,245,0.34)');
  mistGradient.addColorStop(0.42, 'rgba(196,204,229,0.18)');
  mistGradient.addColorStop(1, 'rgba(180,190,220,0)');
  mistCtx.fillStyle = mistGradient; mistCtx.fillRect(0, 0, 256, 96);
  const mistTexture = track(new THREE.CanvasTexture(mistCanvas));
  mistTexture.colorSpace = THREE.SRGBColorSpace;
  const fogBanks = [];
  [[-5.8, 5.5], [5.4, 8.5], [-4.6, 13.5], [5.8, 17.5], [-6.2, 22], [3.8, 24.5]].forEach(([x, z], i) => {
    const material = track(new THREE.SpriteMaterial({
      map: mistTexture, color: '#c3c6df', transparent: true, opacity: 0.2,
      depthWrite: false, fog: false, blending: THREE.NormalBlending,
    }));
    const sprite = new THREE.Sprite(material);
    sprite.position.set(x, 0.7 + (i % 3) * 0.18, z);
    sprite.scale.set(17 + (i % 2) * 3, 3.2 + (i % 3) * 0.45, 1);
    addToScene(sprite);
    fogBanks.push({ sprite, x, z, phase: i * 1.7, baseOpacity: 0.2 });
  });

  // Rain-darkened puddles and long, soft highlights reflect the lamps and lightning on the path.
  const puddleGeo = track(new THREE.CircleGeometry(1, 28));
  const puddleMat = track(new THREE.MeshPhysicalMaterial({
    color: '#56677f', metalness: 0.38, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08,
    transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide,
  }));
  const reflectionGeo = track(new THREE.PlaneGeometry(0.82, 0.12));
  const reflectionTex = track(glowTexture('rgba(255,232,202,0.78)', 'rgba(145,178,225,0.16)'));
  const reflectionMat = track(new THREE.MeshBasicMaterial({
    map: reflectionTex, color: '#b8cbed', transparent: true, opacity: 0.34,
    depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  }));
  const puddleSpots = [];
  for (let i = 0; i < 8; i += 1) {
    puddleSpots.push({ x: 0.55 * Math.sin(i * 2.17) + 0.18, z: 2.5 + i * 2.75, y: 0.084, rx: 0.42 + (i % 3) * 0.1, rz: 0.22 + (i % 2) * 0.08 });
  }
  const square = LAYOUT.fountainSquare;
  puddleSpots.push(
    { x: square.x - 3.1, z: square.z - 1.8, y: 0.027, rx: 0.72, rz: 0.34 },
    { x: square.x + 2.8, z: square.z - 1.1, y: 0.027, rx: 0.62, rz: 0.3 },
    { x: square.x - 1.9, z: square.z + 2.6, y: 0.027, rx: 0.58, rz: 0.28 },
    { x: square.x + 3.3, z: square.z + 2.2, y: 0.027, rx: 0.66, rz: 0.32 },
  );
  const puddles = new THREE.InstancedMesh(puddleGeo, puddleMat, puddleSpots.length);
  const reflections = new THREE.InstancedMesh(reflectionGeo, reflectionMat, puddleSpots.length);
  const puddleDummy = new THREE.Object3D();
  puddleSpots.forEach((spot, i) => {
    puddleDummy.position.set(spot.x, spot.y, spot.z);
    puddleDummy.rotation.set(-Math.PI / 2, 0, (i % 3) * 0.24);
    puddleDummy.scale.set(spot.rx, spot.rz, 1);
    puddleDummy.updateMatrix(); puddles.setMatrixAt(i, puddleDummy.matrix);
    puddleDummy.position.y = spot.y + 0.007;
    puddleDummy.scale.set(spot.rx * 0.9, 0.085 + (i % 2) * 0.025, 1);
    puddleDummy.updateMatrix(); reflections.setMatrixAt(i, puddleDummy.matrix);
  });
  puddles.instanceMatrix.needsUpdate = true;
  reflections.instanceMatrix.needsUpdate = true;
  addToScene(puddles, reflections);
  const rippleGeo = track(new THREE.TorusGeometry(0.13, 0.006, 5, 24));
  const ripples = [];
  [1, 4, 7, 9].forEach((spotIndex, i) => {
    const material = track(new THREE.MeshBasicMaterial({ color: '#c5d8f0', transparent: true, opacity: 0.18, depthWrite: false }));
    const ring = new THREE.Mesh(rippleGeo, material);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(puddleSpots[spotIndex].x, puddleSpots[spotIndex].y + 0.012, puddleSpots[spotIndex].z);
    addToScene(ring);
    ripples.push({ ring, phase: i * 0.23 });
  });

  // a faint aurora far behind the castle: a shaded curtain that drifts through violet and teal
  const auroraMat = track(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uDawn: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime;
      uniform float uDawn;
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
        float nightFade = 1.0 - uDawn * 0.98;
        gl_FragColor = vec4(col * band * shimmer * fadeEdges * 0.55 * nightFade, band * fadeEdges * 0.5 * nightFade);
      }`,
  }));
  const aurora = new THREE.Mesh(track(new THREE.PlaneGeometry(340, 90, 1, 1)), auroraMat);
  aurora.position.set(0, 60, -170);
  addToScene(aurora);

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
    addToScene(stand);
    torches.push({ flame, phase: i * 1.7 });
  });

  // ---- 5. bare trees along the garden edges --------------------------------------------------
  const treeSpots = [[-LAYOUT.gardenHalfWidth + 2.2, 20], [LAYOUT.gardenHalfWidth - 2.2, 22], [-LAYOUT.gardenHalfWidth + 2.6, 4], [LAYOUT.gardenHalfWidth - 2.8, 6]];
  treeSpots.forEach(([x, z], i) => {
    const tree = bareTree(31 + i * 97);
    tree.position.set(x, 0, z);
    tree.rotation.y = i * 1.3;
    tree.scale.setScalar(1.1 + (i % 2) * 0.25);
    addToScene(tree);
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
    addToScene(string);
    const ball = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.28, 16, 12)),
      track(new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0.1 }))
    );
    ball.scale.y = 1.2;
    ball.position.set(bx, by + 0.3, bz);
    addToScene(ball);
  });
  // a small stone stand with a cake: two tiers and a gold candle
  const stand = new THREE.Mesh(track(new THREE.CylinderGeometry(0.42, 0.5, 0.9, 12)), track(new THREE.MeshStandardMaterial({ color: '#5a5366', roughness: 0.9 })));
  stand.position.set(sq.x + 2.1, 0.45, sq.z + 0.6);
  addToScene(stand);
  const cakeLower = new THREE.Mesh(track(new THREE.CylinderGeometry(0.36, 0.36, 0.22, 16)), track(new THREE.MeshStandardMaterial({ color: '#f3e2e8', roughness: 0.6 })));
  cakeLower.position.set(sq.x + 2.1, 1.01, sq.z + 0.6);
  const cakeUpper = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.24, 0.18, 16)), track(new THREE.MeshStandardMaterial({ color: '#b86a8b', roughness: 0.6 })));
  cakeUpper.position.set(sq.x + 2.1, 1.2, sq.z + 0.6);
  const candle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 6)), track(new THREE.MeshStandardMaterial({ color: '#edc77d', metalness: 0.6, roughness: 0.3 })));
  candle.position.set(sq.x + 2.1, 1.38, sq.z + 0.6);
  const cakeFlame = new THREE.Sprite(flameMat('#ffd77a'));
  cakeFlame.position.set(sq.x + 2.1, 1.55, sq.z + 0.6);
  cakeFlame.scale.setScalar(0.35);
  addToScene(cakeLower, cakeUpper, candle, cakeFlame);

  // ---- update ----------------------------------------------------------------------------------
  function update(dt, t, active = false) {
    if (active) {
      activeElapsed += dt;
      dawnProgress = smoothstep((activeElapsed - DAWN_TIMING.waitSeconds) / DAWN_TIMING.transitionSeconds);
      world?.setDawn?.(dawnProgress);
    }
    // Storm flashes become less frequent and stop as the garden reaches dawn.
    if (dawnProgress < 0.9 && t >= nextFlash) {
      flashTime = t;
      nextFlash = t + 8 + Math.random() * 9;
      if (active && audio?.thunder) audio.thunder(Math.sin(t * 0.31) * 0.72, 0.55 + Math.random() * 0.9);
    }
    const since = t - flashTime;
    let level = 0;
    if (since < 0.12) level = 1;
    else if (since < 0.22) level = 0.25;
    else if (since < 0.34) level = 0.9;
    else if (since < 0.9) level = Math.max(0, 0.9 * (1 - (since - 0.34) / 0.56));
    flash.intensity = level * 1.4;
    flashLevel = level;

    // The gust is slow and irregular: rain slants with it, while the mist drifts more gently.
    const gust = Math.sin(t * 0.23) * 0.62 + Math.sin(t * 0.61 + 0.7) * 0.34;
    const dawn = dawnProgress;
    const driftRain = (layer, horizontalWind) => {
      for (let i = 0; i < layer.count; i += 1) {
        layer.y[i] -= layer.speed[i] * dt;
        layer.x[i] += horizontalWind * dt + Math.sin(t * 0.8 + i) * 0.018 * dt;
        if (layer.y[i] < 0) {
          layer.y[i] = WEATHER_BOX.yTop;
          layer.x[i] = (Math.random() * 2 - 1) * WEATHER_BOX.x;
          layer.z[i] = WEATHER_BOX.zFar + Math.random() * (WEATHER_BOX.zNear - WEATHER_BOX.zFar);
        }
        if (layer.x[i] > WEATHER_BOX.x) layer.x[i] -= WEATHER_BOX.x * 2;
        else if (layer.x[i] < -WEATHER_BOX.x) layer.x[i] += WEATHER_BOX.x * 2;
        const k = i * 6;
        layer.pos[k] = layer.x[i]; layer.pos[k + 1] = layer.y[i]; layer.pos[k + 2] = layer.z[i];
        layer.pos[k + 3] = layer.x[i] + horizontalWind * 0.035; layer.pos[k + 4] = layer.y[i] - layer.length[i]; layer.pos[k + 5] = layer.z[i];
      }
      layer.geometry.attributes.position.needsUpdate = true;
    };
    driftRain(farRain, 0.55 + gust * 0.5);
    driftRain(nearRain, 1.05 + gust * 1.15);
    farRain.material.opacity = 0.28 * (1 - dawn * 0.42);
    nearRain.material.opacity = 0.56 * (1 - dawn * 0.42);
    fogBanks.forEach(({ sprite, x, z, phase, baseOpacity }) => {
      sprite.position.x = x + Math.sin(t * 0.11 + phase) * 1.7;
      sprite.position.z = z + Math.cos(t * 0.09 + phase) * 1.25;
      sprite.position.y = 0.62 + Math.sin(t * 0.22 + phase) * 0.18;
      sprite.material.opacity = baseOpacity * (1 - dawn * 0.68);
    });
    ripples.forEach(({ ring, phase }) => {
      const pulse = (t * 0.34 + phase) % 1;
      ring.scale.setScalar(0.5 + pulse * 2.2);
      ring.material.opacity = (1 - pulse) * 0.18 * (1 - dawn * 0.3);
    });
    auroraMat.uniforms.uDawn.value = dawn;
    auroraMat.uniforms.uTime.value = t;

    // torches: each flame breathes at its own rhythm
    for (const { flame, phase } of torches) {
      const f = 1 + 0.12 * Math.sin(t * 9 + phase) + 0.08 * Math.sin(t * 17.3 + phase * 2);
      flame.scale.set(1.6 * f, 1.6 * f * (1 + 0.1 * Math.sin(t * 6 + phase)), 1);
    }
    cakeFlame.scale.setScalar(0.35 * (1 + 0.1 * Math.sin(t * 11)));
    for (const { flame } of torches) flame.material.opacity = 1 - dawnProgress * 0.82;
    cakeFlame.material.opacity = 1 - dawnProgress * 0.72;
  }

  return {
    update,
    get dawnProgress() { return dawnProgress; },
    dispose() {
      scene.remove(...sceneObjects);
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
