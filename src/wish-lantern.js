// The wish lantern (edition.trips.lantern). On the long road, at the side of the asphalt, a crate of paper
// lanterns with one already lit on it. She writes a wish -- or not -- and the two of them let a lantern go: the
// day turns to sunset (src/memory-worlds.js, the plain's dusk()), the lantern climbs away down the road towards
// the sun with Danial's lines under it, and where it disappears it becomes a star. Every lantern she has let go
// is a gold star from then on: in the night sky of the heart window at the end of the hall (src/world.js), and in
// the road's sky at sunset.
//
// The wish stays on her phone (localStorage). Nothing is sent anywhere.
//
// Nothing here adds a light (a new light would make every shader in the place compile again, and the screen
// freeze): the lantern glows with unlit materials and soft additive sprites, and it is built with the place, so
// src/warmup.js gets its shaders ready with the rest of it.
import * as THREE from 'three';

// Seconds: one lantern, from her hands to a star
export const LANTERN = Object.freeze({
  light: 1.4, // it fills with warm light between them, and the camera goes down behind them
  rise: 9.6, // it climbs away down the road towards the sunset
  star: 1.3, // it fades into a star
  back: 1.6, // and the camera comes back to her
  dusk: 6.5, // how long the day takes to turn to sunset
  line1: 2.4, // Danial's first line, this far in
  line2: 8.2, // and his second
});
export const LANTERN_TOTAL = LANTERN.light + LANTERN.rise + LANTERN.star + LANTERN.back;
export const MAX_WISH = 140; // characters
export const MAX_STARS = 60;

const clamp01 = (k) => Math.min(1, Math.max(0, k));
const smooth = (k) => {
  const x = clamp01(k);
  return x * x * (3 - 2 * x);
};

/** A wish as it is kept: trimmed, short, plain text. */
export function cleanWish(text) {
  return String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_WISH);
}

/** The wishes she has let go: [{ at, text }], oldest first. Anything unreadable is simply no wishes. */
export function loadWishes(storage, key) {
  try {
    const raw = JSON.parse(storage?.getItem(key) || '[]');
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((w) => w && typeof w === 'object' && Number.isFinite(w.at))
      .map((w) => ({ at: w.at, text: cleanWish(w.text) }))
      .slice(-MAX_STARS);
  } catch {
    return [];
  }
}

/** Keep one more wish; returns the list as it now is (in memory, even if storage is full or blocked). */
export function saveWish(storage, key, text, now = Date.now()) {
  const list = [...loadWishes(storage, key), { at: now, text: cleanWish(text) }].slice(-MAX_STARS);
  try {
    storage?.setItem(key, JSON.stringify(list));
  } catch {
    // private mode or full: the star is still there for this visit
  }
  return list;
}

/**
 * Where the lantern is `t` seconds after it was let go, relative to where it started (place metres): it fills
 * with light in her hands, then climbs, slowly at first and faster as it goes, drifting off down the road (-z)
 * and swaying a little. `scale` and `glow` are its size and brightness, `fade` how far it has turned into a star.
 */
export function lanternPath(t) {
  const lit = clamp01(t / LANTERN.light);
  const r = Math.max(0, t - LANTERN.light);
  const y = 0.9 * r + 0.33 * r * r;
  const z = -(0.9 * r + 0.35 * r * r);
  const x = Math.sin(r * 0.9) * 0.35 * Math.min(1, r / 2);
  const end = LANTERN.light + LANTERN.rise;
  const fade = smooth((t - end) / LANTERN.star);
  return {
    x, y, z,
    scale: 0.35 + 0.65 * smooth(lit),
    glow: smooth(lit) * (1 - fade),
    fade,
    sway: Math.sin(r * 1.7) * 0.08 * Math.min(1, r),
  };
}

/** The phase of a lantern `t` seconds in. */
export function lanternPhase(t) {
  if (t < LANTERN.light) return 'light';
  if (t < LANTERN.light + LANTERN.rise) return 'rise';
  if (t < LANTERN.light + LANTERN.rise + LANTERN.star) return 'star';
  if (t < LANTERN_TOTAL) return 'back';
  return 'done';
}

/**
 * The direction (a unit vector, y up) of wish star `i` in a place's sky: a band low over the far end of the view,
 * evenly spread (the long road puts the newborn one exactly where its lantern went out: see place()).
 */
export function wishStarDirection(i) {
  // a sunflower spiral squeezed into an ellipse: evenly spread however many there are
  const r = Math.sqrt((i + 0.5) / MAX_STARS);
  const a = i * 2.399963 + 1.2;
  const elev = 0.415 + Math.sin(a) * r * 0.14; // radians above the horizon
  const az = -0.1 + Math.cos(a) * r * 0.8; // radians either side of the castle
  const c = Math.cos(elev);
  return new THREE.Vector3(Math.sin(az) * c, Math.sin(elev), -Math.cos(az) * c);
}

