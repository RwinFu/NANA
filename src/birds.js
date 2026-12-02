// Joli and Boomer: Nazanin's two cockatiels (edition.birds in src/nazi-content.js).
//
// The first time in a visit that she walks in through the castle's front door, the hall goes dark and the film
// starts: two blue spirits come flying up the hall, past the camera, and circle her, closer and faster, whispering;
// they rise over her head, there is a flash, and they are themselves again -- the grey one and the white one, crests
// up, cheeks orange. Their names come up as a title, they settle beside her head and talk to her (subtitles, with
// their own whistles). Then the camera gives the view back and they stay with her for the rest of the visit, one
// either side of her head, now and then saying something in a bubble, or doing a loop round her.
//
// The timing, the door, the flight paths and the camera are plain functions of time and of where she is (below,
// exported for tests/birds.test.js); createBirds puts them on the screen.
import * as THREE from 'three';

// ---------- the film's clock ----------------------------------------------------------------------------------
export const SHOW = {
  enter: 0.6, // the spirits come into sight at the far end of the hall
  whispers: [1.5, 3.7], // when each whisper starts (1.9 s each)
  whisperFor: 1.9,
  rise: 5.3, // they spiral up over her head...
  revive: 7.0, // ...flash: alive
  aliveFor: 0.8, // how long the colour takes to come back
  titleIn: 7.7,
  titleOut: 10.5,
  perch: 9.6, // by now they are beside her head
  talk: 10.8, // the first line
  line: 3.4, // seconds per line
  out: 1.4, // the camera handing back
  cameraIn: 1.6,
};

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (v) => { const k = clamp01(v); return k * k * (3 - 2 * k); };
const lerp = (a, b, k) => a + (b - a) * k;

/** When the lines are over (the camera starts handing back), for `lineCount` lines. */
export function showEnd(lineCount) {
  return SHOW.talk + lineCount * SHOW.line;
}

/** How alive they are at film time `t`: 0 a spirit, 1 a bird. */
export function aliveAt(t) {
  return smooth((t - SHOW.revive) / SHOW.aliveFor);
}

/** How much the hall is darkened: in with the spirits, gone with the flash. */
export function darkAt(t) {
  if (t < SHOW.revive) return smooth(t / 1.2);
  return 1 - smooth((t - SHOW.revive) / 0.6);
}

/** How much of the view is the film's (1) rather than the walking camera's (0). */
export function cameraBlend(t, end) {
  return smooth(t / SHOW.cameraIn) * (1 - smooth((t - end) / SHOW.out));
}

/** The line being said at `t` (index into `lines`), or -1. */
export function lineAt(t, lineCount) {
  if (t < SHOW.talk || t >= showEnd(lineCount)) return -1; // (the end itself is compared, not divided: 13.6 / 3.4 is 3.999…)
  const i = Math.floor((t - SHOW.talk) / SHOW.line);
  return i < lineCount ? i : -1;
}

/** The whisper at `t`, or -1. */
export function whisperAt(t) {
  return SHOW.whispers.findIndex((w) => t >= w && t < w + SHOW.whisperFor);
}

// ---------- the door ------------------------------------------------------------------------------------------
// The front door is at z 0.12 and faces +z (the garden). Being out in front of it arms the film; being well inside
// the hall, within its width, fires it. So it is "walked in through the front door", never "is somewhere inside":
// coming back out of the photo room does not count, and neither does standing in the doorway.
export const DOOR = { z: 0.12, outside: 0.9, inside: -1.6, halfWidth: 3.2, frontWidth: 9 };

export function trackEntry(armed, x, z) {
  if (z > DOOR.outside && Math.abs(x) < DOOR.frontWidth) return { armed: true, fire: false };
  if (armed && z < DOOR.inside && Math.abs(x) < DOOR.halfWidth) return { armed: false, fire: true };
  return { armed, fire: false };
}

// ---------- where they fly ------------------------------------------------------------------------------------
// `c` is where she is: { x, z, headY }. Bird 0 is Joli, bird 1 is Boomer. They come from the far end of the hall
// (-z), which is where the camera is: they fly in past it, towards her.
const HALL_X = 3.4; // the hall's walls are at x ±3.85

function orbitAngle(u, i) {
  return 1.1 * u + 0.1 * u * u + i * Math.PI;
}

/**
 * Beside her head, on her: Danial stands about a metre to one side of her (`c.away` is the unit vector from him to
 * her), so Joli takes her outer shoulder and Boomer the one next to him, a little higher -- never over his head.
 * With no `away` (alone, or on the bike) they take either side of her, across the way she faces.
 */
export function perch(i, c, spread = 0.5) {
  const ax = c.away ? c.away.x : Math.cos(c.yaw);
  const az = c.away ? c.away.z : -Math.sin(c.yaw);
  const cx = c.x + (c.away ? ax * 0.3 : 0);
  const cz = c.z + (c.away ? az * 0.3 : 0);
  const side = i === 0 ? 1 : -1;
  return { x: cx + ax * side * spread, y: c.headY + 0.22 + (c.away && i === 1 ? 0.12 : 0), z: cz + az * side * spread };
}

