// Walking into a photo (edition.trips). A few of the hall's frames are doors: she stands in front of one and
// steps in, and the photo becomes the place it was taken -- the two of them in it, in the pose of the picture --
// and she can walk about there before going back through a golden frame.
//
// The way in (a portal, src/portal.js): the camera walks up to the frame and gold rings run over the photo; from
//               the middle out it opens into the place itself, live, seen from the photo's own shot; the two of them
//               turn into gold dust that streams into it, and the camera goes in after them until the frame is the
//               screen -- and then the place is simply drawn from that shot, so nothing jumps. They come out of the
//               dust in the pose of the picture, the shot is held for a breath with its title and Danial's first
//               line, and the camera comes round behind her.
//               (From the viewer, when the camera cannot fly to the frame in a straight line, the photo comes out
//               of the viewer instead, fills the screen and dissolves into the place.)
// The way out:  the same, back through the golden frame in the place, with the hall live in it: they go in as dust,
//               the camera follows, and they come out of the hall's frame.
//
// A place is its own THREE.Scene (its own sky, light and fog), so nothing of it touches the castle's. The couple,
// and Joli and Boomer if they are with her, are moved into it and back. Its ground lies at TRIP_ORIGIN, far from
// everything in the castle that reacts to where she is (the front door, the town, the surprise), and the castle's
// collisions are swapped for the place's own while she is there (setSolidOverride in src/controls.js).
import * as THREE from 'three';
import { WORLD_BUILDERS, WORLD_STEPS, buildGate } from './memory-worlds.js';
import { createWarmup, lightsOf, drawablesOf, texturesOf, FRAME } from './warmup.js';
import { createPortalView, createPortalSurface, createStream, dissolveScale, divePoint, span } from './portal.js';
import { LANTERN, buildLantern, buildLanternStand, createWishSheet, createWishStars, lanternPath, lanternPhase, loadWishes, saveWish } from './wish-lantern.js';

export const TRIP_ORIGIN = Object.freeze({ x: 600, z: -20 });

// Seconds
export const TRIP = Object.freeze({
  approach: 1.15, // the camera walks up to the frame
  grow: 1.05, // the photo comes out of the frame and fills the screen
  white: 0.32, // a breath of light while the place is put together behind it
  reveal: 1.7, // the photo dissolves into the place
  still: 1.9, // the photo's own shot, held, with them in it
  pull: 2.3, // the camera comes round behind her
  line2: 7.5, // into the stay, Danial's second line
  lineGap: 6.2, // and each line after it (Nazanin's answer), this long after the one before
  lineFor: 5.6, // how long a line stays up
});

// Seconds: the way in through the portal (src/portal.js), and the way home, always through it
export const PORTAL = Object.freeze({
  approach: 1.15, // the camera walks up to the frame; gold rings start to run over the photo
  awaken: 1.7, // the photo opens into the place, live, from the middle out; they turn into gold dust and go in
  dive: 1.25, // the camera goes in after them until the frame -- the place, from the photo's shot -- is the screen
  still: 2.0, // the photo's own shot, held, with them in it, coming out of the dust
  pull: 2.3, // the camera comes round behind her
  appear: 1.7, // the dust that brings them, and them growing back out of it
  gather: 1.5, // home: the camera comes round to the golden frame, the hall opens in it, they go in as dust
  through: 1.1, // the camera goes in after them
  emerge: 1.4, // out of the hall's frame, looking out over them coming out of the dust
  settle: 1.35, // and the camera steps back to her
});

// The hall, a box: x within halfWidth, z from 0 (the front door) to -length (see LAYOUT in src/world.js)
const HALL = Object.freeze({ halfWidth: 3.85, length: 40 });
// how far out from the frame they come back out into the hall
const HALL_SPOT = 2.3;

// How each place is staged: where they are and how (`sit` on the place's seat, `hold` arm in arm, `close` side by
// side), the photo's shot (camera and the point it looks at), the follow camera's view once it has come round,
// where the golden frame home stands, and the place's sound. Place coordinates (see src/memory-worlds.js).
export const STAGING = Object.freeze({
  mountain: {
    pose: 'sit',
    spot: { x: 0, z: -5.4, heading: Math.PI },
    stand: { x: 0.15, z: -4.35 },
    shot: { pos: [-1.75, 1.75, -2.2], look: [0.55, 0.62, -7.4] },
    view: { yaw: -0.35, pitch: 0.2, distance: 5.4 },
    gate: { x: -3.2, z: 3.2 },
    ambience: 'wind',
  },
  fog: {
    pose: 'hold',
    spot: { x: 0.2, z: 0.6, heading: 0 },
    shot: { pos: [-0.05, 1.3, 4.35], look: [-0.05, 1.24, 0.6] },
    view: { yaw: 0.55, pitch: 0.2, distance: 5.6 },
    gate: { x: -7.5, z: -1.6 },
    ambience: 'fog',
  },
  spring: {
    pose: 'sit',
    spot: { x: 0.43, z: 0, heading: 0 },
    stand: { x: 0.43, z: 0.95 },
    shot: { pos: [0.1, 1.3, 4.9], look: [0.0, 1.12, 0.0] },
    view: { yaw: 0.4, pitch: 0.22, distance: 5.2 },
    gate: { x: -5.2, z: 5.6 },
    ambience: 'birds',
  },
  autumn: {
    pose: 'close',
    spot: { x: 0.43, z: 0, heading: 0 },
    shot: { pos: [-0.03, 1.5, 3.7], look: [-0.03, 1.3, 0] },
    view: { yaw: 0.35, pitch: 0.2, distance: 5.4 },
    gate: { x: -4.6, z: 4.2 },
    ambience: 'birds',
  },
  ridge: {
    pose: 'close',
    spot: { x: 0.43, z: 0, heading: 0 },
    shot: { pos: [0.1, 1.55, 3.5], look: [-0.03, 1.3, 0] },
    view: { yaw: -0.4, pitch: 0.22, distance: 5.4 },
    gate: { x: -3.4, z: 2.6 },
    ambience: 'wind',
  },
  plain: {
    pose: 'close',
    spot: { x: 0.43, z: 0, heading: 0 },
    shot: { pos: [0.05, 1.2, 4.6], look: [-0.03, 1.5, 0] },
    view: { yaw: 0.3, pitch: 0.18, distance: 5.6 },
    gate: { x: -3.4, z: 5.2 },
    ambience: 'wind',
  },
  street: {
    pose: 'close',
    spot: { x: 2.0, z: 2.0, heading: 0 },
    shot: { pos: [1.75, 1.25, 5.6], look: [1.75, 2.1, 1.2] },
    view: { yaw: 0.25, pitch: 0.16, distance: 5.6 },
    gate: { x: -3.0, z: 8.5 },
    ambience: 'city',
  },
});

// ---------- the arithmetic, kept pure (tests/memory-trips.test.js) ---------------------------------------------

export const smooth = (k) => {
  const x = Math.min(1, Math.max(0, k));
  return x * x * (3 - 2 * x);
};
export const easeInOut = (k) => {
  const x = Math.min(1, Math.max(0, k));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

/** How far in front of a photo of `w` x `h` metres the camera stands so the photo fills `fill` of the screen. */
export function approachDistance(w, h, fovDeg, aspect, fill = 0.74) {
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2);
  const byHeight = h / (2 * tanHalf * fill);
  const byWidth = w / (2 * tanHalf * aspect * fill);
  return Math.max(0.6, byHeight, byWidth);
}

/** The rectangle a picture of `aspect` (w / h) covers when it fills a `W` x `H` screen, cropped, centred. */
export function coverRect(aspect, W, H) {
  let w = W;
  let h = W / aspect;
  if (h < H) {
    h = H;
    w = H * aspect;
  }
  return { x: (W - w) / 2, y: (H - h) / 2, w, h };
}

/** A rectangle between two others (they share one aspect, so only position and size move). */
export function lerpRect(a, b, k) {
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, w: a.w + (b.w - a.w) * k, h: a.h + (b.h - a.h) * k };
}

/** The CSS transform (origin top-left) that draws an element laid out at `base` over the rectangle `at`. */
export function rectTransform(base, at) {
  const s = at.w / base.w;
  return `translate(${(at.x - base.x).toFixed(2)}px, ${(at.y - base.y).toFixed(2)}px) scale(${s.toFixed(5)})`;
}

/** Where Danial sits or stands: 0.86 m to her local -x (the garden bench's two seats), turned with her heading. */
export function besideHer(spot, gap = 0.86) {
  return { x: spot.x - gap * Math.cos(spot.heading), z: spot.z + gap * Math.sin(spot.heading) };
}