/**
 * Where wish star `i` sits in the hall's heart window, as a point of the unit disc (x right, y up): a sunflower
 * spiral, so however many there are they fill the heart evenly, the first near its middle.
 */
export function wishWindowSpot(i) {
  const r = Math.sqrt((i + 0.5) / MAX_STARS);
  const a = i * 2.399963 + 1.2;
  return { x: Math.cos(a) * r, y: Math.sin(a) * r };
}

// ---------- the pieces ----------------------------------------------------------------------------------------

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

let shared = null;
/** The materials every lantern shares (so the one on the crate has the flying one's shaders ready). */
function materials() {
  if (shared) return shared;
  // rice paper lit from inside: brightest low down, where the flame is, with thin bamboo ribs
  const paper = canvasTex(64, 128, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#f2733a');
    g.addColorStop(0.55, '#ffb35c');
    g.addColorStop(1, '#fff0b8');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(150, 60, 20, 0.35)';
    for (let x = 0; x < w; x += 16) ctx.fillRect(x, 0, 2, h);
    ctx.fillStyle = 'rgba(150, 60, 20, 0.25)';
    ctx.fillRect(0, 4, w, 3);
    ctx.fillRect(0, h - 7, w, 3);
  });
  const glow = canvasTex(64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255, 220, 150, 0.9)');
    g.addColorStop(0.35, 'rgba(255, 170, 80, 0.35)');
    g.addColorStop(1, 'rgba(255, 140, 60, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  shared = {
    lit: new THREE.MeshBasicMaterial({ map: paper, side: THREE.DoubleSide, transparent: true, opacity: 1, fog: false }),
    glow: new THREE.SpriteMaterial({ map: glow, color: '#ffc27a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }),
    folded: new THREE.MeshLambertMaterial({ color: '#d9573a' }),
    wood: new THREE.MeshLambertMaterial({ color: '#7a5434' }),
    woodDark: new THREE.MeshLambertMaterial({ color: '#5b3d25' }),
  };
  return shared;
}

/** One paper lantern, lit: about 0.55 m tall, its bottom open. Its own glow sprite comes with it. */
export function buildLantern() {
  const m = materials();
  const group = new THREE.Group();
  const paper = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.16, 0.52, 14, 1, true), m.lit);
  paper.position.y = 0.26;
  const cap = new THREE.Mesh(new THREE.CircleGeometry(0.21, 14), m.lit);
  cap.rotation.x = -Math.PI / 2;
  cap.position.y = 0.52;
  // its own copy of the glow's material, so this lantern can fade on its own
  const glow = new THREE.Sprite(m.glow.clone());
  glow.position.y = 0.2;
  glow.scale.setScalar(1.6);
  group.add(paper, cap, glow);
  return {
    group,
    glow,
    paperMat: null,
    /** brightness 0..1 and how far it has faded away */
    set(glowK, fade = 0) {
      glow.material.opacity = 0.85 * glowK;
      glow.scale.setScalar(1.2 + 0.8 * glowK);
      group.visible = fade < 0.999;
      if (fade > 0) {
        // the paper goes as well: it gets its own material once, the first time it has to fade
        if (!this.paperMat) {
          this.paperMat = m.lit.clone();
          paper.material = this.paperMat;
          cap.material = this.paperMat;
        }
        this.paperMat.opacity = 1 - fade;
      }
    },
  };
}

/** The crate at the roadside: a few folded lanterns and one lit, waiting on top. `solid`: its footprint. */
export function buildLanternStand() {
  const m = materials();
  const group = new THREE.Group();
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.46), m.wood);
  crate.position.y = 0.21;
  group.add(crate);
  // the slats
  for (const y of [0.1, 0.32]) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.05, 0.48), m.woodDark);
    slat.position.y = y;
    group.add(slat);
  }
  // folded lanterns, flat, stacked beside the lit one
  for (let i = 0; i < 3; i += 1) {
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.035, 12), m.folded);
    f.position.set(-0.14, 0.44 + i * 0.04, 0.02 + (i % 2) * 0.03);
    f.rotation.y = i;
    group.add(f);
  }
  const lit = buildLantern();
  lit.group.position.set(0.14, 0.43, 0);
  lit.group.scale.setScalar(0.7);
  lit.set(0.75);
  group.add(lit.group);
  return { group, lit, solid: { r: 0.5 } };
}

