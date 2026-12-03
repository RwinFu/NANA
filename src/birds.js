// Joli and Boomer: Nazanin's two cockatiels (edition.birds in src/nazi-content.js).
//
// The first time in a visit that she walks in through the castle's front door, the hall goes dark and the film
// starts: two blue spirits come flying up the hall, past the camera, and circle her, closer and faster, whispering;
// they rise over her head, there is a flash, and they are themselves again -- the grey one and the white one, crests
// up, cheeks orange. Their names come up as a title, they settle beside her head and talk to her (subtitles, with
// their own whistles). Then the camera gives the view back and they stay with her for the rest of the visit, one
// either side of her head, now and then saying something in a bubble, or doing a loop round her. Now and then one
// lands on her shoulder and rides along; when she and Danial dance they dance round them, on the music's beat; and
// after she has read his letter they say goodbye and go back up into the sky -- to come down again the next time she
// walks in through the front door.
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

// ---------- on her shoulder -------------------------------------------------------------------------------------
// Now and then one of them lands on her shoulder and rides along, wings folded, looking where she looks -- Joli on
// the outer one (away from Danial), Boomer on the one next to him. If she stands still a while the other comes too.
// Running shakes them off (they hop up and fly beside her again), and so do the bike, a dance and the seeds.
// `c.shoulders` is [outer, inner]: the top of each puffed sleeve in the world, from the hero (perchPoints).
// On her they are drawn a little smaller: the flying size is bigger than life so their faces read from the camera,
// but at that size a bird on her shoulder would be as big as her head.
export const SHOULDER = { scale: 0.72, maxSpeed: 4.4, stay: [16, 26], gap: [10, 18], first: 6, idleJoin: 4.5, standY: 0.118 };

/** Where bird `i` stands on her shoulder (its feet on the sleeve), or null if there is no shoulder to stand on. */
export function shoulderSpot(i, c) {
  const s = c.shoulders?.[i];
  if (!s) return null;
  return { x: s.x, y: s.y + SHOULDER.standY * SHOULDER.scale, z: s.z };
}

/** Can they sit on her now? Not on the bike, not while the two of them dance, and not while she runs. */
export function canPerch(c, speed) {
  return !!c.shoulders && !c.riding && !c.dancing && speed < SHOULDER.maxSpeed;
}

// ---------- dancing with them -----------------------------------------------------------------------------------
// When the two of them dance, Joli and Boomer dance round them: opposite each other on a ring round the pair, one lap
// every eight beats, a bounce on every beat with their crests up, a nod on the beat, and a barrel roll each in turn.
// `beat` is in beats: the music's own (audio.beat, so the bounce is on the music) or the clock at its tempo.
export const DANCE = { lap: 8, r: 1.15, up: 0.5, bounce: 0.14, rollEvery: 8 };

/** How hard the beat is felt at `beat`: 1 on it, falling to 0 between beats. */
export function beatPulse(beat) {
  return Math.max(0, Math.cos(Math.PI * 2 * beat)) ** 3;
}

/** Where bird `i` is in the dance. The ring is round the pair: between her and Danial, when he is beside her. */
export function danceSlot(i, c, beat) {
  const cx = c.x - (c.away ? c.away.x * 0.5 : 0);
  const cz = c.z - (c.away ? c.away.z * 0.5 : 0);
  const th = (beat / DANCE.lap) * Math.PI * 2 + i * Math.PI;
  const r = DANCE.r + 0.08 * Math.sin((beat / 2) * Math.PI + i);
  return {
    x: cx + Math.cos(th) * r,
    y: c.headY + DANCE.up + DANCE.bounce * Math.abs(Math.sin(Math.PI * beat)),
    z: cz + Math.sin(th) * r,
    centre: { x: cx, z: cz },
  };
}

/** The barrel roll: bird `i` turns once round (2 pi) in the first beat of its turn, Joli then Boomer half a bar later. */
export function danceRoll(i, beat) {
  const k = (((beat + i * (DANCE.rollEvery / 2)) % DANCE.rollEvery) + DANCE.rollEvery) % DANCE.rollEvery;
  return k < 1 ? Math.PI * 2 * smooth(k) : 0;
}

