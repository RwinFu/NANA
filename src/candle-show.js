// «هزار شمع»: the candle show in the hall, for the nocturnal birthday house.
//
// When the front door has opened for the first time, the camera steps into the hall and the candles along
// both walls are lit one by one, from the nearest to the farthest, each with a small chime. Then the candle
// on the birthday cake is lit, a ring of gold stars comes down around the cake, and the hall comes back up
// with the words «تولدت مبارک». The camera holds on the cake, then hands back to the follow camera.
//
// The timing is pure numbers (`candleLitAt`, `CANDLE_TIMING`) so tests/candle-show.test.js can hold the order.
// The show plays once per visit: `done` stays true after it ends.

import * as THREE from 'three';
import { dressHall } from './nocturnal-hall.js';
import { LAYOUT } from './world.js';

// The hall's own lights go down when the door opens, and come back up as the candles are lit.
export const HALL_LIGHT = Object.freeze({ dark: 0.06, from: 0.9, to: 8.2 });

// 0 at the door, 1 once the hall is fully lit. Pure, so the timing can be tested.
export function hallLightAt(L) {
  const k = Math.min(1, Math.max(0, (L - HALL_LIGHT.from) / (HALL_LIGHT.to - HALL_LIGHT.from)));
  const e = k * k * (3 - 2 * k);
  return HALL_LIGHT.dark + (1 - HALL_LIGHT.dark) * e;
}

export const CANDLE_TIMING = Object.freeze({
  darkEnd: 1.2, // the hall is dark, the candles start
  candleGap: 0.36, // seconds between two candles on the wall
  cakeLit: 8.0, // the cake's candle
  starsEnd: 10.4, // the star ring has settled round the cake
  reveal: 9.4, // the words appear
  veilOut: 10.2, // the words have had their moment
  end: 13.0, // the camera hands back to the follow camera
});

// Wall candles sit low, in the gaps between the photo frames, and never beside the photo room's doorway.
// The frames hang on a 3.6 m rhythm (east wall from z = -8.5, west wall from z = -4.9); the candles take the
// midpoint of each gap, so they stand well clear of every frame's edge.
const FRAME_STEP = 3.6;
const EAST_FRAME_Z = -8.5;
const WEST_FRAME_Z = -4.9;
const DOORWAY = { z0: -23.0, z1: -17.0 }; // the photo room's doorway in the west wall, with its margin
const DOORWAY_MARGIN = 1.2;
const NEAREST_Z = -5.5; // nothing this close to the front door
const FARTHEST_Z = -33; // nothing near the far window and the envelope

export function wallCandleSpots() {
  const spots = [];
  for (let k = -1; k < 12; k += 1) {
    const z = EAST_FRAME_Z + FRAME_STEP / 2 - k * FRAME_STEP;
    if (z > NEAREST_Z || z < FARTHEST_Z) continue;
    spots.push({ side: 1, z, nearest: 0 });
  }
  for (let k = -1; k < 12; k += 1) {
    const z = WEST_FRAME_Z + FRAME_STEP / 2 - k * FRAME_STEP;
    if (z > NEAREST_Z || z < FARTHEST_Z) continue;
    if (z <= DOORWAY.z1 + DOORWAY_MARGIN && z >= DOORWAY.z0 - DOORWAY_MARGIN) continue;
    spots.push({ side: -1, z, nearest: 0 });
  }
  // nearest to the door first, alternating walls so the light builds on both sides at once
  spots.sort((a, b) => b.z - a.z);
  return spots.map((spot, i) => ({ ...spot, nearest: i }));
}

export const WALL_CANDLE_COUNT = wallCandleSpots().length;

// When candle `i` (0-based, nearest first) is lit, in seconds from the start of the show.
export function candleLitAt(i) {
  return CANDLE_TIMING.darkEnd + i * CANDLE_TIMING.candleGap;
}

const CAKE_AT = { x: 0, z: -24 };
// The camera's orbit round the cake: a radius and a height in the cake's own frame (0 = straight towards the door).
const ORBIT = Object.freeze({
  fromAngle: 0.31, toAngle: -0.42, startRadius: 6.4, endRadius: 3.5, startHeight: 3.15, endHeight: 1.94,
});
const MIN_CLEARANCE = 3.4; // the camera never comes closer than this, in the floor plane, to the cake