/** Where bird `i` is at film time `t`. */
export function showPose(t, i, c) {
  const side = i === 0 ? -1 : 1;
  const cy = c.headY * 0.8;
  const p = perch(i, c, 0.45);
  const slot = { x: p.x, y: p.y, z: p.z - 0.3 }; // a little towards the camera
  if (t >= SHOW.perch) return slot;
  const u = Math.max(0, t - SHOW.enter);
  if (t < SHOW.revive) {
    const th = orbitAngle(u, i);
    let r = lerp(2.3, 0.85, smooth(u / 4.8));
    const k = smooth((t - SHOW.rise) / (SHOW.revive - SHOW.rise));
    r = lerp(r, 0.45, k);
    const y = lerp(cy + 0.35 * Math.sin(1.7 * u + i * 1.9), c.headY + 1.25, k);
    const orbit = { x: c.x + Math.cos(th) * r, y, z: c.z + Math.sin(th) * r };
    const start = { x: c.x + side * 1.8, y: c.headY + 2.6, z: c.z - 13 };
    const w = smooth(u / 2.4);
    return {
      x: Math.max(-HALL_X, Math.min(HALL_X, lerp(start.x, orbit.x, w))),
      y: lerp(start.y, orbit.y, w),
      z: lerp(start.z, orbit.z, w),
    };
  }
  // alive: a happy flourish round her head, then down to beside it
  const v = (t - SHOW.revive) / (SHOW.perch - SHOW.revive);
  const th = orbitAngle(SHOW.revive - SHOW.enter, i) + 5.5 * v;
  const r = 0.45 + 0.9 * Math.sin(Math.PI * Math.min(1, v * 1.25));
  const burst = { x: c.x + Math.cos(th) * r, y: c.headY + 1.25 - 0.5 * v + 0.25 * Math.sin(Math.PI * v), z: c.z + Math.sin(th) * r };
  const w = smooth((v - 0.45) / 0.55);
  return { x: lerp(burst.x, slot.x, w), y: lerp(burst.y, slot.y, w), z: lerp(burst.z, slot.z, w) };
}

/** Beside her head while she walks: one either side, a little behind, bobbing. `yaw` is the way she faces. */
export function companionSlot(i, c, t) {
  const fx = Math.sin(c.yaw);
  const fz = Math.cos(c.yaw);
  const p = perch(i, c.riding ? { ...c, away: null } : c, c.riding ? 0.85 : 0.5);
  return {
    x: p.x - fx * 0.15,
    y: p.y + 0.07 * Math.sin(2.1 * t + i * 2),
    z: p.z - fz * 0.15,
  };
}

// ---------- feeding them on the bench ---------------------------------------------------------------------------
// `spot` is the ground in front of the bench ({ x, z, y }). The seeds land in two little heaps, one per bird, and each
// bird stands just beyond its heap facing the bench -- so while it pecks it is looking at her.
export const FEED = { seeds: 10, flight: 0.55, heap: 0.12, standY: 0.12, maxTime: 14, peckEvery: [0.12, 0.5], peckFor: 0.28 };

export function feedHeaps(spot) {
  return [-1, 1].map((side) => ({ x: spot.x + side * 0.38, y: spot.y, z: spot.z }));
}

/** Where bird `i` stands to eat from its heap. */
export function feedStand(i, spot) {
  const heap = feedHeaps(spot)[i];
  return { x: heap.x, y: heap.y + FEED.standY, z: heap.z - 0.16 };
}

/** The handful: `FEED.seeds` per heap, thrown from `hand` one after another, each landing round its heap. */
export function throwSeeds(hand, spot, rand = Math.random) {
  const seeds = [];
  feedHeaps(spot).forEach((heap, h) => {
    for (let k = 0; k < FEED.seeds; k += 1) {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * FEED.heap;
      seeds.push({
        heap: h,
        from: { ...hand },
        to: { x: heap.x + Math.cos(a) * r, y: heap.y + 0.006, z: heap.z + Math.sin(a) * r * 0.8 },
        delay: (k + h * 0.5) * 0.012,
        spin: rand() * Math.PI * 2,
        light: rand() < 0.45, // pale millet among the dark sunflower seeds
        eaten: false,
      });
    }
  });
  return seeds;
}

/** Where a seed is `t` seconds after the throw: an arc from her hand to the ground. */
export function seedAt(seed, t) {
  const k = clamp01((t - seed.delay) / FEED.flight);
  return {
    x: lerp(seed.from.x, seed.to.x, k),
    y: lerp(seed.from.y, seed.to.y, k) + 0.45 * Math.sin(Math.PI * k),
    z: lerp(seed.from.z, seed.to.z, k),
    landed: k >= 1,
  };
}

// The film's camera: keyframes of where it stands round her (angle from the hall's axis, distance, height over her
// head) and how high it looks. It stands on the hall side, so it sees her face and the open door behind her.
const SHOTS = [
  { t: 0, phi: -0.45, r: 4.4, dh: 0.55, dl: -0.2 },
  { t: 5.2, phi: 0.25, r: 3.4, dh: 0.15, dl: -0.15 },
  { t: 7.0, phi: 0.1, r: 3.0, dh: -0.45, dl: 1.0 },
  { t: 8.8, phi: 0, r: 3.1, dh: -0.1, dl: 0.45 },
  { t: 10.8, phi: -0.12, r: 2.5, dh: 0.02, dl: -0.12 },
  { t: 40, phi: 0.35, r: 2.2, dh: 0.05, dl: -0.1 },
];

export function shotAt(t, c) {
  let a = SHOTS[0];
  let b = SHOTS[SHOTS.length - 1];
  for (let k = 0; k < SHOTS.length - 1; k += 1) {
    if (t >= SHOTS[k].t && t <= SHOTS[k + 1].t) { a = SHOTS[k]; b = SHOTS[k + 1]; break; }
  }
  const e = t >= b.t ? 1 : smooth((t - a.t) / (b.t - a.t));
  const phi = lerp(a.phi, b.phi, e);
  // a phone held upright sees much less from side to side: the camera stands further back to keep both birds in
  const r = lerp(a.r, b.r, e) * Math.min(1.7, Math.max(1, 1.2 / (c.aspect || 1.6)));
  return {
    pos: {
      x: Math.max(-HALL_X + 0.1, Math.min(HALL_X - 0.1, c.x + Math.sin(phi) * r)),
      y: c.headY + lerp(a.dh, b.dh, e),
      z: c.z - Math.cos(phi) * r,
    },
    look: { x: c.x, y: c.headY + lerp(a.dl, b.dl, e), z: c.z },
  };
}

