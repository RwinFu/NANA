import * as THREE from 'three';
import { edition } from './memories.js';

// The motorbike track (پیست), east of the garden, on the couple's right as they stand at the gate looking at the
// castle. It is the only place the bike is ridden: the bike is parked in its pit, and the ride is kept inside the
// track's fence (see rideable()). The couple walk to it across the grass from the garden, through a gate in the
// fence's west side.
//
// Everything is in metres, at the same 1:1 scale as the bike (src/motorbike.js): the asphalt is 7 m wide, the lap
// is about 144 m, the tightest corner has a 6.5 m radius on its centre line.

export const TRACK = {
  // the fenced field: x from the garden's grass strip out east, z from the castle's front line to the south
  zone: { x0: 27, x1: 90, z0: 0.4, z1: 44.5 },
  // the strip of grass between the garden (|x| <= 22) and the fence, walkable like the garden itself
  strip: { x0: 21.9, x1: 27.2, z0: 2, z1: 26 },
  // the opening in the west fence
  gate: { z0: 16.6, z1: 20.4 },
  width: 7,
  kerb: 0.9,
  // centre line, as a closed loop: down the main straight (toward -z), an S along the castle side, the long sweep
  // on the far east side, back across the south with a kink, and round onto the straight
  points: [
    [34, 28.2], [34, 25.2], [34, 22.2], [34, 19.2], [34, 16.2], [34, 13.2], [34.6, 10.2], [37.3, 7.6], [44.4, 6.2], [50.9, 8.4], [56.1, 12.8], [62.6, 14.5], [69.1, 10.6],
    [75.6, 7.9], [82.1, 10.1], [84.1, 17.2], [82.8, 26.0], [78.2, 33.7], [70.4, 38.7], [60.7, 38.1], [52.2, 34.2],
    [44.4, 37.0], [37.3, 34.8],
  ],
  smoothing: 300,
  startZ: 16, // the start/finish line, across the main straight
  // where the bike stands, under the pit tent, nose toward the start line
  pit: { x: 28.75, z: 24.4, heading: Math.PI },
  tent: { x0: 27.45, x1: 30.15, z0: 22.4, z1: 26.6 },
  sign: { x: 20.4, z: 15.2 },
};

const N = 720;
let cache = null;

/** The centre line, sampled evenly: [{ x, z, tx, tz (unit tangent), nx, nz (unit normal, to the left), k, s }]. */
export function trackSamples() {
  if (cache) return cache;
  const ctrl = TRACK.points.map(([x, z]) => new THREE.Vector3(x, 0, z));
  let raw = new THREE.CatmullRomCurve3(ctrl, true, 'centripetal').getSpacedPoints(N).slice(0, N);
  // a few hundred passes of neighbour averaging round off every corner the control points leave too sharp
  for (let it = 0; it < TRACK.smoothing; it++) {
    raw = raw.map((p, i) => {
      const a = raw[(i - 1 + N) % N];
      const c = raw[(i + 1) % N];
      return new THREE.Vector3((a.x + 2 * p.x + c.x) / 4, 0, (a.z + 2 * p.z + c.z) / 4);
    });
  }
  const curve = new THREE.CatmullRomCurve3(raw, true, 'centripetal');
  const pts = curve.getSpacedPoints(N).slice(0, N);
  const length = curve.getLength();
  // start the loop at the start line: the sample on the main straight nearest to it
  let i0 = 0;
  let best = Infinity;
  pts.forEach((p, i) => {
    const d = Math.hypot(p.x - 34, p.z - TRACK.startZ);
    if (d < best) { best = d; i0 = i; }
  });
  const ordered = [...pts.slice(i0), ...pts.slice(0, i0)];
  const samples = ordered.map((p, i) => {
    const a = ordered[(i - 1 + N) % N];
    const c = ordered[(i + 1) % N];
    let tx = c.x - a.x;
    let tz = c.z - a.z;
    const l = Math.hypot(tx, tz) || 1;
    tx /= l;
    tz /= l;
    return { x: p.x, z: p.z, tx, tz, nx: tz, nz: -tx, k: 0, s: i / N };
  });
  // signed curvature, from the turn of the tangent over a few metres
  samples.forEach((p, i) => {
    const a = samples[(i - 4 + N) % N];
    const c = samples[(i + 4) % N];
    const turn = Math.atan2(a.tx * c.tz - a.tz * c.tx, a.tx * c.tx + a.tz * c.tz);
    p.k = turn / ((8 * length) / N);
  });
  cache = { samples, length };
  return cache;
}