// ---------- goodbye ---------------------------------------------------------------------------------------------
// After she has read Danial's letter (the first time she closes it, back in the hall), they say goodbye: they come
// round in front of her, circle her twice with a word each, then spiral up into the hall's high vault, turning back
// into blue light as they go, and are gone in a shower of gold. The camera tilts up to watch them go.
// They are not gone for good: the next time she walks in through the front door, they come back down to her.
export const FAREWELL = {
  gather: 1.2, // from wherever they were to the ring round her
  spin: 2.3, // radians a second round her
  r: 0.72,
  rise: 5.6, // the spiral up starts
  climb: 4.4, // and lasts this long, to `height` over her head
  height: 4.2,
  ghost: [6.4, 8.6], // back into light
  fade: [8.6, 9.8], // and gone
  lines: [0.7, 3.5], // when each goodbye is said (data.farewell.lines)
  lineFor: 2.6,
  end: 11.0,
};

/** Where bird `i` is at goodbye time `t`, round her (`c` as for the film; `a0` the angle the ring starts at). */
export function farewellPose(t, i, c, a0 = 0) {
  const u = Math.max(0, t - FAREWELL.rise);
  const k = clamp01(u / FAREWELL.climb);
  const th = a0 + i * Math.PI + FAREWELL.spin * t + 1.6 * u * u * 0.25; // faster as they climb
  const r = lerp(FAREWELL.r, 0.22, smooth(k));
  return {
    x: c.x + Math.cos(th) * r,
    y: c.headY + 0.18 + 0.07 * Math.sin(3 * t + i * 2) + FAREWELL.height * k * k,
    z: c.z + Math.sin(th) * r,
  };
}

/** How much of a bird is left: 1 alive, back to a spirit by `ghost[1]`. */
export function farewellAlive(t) {
  return 1 - smooth((t - FAREWELL.ghost[0]) / (FAREWELL.ghost[1] - FAREWELL.ghost[0]));
}

/** And how much of the light: gone by `fade[1]`. */
export function farewellFade(t) {
  return 1 - smooth((t - FAREWELL.fade[0]) / (FAREWELL.fade[1] - FAREWELL.fade[0]));
}

/** The goodbye being said at `t` (index into data.farewell.lines), or -1. */
export function farewellLineAt(t) {
  return FAREWELL.lines.findIndex((s) => t >= s && t < s + FAREWELL.lineFor);
}

/** Coming back after a goodbye: down from the vault as light, round her once, and alive again at `revive`. */
export const RETURN = { from: 3.6, down: 2.4, revive: 2.4, settle: 3.4 };