// ---------- the birds -----------------------------------------------------------------------------------------
const GHOST = new THREE.Color('#d6efff');
const GHOST_GLOW = new THREE.Color('#5fb6ff');
const GOLD = new THREE.Color('#ffd27a');
const MODEL_SCALE = 1.4; // a real cockatiel is about 31 cm; bigger than life, so she can see their faces

let dotTexture = null;
function dot() {
  if (dotTexture) return dotTexture;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.75)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  dotTexture = new THREE.CanvasTexture(canvas);
  return dotTexture;
}

function featherShape(points) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let k = 1; k < points.length; k += 1) shape.lineTo(points[k][0], points[k][1]);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.005, bevelEnabled: false, curveSegments: 4 });
  geo.rotateX(Math.PI / 2); // the shape's (x, y) is the bird's (x, z): flat, with its top up
  return geo;
}

/** One cockatiel, facing +z, built in metres (about life size before MODEL_SCALE). */
export function createCockatiel(look) {
  const group = new THREE.Group();
  const model = new THREE.Group();
  model.scale.setScalar(MODEL_SCALE);
  group.add(model);
  const mats = [];
  const mat = (color, extra = {}) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0, side: THREE.DoubleSide, ...extra });
    m.userData.real = new THREE.Color(color);
    m.userData.realEmissive = (extra.emissive ? new THREE.Color(extra.emissive) : new THREE.Color(0));
    mats.push(m);
    return m;
  };
  const sphere = (r, color, pos, scale = [1, 1, 1], extra) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), mat(color, extra));
    mesh.position.set(...pos);
    mesh.scale.set(...scale);
    model.add(mesh);
    return mesh;
  };
  // body and a paler breast, then a big round head (cute is mostly a big head and big eyes)
  sphere(1, look.body, [0, 0, 0], [0.05, 0.056, 0.086]);
  sphere(1, look.belly, [0, -0.013, 0.014], [0.044, 0.045, 0.07]);
  sphere(0.047, look.body, [0, 0.052, 0.074]);
  sphere(0.041, look.face, [0, 0.049, 0.091]);
  // the orange cheek patches
  for (const s of [-1, 1]) sphere(0.015, look.cheek, [s * 0.036, 0.041, 0.1], [0.45, 1, 1]);
  // eyes, each with a catch-light
  for (const s of [-1, 1]) {
    sphere(0.0095, look.eye, [s * 0.031, 0.059, 0.107], [1, 1, 1], { roughness: 0.15 });
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0033, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true }));
    glint.position.set(s * 0.034, 0.063, 0.114);
    glint.userData.glint = true;
    model.add(glint);
  }
  // the beak, pointing forward and down
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.024, 10), mat(look.beak, { roughness: 0.4 }));
  beak.rotation.x = Math.PI / 2 + 0.55;
  beak.position.set(0, 0.038, 0.128);
  model.add(beak);
  // the crest: six feathers swept up and back from the top of the head
  const crest = new THREE.Group();
  crest.position.set(0, 0.09, 0.083);
  model.add(crest);
  for (let k = 0; k < 6; k += 1) {
    const h = 0.085 + 0.034 * Math.sin((k / 5) * Math.PI);
    const geo = new THREE.ConeGeometry(0.0068, h, 6);
    geo.translate(0, h / 2, 0);
    const f = new THREE.Mesh(geo, mat(k < 2 ? look.crestTip : look.crest));
    f.rotation.x = -(0.42 + k * 0.13);
    f.rotation.z = (k % 2 ? 1 : -1) * 0.05 * (1 + (k >> 1));
    crest.add(f);
  }
  // Wings on shoulder pivots, so they flap: a rounded arm of covert feathers with the white bar on it, a row of
  // secondaries along its back edge, and a hand of long primaries fanned out from the wrist. The hand is its own
  // pivot and follows the arm a moment late, which is what makes a wingbeat look like a wingbeat.
  const wings = [];
  const covertGeo = featherShape([[0, 0.03], [0.06, 0.036], [0.11, 0.022], [0.135, -0.002], [0.1, -0.026], [0.04, -0.034], [0, -0.03]]);
  const patchGeo = featherShape([[0.018, 0.024], [0.09, 0.024], [0.105, 0.004], [0.028, -0.006]]);
  const quill = (len, half) => {
    const pts = [];
    for (let k = 0; k <= 10; k += 1) {
      const a = (k / 10) * Math.PI;
      pts.push([Math.sin(a) * half, -len * (1 - Math.cos(a)) / 2]);
    }
    for (let k = 9; k > 0; k -= 1) pts.push([-pts[k][0], pts[k][1]]);
    return featherShape(pts);
  };
  const primaryGeos = [0, 1, 2, 3, 4, 5].map((k) => quill(0.075 + k * 0.012, 0.012));
  const secondaryGeo = quill(0.05, 0.012);
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.042, 0.022, 0.018);
    pivot.scale.x = s;
    const covert = new THREE.Mesh(covertGeo, mat(look.wing));
    covert.position.y = 0.003;
    const patch = new THREE.Mesh(patchGeo, mat(look.patch));
    patch.position.y = 0.0085;
    pivot.add(covert, patch);
    const quillMat = mat(look.tail);
    for (let k = 0; k < 4; k += 1) {
      const f = new THREE.Mesh(secondaryGeo, quillMat);
      f.position.set(0.012 + k * 0.022, 0, -0.012);
      f.rotation.y = -(0.08 + k * 0.1);
      pivot.add(f);
    }
    const hand = new THREE.Group();
    hand.position.set(0.1, 0, 0.004);
    pivot.add(hand);
    primaryGeos.forEach((geo, k) => {
      const f = new THREE.Mesh(geo, quillMat);
      f.position.set(k * 0.012, -0.001 * k, 0.012 - k * 0.004);
      f.rotation.y = -(0.55 + k * 0.17);
      hand.add(f);
    });
    model.add(pivot);
    wings.push({ pivot, hand, side: s });
  }
  // the long pointed tail, and two shorter feathers either side of it
  const tailGeo = featherShape([[-0.021, 0], [0.021, 0], [0.008, -0.165], [0, -0.185], [-0.008, -0.165]]);
  const sideGeo = featherShape([[-0.015, 0], [0.015, 0], [0.004, -0.12], [-0.004, -0.12]]);
  const tail = new THREE.Group();
  tail.position.set(0, -0.006, -0.07);
  tail.rotation.x = -0.18;
  model.add(tail);
  tail.add(new THREE.Mesh(tailGeo, mat(look.tail)));
  for (const s of [-1, 1]) {
    const side = new THREE.Mesh(sideGeo, mat(look.tail));
    side.position.set(s * 0.016, -0.004, 0);
    side.rotation.y = s * 0.18;
    tail.add(side);
  }
  // little pink feet, tucked up in flight; legs that come down when they stand on the ground
  for (const s of [-1, 1]) sphere(0.008, look.feet, [s * 0.016, -0.05, 0.012]);
  const legs = new THREE.Group();
  legs.position.set(0, -0.046, 0.012);
  model.add(legs);
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.004, 0.034, 6), mat(look.feet));
    leg.position.set(s * 0.016, -0.017, 0);
    legs.add(leg);
    for (const toe of [-0.5, 0, 0.5]) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.016, 5), mat(look.feet));
      t.rotation.x = Math.PI / 2;
      t.rotation.y = toe;
      t.position.set(s * 0.016 + Math.sin(toe) * 0.006, -0.034, Math.cos(toe) * 0.006);
      legs.add(t);
    }
  }
  legs.scale.y = 0.001;

  // a halo: they have come back from somewhere
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.036, 0.0055, 6, 28),
    new THREE.MeshBasicMaterial({ color: '#ffd96e', transparent: true, opacity: 0.5, depthWrite: false }),
  );
  halo.rotation.x = Math.PI / 2;
  halo.position.set(0, 0.165, 0.07);
  model.add(halo);
  // the spirit's glow round the whole bird
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: dot(), color: GHOST_GLOW, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  glow.scale.setScalar(0.85);
  group.add(glow);

  let mode = null;
  function setAlive(a, fade = 1) {
    const ghost = a < 1;
    const next = ghost ? (a < 0.5 ? 'add' : 'blend') : 'solid';
    for (const m of mats) {
      m.color.lerpColors(GHOST, m.userData.real, a);
      m.emissive.copy(GHOST_GLOW).multiplyScalar((1 - a) * 0.9);
      m.opacity = lerp(0.55 * fade, 1, a);
      if (next !== mode) {
        m.transparent = ghost;
        m.depthWrite = !ghost;
        m.blending = next === 'add' ? THREE.AdditiveBlending : THREE.NormalBlending;
        m.needsUpdate = true;
      }
    }
    mode = next;
    model.traverse((o) => { if (o.userData.glint) o.material.opacity = a; });
    halo.material.opacity = lerp(0.35, 0.85, a) * fade;
    glow.material.color.lerpColors(GHOST_GLOW, GOLD, a);
    glow.material.opacity = lerp(0.9, 0.22, a) * fade;
    glow.scale.setScalar(lerp(0.95, 0.55, a));
  }

  let flap = Math.random() * 6;
  let yaw = 0;
  let pitch = 0;
  let roll = 0;
  // `fold` 0 flying .. 1 standing with its wings folded; `peck` 0 .. 1 how far it is bent down to the ground
  function pose(dt, { speed = 0, faceYaw = null, turn = 0, rate = 1, hop = 0, fold = 0, peck = 0 }) {
    flap += dt * (speed > 2 ? 19 : 24) * rate * (1 - fold * 0.95);
    const beat = 0.5 + 0.5 * Math.sin(flap);
    // up is +z rotation for the right wing; the left one is mirrored by its pivot's scale, so it turns the other way
    const lag = 0.5 + 0.5 * Math.sin(flap - 0.9);
    for (const w of wings) {
      // folded: swept back along the body and lowered a little (the left pivot is mirrored, scale.x -1, so its
      // angles turn the other way)
      w.pivot.rotation.z = w.side * lerp(lerp(-0.7, 0.75, beat), -0.32, fold);
      w.pivot.rotation.y = w.side * 1.38 * fold;
      w.hand.rotation.z = lerp(lerp(-0.45, 0.35, lag), 0.05, fold);
      w.hand.rotation.y = 0.35 * fold;
    }
    legs.scale.y = Math.max(0.001, fold);
    if (faceYaw !== null) {
      let d = faceYaw - yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      yaw += d * (1 - Math.exp(-dt * 6));
    }
    // upright when hovering, level when flying; standing, upright too, and bent right down to peck
    const wantPitch = lerp(lerp(-0.5, -0.1, Math.min(1, speed / 3)), -0.42, fold) + 1.15 * peck;
    pitch += (wantPitch - pitch) * (1 - Math.exp(-dt * (peck > 0 ? 18 : 5)));
    roll += (Math.max(-0.6, Math.min(0.6, turn * 0.25)) - roll) * (1 - Math.exp(-dt * 5));
    model.rotation.set(pitch, 0, roll);
    group.rotation.y = yaw;
    crest.rotation.x = 0.12 * Math.sin(flap * 0.25);
    model.position.y = 0.012 * Math.sin(flap) * (1 - fold) + hop;
  }

  setAlive(0);
  return { group, setAlive, pose, get yaw() { return yaw; } };
}