let starTex = null;
function starTexture() {
  if (starTex) return starTex;
  starTex = canvasTex(64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.22, 'rgba(255,255,255,0.85)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  return starTex;
}

/**
 * The wish stars: gold points -- by default at radius `radius` round the group's origin, in the directions
 * wishStarDirection gives; `at(i)` puts star i anywhere else (the heart window). The same kind of points as the
 * castle's own stars (a sprite map, vertex colours, no fog), so they draw with a shader that is already compiled.
 * `setCount(n)` shows the first n; `update(t, brightness)` twinkles them. `flash(i, k)`: star i just born, 1 at
 * its brightest, settling to 0.
 */
export function createWishStars({ radius = 150, size = 3.2, at = null } = {}) {
  const pos = new Float32Array(MAX_STARS * 3);
  const col = new Float32Array(MAX_STARS * 3);
  const box = new THREE.Box3();
  for (let i = 0; i < MAX_STARS; i += 1) {
    const d = at ? at(i) : wishStarDirection(i).multiplyScalar(radius);
    pos[i * 3] = d.x;
    pos[i * 3 + 1] = d.y;
    pos[i * 3 + 2] = d.z;
    box.expandByPoint(new THREE.Vector3(d.x, d.y, d.z));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.boundingSphere = at ? box.getBoundingSphere(new THREE.Sphere()) : new THREE.Sphere(new THREE.Vector3(), radius + 1);
  if (at) geo.boundingSphere.radius += 1;
  geo.setDrawRange(0, 0);
  const material = new THREE.PointsMaterial({
    size, map: starTexture(), vertexColors: true, transparent: true, opacity: 1, depthWrite: false, sizeAttenuation: true, fog: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, material);
  // (in a sky it goes everywhere with the camera; in the window it is culled like anything else)
  points.frustumCulled = !!at;
  let count = 0;
  let flashing = -1;
  let flashK = 0;
  return {
    points,
    get count() { return count; },
    setCount(n) {
      count = Math.max(0, Math.min(MAX_STARS, n | 0));
      geo.setDrawRange(0, count);
    },
    /** Put star `i` in direction `dir` (a unit vector): the newborn one, where its lantern went out. */
    place(i, dir) {
      if (i < 0 || i >= MAX_STARS) return;
      pos[i * 3] = dir.x * radius;
      pos[i * 3 + 1] = dir.y * radius;
      pos[i * 3 + 2] = dir.z * radius;
      geo.attributes.position.needsUpdate = true;
    },
    flash(i, k) {
      flashing = i;
      flashK = clamp01(k);
    },
    update(t, brightness = 1) {
      for (let i = 0; i < count; i += 1) {
        const tw = 0.78 + 0.22 * Math.sin(t * (1.3 + (i % 5) * 0.31) + i * 2.1);
        const f = i === flashing ? 1 + 2.2 * flashK : 1;
        const b = Math.min(2.5, brightness * tw * f);
        col[i * 3] = 1.0 * b;
        col[i * 3 + 1] = 0.82 * b;
        col[i * 3 + 2] = 0.45 * b;
      }
      geo.attributes.color.needsUpdate = true;
      material.size = flashing >= 0 && flashing < count ? size * (1 + 0.9 * flashK) : size;
    },
  };
}

// ---------- the sheet she writes the wish on ------------------------------------------------------------------

/**
 * The little sheet: a title, a line about the wish staying on her phone, a box to write in, "let it go" and
 * "not now". `open(onRelease)` shows it; onRelease(text) is called with what she wrote (possibly nothing).
 */
export function createWishSheet(data, say = (el, text) => { el.textContent = text; }) {
  const dialog = document.createElement('dialog');
  dialog.className = 'sheet lantern-sheet';
  dialog.id = 'lantern-dialog';
  dialog.setAttribute('aria-labelledby', 'lantern-title');
  const close = document.createElement('button');
  close.className = 'close';
  close.type = 'button';
  close.setAttribute('aria-label', 'بستن');
  close.textContent = '×';
  const title = document.createElement('h2');
  title.id = 'lantern-title';
  say(title, data.title);
  const note = document.createElement('p');
  note.className = 'lantern-note';
  say(note, data.note);
  const box = document.createElement('textarea');
  box.className = 'lantern-wish';
  box.maxLength = MAX_WISH;
  box.rows = 3;
  box.placeholder = data.placeholder ?? '';
  box.setAttribute('aria-label', data.title ?? '');
  const actions = document.createElement('div');
  actions.className = 'finale-actions lantern-actions';
  const go = document.createElement('button');
  go.className = 'enter small';
  go.type = 'button';
  const goLabel = document.createElement('span');
  say(goLabel, data.release);
  go.append(goLabel);
  const later = document.createElement('button');
  later.className = 'lantern-later';
  later.type = 'button';
  later.textContent = data.cancel ?? 'بعداً';
  actions.append(go, later);
  dialog.append(close, title, note, box, actions);
  document.body.append(dialog);
  let onRelease = null;
  const shut = () => { if (dialog.open) dialog.close(); };
  close.addEventListener('click', shut);
  later.addEventListener('click', shut);
  go.addEventListener('click', () => {
    const text = cleanWish(box.value);
    const fn = onRelease;
    onRelease = null;
    box.value = '';
    shut();
    fn?.(text);
  });
  return {
    dialog,
    open(fn) {
      onRelease = fn;
      if (!dialog.open) dialog.showModal();
      box.focus({ preventScroll: true });
    },
    get isOpen() { return dialog.open; },
  };
}
