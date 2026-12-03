// Walking into a photo (edition.trips). A few of the hall's frames are doors: she stands in front of one and
// steps in, and the photo becomes the place it was taken -- the two of them in it, in the pose of the picture --
// and she can walk about there before going back through a golden frame.
//
// The way in:   the camera walks up to the frame; the photo comes out of it and fills the screen; behind it the
//               place is built and they are put in it, framed the way the photo is; the photo dissolves into it,
//               the shot is held for a breath with its title and Danial's first line, and the camera comes round
//               behind her.
// The way out:  the place turns back into the photo, full screen; the photo goes back into its frame in the hall,
//               and the camera steps back to her.
//
// A place is its own THREE.Scene (its own sky, light and fog), so nothing of it touches the castle's. The couple,
// and Joli and Boomer if they are with her, are moved into it and back. Its ground lies at TRIP_ORIGIN, far from
// everything in the castle that reacts to where she is (the front door, the town, the surprise), and the castle's
// collisions are swapped for the place's own while she is there (setSolidOverride in src/controls.js).
import * as THREE from 'three';
import { WORLD_BUILDERS, buildGate } from './memory-worlds.js';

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
  lineFor: 5.6, // how long a line stays up
  fade: 1.15, // the place turns back into the photo
  shrink: 1.0, // ... which goes back into its frame
  settle: 1.35, // and the camera steps back to her
});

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
  return { root, vignette, photo, veil, title, kicker, name, line, text, back, skip };
}

/**
 * `frames`: the world's frames. `data`: edition.trips. `hooks`: { onFilm(on), toast(text, ms), say(el, text),
 * birds() (src/birds.js or null), setSolidOverride(fn), releaseLook() }.
 */