/**
 * The follow camera's world yaw for a staging view: `view.yaw` is measured from straight behind her (the camera's
 * yaw is the direction from her to it, so behind a heading h is h + PI).
 */
export function viewYaw(heading, relYaw = 0) {
  let y = heading + Math.PI + relYaw;
  while (y > Math.PI) y -= Math.PI * 2;
  while (y < -Math.PI) y += Math.PI * 2;
  return y;
}

/** How much further back a photo's shot is taken on a narrow screen (1 on a wide one). */
export function shotPullBack(aspect) {
  return aspect >= 1.2 ? 1 : 1 + Math.min(0.75, (1.2 - aspect) * 1.0);
}

/** Which way a thing at (x, z) has to face to look at (tx, tz) -- a plane's front is its +z. */
export function faceToward(x, z, tx, tz) {
  return Math.atan2(tx - x, tz - z);
}

/** The phase a trip is in after `t` seconds of it, and how far through it (0..1). Used by the update and tests. */
/** A trip line: a string is Danial's; `{ who: 'her', text }` is Nazanin's. */
export function lineOf(entry) {
  if (!entry) return { her: false, text: '' };
  if (typeof entry === 'string') return { her: false, text: entry };
  return { her: entry.who === 'her', text: entry.text ?? '' };
}

export function phaseAt(order, t) {
  let at = 0;
  for (const [name, len] of order) {
    if (t < at + len || len === Infinity) return { name, k: len === Infinity ? 0 : (t - at) / len, start: at };
    at += len;
  }
  const [name] = order[order.length - 1];
  return { name, k: 1, start: at };
}

// ---------- the overlay: the photo, the light, the words ---------------------------------------------------------

function buildOverlay(data, say) {
  const el = (tag, cls, parent) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    parent?.append(e);
    return e;
  };
  const root = el('div', 'trip');
  root.hidden = true;
  const vignette = el('div', 'trip-vignette', root);
  const photo = el('img', 'trip-photo', root);
  photo.alt = '';
  photo.decoding = 'async';
  const veil = el('div', 'trip-veil', root);
  const title = el('div', 'trip-title', root);
  const kicker = el('p', 'trip-kicker', title);
  const name = el('h2', '', title);
  // the lines: subtitles at the foot of the screen, with who is speaking (Danial, or Nazanin answering him)
  const line = el('p', 'trip-line', root);
  const who = el('b', 'trip-who', line);
  const text = el('span', 'trip-text', line);
  who.textContent = `${data.who ?? 'دانیال'}:`;
  const back = el('button', 'trip-back', root);
  back.type = 'button';
  say(back, data.back);
  const skip = el('button', 'trip-skip', root);
  skip.type = 'button';
  skip.textContent = `${data.skip ?? 'رد کردن'} ›`;
  document.body.append(root);
  return { root, vignette, photo, veil, title, kicker, name, line, who, text, back, skip };
}

/**
 * `frames`: the world's frames. `data`: edition.trips. `hooks`: { onFilm(on), toast(text, ms), say(el, text),
 * birds() (src/birds.js or null), setSolidOverride(fn), releaseLook(), cullFor(camera) (the doorway culling, src/zone-cull.js), canEnter() (nothing else is going on: she may walk
 * into a frame), onWish(count) (a wish lantern has become a star: src/wish-lantern.js) }.
 */