/** Where a point is relative to the track: lateral offset from the centre line (m), progress 0..1, on asphalt. */
export function trackInfo(x, z) {
  const { samples } = trackSamples();
  let bi = 0;
  let bd = Infinity;
  for (let i = 0; i < samples.length; i += 3) {
    const p = samples[i];
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < bd) { bd = d; bi = i; }
  }
  for (let j = bi - 3; j <= bi + 3; j++) {
    const i = (j + samples.length) % samples.length;
    const p = samples[i];
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < bd) { bd = d; bi = i; }
  }
  const p = samples[bi];
  const off = (x - p.x) * p.nx + (z - p.z) * p.nz;
  return { off, s: p.s, index: bi, onTrack: Math.abs(off) <= TRACK.width / 2 + TRACK.kerb };
}

// ---- the solid things: the fence (but its gate), the gantry's legs, the tent's poles, the tyre stacks --------

const posts = []; // [x, z, r]
function addPost(x, z, r) {
  posts.push([x, z, r]);
}
const gantryX = [30.0, 38.2];
gantryX.forEach((x) => addPost(x, TRACK.startZ, 0.16));
[[TRACK.tent.x0, TRACK.tent.z0], [TRACK.tent.x1, TRACK.tent.z0], [TRACK.tent.x0, TRACK.tent.z1], [TRACK.tent.x1, TRACK.tent.z1]].forEach(([x, z]) => addPost(x, z, 0.07));
// the floodlight poles, in the field's corners
const FLOODS = [[TRACK.zone.x0 + 1.4, TRACK.zone.z0 + 1.4], [TRACK.zone.x1 - 1.4, TRACK.zone.z0 + 1.4], [TRACK.zone.x0 + 1.4, TRACK.zone.z1 - 1.4], [TRACK.zone.x1 - 1.4, TRACK.zone.z1 - 1.4]];
FLOODS.forEach(([x, z]) => addPost(x, z, 0.16));

/** Tyre stacks on the outside of the corners: [{ x, z }], kept off the asphalt and inside the fence. */
export function tyreStacks() {
  if (tyreStacks.cached) return tyreStacks.cached;
  const { samples } = trackSamples();
  const out = [];
  const Z = TRACK.zone;
  for (let i = 0; i < samples.length; i++) {
    const p = samples[i];
    const k = Math.abs(p.k);
    if (k < 1 / 14) continue;
    // a local peak of curvature
    let peak = true;
    for (let j = -14; j <= 14 && peak; j++) if (j && Math.abs(samples[(i + j + N) % N].k) > k) peak = false;
    if (!peak) continue;
    // the outside of the corner is away from the centre of the turn
    const side = p.k > 0 ? 1 : -1; // k > 0 turns right, so its outside is on the left (+normal)
    for (const along of [-3.2, 0, 3.2]) {
      const q = samples[(i + Math.round((along / trackSamples().length) * N) + N) % N];
      const x = q.x + q.nx * side * (TRACK.width / 2 + TRACK.kerb + 2.4);
      const z = q.z + q.nz * side * (TRACK.width / 2 + TRACK.kerb + 2.4);
      if (x < Z.x0 + 1.2 || x > Z.x1 - 1.2 || z < Z.z0 + 1.2 || z > Z.z1 - 1.2) continue;
      if (Math.abs(trackInfo(x, z).off) < TRACK.width / 2 + TRACK.kerb + 1.6) continue;
      if (out.some((o) => Math.hypot(o.x - x, o.z - z) < 1.6)) continue;
      out.push({ x, z });
    }
  }
  tyreStacks.cached = out;
  return out;
}