export function createTrips({ scene, renderer, camera, controls, hero, audio, data, frames, hooks }) {
  const places = data.places ?? {};
  const portals = frames.filter((f) => places[f.memory.id] && f.center);
  const ui = buildOverlay(data, hooks.say);
  const worlds = new Map(); // built places, kept for the rest of the visit
  const visited = new Set();
  let trip = null;
  let hinted = false;
  let lineTimer = 0;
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
      d.points.visible = near < 22;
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
    if (!staging || !builder) return null;
    return { id, def, staging, builder };
  }
  function worldFor(place, image) {
    if (worlds.has(place.def.world)) return worlds.get(place.def.world);
    const built = place.builder();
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
    const solids = built.solids;
    const gx = gateAt.x;
    const gz = gateAt.z;
    const gYaw = gate.group.rotation.y;
    // the place's own walls, in world coordinates, for the walk and the camera
    const solid = (x, y, z, m) => {
      const lx = x - TRIP_ORIGIN.x;
      const lz = z - TRIP_ORIGIN.z;
      if (y < built.height(lx, lz) + 0.25) return true; // the hills round the edge stop the camera too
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
        if (Math.abs(ax) < gate.halfWidth + m && Math.abs(az) < 0.12 + m) return true;
      }
      // the edge of the walk: only for her feet (the camera may look in from beyond it)
      if (y < 0.9 && !built.walk(lx, lz, m)) return true;
      return false;
    };
    const w = { scene: s, built, gate, seat, solid, compiled: false };
    worlds.set(place.def.world, w);
    return w;
  }

  // ---- the words ----
  function showTitle(on) {
    ui.title.classList.toggle('is-on', on);
  }
  function showLine(text) {
    if (!text) return;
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
  const ORDER_IN = [['approach', TRIP.approach], ['grow', TRIP.grow], ['white', TRIP.white], ['reveal', TRIP.reveal], ['still', TRIP.still], ['pull', TRIP.pull], ['stay', Infinity]];
  const ORDER_OUT = [['fade', TRIP.fade], ['shrink', TRIP.shrink], ['settle', TRIP.settle], ['done', Infinity]];

  /** Into the photo on frame `f`. `fromRect`: the photo's rectangle on screen, when it comes from the viewer. */
  function enter(f, fromRect = null) {
    if (trip || !f) return false;
    const place = placeFor(f.memory.id);
    if (!place) return false;
    const pf = photoFrame(f);
    const aspect = aspects.get(f.memory.id) ?? pf.w / pf.h;
    const D = approachDistance(pf.w, pf.h, camera.fov, camera.aspect, 0.72);
    const camB = pf.centre.clone().addScaledVector(pf.normal, Math.min(D, 2 * 3.85 - 0.5));
    trip = {
      f, place, pf, aspect, t: 0, dir: 'in',
      origin: fromRect ? 'dialog' : 'frame',
      fromRect,
      camA: camera.position.clone(),
      lookA: controls.focus.clone(),
      camB,
      lookB: pf.centre.clone(),
      back: { x: hero.root.position.x, z: hero.root.position.z, heading: controls.heading, view: controls.view },
      swapped: false,
      lines: 0,
      seated: false,
      held: false,
      shotPos: new THREE.Vector3(),
      shotLook: new THREE.Vector3(),
      frameRect: null,
    };
    if (fromRect) trip.t = TRIP.approach; // the viewer's photo is already up close: no walk to the frame
    // the place is built and its shaders compiled while the camera walks up to the frame and the photo grows, not
    // in the one frame the veil turns white: building it and compiling its shaders there was a visible stall.
    // (the next task, so the click itself stays quick; compileAsync hands the shaders to the driver's own threads
    // where it can, and swapIn's compile then only has the couple's outfit left to do)
    const warmFor = trip;
    setTimeout(() => {
      if (trip !== warmFor || trip.swapped) return;
      const w = worldFor(place, f.memory.image);
      if (w.compiled || w.warming) return;
      w.warming = renderer.compileAsync?.(w.scene, camera)?.catch?.(() => {});
    }, 0);
    hooks.onFilm(true);
    hooks.releaseLook();
    // stop a dance; the place has its own pose for them
    for (let i = 0; i < 6 && hero.danceName?.(); i += 1) hero.nextDance();
    if (trip.origin === 'frame') controls.faceToward(pf.centre.x, pf.centre.z);
    layPhoto(aspect);
    ui.photo.src = f.memory.image;
    ui.photo.style.opacity = '0';
    ui.root.hidden = false;
    ui.root.className = 'trip is-in';
    ui.kicker.textContent = [data.kicker, f.memory.chapter].filter(Boolean).join(' · ');
    hooks.say(ui.name, place.def.title ?? f.memory.title);
    audio?.portal?.(false);
    audio?.duck?.(true);
    if (fromRect) {
      trip.frameRect = fromRect;
      photoAt(fromRect, 1);
    }
    return true;
  }

  function swapIn() {
    const { place } = trip;
    const w = worldFor(place, trip.f.memory.image);
    trip.world = w;
    const { spot, view, pose } = place.staging;
    const nx = TRIP_ORIGIN.x + spot.x;
    const nz = TRIP_ORIGIN.z + spot.z;
    const dx = nx - hero.root.position.x;
    const dz = nz - hero.root.position.z;
    hooks.setSolidOverride(w.solid);
    w.scene.add(hero.root);
    hooks.birds()?.moveTo?.(w.scene, dx, dz);
    controls.teleport(nx, nz, spot.heading, { ...view, yaw: viewYaw(spot.heading, view.yaw) });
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
    const [sx, sy, sz] = place.staging.shot.pos;
    const [lx, ly, lz] = place.staging.shot.look;
    trip.shotPos.set(TRIP_ORIGIN.x + sx, sy, TRIP_ORIGIN.z + sz);
    trip.shotLook.set(TRIP_ORIGIN.x + lx, ly, TRIP_ORIGIN.z + lz);
    // the shots are framed for a wide screen: on a phone held upright the two of them would not fit across it, so
    // the camera steps back along its own line until they do
    const back = shotPullBack(camera.aspect);
    if (back > 1) trip.shotPos.sub(trip.shotLook).multiplyScalar(back).add(trip.shotLook);
    camera.position.copy(trip.shotPos);
    camera.lookAt(trip.shotLook);
    if (!w.compiled) {
      try { renderer.compile(w.scene, camera); } catch { /* compiled on first draw instead */ }
      w.compiled = true;
    }
    trip.swapped = true;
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
    let x = trip.back.x;
    let z = trip.back.z;
    let heading = trip.back.heading;
    let view = trip.back.view;
    if (trip.origin === 'frame') {
      // in front of the frame, a step back from it, facing on down the hall, the camera behind her
      x = trip.pf.centre.x + trip.pf.normal.x * 1.9;
      z = trip.pf.centre.z;
      heading = Math.PI;
      view = { yaw: 0, pitch: 0.36, distance: view?.distance };
    }
    const dx = x - hero.root.position.x;
    const dz = z - hero.root.position.z;
    hooks.birds()?.moveTo?.(scene, dx, dz);
    controls.teleport(x, z, heading, view);
    hero.settle?.();
    trip.swapped = false;
    audio?.ambience?.(null);
    if (trip.origin === 'frame') {
      camera.position.copy(trip.camB);
      camera.lookAt(trip.lookB);
    }
  }

  function leave() {
    if (!trip || trip.dir !== 'in') return false;
    const ph = phaseAt(ORDER_IN, trip.t);
    if (ph.name !== 'stay') return false;
    trip.dir = 'out';
    trip.t = 0;
    trip.leaveFrom = camera.position.clone();
    trip.leaveLook = controls.focus.clone();
    hooks.onFilm(true);
    hooks.releaseLook();
    hideLine();
    layPhoto(trip.aspect);
    ui.root.className = 'trip is-out';
    photoAt(photoBase, 0);
    audio?.portal?.(true);
    return true;
  }

  function finish() {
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
      const ph = phaseAt(ORDER_IN, trip.t);
      if (ph.name === 'stay') return;
      if (!trip.swapped) swapIn();
      trip.t = TRIP.approach + TRIP.grow + TRIP.white + TRIP.reveal + TRIP.still + TRIP.pull;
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
    if (!trip) return;
    trip.t += dt;
    const w = trip.world;
    if (w && trip.swapped) {
      tmp.copy(camera.position);
      tmp.x -= TRIP_ORIGIN.x;
      tmp.z -= TRIP_ORIGIN.z;
      w.built.update(dt, t, tmp, null);
      w.built.sky.position.copy(camera.position);
      const her = hero.root.position;
      const near = Math.hypot(her.x - (TRIP_ORIGIN.x + trip.place.staging.gate.x), her.z - (TRIP_ORIGIN.z + trip.place.staging.gate.z));
      w.gate.update(dt, t, near < 3 ? 1 : 0);
    }
    if (trip.dir === 'in') updateIn(dt);
    else updateOut(dt);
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
    const since = trip.t - (TRIP.approach + TRIP.grow + TRIP.white + TRIP.reveal + TRIP.still + TRIP.pull);
    if (trip.lines < 2 && since > TRIP.line2) {
      trip.lines = 2;
      showLine(trip.place.def.lines?.[1]);
    }
  }

  function updateOut() {
    const ph = phaseAt(ORDER_OUT, trip.t);
    const W = window.innerWidth;
    const H = window.innerHeight;
    const cover = coverRect(trip.aspect, W, H);
    if (ph.name === 'fade') {
      if (trip.leaveFrom) {
        camera.position.copy(trip.leaveFrom);
        camera.lookAt(trip.leaveLook);
      }
      photoAt(cover, smooth(ph.k), `scale(${1.035 - 0.035 * ph.k})`);
      ui.veil.style.opacity = String(0.35 * smooth((ph.k - 0.5) / 0.5));
      return;
    }
    if (trip.swapped) swapOut();
    if (ph.name === 'shrink') {
      if (trip.origin === 'frame') {
        camera.position.copy(trip.camB);
        camera.lookAt(trip.lookB);
        camera.updateMatrixWorld(true);
        const into = projectRect(trip.pf);
        const e = easeInOut(ph.k);
        photoAt(lerpRect(cover, into, e), ph.k > 0.88 ? 1 - smooth((ph.k - 0.88) / 0.12) : 1);
      } else {
        photoAt(cover, 1 - smooth(ph.k));
      }
      ui.veil.style.opacity = String(0.35 * (1 - smooth(ph.k / 0.5)));
      return;
    }
    if (ph.name === 'settle') {
      ui.photo.style.opacity = '0';
      ui.veil.style.opacity = '0';
      if (trip.origin === 'frame') {
        const e = easeInOut(ph.k);
        tmp2.copy(camera.position);
        camera.position.lerpVectors(trip.camB, tmp2, e);
        camera.lookAt(look.lerpVectors(trip.lookB, controls.focus, e));
        return;
      }
    }
    finish();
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
    if (!trip || trip.dir !== 'in' || phaseAt(ORDER_IN, trip.t).name !== 'stay') return null;
    if (trip.seated) return { action: 'stand', label: data.stand };
    if (nearGate()) return { action: 'leave', label: data.back };
    if (nearSeat()) return { action: 'sit', label: data.sit };
    return null;
  }
  function interact() {
    const p = prompt();
    if (!p) return false;
    if (p.action === 'leave') return leave();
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

  ui.back.addEventListener('click', () => leave());
  ui.skip.addEventListener('click', () => skip());

  return {
    /** The frame's memory is a door. */
    has: (id) => !!places[id] && portals.some((f) => f.memory.id === id),
    portalFrame: (index) => portals.find((f) => f.index === index) ?? null,
    get active() { return !!trip; },
    /** Something is playing (the way in or out): the walk, the look and the house's own events wait. */
    get busy() { return !!trip && !(trip.dir === 'in' && phaseAt(ORDER_IN, trip.t).name === 'stay'); },
    get inside() { return !!trip?.swapped; },
    get seated() { return !!trip?.seated; },
    get scene() { return trip?.swapped ? trip.world.scene : null; },
    get visited() { return visited.size; },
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
      if (!hinted && herPos && !trip) {
        const close = portals.some((f) => Math.hypot(herPos.x - f.center.x, herPos.z - f.center.z) < 4.2);
        if (close) { hinted = true; hooks.toast(data.hint, 4200); }
      }
    },
    debug: () => trip && { id: trip.f.memory.id, dir: trip.dir, phase: (trip.dir === 'in' ? phaseAt(ORDER_IN, trip.t) : phaseAt(ORDER_OUT, trip.t)).name, t: +trip.t.toFixed(2), swapped: trip.swapped, seated: trip.seated },
  };
}