// Push a point out of the cake's clearance circle, if it has come inside it (used on the way in and out).
export function keepClear(p) {
  const dx = p.x - CAKE_AT.x;
  const dz = p.z - CAKE_AT.z;
  const d = Math.hypot(dx, dz);
  if (d >= MIN_CLEARANCE) return p;
  if (d < 1e-4) {
    p.z = CAKE_AT.z + MIN_CLEARANCE;
    return p;
  }
  const k = MIN_CLEARANCE / d;
  p.x = CAKE_AT.x + dx * k;
  p.z = CAKE_AT.z + dz * k;
  return p;
}
const WALL_X = LAYOUT.hallHalfWidth - 0.42;
const WALL_Y = 1.25; // under the frames, which hang from 1.75 m

function flameTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(160,130,255,0.6)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// a wide, warm pool of light: what a real candle throws on the stone around it
function haloTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,214,150,0.9)');
  g.addColorStop(0.3, 'rgba(255,170,110,0.35)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function starTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,240,190,1)');
  g.addColorStop(0.4, 'rgba(237,199,125,0.22)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  ctx.translate(32, 32);
  ctx.fillStyle = '#fff6db';
  ctx.beginPath();
  ctx.moveTo(0, -31);
  for (let i = 0; i < 4; i++) {
    ctx.quadraticCurveTo(2, -2, 31, 0);
    ctx.rotate(Math.PI / 2);
  }
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// A short chime: a sine with two quiet overtones, decaying in about a second.
let chimeCtx = null;
function chime(freq) {
  try {
    chimeCtx = chimeCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (chimeCtx.state === 'suspended') chimeCtx.resume();
    const now = chimeCtx.currentTime;
    [[1, 0.25], [2.01, 0.08], [3.4, 0.04]].forEach(([ratio, gain]) => {
      const osc = chimeCtx.createOscillator();
      const env = chimeCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq * ratio;
      env.gain.setValueAtTime(0, now);
      env.gain.linearRampToValueAtTime(gain, now + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
      osc.connect(env).connect(chimeCtx.destination);
      osc.start(now);
      osc.stop(now + 1.2);
    });
  } catch {
    // no audio in this browser: the candles still light
  }
}

export function createCandleShow(scene) {
  const disposables = [];
  const track = (o) => {
    disposables.push(o);
    return o;
  };
  const flameTex = track(flameTexture());
  const starTex = track(starTexture());
  const haloTex = track(haloTexture());
  const haloMat = track(new THREE.SpriteMaterial({
    map: haloTex, color: '#ffc98a', transparent: true, opacity: 0.55, depthWrite: false,
    blending: THREE.AdditiveBlending, fog: false,
  }));

  // ---- the wall candles ------------------------------------------------------------------------
  const candleGeo = track(new THREE.CylinderGeometry(0.04, 0.045, 0.3, 8));
  const candleMat = track(new THREE.MeshStandardMaterial({ color: '#efe6d8', roughness: 0.8 }));
  const holderMat = track(new THREE.MeshStandardMaterial({ color: '#2a2433', roughness: 0.6, metalness: 0.5 }));
  const holderGeo = track(new THREE.CylinderGeometry(0.09, 0.07, 0.06, 10));
  const candles = [];
  wallCandleSpots().forEach(({ side, z }, i) => {
    const group = new THREE.Group();
    group.position.set(side * WALL_X, WALL_Y, z);
    const holder = new THREE.Mesh(holderGeo, holderMat);
    holder.rotation.z = Math.PI / 2;
    holder.position.x = -side * 0.05;
    const stick = new THREE.Mesh(candleGeo, candleMat);
    stick.position.set(-side * 0.02, 0.2, 0);
    const flameMat = track(new THREE.SpriteMaterial({
      map: flameTex, color: i % 2 ? '#8fd4ff' : '#b49bff', transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, fog: false,
    }));
    const flame = new THREE.Sprite(flameMat);
    flame.position.set(-side * 0.02, 0.45, 0);
    flame.scale.setScalar(0);
    flame.visible = false;
    const halo = new THREE.Sprite(haloMat);
    halo.position.copy(flame.position);
    halo.scale.setScalar(0);
    halo.visible = false;
    group.add(holder, stick, flame, halo);
    scene.add(group);
    candles.push({ flame, halo, lit: false, litAt: candleLitAt(i), freq: 1320 + (i % 5) * 110 });
  });

  // ---- the cake candle and its star ring ---------------------------------------------------------
  const cakeLitAt = CANDLE_TIMING.cakeLit;
  // The cake, the one thing in the hall meant to be looked at: a dark plum stand with a gold rim, three tiers
  // of ivory, rose and plum sponge with piped rims and berries, a gold band and five candles.
  const cakeGroup = new THREE.Group();
  cakeGroup.position.set(CAKE_AT.x, 0, CAKE_AT.z);
  scene.add(cakeGroup);
  const decor = dressHall(scene, cakeGroup, track);
  const mat = (color, rough = 0.6, metal = 0) => track(new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }));
  const cyl = (rTop, rBot, h, seg = 24) => track(new THREE.CylinderGeometry(rTop, rBot, h, seg));
  const add = (geo, m, x, y, z) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    cakeGroup.add(o);
    return o;
  };
  // stand and plate
  add(cyl(0.7, 0.42, 0.9, 32), mat('#3b2f4a', 0.5, 0.2), 0, 0.45, 0);
  add(cyl(0.95, 0.95, 0.04, 40), mat('#d9b25f', 0.25, 0.9), 0, 0.92, 0);
  // bottom tier: ivory, piped rim as a ring of small spheres
  const ivory = mat('#f6ece4', 0.55);
  const rose = mat('#c77b98', 0.5);
  const plum = mat('#6e3f5c', 0.5);
  add(cyl(0.6, 0.6, 0.36, 40), ivory, 0, 1.12, 0);
  // middle tier: rose
  add(cyl(0.44, 0.44, 0.3, 36), rose, 0, 1.45, 0);
  // top tier: plum
  add(cyl(0.28, 0.28, 0.24, 32), plum, 0, 1.69, 0);
  // gold bands between tiers
  const gold = mat('#e7c57f', 0.2, 0.9);
  const band = track(new THREE.TorusGeometry(0.6, 0.02, 8, 48));
  const band2 = track(new THREE.TorusGeometry(0.44, 0.018, 8, 40));
  add(band, gold, 0, 1.3, 0).rotation.x = Math.PI / 2;
  add(band2, gold, 0, 1.6, 0).rotation.x = Math.PI / 2;
  // piped rims: small spheres round each tier's top edge
  const bead = track(new THREE.SphereGeometry(0.045, 10, 8));
  const beadRing = (r, y, count, m) => {
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * Math.PI * 2;
      add(bead, m, Math.cos(a) * r, y, Math.sin(a) * r);
    }
  };
  beadRing(0.58, 1.31, 22, ivory);
  beadRing(0.42, 1.62, 18, rose);
  beadRing(0.26, 1.82, 14, plum);
  // berries and roses on the middle tier
  const berry = track(new THREE.SphereGeometry(0.07, 10, 8));
  const berryMat = mat('#8c1d3a', 0.35);
  const rosePiece = track(new THREE.SphereGeometry(0.075, 10, 8));
  const roseMat = mat('#f4b9c8', 0.5);
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2 + 0.2;
    add(berry, berryMat, Math.cos(a) * 0.45, 1.55, Math.sin(a) * 0.45);
  }
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    add(rosePiece, roseMat, Math.cos(a) * 0.25, 1.85, Math.sin(a) * 0.25);
  }
  // five candles on the top tier
  const topCandleGeo = cyl(0.018, 0.02, 0.2, 6);
  const topCandleMat = mat('#f2e9dc', 0.7);
  const cakeFlames = [];
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2;
    const x = Math.cos(a) * 0.14;
    const z = Math.sin(a) * 0.14;
    add(topCandleGeo, topCandleMat, x, 1.99, z);
    const f = new THREE.Sprite(track(new THREE.SpriteMaterial({
      map: flameTex, color: '#ffd77a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    })));
    f.position.set(x, 2.14, z);
    f.scale.setScalar(0);
    f.visible = false;
    cakeGroup.add(f);
    cakeFlames.push(f);
  }
  const cakeHalo = new THREE.Sprite(track(new THREE.SpriteMaterial({
    map: haloTex, color: '#ffc98a', transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  })));
  cakeHalo.position.set(CAKE_AT.x, 2.1, CAKE_AT.z);
  cakeHalo.scale.setScalar(0);
  cakeHalo.visible = false;
  scene.add(cakeHalo);

  const stars = [];
  const STAR_COUNT = 14;
  for (let i = 0; i < STAR_COUNT; i += 1) {
    const s = new THREE.Sprite(track(new THREE.SpriteMaterial({
      map: starTex, color: '#ffe3a6', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    })));
    s.scale.setScalar(0.32);
    s.visible = false;
    scene.add(s);
    stars.push({ sprite: s, angle: (i / STAR_COUNT) * Math.PI * 2 });
  }

  // ---- the words (DOM, so the text is crisp and in the house's own font) -------------------------
  const banner = document.createElement('div');
  banner.textContent = 'مهشید و فاطمه، تولدتون مبارک!';
  Object.assign(banner.style, {
    position: 'fixed', left: '50%', top: 'max(5%, env(safe-area-inset-top))', transform: 'translate(-50%, 0)', opacity: '0',
    color: '#f7e7b4', fontSize: 'clamp(16px, 5vw, 48px)', fontWeight: '700', textShadow: '0 0 24px rgba(180,150,255,0.8)',
    pointerEvents: 'none', transition: 'opacity 1.2s ease', zIndex: '41', whiteSpace: 'nowrap',
  });

  // ---- state -------------------------------------------------------------------------------------
  const state = { active: false, done: false, local: 0, lastLook: new THREE.Vector3(), start: null, startLook: null, lights: [] };
  const targetLook = new THREE.Vector3(CAKE_AT.x, 1.35, CAKE_AT.z);
  const pos = new THREE.Vector3();
  const look = new THREE.Vector3();
  const onArc = new THREE.Vector3();

  function applyHallLight(L) {
    const f = hallLightAt(L);
    for (const { light, base } of state.lights) light.intensity = base * f;
  }

  function start(camera, t) {
    if (state.active || state.done) return;
    state.active = true;
    state.local = 0;
    state.start = camera.position.clone();
    state.fov = camera.fov;
    state.aspect = camera.aspect;
    state.startLook = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).add(camera.position);
    document.body.classList.add('birthday-film');
    document.body.appendChild(banner);
    // the hall's own lights: remember them, and bring them down for the door
    state.lights = [];
    scene.traverse((o) => {
      if (o.isLight && !o.userData.noDim) state.lights.push({ light: o, base: o.intensity });
    });
    applyHallLight(0);
    state.t0 = t;
  }

  // Returns true on the frame the show ends; the caller hands the camera back.
  function updateCamera(dt, t, camera) {
    if (!state.active) return false;
    // Keep the film close to real time on low frame rates, without jumping after tab suspension.
    state.local += Math.max(dt, Math.min(0.15, t - state.t0));
    state.t0 = t;
    const L = state.local;

    // the candles
    for (const c of candles) {
      if (!c.lit && L >= c.litAt) {
        c.lit = true;
        c.flame.visible = true;
        c.halo.visible = true;
        chime(c.freq);
      }
      if (c.lit) {
        const k = Math.min(1, (L - c.litAt) / 0.35);
        const grow = 1 - Math.pow(1 - k, 3);
        const f = 1 + 0.12 * Math.sin(t * 9 + c.litAt * 13) + 0.05 * Math.sin(t * 23 + c.litAt);
        c.flame.scale.setScalar(0.85 * grow * f);
        c.halo.scale.setScalar(2.6 * grow * (1 + 0.04 * Math.sin(t * 5 + c.litAt)));
      }
    }

    // the cake's five candles, lit together with one chime
    if (L >= cakeLitAt && !cakeFlames[0].visible) {
      cakeFlames.forEach((f) => { f.visible = true; });
      cakeHalo.visible = true;
      chime(1760);
    }
    if (cakeFlames[0].visible) {
      const k = Math.min(1, (L - cakeLitAt) / 0.4);
      const grow = 1 - Math.pow(1 - k, 3);
      cakeFlames.forEach((f, i) => {
        const size = 0.19 * grow * (1 + 0.12 * Math.sin(t * 11 + i * 2));
        f.scale.set(size * 0.56, size, 1);
      });
      cakeHalo.scale.setScalar(2.2 * grow * (1 + 0.05 * Math.sin(t * 4)));
    }

    // the star ring comes down from above and turns slowly round the cake
    const ringStart = cakeLitAt;
    const ringK = Math.min(1, Math.max(0, (L - ringStart) / (CANDLE_TIMING.starsEnd - ringStart)));
    const ease = 1 - Math.pow(1 - ringK, 3);
    for (const s of stars) {
      if (ringK > 0) s.sprite.visible = true;
      const a = s.angle + t * 0.6;
      const r = 0.9 - ease * 0.15;
      s.sprite.position.set(CAKE_AT.x + Math.cos(a) * r, 6 - (6 - 1.85) * ease + 0.33 * Math.sin(3 * a) * ease, CAKE_AT.z + Math.sin(a) * r);
      s.sprite.scale.setScalar(0.19 * (0.85 + 0.15 * Math.sin(t * 3 + s.angle * 4)));
    }

    // the hall comes up with the candles; the words come on after the cake
    applyHallLight(L);
    if (L >= CANDLE_TIMING.reveal) banner.style.opacity = '1';

    // the camera: a glide from the door to a point beside the cake, then a slow arc round it while it dollies in.
    // It always stays on a circle round the cake, so it never passes through the cake or the stand.
    const glide = Math.min(1, L / 3.5);
    const ge = glide * glide * (3 - 2 * glide);
    const orbitK = Math.min(1, Math.max(0, (L - 3.5) / (CANDLE_TIMING.end - 3.5)));
    const oe = orbitK * orbitK * (3 - 2 * orbitK);
    const angle = THREE.MathUtils.lerp(ORBIT.fromAngle, ORBIT.toAngle, oe);
    const radius = THREE.MathUtils.lerp(ORBIT.startRadius, ORBIT.endRadius, oe);
    const height = THREE.MathUtils.lerp(ORBIT.startHeight, ORBIT.endHeight, oe);
    onArc.set(CAKE_AT.x + Math.sin(angle) * radius, height, CAKE_AT.z + Math.cos(angle) * radius);
    // Centre the glide through the narrow portal before sweeping around the cake.
    const zoom = THREE.MathUtils.smoothstep(L, 4, 9.3);
    const portrait = THREE.MathUtils.clamp((0.88 - camera.aspect) / 0.45, 0, 1);
    if (camera.aspect !== state.aspect) {
      state.aspect = camera.aspect;
      state.fov = camera.aspect < 0.8 ? 66 : 55;
    }
    camera.fov = THREE.MathUtils.lerp(state.fov, 35 + 29 * portrait, zoom * (1 - THREE.MathUtils.smoothstep(L, 11.4, CANDLE_TIMING.end)));
    camera.updateProjectionMatrix();
    pos.lerpVectors(state.start, onArc, ge);
    pos.x = THREE.MathUtils.lerp(state.start.x, 0, THREE.MathUtils.smoothstep(L, 0, 0.95))
      + onArc.x * THREE.MathUtils.smoothstep(L, 1.5, 3.5);
    look.lerpVectors(state.startLook, targetLook, ge);
    keepClear(pos);
    camera.position.copy(pos);
    camera.lookAt(look);
    state.lastLook.copy(look);

    if (L >= CANDLE_TIMING.end) {
      camera.fov = state.fov;
      camera.updateProjectionMatrix();
      finish();
      return true;
    }
    return false;
  }

  function finish() {
    document.body.classList.remove('birthday-film');
    state.active = false;
    state.done = true;
    banner.style.opacity = '0';
    for (const { light, base } of state.lights) light.intensity = base;
    setTimeout(() => {
      banner.remove();
    }, 1300);
    for (const s of stars) s.sprite.visible = false;
  }

  return {
    start,
    updateCamera,
    keepClear,
    get active() { return state.active; },
    get done() { return state.done; },
    get lastLook() { return state.lastLook; },
    dispose() {
      document.body.classList.remove('birthday-film');
      scene.remove(decor);
      banner.remove();
      disposables.forEach((o) => o.dispose?.());
    },
  };
}
