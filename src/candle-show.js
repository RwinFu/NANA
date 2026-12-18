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
import { LAYOUT } from './world.js';

export const CANDLE_TIMING = Object.freeze({
  darkEnd: 1.2, // the hall is dark, the candles start
  candleGap: 0.36, // seconds between two candles on the wall
  cakeLit: 8.0, // the cake's candle
  starsEnd: 10.4, // the star ring has settled round the cake
  reveal: 9.4, // the words appear
  veilOut: 10.2, // the dark veil lifts
  end: 13.0, // the camera hands back to the follow camera
});

// Wall candles: `count` candles on both walls, numbered from the nearest to the door to the farthest.
export const WALL_CANDLE_COUNT = 18;

// When candle `i` (0-based, nearest first) is lit, in seconds from the start of the show.
export function candleLitAt(i) {
  return CANDLE_TIMING.darkEnd + i * CANDLE_TIMING.candleGap;
}

const CAKE_AT = { x: 0, z: -24 };
const WALL_X = LAYOUT.hallHalfWidth - 0.42;
const WALL_Y = 1.45;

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

function starTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,240,190,1)');
  g.addColorStop(0.4, 'rgba(237,199,125,0.7)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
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

  // ---- the wall candles ------------------------------------------------------------------------
  const candleGeo = track(new THREE.CylinderGeometry(0.04, 0.045, 0.3, 8));
  const candleMat = track(new THREE.MeshStandardMaterial({ color: '#efe6d8', roughness: 0.8 }));
  const holderMat = track(new THREE.MeshStandardMaterial({ color: '#2a2433', roughness: 0.6, metalness: 0.5 }));
  const holderGeo = track(new THREE.CylinderGeometry(0.09, 0.07, 0.06, 10));
  const candles = [];
  const perSide = WALL_CANDLE_COUNT / 2;
  // nearest to the door first: the door is at z = 0 and the hall runs towards -z
  const zFor = (k) => -3 - (k / (perSide - 1)) * 31;
  const order = [];
  for (let k = 0; k < perSide; k += 1) {
    order.push({ side: -1, z: zFor(k) });
    order.push({ side: 1, z: zFor(k) });
  }
  order.forEach(({ side, z }, i) => {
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
    group.add(holder, stick, flame);
    scene.add(group);
    candles.push({ flame, lit: false, litAt: candleLitAt(i), freq: 1320 + (i % 5) * 110 });
  });

  // ---- the cake candle and its star ring ---------------------------------------------------------
  const cakeFlame = new THREE.Sprite(track(new THREE.SpriteMaterial({
    map: flameTex, color: '#ffd77a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  })));
  cakeFlame.position.set(CAKE_AT.x, 1.85, CAKE_AT.z);
  cakeFlame.scale.setScalar(0);
  cakeFlame.visible = false;
  scene.add(cakeFlame);
  const cakeLitAt = CANDLE_TIMING.cakeLit;
  // the cake on a stone table in the middle of the hall
  const table = new THREE.Mesh(track(new THREE.CylinderGeometry(0.62, 0.7, 0.9, 16)), track(new THREE.MeshStandardMaterial({ color: '#4d4659', roughness: 0.9 })));
  table.position.set(CAKE_AT.x, 0.45, CAKE_AT.z);
  const cakeLower = new THREE.Mesh(track(new THREE.CylinderGeometry(0.44, 0.44, 0.3, 20)), track(new THREE.MeshStandardMaterial({ color: '#f3e2e8', roughness: 0.6 })));
  cakeLower.position.set(CAKE_AT.x, 1.05, CAKE_AT.z);
  const cakeUpper = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.28, 0.24, 20)), track(new THREE.MeshStandardMaterial({ color: '#b86a8b', roughness: 0.6 })));
  cakeUpper.position.set(CAKE_AT.x, 1.42, CAKE_AT.z);
  const cakeCandle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.02, 0.2, 6)), track(new THREE.MeshStandardMaterial({ color: '#edc77d', metalness: 0.6, roughness: 0.3 })));
  cakeCandle.position.set(CAKE_AT.x, 1.66, CAKE_AT.z);
  scene.add(table, cakeLower, cakeUpper, cakeCandle);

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

  // ---- the words and the veil (DOM, so the text is crisp and in the house's own font) -----------
  const veil = document.createElement('div');
  veil.setAttribute('aria-hidden', 'true');
  Object.assign(veil.style, {
    position: 'fixed', inset: '0', background: '#05040a', opacity: '0', pointerEvents: 'none',
    transition: 'opacity 0.6s ease', zIndex: '40',
  });
  const banner = document.createElement('div');
  banner.textContent = 'تولدتون مبارک!';
  Object.assign(banner.style, {
    position: 'fixed', left: '50%', top: '18%', transform: 'translate(-50%, 0)', opacity: '0',
    color: '#f7e7b4', fontSize: 'clamp(28px, 6vw, 64px)', fontWeight: '700', textShadow: '0 0 24px rgba(180,150,255,0.8)',
    pointerEvents: 'none', transition: 'opacity 1.2s ease', zIndex: '41', whiteSpace: 'nowrap',
  });

  // ---- state -------------------------------------------------------------------------------------
  const state = { active: false, done: false, local: 0, lastLook: new THREE.Vector3(), start: null, startLook: null };
  const target = new THREE.Vector3(0, 2.3, -7);
  const targetLook = new THREE.Vector3(CAKE_AT.x, 1.25, CAKE_AT.z);
  const pos = new THREE.Vector3();
  const look = new THREE.Vector3();

  function start(camera, t) {
    if (state.active || state.done) return;
    state.active = true;
    state.local = 0;
    state.start = camera.position.clone();
    state.startLook = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).add(camera.position);
    document.body.appendChild(veil);
    document.body.appendChild(banner);
    requestAnimationFrame(() => {
      veil.style.opacity = '1';
    });
    state.t0 = t;
  }

  // Returns true on the frame the show ends; the caller hands the camera back.
  function updateCamera(dt, t, camera) {
    if (!state.active) return false;
    state.local += dt;
    const L = state.local;

    // the candles
    for (const c of candles) {
      if (!c.lit && L >= c.litAt) {
        c.lit = true;
        c.flame.visible = true;
        chime(c.freq);
      }
      if (c.lit) {
        const k = Math.min(1, (L - c.litAt) / 0.25);
        const grow = 1 - Math.pow(1 - k, 3);
        const f = 1 + 0.1 * Math.sin(t * 9 + c.litAt * 13);
        c.flame.scale.setScalar(0.5 * grow * f);
      }
    }

    // the cake candle
    if (L >= cakeLitAt && !cakeFlame.visible) {
      cakeFlame.visible = true;
      chime(1760);
    }
    if (cakeFlame.visible) {
      const k = Math.min(1, (L - cakeLitAt) / 0.4);
      cakeFlame.scale.setScalar(0.4 * (1 - Math.pow(1 - k, 3)) * (1 + 0.1 * Math.sin(t * 11)));
    }

    // the star ring comes down from above and turns slowly round the cake
    const ringStart = cakeLitAt;
    const ringK = Math.min(1, Math.max(0, (L - ringStart) / (CANDLE_TIMING.starsEnd - ringStart)));
    const ease = 1 - Math.pow(1 - ringK, 3);
    for (const s of stars) {
      if (ringK > 0) s.sprite.visible = true;
      const a = s.angle + t * 0.6;
      const r = 0.9 - ease * 0.15;
      s.sprite.position.set(CAKE_AT.x + Math.cos(a) * r, 6 - (6 - 1.85) * ease, CAKE_AT.z + Math.sin(a) * r);
      s.sprite.scale.setScalar(0.32 * (0.85 + 0.15 * Math.sin(t * 3 + s.angle * 4)));
    }

    // the veil and the words
    if (L >= CANDLE_TIMING.reveal) banner.style.opacity = '1';
    if (L >= CANDLE_TIMING.veilOut) veil.style.opacity = '0';

    // the camera: from where the guests stood to a view of the cake, then a slow drift
    const k = Math.min(1, L / 2.0);
    const e = k * k * (3 - 2 * k);
    pos.lerpVectors(state.start, target, e);
    pos.z += (L / CANDLE_TIMING.end) * 0.5 * e;
    look.lerpVectors(state.startLook, targetLook, e);
    camera.position.copy(pos);
    camera.lookAt(look);
    state.lastLook.copy(look);

    if (L >= CANDLE_TIMING.end) {
      finish();
      return true;
    }
    return false;
  }

  function finish() {
    state.active = false;
    state.done = true;
    banner.style.opacity = '0';
    veil.style.opacity = '0';
    setTimeout(() => {
      veil.remove();
      banner.remove();
    }, 1300);
    for (const s of stars) s.sprite.visible = false;
  }

  return {
    start,
    updateCamera,
    get active() { return state.active; },
    get done() { return state.done; },
    get lastLook() { return state.lastLook; },
    dispose() {
      veil.remove();
      banner.remove();
      disposables.forEach((o) => o.dispose?.());
    },
  };
}