// sparkles: a trail behind each bird, and the burst of feathers when they come back
function createSparks(count) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({
    size: 0.07, map: dot(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  points.frustumCulled = false;
  const parts = Array.from({ length: count }, () => ({ x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, age: 9, life: 1, r: 0, g: 0, b: 0 }));
  let next = 0;
  return {
    points,
    emit(x, y, z, color, { v = 0, life = 1, jitter = 0.04 } = {}) {
      const p = parts[next];
      next = (next + 1) % count;
      p.x = x + (Math.random() - 0.5) * jitter; p.y = y + (Math.random() - 0.5) * jitter; p.z = z + (Math.random() - 0.5) * jitter;
      const a = Math.random() * Math.PI * 2;
      const b = Math.acos(2 * Math.random() - 1);
      const s = v * (0.5 + Math.random() * 0.5);
      p.vx = Math.sin(b) * Math.cos(a) * s; p.vy = Math.cos(b) * s; p.vz = Math.sin(b) * Math.sin(a) * s;
      p.age = 0; p.life = life;
      p.r = color.r; p.g = color.g; p.b = color.b;
    },
    update(dt) {
      for (let k = 0; k < count; k += 1) {
        const p = parts[k];
        if (p.age < p.life) {
          p.age += dt;
          const drag = Math.exp(-dt * 2.2);
          p.vx *= drag; p.vy = p.vy * drag - 0.35 * dt; p.vz *= drag;
          p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        }
        const f = p.age < p.life ? 1 - p.age / p.life : 0;
        pos[k * 3] = p.x; pos[k * 3 + 1] = f > 0 ? p.y : -99; pos[k * 3 + 2] = p.z;
        col[k * 3] = p.r * f; col[k * 3 + 1] = p.g * f; col[k * 3 + 2] = p.b * f;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
    },
  };
}

// ---------- on the screen -------------------------------------------------------------------------------------
function buildOverlay(data) {
  const el = (tag, className, parent) => {
    const node = document.createElement(tag);
    node.className = className;
    parent?.append(node);
    return node;
  };
  const root = el('div', 'bird-show');
  root.setAttribute('aria-live', 'polite');
  el('div', 'bird-vignette', root);
  el('div', 'bird-bar bird-bar-top', root);
  el('div', 'bird-bar bird-bar-bottom', root);
  const flash = el('div', 'bird-flash', root);
  const whisper = el('p', 'bird-whisper', root);
  const title = el('div', 'bird-title', root);
  const titleName = el('h2', '', title);
  const titleSub = el('p', '', title);
  titleName.textContent = data.title;
  titleSub.dataset.text = data.subtitle;
  const sub = el('p', 'bird-sub', root);
  const skip = el('button', 'bird-skip', root);
  skip.type = 'button';
  skip.textContent = `${data.skip} ›`;
  const feed = el('button', 'bird-feed', root);
  feed.type = 'button';
  feed.hidden = true;
  const bubbles = [0, 1].map((i) => {
    const b = el('div', `bird-bubble bird-bubble-${i}`, root);
    b.hidden = true;
    return b;
  });
  document.body.append(root);
  return { root, flash, whisper, title, sub, skip, feed, bubbles };
}

/**
 * The two birds, their film and their company. `data` is edition.birds; `say(el, text)` fills an element with text
 * whose emoji are pictures (setEmojiText); `onStart`/`onEnd` hand the walk's controls over to the film and back.
 */
export function createBirds({ scene, renderer, audio, data, say, hearts, onStart, onEnd }) {
  const keys = ['joli', 'boomer'];
  const birds = keys.map((key) => {
    const bird = createCockatiel(data[key].look);
    bird.group.visible = false;
    scene.add(bird.group);
    return { key, bird, pos: new THREE.Vector3(), prev: new THREE.Vector3(), loop: null };
  });
  const sparks = createSparks(260);
  scene.add(sparks.points);
  const ui = buildOverlay(data);
  const sub = ui.title.querySelector('p');
  say(sub, sub.dataset.text);
  if (data.feed) say(ui.feed, data.feed.button);
  const end = showEnd(data.lines.length);
  let armed = false;
  let film = null; // { t, line, whisper, revived, titleOn } while the film runs
  let company = false; // after the film: they are with her
  let clock = 0;
  let baseExposure = renderer.toneMappingExposure;
  let bubble = null; // { i, until }
  let nextChatter = 18;
  let nextLoop = 9;
  const queue = [];
  const used = new Set();
  const chatterOrder = data.chatter.map((_, k) => k).sort(() => Math.random() - 0.5);
  let chatterNext = 0;
  const tmp = new THREE.Vector3();
  const sparkGhost = new THREE.Color('#7fd0ff');
  const sparkGold = new THREE.Color('#ffd98a');
  const featherCols = [new THREE.Color('#ffffff'), new THREE.Color('#fff1a8'), new THREE.Color('#c9cbd2'), new THREE.Color('#ffb067')];
  let emitAcc = 0;

  ui.skip.addEventListener('click', () => skip());
  ui.feed.addEventListener('click', () => feedNow());

  function sayIn(el, line) {
    el.replaceChildren();
    const who = document.createElement('b');
    who.textContent = `${data[line.who].name}: `;
    who.style.color = data[line.who].color;
    const text = document.createElement('span');
    say(text, line.text);
    el.append(who, text);
  }

  function start() {
    film = { t: 0, line: -1, whisper: -1, revived: false, titleOn: false };
    baseExposure = renderer.toneMappingExposure;
    birds.forEach((b) => { b.bird.group.visible = true; b.bird.setAlive(0, 0); });
    ui.root.classList.add('is-film');
    ui.skip.hidden = false;
    audio?.duck?.(true);
    audio?.spirits?.(SHOW.revive);
    onStart?.();
  }

  function revive(c) {
    film.revived = true;
    ui.flash.classList.remove('is-on');
    void ui.flash.offsetWidth; // restart the flash
    ui.flash.classList.add('is-on');
    audio?.revive?.();
    window.setTimeout(() => { audio?.chirp?.(0, 3); }, 500);
    window.setTimeout(() => { audio?.chirp?.(1, 3); }, 850);
    for (let k = 0; k < 140; k += 1) {
      sparks.emit(c.x, c.headY + 1.25, c.z, featherCols[k % featherCols.length], { v: 2.6, life: 2.4, jitter: 0.2 });
    }
  }

  function finish() {
    film = null;
    company = true;
    renderer.toneMappingExposure = baseExposure;
    ui.root.classList.remove('is-film', 'is-title');
    ui.sub.classList.remove('is-on');
    ui.whisper.classList.remove('is-on');
    ui.skip.hidden = true;
    birds.forEach((b) => b.bird.setAlive(1));
    // a moment's quiet before anything else is said
    queue.after = clock + 6;
    nextChatter = clock + 18;
    nextLoop = clock + 7;
    audio?.duck?.(false);
    onEnd?.();
  }

  function skip() {
    if (!film) return;
    if (!film.revived) {
      film.revived = true;
      audio?.chirp?.(1, 2);
    }
    film.t = Math.max(film.t, end);
    ui.root.classList.remove('is-title');
    ui.sub.classList.remove('is-on');
    ui.whisper.classList.remove('is-on');
    ui.skip.hidden = true;
  }

  function showBubble(line) {
    const i = keys.indexOf(line.who);
    const el = ui.bubbles[i];
    say(el, line.text);
    el.hidden = false;
    el.classList.remove('is-on');
    void el.offsetWidth;
    el.classList.add('is-on');
    bubble = { i, until: clock + 3.8 };
    audio?.chirp?.(i, 2);
    birds[i].hop = 0.5; // a little bounce while it talks
  }

  function updateFilm(dt, c) {
    const f = film;
    f.t += dt;
    const t = f.t;
    if (t >= SHOW.revive && !f.revived) revive(c);
    const alive = f.revived ? Math.max(aliveAt(t), t >= end ? 1 : 0) : 0;
    const fade = smooth((t - SHOW.enter) / 0.8);
    birds.forEach((b, i) => {
      b.prev.copy(b.pos);
      const p = showPose(t, i, c);
      b.pos.set(p.x, p.y, p.z);
      b.bird.setAlive(alive, fade);
    });
    // the darkness and the vignette
    const dark = film.t >= end ? 0 : darkAt(t);
    renderer.toneMappingExposure = baseExposure * (1 - 0.55 * dark);
    ui.root.style.setProperty('--bird-dark', dark.toFixed(3));
    // whispers in the dark
    const w = whisperAt(t);
    if (w !== f.whisper) {
      f.whisper = w;
      if (w >= 0 && data.whispers?.[w]) {
        say(ui.whisper, data.whispers[w].text);
        ui.whisper.classList.add('is-on');
        audio?.whisper?.(w);
      } else ui.whisper.classList.remove('is-on');
    }
    // the title
    const titleOn = t >= SHOW.titleIn && t < SHOW.titleOut;
    if (titleOn !== f.titleOn) {
      f.titleOn = titleOn;
      ui.root.classList.toggle('is-title', titleOn);
    }
    // the lines
    const l = lineAt(t, data.lines.length);
    if (l !== f.line) {
      f.line = l;
      if (l >= 0) {
        const line = data.lines[l];
        sayIn(ui.sub, line);
        ui.sub.classList.remove('is-on');
        void ui.sub.offsetWidth;
        ui.sub.classList.add('is-on');
        const i = keys.indexOf(line.who);
        audio?.chirp?.(i, 2 + (l % 2));
        birds[i].hop = 0.6;
      } else ui.sub.classList.remove('is-on');
    }
    if (t >= end) {
      ui.root.classList.remove('is-film');
      ui.skip.hidden = true;
    }
    if (t >= end + SHOW.out) finish();
  }

  // ---- feeding (on the bench) ----
  let feeding = null; // { t, spot, seeds, standing: [bool, bool], peck: [{ start, next }], hearts }
  let seedMesh = null;
  let lastC = null;
  const seedMatrix = new THREE.Matrix4();
  const seedQuat = new THREE.Quaternion();
  const seedEuler = new THREE.Euler();
  const seedScale = new THREE.Vector3();
  const seedPos = new THREE.Vector3();
  const seedDark = new THREE.Color('#3b3431');
  const seedLight = new THREE.Color('#eadcb8');

  function ensureSeeds() {
    if (seedMesh) return seedMesh;
    seedMesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 8, 6),
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 }),
      FEED.seeds * 2,
    );
    seedMesh.frustumCulled = false;
    seedMesh.visible = false;
    scene.add(seedMesh);
    return seedMesh;
  }

  function feedNow() {
    const c = lastC;
    if (!company || feeding || !c?.seated || !c.feedSpot || !data.feed) return false;
    const mesh = ensureSeeds();
    const hand = { x: c.x, y: c.headY - 0.55, z: c.z - 0.25 };
    feeding = {
      t: 0,
      spot: c.feedSpot,
      seeds: throwSeeds(hand, c.feedSpot),
      standing: [false, false],
      peck: [{ start: -9, next: 0.3 }, { start: -9, next: 0.6 }],
      hearts: 2.2,
    };
    feeding.seeds.forEach((seed, k) => mesh.setColorAt(k, seed.light ? seedLight : seedDark));
    mesh.instanceColor.needsUpdate = true;
    mesh.visible = true;
    birds.forEach((b) => { b.loop = null; });
    ui.feed.hidden = true;
    audio?.seeds?.();
    window.setTimeout(() => audio?.chirp?.(1, 3), 350);
    window.setTimeout(() => audio?.chirp?.(0, 2), 700);
    return true;
  }

  function endFeed(thank) {
    feeding = null;
    if (seedMesh) seedMesh.visible = false;
    if (thank && data.feed?.thanks?.length) {
      queue.unshift(data.feed.thanks[Math.floor(Math.random() * data.feed.thanks.length)]);
      queue.after = 0;
    }
    nextChatter = clock + 25;
    nextLoop = clock + 8;
  }

  function updateFeed(dt, c) {
    const F = feeding;
    F.t += dt;
    if (!c.seated) { endFeed(false); return false; }
    // the seeds: in the air, on the ground, or eaten
    F.seeds.forEach((seed, k) => {
      const p = seedAt(seed, F.t);
      seedPos.set(p.x, p.y, p.z);
      seedEuler.set(p.landed ? 0 : F.t * 9, seed.spin, p.landed ? Math.PI / 2 : F.t * 7);
      seedQuat.setFromEuler(seedEuler);
      if (seed.eaten) seedScale.set(0.0001, 0.0001, 0.0001);
      else if (seed.light) seedScale.set(0.007, 0.007, 0.009);
      else seedScale.set(0.008, 0.0055, 0.016);
      seedMatrix.compose(seedPos, seedQuat, seedScale);
      seedMesh.setMatrixAt(k, seedMatrix);
    });
    seedMesh.instanceMatrix.needsUpdate = true;
    // the birds: down to their heaps, then peck
    const result = [];
    birds.forEach((b, i) => {
      b.prev.copy(b.pos);
      const stand = feedStand(i, F.spot);
      tmp.set(stand.x, stand.y, stand.z);
      const dist = b.pos.distanceTo(tmp);
      if (!F.standing[i]) {
        // fly down: over the heap first, then drop onto it
        const over = Math.min(0.5, dist * 0.6);
        tmp.y += over;
        b.pos.lerp(tmp, 1 - Math.exp(-dt * (F.t < 0.4 ? 2 : 4.5)));
        if (dist < 0.05) { F.standing[i] = true; b.pos.set(stand.x, stand.y, stand.z); }
        result.push({ fold: clamp01(1 - dist / 0.4), peck: 0, face: null });
        return;
      }
      b.pos.set(stand.x, stand.y, stand.z);
      const pk = F.peck[i];
      const left = F.seeds.filter((seed) => seed.heap === i && !seed.eaten);
      let peck = 0;
      if (F.t - pk.start < FEED.peckFor) peck = Math.sin(Math.PI * (F.t - pk.start) / FEED.peckFor);
      else if (left.length && F.t > pk.next) {
        pk.start = F.t;
        pk.next = F.t + FEED.peckFor + lerp(FEED.peckEvery[0], FEED.peckEvery[1], Math.random());
        pk.ate = false;
      }
      // at the bottom of the peck: one seed gone, a tiny crack
      if (peck > 0.9 && !pk.ate && left.length) {
        pk.ate = true;
        left[Math.floor(Math.random() * left.length)].eaten = true;
        audio?.peck?.();
      }
      // looking at her between pecks
      result.push({ fold: 1, peck, face: Math.atan2(c.x - b.pos.x, c.z - b.pos.z) });
    });
    if (F.standing[0] && F.standing[1]) {
      F.hearts -= dt;
      if (F.hearts <= 0) {
        F.hearts = 2.6 + Math.random() * 1.5;
        const b = birds[Math.random() < 0.5 ? 0 : 1];
        hearts?.(b.pos.x, b.pos.y + 0.25, b.pos.z);
        audio?.chirp?.(birds.indexOf(b), 2);
      }
    }
    const allEaten = F.seeds.every((seed) => seed.eaten);
    if (allEaten || F.t > FEED.maxTime) endFeed(true);
    return result;
  }

  function updateCompany(dt, c) {
    if (feeding) {
      const poses = updateFeed(dt, c);
      if (poses) { updateBubbles(c); return poses; }
    }
    const follow = 1 - Math.exp(-dt * (c.riding ? 9 : 3.6));
    birds.forEach((b, i) => {
      b.prev.copy(b.pos);
      let target = companionSlot(i, c, clock);
      if (b.loop) {
        b.loop.t += dt;
        const k = b.loop.t / 2.2;
        if (k >= 1) b.loop = null;
        else {
          const th = b.loop.base + Math.PI * 2 * smooth(k);
          const loop = { x: c.x + Math.cos(th) * 0.95, y: c.headY + 0.4 + 0.25 * Math.sin(Math.PI * k), z: c.z + Math.sin(th) * 0.95 };
          const wgt = Math.sin(Math.PI * k);
          target = { x: lerp(target.x, loop.x, wgt), y: lerp(target.y, loop.y, wgt), z: lerp(target.z, loop.z, wgt) };
        }
      }
      tmp.set(target.x, target.y, target.z);
      if (b.pos.distanceTo(tmp) > 14) b.pos.copy(tmp); // she was moved (into town, onto the bike): they are just there
      else b.pos.lerp(tmp, b.loop ? Math.max(follow, 1 - Math.exp(-dt * 8)) : follow);
    });
    if (!c.riding && clock > nextLoop) {
      const i = Math.random() < 0.5 ? 0 : 1;
      const b = birds[i];
      b.loop = { t: 0, base: Math.atan2(b.pos.z - c.z, b.pos.x - c.x) };
      nextLoop = clock + 10 + Math.random() * 8;
    }
    updateBubbles(c);
    return null;
  }

  function updateBubbles(c) {
    // words: what just happened first, otherwise now and then something
    if (bubble && clock > bubble.until) {
      ui.bubbles[bubble.i].classList.remove('is-on');
      ui.bubbles[bubble.i].hidden = true;
      bubble = null;
    }
    if (!bubble && !c.quiet) {
      if (queue.length) {
        if (clock > (queue.after ?? 0)) { showBubble(queue.shift()); queue.after = clock + 4.4; }
      } else if (clock > nextChatter) {
        showBubble(data.chatter[chatterOrder[chatterNext % chatterOrder.length]]);
        chatterNext += 1;
        nextChatter = clock + 28 + Math.random() * 17;
      }
    }
    if (c.quiet && bubble) {
      ui.bubbles[bubble.i].hidden = true;
      bubble = null;
    }
  }

  return {
    get showing() { return !!film; },
    get with() { return company; },
    /** Every frame. `c`: { x, z, yaw, headY, riding, quiet, busy } -- where she is and what is going on. */
    update(dt, c) {
      clock += dt;
      lastC = c;
      if (!film && !company) {
        const entry = trackEntry(armed, c.x, c.z);
        armed = entry.armed;
        if (entry.fire && !c.busy) start();
        else if (entry.fire) armed = true; // try again once she is free
      }
      let poses = null;
      if (film) updateFilm(dt, c);
      else if (company) poses = updateCompany(dt, c);
      // the seed button: on the bench, with them, and nothing else on the screen
      const canFeed = company && !feeding && !!c.seated && !!c.feedSpot && !c.quiet && !!data.feed;
      if (ui.feed.hidden === canFeed) ui.feed.hidden = !canFeed;
      if (!film && !company) { sparks.update(dt); return; }
      // the birds' pose: facing where they fly, or her (the camera) while hovering
      emitAcc += dt;
      const emitEvery = film && !film.revived ? 1 / 45 : 1 / 14;
      const emitting = emitAcc >= emitEvery;
      if (emitting) emitAcc = 0;
      birds.forEach((b, i) => {
        tmp.subVectors(b.pos, b.prev);
        const speed = dt > 0 ? tmp.length() / dt : 0;
        const fp = poses?.[i];
        let faceYaw = null;
        if (fp?.face != null) faceYaw = fp.face;
        else if (speed > 0.35) faceYaw = Math.atan2(tmp.x, tmp.z);
        else {
          // hovering: they look at whoever is watching -- the film's camera during the film, the walking one after
          const eye = film ? shotAt(film.t, c).pos : c.cameraPos;
          if (eye) faceYaw = Math.atan2(eye.x - b.pos.x, eye.z - b.pos.z);
        }
        const before = b.bird.yaw;
        b.hop = Math.max(0, (b.hop || 0) - dt);
        b.bird.group.position.copy(b.pos);
        b.bird.pose(dt, {
          speed, faceYaw, turn: dt > 0 ? (b.bird.yaw - before) / dt : 0, hop: 0.05 * Math.abs(Math.sin((b.hop || 0) * 12)),
          fold: fp?.fold ?? 0, peck: fp?.peck ?? 0,
        });
        const ghost = film && !film.revived;
        if (emitting && !fp?.fold && (ghost || speed > 0.6 || (film && film.t < SHOW.perch))) {
          sparks.emit(b.pos.x, b.pos.y, b.pos.z, ghost ? sparkGhost : sparkGold, { v: 0.15, life: ghost ? 1.3 : 0.9 });
        }
        b.bird.group.visible = !(film && film.t < SHOW.enter);
      });
      sparks.update(dt);
    },
    /** The film's camera, mixed with the walking one: `{ pos, look, blend }`, or null when there is no film. */
    shot(c) {
      if (!film) return null;
      const s = shotAt(film.t, c);
      return { pos: s.pos, look: s.look, blend: cameraBlend(film.t, end) };
    },
    /** After the frame's camera is placed: the bubbles follow the bird that is talking. */
    overlay(camera) {
      if (!bubble) return;
      const b = birds[bubble.i];
      tmp.copy(b.pos);
      tmp.y += 0.3;
      tmp.project(camera);
      const el = ui.bubbles[bubble.i];
      if (tmp.z > 1 || Math.abs(tmp.x) > 1.1 || Math.abs(tmp.y) > 1.1) { el.style.opacity = '0'; return; }
      el.style.opacity = '';
      const w = window.innerWidth;
      const h = window.innerHeight;
      const x = Math.max(110, Math.min(w - 110, (tmp.x * 0.5 + 0.5) * w));
      const y = Math.max(70, (-tmp.y * 0.5 + 0.5) * h);
      el.style.left = `${x.toFixed(1)}px`;
      el.style.top = `${y.toFixed(1)}px`;
    },
    /** Something happened ('cats', 'room', 'forgiven', 'letter', 'ride'): they have a word to say about it, once. */
    event(name) {
      if (!company || used.has(name) || !data.moments?.[name]) return;
      used.add(name);
      queue.push(...data.moments[name]);
    },
    skip,
    /** Throw them a handful of seeds (on the bench). True if it did. */
    feed: () => feedNow(),
    get feeding() { return !!feeding; },
    // for checks from outside the page (the dev hook)
    debug: () => ({ film: film && { ...film }, company, feeding: feeding && { t: +feeding.t.toFixed(2), standing: feeding.standing, left: feeding.seeds.filter((x) => !x.eaten).length }, positions: birds.map((b) => b.pos.toArray().map((v) => +v.toFixed(2))) }),
    startNow: () => { if (!film && !company) start(); },
  };
}