export function createTrips({ scene, renderer, camera, controls, hero, audio, data, frames, hooks }) {
  const places = data.places ?? {};
  const portals = frames.filter((f) => places[f.memory.id] && f.center);
  const ui = buildOverlay(data, hooks.say);
  const worlds = new Map(); // built places, kept for the rest of the visit
  const visited = new Set();
  let trip = null;
  let hinted = false;
  let walkHinted = false;
  // walking into a hall frame: which one she is pushing into, and for how long
  let pushing = null;
  let pushFor = 0;
  let lineTimer = 0;
  // the wish lantern (data.lantern, src/wish-lantern.js): the wishes she has let go, the sheet she writes one on,
  // and the lantern in the air, if there is one
  const lanternData = data.lantern ?? null;
  const wishStore = (() => { try { return window.localStorage; } catch { return null; } })();
  let wishes = lanternData ? loadWishes(wishStore, lanternData.storageKey) : [];
  let wishSheet = null;
  let flight = null;
  const tmp = new THREE.Vector3();
  const tmp2 = new THREE.Vector3();
  const look = new THREE.Vector3();

  // the photos, decoded ahead, so the one that comes out of the frame is already there
  const aspects = new Map();
  portals.forEach((f) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => aspects.set(f.memory.id, img.naturalWidth / img.naturalHeight || 0.5625);
    img.src = f.memory.image;
  });

  // ---- the hall: a little gold dust drifting into each magic frame, so she can tell which ones are doors ----
  const dustTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,240,200,1)');
    g.addColorStop(0.3, 'rgba(255,215,140,0.6)');
    g.addColorStop(1, 'rgba(255,200,120,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const DUST = 26;
  const dust = portals.map((f, n) => {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(DUST * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const points = new THREE.Points(geo, new THREE.PointsMaterial({
      size: 0.07, map: dustTex, color: '#ffe2a0', transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    // culled like anything else: its bounds are set round the frame below, so a frame behind her costs no draw
    geo.boundingSphere = new THREE.Sphere(f.center.clone(), 2);
    scene.add(points);
    const seeds = Array.from({ length: DUST }, (_, i) => ({ p: (i / DUST) * 7 + n, s: 0.12 + ((i * 37) % 11) / 40, a: ((i * 53) % 17) / 17 }));
    return { f, points, pos, geo, seeds };
  });
  function photoFrame(f) {
    const yaw = f.group?.rotation.y ?? (f.center.x < 0 ? Math.PI / 2 : -Math.PI / 2);
    const normal = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    let w = f.photo.scale.x;
    let h = f.photo.scale.y;
    if (!f.loaded) {
      const a = aspects.get(f.memory.id) ?? 0.5625;
      h = Math.min(f.maxH, f.maxW / a);
      w = h * a;
    }
    const centre = f.center.clone().addScaledVector(normal, 0.05);
    return { normal, w, h, centre };
  }
  function updateDust(dt, t, herPos) {
    dust.forEach((d) => {
      const near = herPos ? Math.hypot(herPos.x - d.f.center.x, herPos.z - d.f.center.z) : 99;
      // (and not while the camera goes through its frame: see updateInPortal)
      d.points.visible = near < 22 && !d.quiet;
      if (!d.points.visible) return;
      const { normal, w, h, centre } = photoFrame(d.f);
      d.seeds.forEach((s, i) => {
        // each mote drifts in from a little in front of the picture and sinks into it, then starts again
        const k = (t * s.s + s.a) % 1;
        const ang = s.p + t * 0.3;
        const x = Math.cos(ang * 1.3) * w * 0.48 * (1 - 0.3 * k);
        const y = Math.sin(ang) * h * 0.46 * (1 - 0.3 * k);
        const out = 0.55 * (1 - k) + 0.02;
        d.pos[i * 3] = centre.x + normal.x * out;
        d.pos[i * 3 + 1] = centre.y + y;
        d.pos[i * 3 + 2] = centre.z + x;
      });
      d.geo.attributes.position.needsUpdate = true;
      d.geo.boundingSphere.center.copy(centre);
      d.geo.boundingSphere.radius = Math.max(w, h) * 0.5 + 0.7;
      d.points.material.opacity = 0.55 + 0.35 * Math.sin(t * 1.7) * 0.5 + (near < 4 ? 0.3 : 0);
    });
  }

  // ---- the places ----
  function placeFor(id) {
    const def = places[id];
    if (!def) return null;
    const staging = STAGING[def.world];
    const builder = WORLD_BUILDERS[def.world];
    const steps = WORLD_STEPS[def.world];
    if (!staging || !builder || !steps) return null;
    return { id, def, staging, builder, steps, key: `place:${def.world}` };
  }
  /** The place, ready: if it is not yet (src/warmup.js got there first, most times), the rest of it right now. */
  function worldFor(place, image) {
    prepare(place, image);
    prep.finish(place.key);
    return worlds.get(place.def.world);
  }
  /** Put a built place together: its scene, the golden frame home, its walls. */
  function assemble(place, image, built) {
    const s = new THREE.Scene();
    s.background = built.background;
    s.fog = built.fog;
    built.group.position.set(TRIP_ORIGIN.x, 0, TRIP_ORIGIN.z);
    // a directional light shines at its target, which is at the world's origin unless it is moved with the place
    const suns = [];
    built.group.traverse((o) => { if (o.isDirectionalLight && !o.target.parent) suns.push(o); });
    suns.forEach((o) => built.group.add(o.target));
    // the sky first: the renderer does not sort (renderer.sortObjects is off in main.js, the order is the picture),
    // and the dome is drawn without a depth test, so whatever comes after it is drawn over it
    s.add(built.sky);
    s.add(built.group);
    const gateAt = place.staging.gate;
    const gate = buildGate(image);
    gate.group.position.set(gateAt.x, 0, gateAt.z);
    gate.group.rotation.y = faceToward(gateAt.x, gateAt.z, place.staging.spot.x, place.staging.spot.z);
    built.group.add(gate.group);
    const seat = place.staging.pose === 'sit' ? place.staging.spot : null;
    // the wish lantern's crate at the roadside, the lantern that flies, and the stars the others have become
    let lantern = null;
    if (lanternData && lanternData.world === place.def.world) {
      const stand = buildLanternStand();
      const at = lanternData.spot;
      stand.group.position.set(at.x, 0, at.z);
      stand.group.rotation.y = at.turn ?? 0;
      built.group.add(stand.group);
      built.solids = [...built.solids, { x: at.x, z: at.z, r: stand.solid.r }];
      const flying = buildLantern();
      flying.group.visible = false;
      s.add(flying.group);
      const stars = createWishStars({ radius: 150, size: 2.6 });
      stars.setCount(wishes.length);
      built.sky.add(stars.points);
      lantern = { stand, flying, stars, duskK: 0 };
    }
    const solids = built.solids;
    const gx = gateAt.x;
    const gz = gateAt.z;
    const gYaw = gate.group.rotation.y;
    // the place's own walls, in world coordinates, for the walk and the camera
    const solid = (x, y, z, m) => {
      const lx = x - TRIP_ORIGIN.x;
      const lz = z - TRIP_ORIGIN.z;
      // the hills round the edge stop the camera; her feet (the walk asks at y 0) only where the ground rises off
      // the flat she walks on -- asked as the camera is, the flat itself was a wall and she could not take a step
      const ground = built.height(lx, lz);
      if (y > 0.5 ? y < ground + 0.25 : ground > 0.3) return true;
      for (let i = 0; i < solids.length; i += 1) {
        const o = solids[i];
        if (!o.tall && y > 1.4) continue;
        if (o.r != null) {
          if (Math.hypot(lx - o.x, lz - o.z) < o.r + m) return true;
        } else if (lx > o.x0 - m && lx < o.x1 + m && lz > o.z0 - m && lz < o.z1 + m) return true;
      }
      // the gilt frame: its own footprint, turned
      if (y < 2.9) {
        const dx = lx - gx;
        const dz = lz - gz;
        const ax = dx * Math.cos(gYaw) - dz * Math.sin(gYaw);
        const az = dx * Math.sin(gYaw) + dz * Math.cos(gYaw);
        if (Math.abs(ax) < gate.halfWidth + m && Math.abs(az) < 0.12 + m) {
          // the picture itself is the way home: from the front she may step up into it (walkOut takes her through);
          // the posts, and the frame's back, stay solid
          const opening = Math.abs(ax) < gate.picture.w / 2 - 0.08 && az > -0.02;
          if (!opening || y > 0.9) return true;
        }
      }
      // the edge of the walk: only for her feet (the camera may look in from beyond it)
      if (y < 0.9 && !built.walk(lx, lz, m)) return true;
      return false;
    };
    const w = { scene: s, built, gate, seat, solid, lantern };
    worlds.set(place.def.world, w);
    return w;
  }

  // ---- getting ready, a little at a time (src/warmup.js) ----
  // Every place is built, its pictures sent to the graphics card and its shaders compiled -- for the portal's
  // window and for the screen, the two of them (in what they wore there) and the birds in its light -- a few
  // milliseconds a frame while she walks about the hall, nearest frame first; and the hall's own shaders for the
  // window home. So that the way between the two worlds has nothing left to build on the frame it is first drawn.
  const prep = createWarmup(renderer, camera);
  function prepare(place, image) {
    return prep.add(place.key, function* placeSteps() {
      if (!worlds.has(place.def.world)) {
        const built = yield* place.steps();
        assemble(place, image, built);
        yield FRAME;
      }
      const w = worlds.get(place.def.world);
      const lights = lightsOf(w.scene);
      // the two of them as they will be there: listed in what they wore that day, put on and taken off in the same
      // moment (not while they are wearing another place's: then as they are)
      const outfit = place.def.outfit ?? null;
      let couple;
      if (outfit && !hero.outfitOn?.()) {
        hero.setOutfit?.(outfit);
        couple = drawablesOf(hero.root);
        hero.setOutfit?.(null);
      } else couple = drawablesOf(hero.root);
      yield;
      const birds = (hooks.birds()?.parts?.() ?? []).flatMap((o) => drawablesOf(o));
      const both = [...drawablesOf(w.scene), ...couple, ...birds, ...drawablesOf(dustOn.points)];
      const screenOnly = drawablesOf(gateSurface.mesh);
      for (const tex of texturesOf([...both, ...screenOnly], w.scene)) yield* prep.upload(tex);
      const rt = view.target();
      for (const target of [rt, null]) {
        for (const [o, m] of both) yield* prep.compile(o, m, lights, target);
      }
      for (const [o, m] of screenOnly) yield* prep.compile(o, m, lights, null);
      return w;
    });
  }
  // the hall drawn into the window home (linear light, its own shaders), and the portal's pieces on its screen
  prep.add('hall', function* hallSteps() {
    const lights = lightsOf(scene);
    for (const o of [hallSurface.mesh, dustOff.points, dustOn.points]) {
      for (const [x, m] of drawablesOf(o)) yield* prep.compile(x, m, lights, null);
    }
    const rt = view.target();
    for (const [o, m] of drawablesOf(scene)) yield* prep.compile(o, m, lights, rt);
  });
  /** What to get ready now: the trip's own place, then the hall; in the hall, the nearest place not ready yet (the
   * hall itself straight after the first). */
  function nextJob() {
    if (trip) return prep.done(trip.place.key) ? 'hall' : trip.place.key;
    if (hooks.canPrepare && !hooks.canPrepare()) return null;
    let best = null;
    let bestD = Infinity;
    const her = hero.root.position;
    portals.forEach((f) => {
      const place = placeFor(f.memory.id);
      if (!place || prep.done(place.key)) return;
      const d = Math.hypot(f.center.x - her.x, f.center.z - her.z);
      if (d < bestD) { bestD = d; best = [place, f]; }
    });
    if (!best) return prep.done('hall') ? null : 'hall';
    // the hall's window home is needed on every way back: straight after the first place
    if (!prep.done('hall') && prep.keys().some((k) => k !== 'hall' && prep.done(k))) return 'hall';
    prepare(best[0], best[1].memory.image);
    return best[0].key;
  }
  // how long the way in may wait for its place, at the frame, before it is finished there and then
  const HOLD_MAX = 2.5;

  // ---- the words ----
  function showTitle(on) {
    ui.title.classList.toggle('is-on', on);
  }
  /** A line as a subtitle: a string is Danial's, `{ who: 'her', text }` Nazanin's. */
  function showLine(entry) {
    const { her, text } = lineOf(entry);
    if (!text) return;
    ui.who.textContent = `${her ? data.whoHer ?? 'نازنین' : data.who ?? 'دانیال'}:`;
    ui.line.classList.toggle('is-her', her);
    hooks.say(ui.text, text);
    ui.line.classList.remove('is-on');
    void ui.line.offsetWidth;
    ui.line.classList.add('is-on');
    lineTimer = TRIP.lineFor;
    audio?.chime?.(783.99);
  }
  function hideLine() {
    ui.line.classList.remove('is-on');
    lineTimer = 0;
  }

  // ---- the overlay photo ----
  let photoBase = null;
  function layPhoto(aspect) {
    const W = window.innerWidth;
    const H = window.innerHeight;
    photoBase = coverRect(aspect, W, H);
    Object.assign(ui.photo.style, {
      left: `${photoBase.x}px`, top: `${photoBase.y}px`, width: `${photoBase.w}px`, height: `${photoBase.h}px`,
    });
  }
  function photoAt(rect, opacity = 1, extra = '') {
    ui.photo.style.transform = `${rectTransform(photoBase, rect)} ${extra}`;
    ui.photo.style.opacity = String(opacity);
  }
  function projectRect(pf) {
    const right = new THREE.Vector3(pf.normal.z, 0, -pf.normal.x);
    const W = window.innerWidth;
    const H = window.innerHeight;
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => {
      tmp.copy(pf.centre).addScaledVector(right, (sx * pf.w) / 2);
      tmp.y += (sy * pf.h) / 2;
      tmp.project(camera);
      const px = (tmp.x * 0.5 + 0.5) * W;
      const py = (-tmp.y * 0.5 + 0.5) * H;
      x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
    });
    // keep the picture's own aspect (the projection of a flat rectangle straight ahead is very nearly it)
    const h = y1 - y0;
    const w = h * (pf.w / pf.h);
    return { x: (x0 + x1) / 2 - w / 2, y: y0, w, h };
  }

  // ---- in and out ----
  // Two ways in. Through the portal (PORTAL, src/portal.js), whenever the camera can walk up to the frame: from the
  // hall itself, which is every time the prompt is used and most times the viewer is. Otherwise -- the viewer
  // opened from somewhere the camera cannot fly to the frame from in a straight line -- the photo comes out of the
  // viewer, fills the screen and dissolves into the place (TRIP). The way home is always through the portal.
  const ORDER_IN = [['approach', TRIP.approach], ['grow', TRIP.grow], ['white', TRIP.white], ['reveal', TRIP.reveal], ['still', TRIP.still], ['pull', TRIP.pull], ['stay', Infinity]];
  const ORDER_PORTAL_IN = [['approach', PORTAL.approach], ['awaken', PORTAL.awaken], ['dive', PORTAL.dive], ['still', PORTAL.still], ['pull', PORTAL.pull], ['stay', Infinity]];
  const ORDER_OUT = [['gather', PORTAL.gather], ['through', PORTAL.through], ['emerge', PORTAL.emerge], ['settle', PORTAL.settle], ['done', Infinity]];
  const orderIn = () => (trip.portal ? ORDER_PORTAL_IN : ORDER_IN);
  const stayAt = (order) => order.reduce((sum, [, len]) => (len === Infinity ? sum : sum + len), 0);

  // the portal's pieces: one window (a render target the size of the screen), a surface for the hall's frame and
  // one for the golden frame in the place, and two streams of dust (one leaving them, one bringing them)
  const view = createPortalView(renderer);
  const hallSurface = createPortalSurface();
  scene.add(hallSurface.mesh);
  const gateSurface = createPortalSurface();
  const dustOff = createStream({ seed: 11 });
  const dustOn = createStream({ seed: 29 });
  const res = new THREE.Vector2();

  /** Is the camera, and the frame, in the hall (a box: a straight flight between two points in it stays in it)? */
  function inHall(v) {
    return Math.abs(v.x) < HALL.halfWidth + 0.1 && v.z < -0.3 && v.z > -HALL.length + 0.3 && v.y < 9.5;
  }
  function canPortal(f) {
    return !!f.center && Math.abs(f.center.x) < HALL.halfWidth + 0.4 && f.center.z < 0 && f.center.z > -HALL.length && inHall(camera.position);
  }

  /** The photo's shot in the place: where the camera stands and what it looks at (stepped back on a narrow screen). */
  function shotFor(place, pos, lookAt) {
    const [sx, sy, sz] = place.staging.shot.pos;
    const [lx, ly, lz] = place.staging.shot.look;
    pos.set(TRIP_ORIGIN.x + sx, sy, TRIP_ORIGIN.z + sz);
    lookAt.set(TRIP_ORIGIN.x + lx, ly, TRIP_ORIGIN.z + lz);
    // the shots are framed for a wide screen: on a phone held upright the two of them would not fit across it, so
    // the camera steps back along its own line until they do
    const back = shotPullBack(camera.aspect);
    if (back > 1) pos.sub(lookAt).multiplyScalar(back).add(lookAt);
  }

  /** Where each of them stands (their feet), in the world. */
  function feet() {
    hero.root.updateMatrixWorld(true);
    const her = hero.root.position.clone();
    her.y = 0;
    const him = her.clone();
    const boy = hero.root.getObjectByName('boy');
    if (boy) { boy.getWorldPosition(him); him.y = her.y; }
    return [her, him];
  }
  /** Their size while they turn to dust or come back from it: shrunk into their own middle, not into the floor. */
  function coupleScale(s) {
    const k = Math.max(0.001, Math.min(1, s));
    hero.root.scale.setScalar(k);
    if (k < 1) hero.root.position.y += 0.8 * (1 - k);
  }

  /** Into the photo on frame `f`. `fromRect`: the photo's rectangle on screen, when it comes from the viewer. */
  function enter(f, fromRect = null, { walked = false } = {}) {
    if (trip || !f) return false;
    const place = placeFor(f.memory.id);
    if (!place) return false;
    const pf = photoFrame(f);
    const aspect = aspects.get(f.memory.id) ?? pf.w / pf.h;
    const D = approachDistance(pf.w, pf.h, camera.fov, camera.aspect, 0.72);
    const portal = canPortal(f);
    // through the portal the camera stays back far enough to have them in the picture as well, in front of the
    // frame, while they turn to dust (they stand 1.9 m out from it), a little under the picture's middle
    const back = portal ? Math.max(D, 4.6) : D;
    const camB = pf.centre.clone().addScaledVector(pf.normal, Math.min(back, 2 * HALL.halfWidth - 0.5));
    if (portal) camB.y = Math.min(pf.centre.y, 2.05);
    trip = {
      f, place, pf, aspect, t: 0, dir: 'in',
      portal,
      walked, // she walked into it (and later, out through the golden frame) on her own feet
      origin: fromRect && !portal ? 'dialog' : 'frame',
      fromRect,
      camA: camera.position.clone(),
      lookA: controls.focus.clone(),
      camB,
      lookB: pf.centre.clone(),
      swapped: false,
      view: 'hall', // which scene is on the screen
      lines: 0,
      seated: false,
      held: false,
      shotPos: new THREE.Vector3(),
      shotLook: new THREE.Vector3(),
      frameRect: null,
      appear: null, // the dust bringing them, after they have been moved
      wash: f.wash?.material ? f.wash.material.opacity : null,
    };
    shotFor(place, trip.shotPos, trip.shotLook);
    if (fromRect && !portal) trip.t = TRIP.approach; // the viewer's photo is already up close: no walk to the frame
    // (most times the place is ready already: src/warmup.js; if not, it is got ready first, while the camera walks
    // up to the frame -- and waits there for it a moment if need be)
    prepare(place, f.memory.image);
    // a place is always the photo's own light when she comes in (the long road may have been left at sunset)
    const ready = worlds.get(place.def.world);
    if (ready?.lantern) setDusk(ready, 0);
    hooks.onFilm(true);
    hooks.releaseLook();
    // stop a dance; the place has its own pose for them
    for (let i = 0; i < 6 && hero.danceName?.(); i += 1) hero.nextDance();
    if (trip.origin === 'frame') controls.faceToward(pf.centre.x, pf.centre.z);
    ui.root.hidden = false;
    ui.root.className = 'trip is-in';
    ui.kicker.textContent = [data.kicker, f.memory.chapter].filter(Boolean).join(' · ');
    hooks.say(ui.name, place.def.title ?? f.memory.title);
    ui.photo.style.opacity = '0';
    if (portal) {
      hallSurface.place(pf.centre, pf.normal, pf.w, pf.h);
      hallSurface.set({ wake: 0, reveal: 0, live: null });
      hallSurface.mesh.visible = true;
    } else {
      layPhoto(aspect);
      ui.photo.src = f.memory.image;
      if (fromRect) {
        trip.frameRect = fromRect;
        photoAt(fromRect, 1);
      }
    }
    audio?.portal?.(false);
    audio?.duck?.(true);
    return true;
  }

  function swapIn() {
    const { place } = trip;
    const w = worldFor(place, trip.f.memory.image);
    trip.world = w;
    const { spot, view: follow, pose } = place.staging;
    const nx = TRIP_ORIGIN.x + spot.x;
    const nz = TRIP_ORIGIN.z + spot.z;
    const dx = nx - hero.root.position.x;
    const dz = nz - hero.root.position.z;
    hooks.setSolidOverride(w.solid);
    w.scene.add(hero.root);
    hooks.birds()?.moveTo?.(w.scene, dx, dz);
    controls.teleport(nx, nz, spot.heading, { ...follow, yaw: viewYaw(spot.heading, follow.yaw) });
    if (pose === 'sit') {
      const stand = place.staging.stand;
      controls.setBenchSeated(true, { x: nx, z: nz, heading: spot.heading, stand: stand && { x: TRIP_ORIGIN.x + stand.x, z: TRIP_ORIGIN.z + stand.z } });
      hero.setSitting(true);
      trip.seated = true;
    } else if (pose === 'hold' && !hero.isHolding?.()) {
      trip.held = !!hero.toggleHolding?.();
    }
    // what they wore that day (src/outfits.js); the castle's gown and coat come back in swapOut
    hero.setOutfit?.(place.def.outfit ?? null);
    hero.settle?.();
    hero.root.updateMatrixWorld(true);
    w.built.group.updateMatrixWorld(true);
    shotFor(place, trip.shotPos, trip.shotLook);
    trip.swapped = true;
    if (trip.portal) {
      // they come out of the dust where the photo has them, in front of the window they came in by
      tmp.copy(trip.shotLook).sub(trip.shotPos).normalize();
      tmp2.copy(trip.shotPos).addScaledVector(tmp, 0.9);
      appear(dustOn, w.scene, tmp2);
    } else {
      trip.view = 'place';
      camera.position.copy(trip.shotPos);
      camera.lookAt(trip.shotLook);
    }
    visited.add(trip.f.memory.id);
    audio?.ambience?.(place.staging.ambience);
  }

  function swapOut() {
    if (trip.seated) {
      hero.setSitting(false);
      controls.setBenchSeated(false);
      trip.seated = false;
    }
    if (trip.held && hero.isHolding?.()) hero.toggleHolding?.();
    trip.held = false;
    hero.setOutfit?.(null);
    hooks.setSolidOverride(null);
    scene.add(hero.root);
    // in front of the frame, a step back from it, facing on down the hall, the camera behind her
    const x = trip.pf.centre.x + trip.pf.normal.x * HALL_SPOT;
    const z = trip.pf.centre.z;
    const dx = x - hero.root.position.x;
    const dz = z - hero.root.position.z;
    hooks.birds()?.moveTo?.(scene, dx, dz);
    controls.teleport(x, z, Math.PI, { yaw: 0, pitch: 0.36, distance: controls.view?.distance });
    hero.settle?.();
    trip.swapped = false;
    audio?.ambience?.(null);
    // and they come out of the frame they went in by, once the camera is through into the hall
    appear(dustOn, scene, trip.pf.centre, Math.max(0, PORTAL.gather - trip.t) + PORTAL.through);
  }

  /** The dust that brings them: from `from` onto where they now stand, and them growing back out of it. */
  function appear(stream, into, from, delay = 0) {
    coupleScale(0.001);
    stream.set(feet(), from, 'out', trip.seated ? 1.25 : 1.65);
    into.add(stream.points);
    stream.points.visible = true;
    stream.update(0, 0);
    trip.appear = { stream, t0: trip.t + delay, dir: trip.dir };
  }
  function tickAppear(t) {
    const a = trip.appear;
    if (!a) return;
    if (a.dir !== trip.dir) { endAppear(); return; }
    const k = (trip.t - a.t0) / PORTAL.appear;
    a.stream.update(k, t);
    coupleScale(1 - dissolveScale(span(k, 0.3, 0.85)));
    if (k >= 1) endAppear();
  }
  function endAppear() {
    if (!trip.appear) return;
    trip.appear.stream.points.visible = false;
    trip.appear = null;
    hero.root.scale.setScalar(1);
  }

  /** The dust that takes them: off their bodies into `into`'s point, them shrinking away. */
  function vanish(stream, into, point, k, t) {
    if (!stream.points.visible || stream.points.parent !== into) {
      stream.set(feet(), point, 'in', trip.seated ? 1.25 : 1.65);
      into.add(stream.points);
      stream.points.visible = true;
    }
    stream.update(span(k, 0.18, 0.98), t);
  }

  /** The hall frame's glow (and its gold dust) out while the camera goes through it, back after. */
  function quietFrame(amount) {
    const m = trip.f.wash?.material;
    if (m && trip.wash != null) m.opacity = trip.wash * (1 - amount);
  }
  function quietGate(on) {
    trip.world?.gate.glow?.forEach((o) => { o.visible = !on; });
  }

  /** The place, drawn from the photo's shot, into the window. */
  function windowOnPlace() {
    const w = trip.world;
    renderer.getDrawingBufferSize(res);
    return view.render(w.scene, camera, trip.shotPos, trip.shotLook, (vcam) => {
      w.built.sky.position.copy(vcam.position);
    });
  }
  /** The hall, drawn from just in front of the frame looking out, into the window home. */
  function windowOnHall() {
    renderer.getDrawingBufferSize(res);
    return view.render(scene, camera, trip.out.e0, trip.out.e0Look, (vcam) => hooks.cullFor?.(vcam));
  }

  function leave() {
    if (!trip || trip.dir !== 'in' || flight) return false;
    const ph = phaseAt(orderIn(), trip.t);
    if (ph.name !== 'stay') return false;
    endAppear();
    trip.dir = 'out';
    trip.t = 0;
    trip.leaveFrom = camera.position.clone();
    trip.leaveLook = controls.focus.clone();
    // the golden frame home: its picture's middle and the way it faces, and where the camera stands to go in
    const w = trip.world;
    const g = w.gate;
    const yaw = g.group.rotation.y;
    const gn = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const gc = g.group.position.clone();
    gc.x += TRIP_ORIGIN.x;
    gc.z += TRIP_ORIGIN.z;
    gc.y = g.picture.y;
    const Dg = approachDistance(g.picture.w, g.picture.h, camera.fov, camera.aspect, 0.8);
    // and in the hall: just in front of the frame, looking out over where they will stand
    const { centre, normal } = trip.pf;
    const e0 = divePoint(new THREE.Vector3(), centre, normal);
    const e0Look = centre.clone().addScaledVector(normal, HALL_SPOT + 1.2);
    e0Look.y = 1.0;
    const e1 = centre.clone().addScaledVector(normal, 0.5);
    e1.y = Math.max(1.9, centre.y - 0.2);
    const e1Look = centre.clone().addScaledVector(normal, HALL_SPOT);
    e1Look.y = 1.0;
    trip.out = {
      gc, gn,
      cam: gc.clone().addScaledVector(gn, Dg),
      dive: divePoint(new THREE.Vector3(), gc, gn),
      e0, e0Look, e1, e1Look,
    };
    gateSurface.place(gc, gn, g.picture.w, g.picture.h, 0.025);
    gateSurface.set({ wake: 0, reveal: 0, live: null });
    gateSurface.mesh.visible = true;
    w.scene.add(gateSurface.mesh);
    hooks.onFilm(true);
    hooks.releaseLook();
    hideLine();
    ui.root.className = 'trip is-out';
    audio?.portal?.(true);
    return true;
  }

  function cleanUp() {
    endAppear();
    hallSurface.mesh.visible = false;
    gateSurface.mesh.visible = false;
    dustOff.points.visible = false;
    dustOn.points.visible = false;
    hero.root.scale.setScalar(1);
    quietFrame(0);
    quietGate(false);
    dust.forEach((d) => { d.quiet = false; });
  }

  function finish() {
    cleanUp();
    view.dispose();
    ui.root.hidden = true;
    ui.root.className = 'trip';
    ui.photo.style.opacity = '0';
    showTitle(false);
    hideLine();
    audio?.duck?.(false);
    hooks.onFilm(false);
    trip = null;
    const total = portals.length;
    if (visited.size >= total) hooks.toast(data.allDone, 4200);
    else hooks.toast(data.count.replace('{n}', toFa(visited.size)).replace('{total}', toFa(total)), 3600);
  }

  function toFa(n) {
    return String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
  }

  /** Skip what is playing: the way in jumps to walking about in the place, the way out to the hall. */
  function skip() {
    if (!trip) return;
    if (trip.dir === 'in') {
      const order = orderIn();
      const ph = phaseAt(order, trip.t);
      if (ph.name === 'stay') return;
      if (!trip.swapped) swapIn();
      cleanUp();
      trip.view = 'place';
      trip.t = stayAt(order);
      ui.photo.style.opacity = '0';
      ui.veil.style.opacity = '0';
      showTitle(false);
      if (trip.lines < 1) { trip.lines = 1; showLine(trip.place.def.lines?.[0]); }
      ui.root.className = 'trip is-stay';
      hooks.onFilm(false);
    } else {
      if (trip.swapped) swapOut();
      finish();
    }
  }

  // ---- every frame, after the follow camera has been placed ----
  function update(dt, t) {
    if (lineTimer > 0) {
      lineTimer -= dt;
      if (lineTimer <= 0) hideLine();
    }
    // a few milliseconds of getting ready (more for the place the camera is on its way into)
    prep.tick(nextJob, trip && !trip.swapped ? 6 : 3);
    if (!trip) return;
    trip.t += dt;
    holdForPlace();
    const w = trip.world;
    // the place lives while it is on the screen or in the window
    if (w && (trip.swapped || trip.view === 'place')) {
      const eye = trip.view === 'place' ? camera.position : trip.shotPos;
      tmp.copy(eye);
      tmp.x -= TRIP_ORIGIN.x;
      tmp.z -= TRIP_ORIGIN.z;
      w.built.update(dt, t, tmp, null);
      w.built.sky.position.copy(eye);
      if (w.lantern) w.lantern.stars.update(t, w.lantern.duskK);
      const her = hero.root.position;
      const near = Math.hypot(her.x - (TRIP_ORIGIN.x + trip.place.staging.gate.x), her.z - (TRIP_ORIGIN.z + trip.place.staging.gate.z));
      w.gate.update(dt, t, near < 3 ? 1 : 0);
    }
    if (trip.dir === 'in') {
      if (trip.portal) updateInPortal(dt, t);
      else updateIn(dt);
    } else updateOut(dt, t);
    if (trip) tickAppear(t);
    if (trip && flight) updateFlight(dt, t);
  }

  /**
   * On the way in, the moment the place is first drawn waits for it to be ready: the camera stays at the frame
   * (the gold rings still running over it) or the photo stays over the screen, up to HOLD_MAX, and only then is
   * the rest of it done there and then.
   */
  function holdForPlace() {
    if (trip.dir !== 'in' || trip.swapped || trip.world || prep.done(trip.place.key)) return;
    const edge = trip.portal ? PORTAL.approach : TRIP.approach + TRIP.grow;
    if (trip.t <= edge) return;
    trip.waited = (trip.waited ?? 0) + (trip.t - edge);
    if (trip.waited < HOLD_MAX) trip.t = edge;
  }

  function updateInPortal(dt, t) {
    const ph = phaseAt(ORDER_PORTAL_IN, trip.t);
    if (ph.name === 'approach') {
      const e = easeInOut(ph.k);
      camera.position.lerpVectors(trip.camA, trip.camB, e);
      camera.lookAt(look.lerpVectors(trip.lookA, trip.lookB, e));
      // the photo wakes: gold rings run over it
      hallSurface.set({ wake: 0.6 * smooth(ph.k), reveal: 0, time: t, live: null });
      return;
    }
    if (ph.name === 'awaken' || ph.name === 'dive') {
      if (!trip.world) trip.world = worldFor(trip.place, trip.f.memory.image);
      dust.forEach((d) => { d.quiet = d.f === trip.f; });
      let wake;
      let reveal;
      if (ph.name === 'awaken') {
        const k = ph.k;
        wake = 0.6 + 0.4 * smooth(k / 0.3);
        // from the middle out, the photo opens into the place
        reveal = smooth(span(k, 0.1, 0.85));
        quietFrame(smooth(span(k, 0.25, 0.9)));
        // and they turn into gold dust that streams into it
        if (!trip.swapped) {
          vanish(dustOff, scene, trip.pf.centre, k, t);
          coupleScale(dissolveScale(span(k, 0.28, 0.78)));
          if (k > 0.84) {
            dustOff.points.visible = false;
            swapIn();
          }
        }
        // (after swapIn: moving her moves the follow camera with her)
        camera.position.copy(trip.camB);
        camera.lookAt(trip.lookB);
      } else {
        // the camera goes in after them, until the frame -- the place, from the photo's own shot -- is the screen
        if (!trip.swapped) swapIn();
        dustOff.points.visible = false;
        const e = easeInOut(ph.k);
        camera.position.lerpVectors(trip.camB, divePoint(tmp2, trip.pf.centre, trip.pf.normal), e);
        camera.lookAt(trip.lookB);
        wake = 1 - smooth(ph.k / 0.8);
        reveal = 1;
        quietFrame(1);
        if (ph.k > 0.6) showTitle(true);
      }
      const live = windowOnPlace();
      hallSurface.set({ wake, reveal, time: t, live, res });
      return;
    }
    if (trip.view !== 'place') {
      // through: the place is drawn on its own now, from the very shot the frame was showing
      if (!trip.swapped) swapIn();
      trip.view = 'place';
      hallSurface.mesh.visible = false;
      quietFrame(0);
      dust.forEach((d) => { d.quiet = false; });
    }
    if (ph.name === 'still') {
      // a slow push into the shot, with its title and Danial's first line
      tmp.lerpVectors(trip.shotPos, trip.shotLook, 0.06 * smooth(ph.k));
      camera.position.copy(tmp);
      camera.lookAt(trip.shotLook);
      showTitle(true);
      if (trip.lines < 1 && ph.k > 0.3) { trip.lines = 1; showLine(trip.place.def.lines?.[0]); }
      return;
    }
    pullAndStay(ph, stayAt(ORDER_PORTAL_IN));
  }

  /** The camera comes round behind her (pull), and then she walks about (stay): the same for both ways in. */
  function pullAndStay(ph, stayFrom) {
    if (ph.name === 'pull') {
      showTitle(ph.k < 0.35);
      const e = easeInOut(ph.k);
      // controls.update has just put the follow camera where it wants to be: ease from the held shot to it
      tmp.lerpVectors(trip.shotPos, trip.shotLook, 0.06);
      tmp2.copy(camera.position);
      camera.position.lerpVectors(tmp, tmp2, e);
      camera.lookAt(look.lerpVectors(trip.shotLook, controls.focus, e));
      if (ph.k > 0.8 && ui.root.classList.contains('is-in')) {
        ui.root.className = 'trip is-stay';
        hooks.onFilm(false);
      }
      return;
    }
    // stay
    if (ui.root.classList.contains('is-in')) {
      ui.root.className = 'trip is-stay';
      hooks.onFilm(false);
    }
    const since = trip.t - stayFrom;
    // the first time: she can walk about here, and the golden frame is the way home, on foot
    if (!walkHinted && since > 0.6 && data.walk) {
      walkHinted = true;
      hooks.toast(data.walk, 4600);
    }
    if (walkOut()) return;
    // on the long road, the first time (until she has let one go): the crate of lanterns at the roadside
    if (trip.world?.lantern && !trip.lanternHinted && !flight && since > 6.5 && !wishes.length && lanternData.hint) {
      trip.lanternHinted = true;
      hooks.toast(lanternData.hint, 5200);
    }
    // the rest of the lines, one after another: Danial's second, then Nazanin's answer
    const lines = trip.place.def.lines ?? [];
    const n = trip.lines;
    if (n >= 1 && n < lines.length && since > TRIP.line2 + (n - 1) * TRIP.lineGap) {
      trip.lines = n + 1;
      showLine(lines[n]);
    }
  }

  function updateIn() {
    const ph = phaseAt(ORDER_IN, trip.t);
    const W = window.innerWidth;
    const H = window.innerHeight;
    if (ph.name === 'approach') {
      const e = easeInOut(ph.k);
      camera.position.lerpVectors(trip.camA, trip.camB, e);
      camera.lookAt(look.lerpVectors(trip.lookA, trip.lookB, e));
      return;
    }
    if (ph.name === 'grow') {
      if (!trip.frameRect) {
        camera.position.copy(trip.camB);
        camera.lookAt(trip.lookB);
        camera.updateMatrixWorld(true);
        trip.frameRect = projectRect(trip.pf);
      } else if (trip.origin === 'frame') {
        camera.position.copy(trip.camB);
        camera.lookAt(trip.lookB);
      }
      const e = easeInOut(ph.k);
      // the first tenth: the overlay comes up over the picture in the frame, so the hand-over is not seen
      photoAt(lerpRect(trip.frameRect, coverRect(trip.aspect, W, H), e), Math.min(1, ph.k / 0.1));
      ui.veil.style.opacity = String(0.4 * smooth((ph.k - 0.55) / 0.45));
      return;
    }
    if (ph.name === 'white') {
      if (!trip.swapped) swapIn();
      photoAt(coverRect(trip.aspect, W, H), 1);
      ui.veil.style.opacity = String(0.4 + 0.3 * Math.sin(Math.PI * ph.k));
      camera.position.copy(trip.shotPos);
      camera.lookAt(trip.shotLook);
      return;
    }
    if (!trip.swapped) swapIn();
    if (ph.name === 'reveal' || ph.name === 'still') {
      const since = trip.t - (TRIP.approach + TRIP.grow + TRIP.white);
      const total = TRIP.reveal + TRIP.still;
      // a slow push into the shot while the photo lets go of it
      tmp.lerpVectors(trip.shotPos, trip.shotLook, 0.06 * smooth(since / total));
      camera.position.copy(tmp);
      camera.lookAt(trip.shotLook);
      if (ph.name === 'reveal') {
        photoAt(coverRect(trip.aspect, W, H), 1 - smooth(ph.k), `scale(${1 + 0.035 * ph.k})`);
        ui.veil.style.opacity = String(0.4 * (1 - smooth(ph.k / 0.45)));
        if (ph.k > 0.6) showTitle(true);
      } else {
        ui.photo.style.opacity = '0';
        ui.veil.style.opacity = '0';
        if (trip.lines < 1 && ph.k > 0.3) { trip.lines = 1; showLine(trip.place.def.lines?.[0]); }
      }
      return;
    }
    pullAndStay(ph, stayAt(ORDER_IN));
  }

  /** Home through the golden frame: they go into it as dust, the camera follows, and they come out of the hall's. */
  function updateOut(dt, t) {
    const ph = phaseAt(ORDER_OUT, trip.t);
    const o = trip.out;
    if (ph.name === 'gather' || ph.name === 'through') {
      let wake;
      let reveal;
      if (ph.name === 'gather') {
        const k = ph.k;
        const e = easeInOut(k);
        camera.position.lerpVectors(trip.leaveFrom, o.cam, e);
        camera.lookAt(look.lerpVectors(trip.leaveLook, o.gc, e));
        wake = smooth(k / 0.4);
        reveal = smooth(span(k, 0.35, 0.95));
        if (trip.swapped) {
          vanish(dustOff, trip.world.scene, o.gc, k, t);
          coupleScale(dissolveScale(span(k, 0.22, 0.72)));
          if (k > 0.78) {
            dustOff.points.visible = false;
            swapOut();
          }
        }
      } else {
        if (trip.swapped) swapOut();
        dustOff.points.visible = false;
        const e = easeInOut(ph.k);
        camera.position.lerpVectors(o.cam, o.dive, e);
        camera.lookAt(o.gc);
        wake = 1 - smooth(ph.k / 0.8);
        reveal = 1;
        quietGate(true);
      }
      const live = reveal > 0 ? windowOnHall() : null;
      gateSurface.set({ wake, reveal, time: t, live, res });
      return;
    }
    if (trip.view !== 'hall') {
      // through: the hall, from just in front of its frame, the very picture the golden frame was showing
      if (trip.swapped) swapOut();
      trip.view = 'hall';
      gateSurface.mesh.visible = false;
      quietGate(false);
      // the frame they came out of glows on for a moment
      hallSurface.place(trip.pf.centre, trip.pf.normal, trip.pf.w, trip.pf.h);
      hallSurface.mesh.visible = true;
    }
    if (ph.name === 'emerge') {
      const e = easeInOut(ph.k);
      camera.position.lerpVectors(o.e0, o.e1, e);
      camera.lookAt(look.lerpVectors(o.e0Look, o.e1Look, e));
      hallSurface.set({ wake: 1 - smooth(ph.k), reveal: 0, time: t, live: null });
      return;
    }
    hallSurface.mesh.visible = false;
    if (ph.name === 'settle') {
      const e = easeInOut(ph.k);
      // controls.update has just put the follow camera behind her: ease to it
      tmp2.copy(camera.position);
      camera.position.lerpVectors(o.e1, tmp2, e);
      camera.lookAt(look.lerpVectors(o.e1Look, controls.focus, e));
      return;
    }
    finish();
  }

  // ---- on foot: into a hall frame, and home through the golden one ----

  /**
   * Is she walking into the picture of a frame (centre `c`, facing `n`, `w` wide)? `reach`: how far out from it her
   * middle may still be (she cannot get closer than her own radius to a wall).
   */
  function walkingInto(c, nx, nz, w, reach) {
    if (!controls.moving || controls.airborne) return false;
    const her = hero.root.position;
    const dx = her.x - c.x;
    const dz = her.z - c.z;
    const out = dx * nx + dz * nz;
    const along = dx * nz - dz * nx;
    const h = controls.heading;
    const facing = -(Math.sin(h) * nx + Math.cos(h) * nz);
    return Math.abs(along) < w / 2 && out > -0.05 && out < reach && facing > 0.55;
  }

  /** In the place: she walks up into the golden frame's picture, and that is the way home. */
  function walkOut() {
    if (trip.seated || !trip.world) return false;
    const g = trip.world.gate;
    const yaw = g.group.rotation.y;
    tmp.set(TRIP_ORIGIN.x + trip.place.staging.gate.x, 0, TRIP_ORIGIN.z + trip.place.staging.gate.z);
    if (!walkingInto(tmp, Math.sin(yaw), Math.cos(yaw), g.picture.w - 0.2, 0.42)) return false;
    trip.walked = true;
    return leave();
  }

  /**
   * In the hall: she walks up to a magic frame, as close as the hall lets her, and keeps walking into it for a
   * moment -- and in she goes. Until then, the frame nearest her wakes a little (a few gold rings), more the closer she is.
   */
  function hallOnFoot(dt, t, herPos) {
    let near = null;
    let nearD = 3.6;
    portals.forEach((f) => {
      const d = Math.hypot(herPos.x - f.center.x, herPos.z - f.center.z);
      if (d < nearD) { near = f; nearD = d; }
    });
    let into = null;
    if (near && (!hooks.canEnter || hooks.canEnter())) {
      const pf = photoFrame(near);
      // (the hall keeps her middle 1.8 m off its walls, so Danial beside her fits: src/controls.js, BOY_REACH)
      if (walkingInto(pf.centre, pf.normal.x, pf.normal.z, pf.w + 0.3, 1.95)) into = near;
    }
    if (into && into === pushing) pushFor += dt;
    else pushFor = 0;
    pushing = into;
    if (near) {
      const pf = photoFrame(near);
      hallSurface.place(pf.centre, pf.normal, pf.w, pf.h);
      const wake = 0.32 * smooth((3.6 - nearD) / 2.4) + 0.5 * smooth(pushFor / 0.35);
      hallSurface.set({ wake, reveal: 0, time: t, live: null });
      hallSurface.mesh.visible = wake > 0.01;
    } else hallSurface.mesh.visible = false;
    if (pushing && pushFor > 0.35) {
      const f = pushing;
      pushing = null;
      pushFor = 0;
      enter(f, null, { walked: true });
    }
  }

  // ---- what the prompt offers in the place ----
  function nearGate() {
    if (!trip?.swapped) return false;
    const g = trip.place.staging.gate;
    const her = hero.root.position;
    return Math.hypot(her.x - (TRIP_ORIGIN.x + g.x), her.z - (TRIP_ORIGIN.z + g.z)) < 2.4;
  }
  function nearSeat() {
    const seat = trip?.world?.seat;
    if (!seat) return false;
    const her = hero.root.position;
    return Math.hypot(her.x - (TRIP_ORIGIN.x + seat.x), her.z - (TRIP_ORIGIN.z + seat.z)) < 1.9;
  }
  function prompt() {
    if (!trip || trip.dir !== 'in' || phaseAt(orderIn(), trip.t).name !== 'stay') return null;
    if (trip.seated) return { action: 'stand', label: data.stand };
    if (flight) return null;
    if (nearGate()) return { action: 'leave', label: data.back };
    if (nearSeat()) return { action: 'sit', label: data.sit };
    if (nearStand()) return { action: 'lantern', label: lanternData.label };
    return null;
  }
  function interact() {
    const p = prompt();
    if (!p) return false;
    if (p.action === 'leave') return leave();
    if (p.action === 'lantern') return openWish();
    const { spot, stand } = trip.place.staging;
    if (p.action === 'stand') {
      hero.setSitting(false);
      controls.setBenchSeated(false);
      trip.seated = false;
    } else if (p.action === 'sit') {
      const nx = TRIP_ORIGIN.x + spot.x;
      const nz = TRIP_ORIGIN.z + spot.z;
      controls.setBenchSeated(true, { x: nx, z: nz, heading: spot.heading, stand: stand && { x: TRIP_ORIGIN.x + stand.x, z: TRIP_ORIGIN.z + stand.z } });
      hero.setSitting(true);
      trip.seated = true;
    }
    return true;
  }
  /** A tap or click in the place: on the golden frame, it is the way home. */
  function tap(raycaster) {
    if (!trip?.swapped || trip.dir !== 'in') return false;
    const hits = raycaster.intersectObjects(trip.world.gate.hitTargets, false);
    if (hits.length && hits[0].distance < 14) return leave();
    return false;
  }

  // ---- the wish lantern (src/wish-lantern.js) ----
  function setDusk(w, k) {
    w.lantern.duskK = k;
    w.built.dusk?.(k);
  }
  function nearStand() {
    if (!trip?.swapped || !trip.world?.lantern) return false;
    const at = lanternData.spot;
    const her = hero.root.position;
    return Math.hypot(her.x - (TRIP_ORIGIN.x + at.x), her.z - (TRIP_ORIGIN.z + at.z)) < 1.9;
  }
  function openWish() {
    if (!trip?.world?.lantern || flight) return false;
    if (!wishSheet) wishSheet = createWishSheet(lanternData, hooks.say);
    hooks.releaseLook();
    wishSheet.open((text) => release(text));
    return true;
  }
  /** Let a lantern go, with `text` as its wish (possibly none). */
  function release(text = '') {
    if (!trip?.world?.lantern || flight || trip.dir !== 'in' || !trip.swapped) return false;
    const w = trip.world;
    wishes = saveWish(wishStore, lanternData.storageKey, text);
    const index = wishes.length - 1;
    // the newborn star is not lit until the lantern gets there
    w.lantern.stars.setCount(index);
    // face down the road, towards where the sun will set; the lantern starts between them, in front
    const her = hero.root.position;
    controls.faceToward(her.x, her.z - 10);
    // between the two of them (he stands on her right as she faces down the road), a step in front
    const start = new THREE.Vector3(her.x + 0.43, 1.05, her.z - 0.8);
    // a sunset that has begun already goes on from where it is
    flight = {
      t: 0, index, start,
      duskFrom: w.lantern.duskK,
      camA: camera.position.clone(),
      lookA: controls.focus.clone(),
      // low behind them, looking up between their shoulders
      low: new THREE.Vector3(her.x + 0.43, 0.95, her.z + 3.6),
      her: new THREE.Vector3(her.x, 0, her.z),
      held: new THREE.Vector3(),
      heldLook: new THREE.Vector3(),
      lines: 0,
      born: false,
    };
    // the place's own lines are over: these are the lantern's
    trip.lines = Math.max(trip.lines, (trip.place.def.lines ?? []).length);
    hideLine();
    w.lantern.flying.group.position.copy(start);
    w.lantern.flying.set(0, 0);
    w.lantern.flying.group.visible = true;
    hooks.onFilm(true);
    hooks.releaseLook();
    ui.root.classList.add('is-lantern');
    audio?.paper?.();
    return true;
  }
  /** From `a` to `b` round `c` (on a circle, not through them): angle, distance and height eased. */
  function orbitBetween(out, a, b, c, e) {
    const aa = Math.atan2(a.x - c.x, a.z - c.z);
    const ab = Math.atan2(b.x - c.x, b.z - c.z);
    let d = ab - aa;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    const ra = Math.hypot(a.x - c.x, a.z - c.z);
    const rb = Math.hypot(b.x - c.x, b.z - c.z);
    const ang = aa + d * e;
    const r = ra + (rb - ra) * e;
    out.set(c.x + Math.sin(ang) * r, a.y + (b.y - a.y) * e, c.z + Math.cos(ang) * r);
    return out;
  }
  function updateFlight(dt, t) {
    const w = trip.world;
    const L = w.lantern;
    flight.t += dt;
    const ft = flight.t;
    const phase = lanternPhase(ft);
    setDusk(w, flight.duskFrom + (1 - flight.duskFrom) * smooth(ft / LANTERN.dusk));
    const p = lanternPath(ft);
    const lantern = L.flying.group;
    lantern.position.set(flight.start.x + p.x, flight.start.y + p.y, flight.start.z + p.z);
    lantern.rotation.z = p.sway;
    lantern.rotation.y = ft * 0.4;
    lantern.scale.setScalar(p.scale);
    L.flying.set(p.glow, p.fade);
    // far off it is a point of light: the glow keeps it there
    const far = camera.position.distanceTo(lantern.position);
    L.flying.glow.scale.multiplyScalar(1 + far / 22);
    // Danial's lines under it
    const lines = lanternData.lines ?? [];
    if (flight.lines < 1 && ft > LANTERN.line1 && lines[0]) { flight.lines = 1; showLine(lines[0]); }
    if (flight.lines < 2 && ft > LANTERN.line2 && lines[1]) { flight.lines = 2; showLine(lines[1]); }
    // the follow camera, as controls.update has just put it
    tmp2.copy(camera.position);
    look.copy(lantern.position);
    look.y += 0.25;
    if (phase === 'light') {
      const e = easeInOut(ft / LANTERN.light);
      orbitBetween(camera.position, flight.camA, flight.low, flight.her, e);
      camera.lookAt(tmp.lerpVectors(flight.lookA, look, e));
    } else if (phase === 'rise' || phase === 'star') {
      const k = smooth((ft - LANTERN.light) / LANTERN.rise);
      camera.position.copy(flight.low);
      camera.position.y += 0.5 * k;
      camera.position.z += 1.4 * k;
      camera.lookAt(look);
      flight.held.copy(camera.position);
      flight.heldLook.copy(look);
      if (phase === 'star' && !flight.born) {
        // where it goes out, a star is born -- in this sky, and in the castle's
        flight.born = true;
        tmp.copy(lantern.position).sub(camera.position).normalize();
        L.stars.place(flight.index, tmp);
        L.stars.setCount(flight.index + 1);
        audio?.chime?.(1318.51);
        hooks.onWish?.(wishes.length);
      }
      if (flight.born) L.stars.flash(flight.index, 1 - smooth((ft - LANTERN.light - LANTERN.rise) / (LANTERN.star + LANTERN.back)));
    } else if (phase === 'back') {
      const e = easeInOut((ft - LANTERN.light - LANTERN.rise - LANTERN.star) / LANTERN.back);
      camera.position.lerpVectors(flight.held, tmp2, e);
      camera.lookAt(tmp.lerpVectors(flight.heldLook, controls.focus, e));
      L.stars.flash(flight.index, 0.4 * (1 - e));
    }
    // the sky goes with the camera that is really drawing (not the follow camera it was put round)
    w.built.sky.position.copy(camera.position);
    if (phase === 'done') {
      L.flying.group.visible = false;
      L.stars.flash(flight.index, 0);
      flight = null;
      ui.root.classList.remove('is-lantern');
      hooks.onFilm(false);
      if (lanternData.done) hooks.toast(lanternData.done, 5200);
    }
  }

  ui.back.addEventListener('click', () => leave());
  ui.skip.addEventListener('click', () => skip());

  return {
    /** The frame's memory is a door. */
    has: (id) => !!places[id] && portals.some((f) => f.memory.id === id),
    portalFrame: (index) => portals.find((f) => f.index === index) ?? null,
    get active() { return !!trip; },
    /** Something is playing (the way in or out): the walk, the look and the house's own events wait. */
    get busy() { return !!trip && !(trip.dir === 'in' && phaseAt(orderIn(), trip.t).name === 'stay'); },
    get inside() { return !!trip?.swapped; },
    get seated() { return !!trip?.seated; },
    get scene() { return trip?.view === 'place' ? trip.world.scene : null; },
    get visited() { return visited.size; },
    /** How many wish lanterns she has let go (src/wish-lantern.js), and one in the air now. */
    get wishes() { return wishes.length; },
    get lanternFlying() { return !!flight; },
    /** Let a lantern go at once, without the sheet: for tests. */
    releaseLantern: (text) => release(text),
    get total() { return portals.length; },
    enter,
    leave,
    skip,
    update,
    prompt,
    interact,
    tap,
    /** The hall's gold dust, and the hint the first time she comes near a door. */
    hall(dt, t, herPos) {
      if (trip?.swapped) { dust.forEach((d) => { d.points.visible = false; }); return; }
      updateDust(dt, t, herPos);
      if (!trip && herPos) hallOnFoot(dt, t, herPos);
      if (!hinted && herPos && !trip) {
        const close = portals.some((f) => Math.hypot(herPos.x - f.center.x, herPos.z - f.center.z) < 4.2);
        if (close) { hinted = true; hooks.toast(data.hint, 4200); }
      }
    },
    /** What is ready (src/warmup.js): the places' and the hall's keys. */
    prepared: () => prep.keys().filter((k) => prep.done(k)),
    /** Get a frame's place (and the hall's window home) ready right now: for tests. */
    prepareNow(id) {
      const f = portals.find((x) => x.memory.id === id);
      const place = f && placeFor(id);
      if (place) worldFor(place, f.memory.image);
      prep.finish('hall');
    },
    prepInfo: () => ({ keys: prep.keys(), waiting: prep.waiting, parallel: prep.parallel, next: trip ? null : nextJob() }),
    debug: () => trip && { lantern: flight ? +flight.t.toFixed(2) : null, id: trip.f.memory.id, dir: trip.dir, phase: (trip.dir === 'in' ? phaseAt(orderIn(), trip.t) : phaseAt(ORDER_OUT, trip.t)).name, t: +trip.t.toFixed(2), swapped: trip.swapped, seated: trip.seated, portal: trip.portal, view: trip.view, scale: +hero.root.scale.x.toFixed(3), cam: camera.position.toArray().map((v) => +v.toFixed(2)), gate: trip.world ? [TRIP_ORIGIN.x + trip.place.staging.gate.x, TRIP_ORIGIN.z + trip.place.staging.gate.z, trip.world.gate.group.rotation.y] : null },
  };
}