function hitsPost(x, z, margin) {
  if (posts.some(([px, pz, r]) => Math.hypot(x - px, z - pz) < r + margin)) return true;
  return tyreStacks().some((t) => Math.hypot(x - t.x, z - t.z) < 0.48 + margin);
}

/** Open ground for walking: the grass strip from the garden, and the fenced field. */
export function trackWalkable(x, z) {
  const Z = TRACK.zone;
  const S = TRACK.strip;
  return (x >= S.x0 && x <= S.x1 && z >= S.z0 && z <= S.z1) || (x >= Z.x0 - 0.3 && x <= Z.x1 + 0.3 && z >= Z.z0 - 0.3 && z <= Z.z1 + 0.3);
}

/** The track's solid parts, for walking and for the camera. */
export function trackSolid(x, y, z, margin) {
  if (y > 1.25) return y < 5 && Math.abs(z - TRACK.startZ) < 0.35 + margin && x > gantryX[0] - 0.3 && x < gantryX[1] + 0.3 && y > 3.8;
  const Z = TRACK.zone;
  const nearX = (fx) => Math.abs(x - fx) < 0.08 + margin;
  const nearZ = (fz) => Math.abs(z - fz) < 0.08 + margin;
  const alongZ = z > Z.z0 - margin && z < Z.z1 + margin;
  const alongX = x > Z.x0 - margin && x < Z.x1 + margin;
  const inGate = z > TRACK.gate.z0 + margin && z < TRACK.gate.z1 - margin;
  if (nearX(Z.x0) && alongZ && !inGate) return true;
  if (nearX(Z.x1) && alongZ) return true;
  if ((nearZ(Z.z0) || nearZ(Z.z1)) && alongX) return true;
  return hitsPost(x, z, margin);
}

/** Where the bike may be: inside the fence, clear of everything standing in the field. */
export function rideable(x, z) {
  const Z = TRACK.zone;
  if (x < Z.x0 + 0.35 || x > Z.x1 - 0.35 || z < Z.z0 + 0.35 || z > Z.z1 - 0.35) return false;
  return !hitsPost(x, z, 0.05);
}

// ---- lap timing --------------------------------------------------------------------------------------------

/** Counts laps from the progress along the centre line: a lap is the line crossed after all four quarters. */
export function createLapTimer() {
  let last = null;
  let quarters = 0;
  let running = false;
  let time = 0;
  let lap = 0;
  let best = null;
  let lastLap = null;
  return {
    get time() { return time; },
    get lap() { return lap; },
    get best() { return best; },
    get last() { return lastLap; },
    get running() { return running; },
    reset() { last = null; quarters = 0; running = false; time = 0; lap = 0; lastLap = null; },
    /** Feed it the bike's position every frame; returns { start } or { lap, time, best, record } on the line. */
    update(x, z, dt) {
      const info = trackInfo(x, z);
      const events = {};
      if (running) time += dt;
      if (last !== null && Math.abs(info.off) < TRACK.width) {
        const q0 = Math.floor(last * 4);
        const q1 = Math.floor(info.s * 4);
        if (q1 === (q0 + 1) % 4) quarters |= 1 << q1;
        // over the line, forward: from the last quarter into the first
        if (last > 0.9 && info.s < 0.1) {
          if (running && quarters === 15) {
            // a whole lap: every quarter of the track, in order
            lastLap = time;
            const record = best === null || time < best;
            if (record) best = time;
            events.lap = lap;
            events.time = time;
            events.record = record;
            lap += 1;
          } else if (!running) {
            events.start = true;
            lap = 1;
          }
          // (over the line again without going all the way round: the same lap, timed from here)
          running = true;
          time = 0;
          quarters = 1;
        } else if (last < 0.1 && info.s > 0.9) {
          quarters = 0; // backwards over the line: that lap does not count
        }
      }
      last = info.s;
      return events;
    },
  };
}

// ---- the look ----------------------------------------------------------------------------------------------