export function returnPose(t, i, c) {
  const k = clamp01(t / RETURN.down);
  const th = i * Math.PI + 3.2 * t;
  const r = lerp(0.3, 0.7, smooth(k));
  const top = c.headY + RETURN.from;
  return {
    x: c.x + Math.cos(th) * r,
    y: lerp(top, c.headY + 0.3, 1 - (1 - k) * (1 - k)),
    z: c.z + Math.sin(th) * r,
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
  // `dance` 0 .. 1 how much it is dancing, `pulse` the beat (beatPulse), `spin` a barrel roll's angle
  function pose(dt, { speed = 0, faceYaw = null, turn = 0, rate = 1, hop = 0, fold = 0, peck = 0, dance = 0, pulse = 0, spin = 0 }) {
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
    // dancing: a nod on every beat (the whole bird, it is mostly head), quick enough to land on it
    const wantPitch = lerp(lerp(-0.5, -0.1, Math.min(1, speed / 3)), -0.42, fold) + 1.15 * peck + dance * (0.42 * pulse - 0.12);
    pitch += (wantPitch - pitch) * (1 - Math.exp(-dt * (peck > 0 ? 18 : dance > 0.1 ? 16 : 5)));
    roll += (Math.max(-0.6, Math.min(0.6, turn * 0.25)) - roll) * (1 - Math.exp(-dt * 5));
    model.rotation.set(pitch, 0, roll + spin);
    group.rotation.y = yaw;
    // the crest: a little sway, right up when they dance (higher still on the beat)
    crest.rotation.x = lerp(0.12 * Math.sin(flap * 0.25), 0.3 + 0.28 * pulse, dance);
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
    // every spark still alive moves with the birds when they are carried somewhere else (into a memory and back)
    shift(dx, dz) {
      parts.forEach((p) => { p.x += dx; p.z += dz; });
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
  // The bubbles have a layer of their own, over the walk-in photos' overlay (.trip, src/memory-trips.js): under it
  // its warm vignette washed them out, so they looked see-through over a place.
  const talk = el('div', 'bird-talk');
  const bubbles = [0, 1].map((i) => {
    const b = el('div', `bird-bubble bird-bubble-${i}`, talk);
    b.hidden = true;
    return b;
  });
  document.body.append(root, talk);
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
    // sh: on her shoulder ({ phase: 'in' | 'on', t, until }); scale: drawn smaller there; dance: 0 .. 1
    return { key, bird, pos: new THREE.Vector3(), prev: new THREE.Vector3(), loop: null, sh: null, scale: 1, dance: 0, hopUp: 0 };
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
  // how fast she is going (smoothed), how far she moved this frame, and how long she has stood still
  let herPrev = null;
  let herSpeed = 0;
  const herStep = { x: 0, z: 0 };
  let idle = 0;
  let nextPerch = 0;
  let nextJoin = 0;
  let farewell = null; // { t, line, a0, from, rising, gone, hearts } while they say goodbye
  let gone = false; // they have said goodbye: the next walk in through the front door brings them back
  let farewellDue = false; // the letter has been read: they say goodbye as soon as she is free (off the bike, etc.)
  let arrive = null; // { t, revived } while they come back down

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
    nextPerch = clock + SHOULDER.first;
    audio?.duck?.(false);
    onEnd?.();
  }

  function skip() {
    if (farewell) { farewell.t = Math.max(farewell.t, FAREWELL.fade[1] - 0.01); return; }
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

  // ---- on her shoulder ----
  function perchOn(b) {
    b.sh = { phase: 'in', t: 0, until: clock + lerp(SHOULDER.stay[0], SHOULDER.stay[1], Math.random()) };
    b.loop = null;
  }
  function leavePerch(b) {
    if (!b.sh) return;
    if (b.sh.phase === 'on') { b.hopUp = 1; audio?.chirp?.(birds.indexOf(b), 1); }
    b.sh = null;
  }

  function updateCompany(dt, c) {
    if (feeding) {
      birds.forEach((b) => leavePerch(b));
      const poses = updateFeed(dt, c);
      if (poses) { updateBubbles(c); return poses; }
    }
    const follow = 1 - Math.exp(-dt * (c.riding ? 9 : 3.6));
    const dancing = !!c.dancing && !c.riding;
    const beat = c.beat ?? (clock * (c.bpm || 76)) / 60;
    const pulse = beatPulse(beat);
    idle = herSpeed < 0.2 ? idle + dt : 0;
    const perchOk = canPerch(c, herSpeed);
    const poses = [];
    birds.forEach((b, i) => {
      b.prev.copy(b.pos);
      b.dance += ((dancing ? 1 : 0) - b.dance) * (1 - Math.exp(-dt * 3));
      b.hopUp = Math.max(0, b.hopUp - dt * 1.6);
      if (b.sh && (!perchOk || clock > b.sh.until)) leavePerch(b);
      // dancing round the two of them
      if (dancing) {
        const d = danceSlot(i, c, beat);
        tmp.set(d.x, d.y, d.z);
        if (b.pos.distanceTo(tmp) > 14) b.pos.copy(tmp);
        else b.pos.lerp(tmp, 1 - Math.exp(-dt * 5));
        poses.push({ dance: b.dance, pulse, spin: danceRoll(i, beat), face: Math.atan2(d.centre.x - b.pos.x, d.centre.z - b.pos.z) });
        return;
      }
      // on her shoulder, or landing on it
      const spot = b.sh && shoulderSpot(i, c);
      if (b.sh && !spot) b.sh = null;
      if (b.sh) {
        b.sh.t += dt;
        tmp.set(spot.x, spot.y, spot.z);
        if (b.sh.phase === 'in') {
          // carried along with her, so the landing is relative to her and not a chase
          b.pos.x += herStep.x;
          b.pos.z += herStep.z;
          const dist = b.pos.distanceTo(tmp);
          tmp.y += Math.min(0.3, dist * 0.5); // over the shoulder first, then down onto it
          b.pos.lerp(tmp, 1 - Math.exp(-dt * (2.6 + 5 * Math.min(1, b.sh.t))));
          if (dist < 0.035 || b.sh.t > 2.6) { b.sh.phase = 'on'; audio?.chirp?.(i, 1); }
          poses.push({ fold: clamp01(1 - dist / 0.35), small: dist < 0.7, face: dist < 0.45 ? c.yaw : null });
        } else {
          b.pos.copy(tmp);
          // mostly looking where she looks; now and then round at the camera, and a quick preen
          const glance = c.cameraPos && Math.sin(clock * 0.55 + i * 2.3) > 0.72;
          const face = glance ? Math.atan2(c.cameraPos.x - b.pos.x, c.cameraPos.z - b.pos.z) : c.yaw;
          const preen = 0.28 * Math.max(0, Math.sin(clock * 1.1 + i * 3.1)) ** 12;
          poses.push({ fold: 1, small: true, face, peck: preen, dance: 0 });
        }
        return;
      }
      // beside her head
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
      tmp.set(target.x, target.y + 0.35 * Math.sin(Math.PI * b.hopUp), target.z);
      if (b.pos.distanceTo(tmp) > 14) b.pos.copy(tmp); // she was moved (into town, onto the bike): they are just there
      else b.pos.lerp(tmp, b.loop ? Math.max(follow, 1 - Math.exp(-dt * 8)) : follow);
      poses.push(b.dance > 0.05 ? { dance: b.dance, pulse } : null);
    });
    // who lands on her next: one now and then; and if she stands still a while, the other one too
    if (perchOk && !dancing) {
      const free = birds.filter((b) => !b.sh && !b.loop);
      if (free.length && clock > nextPerch) {
        perchOn(free[Math.floor(Math.random() * free.length)]);
        nextPerch = clock + lerp(SHOULDER.stay[0], SHOULDER.stay[1], Math.random()) + lerp(SHOULDER.gap[0], SHOULDER.gap[1], Math.random());
        nextJoin = clock + SHOULDER.idleJoin;
      } else if (free.length && birds.some((b) => b.sh) && idle > SHOULDER.idleJoin && clock > nextJoin) {
        perchOn(free[0]);
        nextJoin = clock + 30;
      }
    }
    if (!c.riding && !dancing && clock > nextLoop) {
      const flyers = birds.filter((b) => !b.sh);
      if (flyers.length) {
        const b = flyers[Math.floor(Math.random() * flyers.length)];
        b.loop = { t: 0, base: Math.atan2(b.pos.z - c.z, b.pos.x - c.x) };
      }
      nextLoop = clock + 10 + Math.random() * 8;
    }
    updateBubbles(c);
    return poses;
  }

  // ---- goodbye, and coming back ----
  function hideBubble() {
    if (!bubble) return;
    ui.bubbles[bubble.i].classList.remove('is-on');
    ui.bubbles[bubble.i].hidden = true;
    bubble = null;
  }

  function startFarewell(c) {
    if (feeding) endFeed(false);
    company = false;
    farewell = { t: 0, line: -1, a0: Math.atan2(birds[0].pos.z - c.z, birds[0].pos.x - c.x), from: birds.map((b) => b.pos.clone()), rising: false, gone: false, hearts: [2.2, 4.1] };
    birds.forEach((b) => { b.sh = null; b.loop = null; b.dance = 0; b.hopUp = 0; });
    hideBubble();
    queue.length = 0;
    ui.root.classList.add('is-farewell');
    ui.skip.hidden = false; // on a phone there is no Esc
    audio?.duck?.(true);
    audio?.chirp?.(0, 2);
    window.setTimeout(() => audio?.chirp?.(1, 2), 300);
    onStart?.();
  }

  function updateFarewell(dt, c) {
    const F = farewell;
    F.t += dt;
    const t = F.t;
    const lines = data.farewell?.lines ?? [];
    const l = farewellLineAt(t);
    if (l !== F.line) {
      F.line = l;
      if (l >= 0 && lines[l]) {
        sayIn(ui.sub, lines[l]);
        ui.sub.classList.remove('is-on');
        void ui.sub.offsetWidth;
        ui.sub.classList.add('is-on');
        const i = keys.indexOf(lines[l].who);
        audio?.chirp?.(i, 2);
        birds[i].hop = 0.6;
      } else ui.sub.classList.remove('is-on');
    }
    if (F.hearts.length && t >= F.hearts[0]) {
      F.hearts.shift();
      hearts?.(c.x, c.headY + 0.45, c.z);
    }
    if (t >= FAREWELL.rise && !F.rising) { F.rising = true; audio?.farewell?.(FAREWELL.climb); }
    const alive = farewellAlive(t);
    const fade = farewellFade(t);
    const poses = birds.map((b, i) => {
      b.prev.copy(b.pos);
      const p = farewellPose(t, i, c, F.a0);
      const w = smooth(t / FAREWELL.gather);
      b.pos.set(lerp(F.from[i].x, p.x, w), lerp(F.from[i].y, p.y, w), lerp(F.from[i].z, p.z, w));
      b.bird.setAlive(alive, fade);
      return { ghost: alive < 0.5, hidden: t >= FAREWELL.fade[1] };
    });
    // gone: a shower of gold where they were, drifting down
    if (t >= FAREWELL.fade[1] && !F.gone) {
      F.gone = true;
      ui.sub.classList.remove('is-on');
      audio?.chime?.(1046.5);
      birds.forEach((b) => {
        for (let k = 0; k < 70; k += 1) sparks.emit(b.pos.x, b.pos.y, b.pos.z, featherCols[k % featherCols.length], { v: 1.4, life: 2.8, jitter: 0.15 });
      });
    }
    if (t >= FAREWELL.end) finishFarewell();
    return poses;
  }

  function finishFarewell() {
    farewell = null;
    gone = true;
    armed = false;
    birds.forEach((b) => { b.bird.group.visible = false; b.scale = 1; b.bird.group.scale.setScalar(1); });
    ui.root.classList.remove('is-farewell');
    ui.sub.classList.remove('is-on');
    ui.skip.hidden = true;
    audio?.duck?.(false);
    onEnd?.();
  }

  function comeBack() {
    arrive = { t: 0, revived: false };
    birds.forEach((b) => { b.bird.group.visible = true; b.bird.setAlive(0, 0); b.sh = null; b.loop = null; b.scale = 1; });
    audio?.spirits?.(RETURN.revive);
  }

  function updateArrive(dt, c) {
    const A = arrive;
    A.t += dt;
    const t = A.t;
    if (t >= RETURN.revive && !A.revived) {
      A.revived = true;
      audio?.revive?.();
      window.setTimeout(() => audio?.chirp?.(0, 3), 300);
      window.setTimeout(() => audio?.chirp?.(1, 3), 600);
      for (let k = 0; k < 90; k += 1) sparks.emit(c.x, c.headY + 0.35, c.z, featherCols[k % featherCols.length], { v: 2, life: 2, jitter: 0.2 });
      if (data.farewell?.back) { queue.unshift(data.farewell.back); queue.after = 0; }
    }
    const alive = smooth((t - RETURN.revive) / 0.6);
    const fade = smooth(t / 0.7);
    const w = smooth((t - RETURN.down) / (RETURN.settle - RETURN.down));
    const poses = birds.map((b, i) => {
      b.prev.copy(b.pos);
      const p = returnPose(t, i, c);
      const q = companionSlot(i, c, clock);
      b.pos.set(lerp(p.x, q.x, w), lerp(p.y, q.y, w), lerp(p.z, q.z, w));
      b.bird.setAlive(alive, fade);
      return { ghost: !A.revived };
    });
    if (t >= RETURN.settle) {
      arrive = null;
      gone = false;
      company = true;
      nextChatter = clock + 25;
      nextLoop = clock + 8;
      nextPerch = clock + SHOULDER.first;
    }
    return poses;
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
    get showing() { return !!film || !!farewell; },
    get gone() { return gone; },
    get with() { return company; },
    /** Every frame. `c`: { x, z, yaw, headY, riding, quiet, busy } -- where she is and what is going on. */
    update(dt, c) {
      clock += dt;
      lastC = c;
      // how fast she is going: running shakes them off her shoulder (a jump of metres is a teleport, not a run)
      herStep.x = 0; herStep.z = 0;
      if (herPrev && dt > 0) {
        const dx = c.x - herPrev.x;
        const dz = c.z - herPrev.z;
        const d = Math.hypot(dx, dz);
        if (d < 1) { herStep.x = dx; herStep.z = dz; }
        herSpeed += (Math.min(20, d / dt) - herSpeed) * (1 - Math.exp(-dt * 8));
      }
      herPrev = { x: c.x, z: c.z };
      if (!film && !company && !farewell && !arrive) {
        const entry = trackEntry(armed, c.x, c.z);
        armed = entry.armed;
        if (entry.fire && !c.busy) (gone ? comeBack() : start());
        else if (entry.fire) armed = true; // try again once she is free
      }
      // the letter has been read (from the envelope or from the bar's chip): goodbye, once she is free
      if (farewellDue && company && !c.busy && !c.quiet) { farewellDue = false; startFarewell(c); }
      let poses = null;
      if (film) updateFilm(dt, c);
      else if (farewell) poses = updateFarewell(dt, c);
      else if (arrive) poses = updateArrive(dt, c);
      else if (company) poses = updateCompany(dt, c);
      // the seed button: on the bench, with them, and nothing else on the screen
      const canFeed = company && !feeding && !!c.seated && !!c.feedSpot && !c.quiet && !!data.feed;
      if (ui.feed.hidden === canFeed) ui.feed.hidden = !canFeed;
      if (!film && !company && !farewell && !arrive) { sparks.update(dt); return; }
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
          fold: fp?.fold ?? 0, peck: fp?.peck ?? 0, dance: fp?.dance ?? 0, pulse: fp?.pulse ?? 0, spin: fp?.spin ?? 0,
        });
        // smaller on her shoulder (see SHOULDER)
        b.scale += ((fp?.small ? SHOULDER.scale : 1) - b.scale) * (1 - Math.exp(-dt * 6));
        b.bird.group.scale.setScalar(b.scale);
        const ghost = (film && !film.revived) || fp?.ghost;
        if (emitting && !fp?.fold && !fp?.hidden && (ghost || speed > 0.6 || (film && film.t < SHOW.perch))) {
          sparks.emit(b.pos.x, b.pos.y, b.pos.z, ghost ? sparkGhost : sparkGold, { v: 0.15, life: ghost ? 1.3 : 0.9 });
        }
        b.bird.group.visible = !(film && film.t < SHOW.enter) && !fp?.hidden;
      });
      sparks.update(dt);
    },
    /** The film's camera, mixed with the walking one: `{ pos, look, blend }`, or null when there is no film. */
    shot(c) {
      if (farewell) {
        const t = farewell.t;
        tmp.addVectors(birds[0].pos, birds[1].pos).multiplyScalar(0.5);
        // looking at her head while they circle it, then up after them as they climb (not all the way: she stays in it)
        const look = { x: lerp(c.x, tmp.x, 0.6), y: lerp(c.headY, tmp.y, 0.75), z: lerp(c.z, tmp.z, 0.6) };
        const blend = smooth(t / 1.4) * (1 - smooth((t - (FAREWELL.end - 1.3)) / 1.3));
        return { pos: c.cameraPos ? { x: c.cameraPos.x, y: c.cameraPos.y, z: c.cameraPos.z } : look, look, blend };
      }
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
      // the letter read: time to say goodbye (once a visit). Not on the spot: she may have read it from the bar's
      // chip on the bike or on the bench, so it waits (in update) until she is free.
      if (name === 'letter' && data.farewell && company && !used.has('farewell')) {
        used.add('farewell');
        farewellDue = true;
        return;
      }
      if (!company || used.has(name) || !data.moments?.[name]) return;
      used.add(name);
      queue.push(...data.moments[name]);
    },
    skip,
    /**
     * She has walked into a memory (src/memory-trips.js), or back out of one: the birds go with her. Their meshes
     * and sparks move to that world's scene, and everything they know about where she is moves by the same jump,
     * so they arrive beside her (a jump of a few hundred metres is not a run that shakes them off her shoulder).
     */
    /** What of them is drawn (the two birds and their sparks), for getting their shaders ready in a new place. */
    parts: () => [...birds.map((b) => b.bird.group), sparks.points],
    moveTo(target, dx, dz) {
      birds.forEach((b) => {
        target.add(b.bird.group);
        b.pos.x += dx; b.pos.z += dz;
        b.prev.x += dx; b.prev.z += dz;
        b.bird.group.position.copy(b.pos);
      });
      target.add(sparks.points);
      sparks.shift(dx, dz);
      if (herPrev) { herPrev.x += dx; herPrev.z += dz; }
    },
    /** Throw them a handful of seeds (on the bench). True if it did. */
    feed: () => feedNow(),
    get feeding() { return !!feeding; },
    // for checks from outside the page (the dev hook)
    debug: () => ({ film: film && { ...film }, company, gone, farewell: farewell && +farewell.t.toFixed(2), arrive: arrive && +arrive.t.toFixed(2), perched: birds.map((b) => b.sh?.phase ?? null), dance: birds.map((b) => +b.dance.toFixed(2)), herSpeed: +herSpeed.toFixed(2), feeding: feeding && { t: +feeding.t.toFixed(2), standing: feeding.standing, left: feeding.seeds.filter((x) => !x.eaten).length }, positions: birds.map((b) => b.pos.toArray().map((v) => +v.toFixed(2))) }),
    startNow: () => { if (!film && !company) start(); },
    perchNow: (i = 0) => { if (company && !birds[i].sh) perchOn(birds[i]); },
    farewellNow: () => { if (company && lastC && !farewell) { used.add('farewell'); startFarewell(lastC); } },
    get farewellDue() { return farewellDue; },
    comeBackNow: () => { if (gone && !arrive) comeBack(); },
  };
}