function canvasTex(w, h, draw) {
  if (typeof document === 'undefined') return new THREE.Texture();
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (ctx) draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function random(seed) {
  let n = seed >>> 0;
  return () => {
    n = (n + 0x6d2b79f5) >>> 0;
    let t = n;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A strip along the centre line, from offset a to offset b (left positive), with v running along it in metres
function ribbon(samples, length, a, b, y, keep = () => true) {
  const pos = [];
  const uv = [];
  const idx = [];
  const n = samples.length;
  for (let i = 0; i <= n; i++) {
    const p = samples[i % n];
    const v = (i / n) * length;
    pos.push(p.x + p.nx * a, y, p.z + p.nz * a, p.x + p.nx * b, y, p.z + p.nz * b);
    uv.push(0, v, 1, v);
  }
  for (let i = 0; i < n; i++) {
    if (!keep(samples[i], i)) continue;
    const o = i * 2;
    idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); // counter-clockwise from above (a > b): facing up
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  // flat on the ground: every normal straight up (and the faces wound to match, or the lights see its underside)
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length / 3).fill([0, 1, 0]).flat(), 3));
  return g;
}

/** Builds the track into the scene. Returns { group, update(t) } (the lamps' shimmer). */
export function buildMotoTrack(scene) {
  const group = new THREE.Group();
  group.name = 'moto-track';
  const { samples, length } = trackSamples();
  const W = TRACK.width / 2;

  // more grass where the field runs past the edge of the world's own ground (x 80, z 40)
  const grassMat = new THREE.MeshStandardMaterial({ color: '#2f5244', roughness: 1 });
  const eastGround = new THREE.Mesh(new THREE.PlaneGeometry(90, 200), grassMat);
  eastGround.rotation.x = -Math.PI / 2;
  eastGround.position.set(125, -0.002, 0);
  group.add(eastGround);
  const southGround = new THREE.Mesh(new THREE.PlaneGeometry(160, 70), grassMat);
  southGround.rotation.x = -Math.PI / 2;
  southGround.position.set(0, -0.002, 75);
  group.add(southGround);
  // the field inside the fence, mown a little lighter in stripes
  const mown = canvasTex(64, 512, (c, w, h) => {
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i % 2 ? '#32584a' : '#2c5143';
      c.fillRect(0, (i * h) / 8, w, h / 8);
    }
  });
  mown.wrapS = mown.wrapT = THREE.RepeatWrapping;
  mown.repeat.set(1, 4);
  const Z = TRACK.zone;
  const field = new THREE.Mesh(
    new THREE.PlaneGeometry(Z.x1 - Z.x0, Z.z1 - Z.z0),
    new THREE.MeshStandardMaterial({ color: '#ffffff', map: mown, roughness: 1 }),
  );
  field.rotation.x = -Math.PI / 2;
  field.position.set((Z.x0 + Z.x1) / 2, 0.004, (Z.z0 + Z.z1) / 2);
  group.add(field);

  // asphalt: fine grain, white edge lines, a dashed centre line
  const asphalt = canvasTex(256, 512, (c, w, h) => {
    c.fillStyle = '#5d5e66';
    c.fillRect(0, 0, w, h);
    const rnd = random(77);
    for (let i = 0; i < 9000; i++) {
      const g = 85 + rnd() * 60;
      c.fillStyle = `rgba(${g},${g},${g + 6},${0.35 + rnd() * 0.4})`;
      c.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 1.5, 1 + rnd() * 1.5);
    }
    c.fillStyle = '#f4f4f2';
    c.fillRect(w * 0.03, 0, w * 0.03, h);
    c.fillRect(w * 0.94, 0, w * 0.03, h);
    c.fillStyle = 'rgba(240,240,235,0.75)';
    c.fillRect(w * 0.494, 0, w * 0.012, h * 0.45);
  });
  asphalt.wrapS = THREE.ClampToEdgeWrapping;
  asphalt.wrapT = THREE.RepeatWrapping;
  asphalt.repeat.set(1, 1 / 8);
  const road = new THREE.Mesh(
    ribbon(samples, length, W, -W, 0.012),
    new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.82, metalness: 0.02 }),
  );
  road.receiveShadow = true;
  group.add(road);

  // kerbs: red and white, on both edges through every corner
  const kerbTex = canvasTex(32, 128, (c, w, h) => {
    c.fillStyle = '#ec3a40';
    c.fillRect(0, 0, w, h / 2);
    c.fillStyle = '#f4f1ea';
    c.fillRect(0, h / 2, w, h / 2);
  });
  kerbTex.wrapT = THREE.RepeatWrapping;
  kerbTex.repeat.set(1, 1 / 1.6);
  const kerbMat = new THREE.MeshStandardMaterial({ map: kerbTex, roughness: 0.7 });
  const curvy = (p, i) => {
    for (let j = -10; j <= 10; j += 2) if (Math.abs(samples[(i + j + N) % N].k) > 1 / 18) return true;
    return false;
  };
  group.add(new THREE.Mesh(ribbon(samples, length, W + TRACK.kerb, W, 0.02, curvy), kerbMat));
  group.add(new THREE.Mesh(ribbon(samples, length, -W, -W - TRACK.kerb, 0.02, curvy), kerbMat));

  // the start/finish line: a checkered band across the straight, and a gantry over it
  const checker = canvasTex(256, 64, (c, w, h) => {
    const n = 16;
    for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) {
      c.fillStyle = (i + j) % 2 ? '#111' : '#f4f4f4';
      c.fillRect((i * w) / n, (j * h) / 4, w / n + 1, h / 4 + 1);
    }
  });
  const s0 = samples[0];
  const line = new THREE.Mesh(new THREE.PlaneGeometry(TRACK.width, 1.0), new THREE.MeshStandardMaterial({ map: checker, roughness: 0.8 }));
  line.rotation.x = -Math.PI / 2;
  line.rotation.z = -Math.atan2(s0.nz, s0.nx); // its width across the track
  line.position.set(s0.x, 0.018, s0.z);
  group.add(line);

  const metal = new THREE.MeshStandardMaterial({ color: '#c9cbd1', roughness: 0.35, metalness: 0.8 });
  const dark = new THREE.MeshStandardMaterial({ color: '#25262b', roughness: 0.6, metalness: 0.3 });
  gantryX.forEach((x) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 4.6, 12), metal);
    leg.position.set(x, 2.3, TRACK.startZ);
    group.add(leg);
  });
  const bannerTex = canvasTex(1024, 128, (c, w, h) => {
    c.fillStyle = '#16171c';
    c.fillRect(0, 0, w, h);
    const sq = h / 4;
    for (let i = 0; i < w / sq; i++) for (let j = 0; j < 4; j++) {
      if (j === 1 || j === 2) continue;
      c.fillStyle = (i + j) % 2 ? '#111' : '#eee';
      c.fillRect(i * sq, j * sq, sq, sq);
    }
    c.fillStyle = '#bfd62a';
    const birthdayRide = edition.id === 'nocturnal-think';
    c.font = birthdayRide ? '900 52px "Vazirmatn Variable", Vazirmatn, system-ui, sans-serif' : '900 52px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.direction = birthdayRide ? 'rtl' : 'ltr';
    c.fillText(birthdayRide ? 'جشن تولد فاطمه و مهشید' : 'NAZANIN  \u2665  DANIAL', w / 2, h / 2 + 2);
  });
  const banner = new THREE.Mesh(new THREE.BoxGeometry(gantryX[1] - gantryX[0] + 0.4, 0.62, 0.16), [
    dark, dark, dark, dark,
    new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.6, emissive: '#ffffff', emissiveMap: bannerTex, emissiveIntensity: 0.35 }),
    new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.6, emissive: '#ffffff', emissiveMap: bannerTex, emissiveIntensity: 0.35 }),
  ]);
  banner.position.set((gantryX[0] + gantryX[1]) / 2, 4.35, TRACK.startZ);
  group.add(banner);
  // five start lights on top
  const startLights = [];
  for (let i = 0; i < 5; i++) {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), new THREE.MeshBasicMaterial({ color: '#ff3b30', fog: false }));
    l.position.set(34 - 1.2 + i * 0.6, 4.82, TRACK.startZ);
    group.add(l);
    startLights.push(l);
  }

  // the fence: red-and-white posts with two white rails, round the field, open at the gate
  const postGeo = new THREE.CylinderGeometry(0.06, 0.07, 1.05, 8);
  const runs = [];
  const G = TRACK.gate;
  runs.push([[Z.x0, Z.z0], [Z.x1, Z.z0]], [[Z.x1, Z.z0], [Z.x1, Z.z1]], [[Z.x1, Z.z1], [Z.x0, Z.z1]], [[Z.x0, Z.z1], [Z.x0, G.z1]], [[Z.x0, G.z0], [Z.x0, Z.z0]]);
  const postSpots = [];
  const railMat = new THREE.MeshStandardMaterial({ color: '#f1efe8', roughness: 0.55 });
  runs.forEach(([[ax, az], [bx, bz]]) => {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(len / 2.5));
    for (let i = 0; i <= n; i++) postSpots.push([ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n]);
    [0.45, 0.9].forEach((y) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, len), railMat);
      rail.position.set((ax + bx) / 2, y, (az + bz) / 2);
      rail.rotation.y = Math.atan2(bx - ax, bz - az);
      group.add(rail);
    });
  });
  const postsMesh = new THREE.InstancedMesh(postGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 }), postSpots.length);
  const dummy = new THREE.Object3D();
  const red = new THREE.Color('#d6262e');
  const white = new THREE.Color('#f1efe8');
  postSpots.forEach(([x, z], i) => {
    dummy.position.set(x, 0.525, z);
    dummy.updateMatrix();
    postsMesh.setMatrixAt(i, dummy.matrix);
    postsMesh.setColorAt(i, i % 2 ? red : white);
  });
  group.add(postsMesh);

  // tyre stacks: three tyres each, a white one on top
  const stacks = tyreStacks();
  const tyreGeo = new THREE.TorusGeometry(0.33, 0.14, 10, 20);
  tyreGeo.rotateX(Math.PI / 2);
  const tyres = new THREE.InstancedMesh(tyreGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 }), stacks.length * 3);
  const tyreBlack = new THREE.Color('#1c1c1f');
  const tyreWhite = new THREE.Color('#e8e6e0');
  stacks.forEach((t, i) => {
    for (let j = 0; j < 3; j++) {
      dummy.position.set(t.x, 0.14 + j * 0.27, t.z);
      dummy.rotation.set(0, j * 0.7, 0);
      dummy.updateMatrix();
      tyres.setMatrixAt(i * 3 + j, dummy.matrix);
      tyres.setColorAt(i * 3 + j, j === 2 ? tyreWhite : tyreBlack);
    }
  });
  group.add(tyres);

  // the pit tent over the parked bike: four poles and a striped roof
  const T = TRACK.tent;
  [[T.x0, T.z0], [T.x1, T.z0], [T.x0, T.z1], [T.x1, T.z1]].forEach(([x, z]) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 8), metal);
    pole.position.set(x, 1.2, z);
    group.add(pole);
  });
  const roofTex = canvasTex(256, 64, (c, w, h) => {
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i % 2 ? '#f4f1ea' : '#bfd62a';
      c.fillRect((i * w) / 8, 0, w / 8 + 1, h);
    }
  });
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 4, 1, true), new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.8, side: THREE.DoubleSide }));
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(((T.x1 - T.x0) / 2) * Math.SQRT2 * 1.05, 0.7, ((T.z1 - T.z0) / 2) * Math.SQRT2 * 1.05);
  roof.position.set((T.x0 + T.x1) / 2, 2.4 + 0.35, (T.z0 + T.z1) / 2);
  group.add(roof);
  const valance = new THREE.Mesh(new THREE.BoxGeometry(T.x1 - T.x0 + 0.1, 0.22, T.z1 - T.z0 + 0.1), new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.8 }));
  valance.position.set((T.x0 + T.x1) / 2, 2.32, (T.z0 + T.z1) / 2);
  group.add(valance);

  // floodlights: four tall poles at the field's corners, their heads turned to the middle, with a glow
  const glowTex = canvasTex(128, 128, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,250,235,1)');
    g.addColorStop(0.3, 'rgba(255,240,210,0.35)');
    g.addColorStop(1, 'rgba(255,240,210,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
  glowTex.colorSpace = THREE.NoColorSpace;
  const lampMat = new THREE.MeshBasicMaterial({ color: '#fff6e0', fog: false });
  const cx = (Z.x0 + Z.x1) / 2;
  const cz = (Z.z0 + Z.z1) / 2;
  const halos = [];
  FLOODS.forEach(([x, z]) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 9, 10), dark);
    pole.position.set(x, 4.5, z);
    group.add(pole);
    const head = new THREE.Group();
    head.position.set(x, 9.1, z);
    head.lookAt(cx, 0, cz);
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.7, 0.25), dark);
    head.add(box);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
      const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.15, 14), lampMat);
      lamp.position.set(-0.4 + i * 0.4, -0.16 + j * 0.32, 0.13);
      head.add(lamp);
    }
    group.add(head);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#fff2d6', transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    halo.scale.setScalar(5);
    halo.position.set(x, 9.1, z);
    group.add(halo);
    halos.push(halo);
  });
  // one real light over the middle of the field, so the asphalt and the bike read at night
  const flood = new THREE.PointLight('#fff1d8', 380, 75, 1.4);
  flood.position.set(cx, 16, cz);
  group.add(flood);

  // stepping stones across the grass from the garden path to the gate, and a sign where they leave the garden
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#c9bfd1', roughness: 0.92 });
  const stoneGeo = new THREE.CylinderGeometry(0.42, 0.46, 0.07, 10);
  const gz = (G.z0 + G.z1) / 2;
  const nStones = 18;
  const stones = new THREE.InstancedMesh(stoneGeo, stoneMat, nStones);
  for (let i = 0; i < nStones; i++) {
    const t = i / (nStones - 1);
    const x = 3 + t * (Z.x0 + 0.6 - 3);
    const z = 18.4 + (gz - 18.4) * t + Math.sin(i * 2.1) * 0.25;
    dummy.position.set(x, 0.035, z);
    dummy.rotation.set(0, Math.sin(i * 1.7), 0);
    dummy.scale.set(0.85 + 0.2 * Math.abs(Math.sin(i * 2.4)), 1, 0.8 + 0.2 * Math.abs(Math.cos(i * 1.3)));
    dummy.updateMatrix();
    stones.setMatrixAt(i, dummy.matrix);
  }
  dummy.scale.set(1, 1, 1);
  group.add(stones);

  const wood = new THREE.MeshStandardMaterial({ color: '#7a5636', roughness: 0.9 });
  const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.9, 8), wood);
  signPost.position.set(TRACK.sign.x, 0.95, TRACK.sign.z);
  group.add(signPost);
  const signTex = canvasTex(512, 160, (c, w, h) => {
    c.fillStyle = '#f3e6c8';
    c.beginPath();
    c.moveTo(18, 14);
    c.lineTo(w - 70, 14);
    c.lineTo(w - 12, h / 2);
    c.lineTo(w - 70, h - 14);
    c.lineTo(18, h - 14);
    c.closePath();
    c.fill();
    c.lineWidth = 6;
    c.strokeStyle = '#7a5636';
    c.stroke();
    c.fillStyle = '#5a3b22';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.direction = 'rtl';
    c.font = '800 54px Vazirmatn, Tahoma, sans-serif';
    c.fillText('پیست موتور', w / 2 - 22, h / 2 + 4);
  });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.41), new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.85, side: THREE.DoubleSide, transparent: true, alphaTest: 0.5 }));
  board.position.set(TRACK.sign.x, 1.6, TRACK.sign.z + 0.08);
  group.add(board);

  scene.add(group);

  let lightsT = 0;
  return {
    group,
    /** The start lights blink while the bike is waiting in the pit or on the grid; they go out once a lap starts. */
    update(dt, { racing = false } = {}) {
      lightsT += dt;
      const on = !racing && Math.sin(lightsT * 3) > 0;
      startLights.forEach((l) => l.material.color.set(racing ? '#2ad04a' : on ? '#ff3b30' : '#3a1210'));
      halos.forEach((h, i) => { h.material.opacity = 0.78 + Math.sin(lightsT * 1.3 + i) * 0.05; });
    },
  };
}
