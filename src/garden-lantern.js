// The wish lantern in the garden (edition.lantern). On the little cobbled square round the fountain
// (LAYOUT.fountainSquare), on the side towards the path, there is a crate of paper lanterns with one already lit
// on it. She writes a wish -- or not -- and the two of them let a lantern go into the night: the camera goes
// down behind them, the lantern climbs away over the garden with Danial's lines under it, and where it goes out
// it is a star. Every lantern she has let go is a gold star from then on: in the sky over the garden (away from
// the castle) and in the heart window at the end of the hall.
//
// The wish is kept in the browser (localStorage) for the stars to come back; nothing is sent anywhere. Nothing here adds a light: the lantern
// glows with unlit materials and additive sprites (src/wish-lantern.js), so no shader has to be built again.
import * as THREE from 'three';
import {
  LANTERN, MAX_STARS, buildLantern, buildLanternStand, createWishSheet, createWishStars, lanternPath, lanternPhase,
  loadWishes, saveWish, wishStarDirection, wishWindowSpot,
} from './wish-lantern.js';

/** The crate on the square: beside the basin, on the side the path is (east), so she sees its light from the
 * path and the first thing she reaches is it. */
export function crateSpot(square) {
  return { x: square.x + 2.5, z: square.z + 1.0, turn: -1.2, r: 0.4, h: 0.75 };
}
const REACH = 1.9; // how near she has to be for «فانوس آرزو هوا کنیم»
const SKY_RADIUS = 140;
const SKY_LIFT = 0.18; // radians: a little higher than wishStarDirection's band, clear of the garden's trees

/**
 * Where garden star `i` is in the world: round the square, in the band of wishStarDirection lifted a little and
 * turned to face out over the garden (+z), away from the castle.
 */
export function gardenStarPosition(i, centre = { x: -14, z: 8 }, out = new THREE.Vector3()) {
  const d = wishStarDirection(i);
  const elev = Math.asin(d.y) + SKY_LIFT;
  const az = Math.atan2(-d.x, -d.z);
  const c = Math.cos(elev) * SKY_RADIUS;
  return out.set(centre.x + Math.sin(az) * c, Math.sin(elev) * SKY_RADIUS, centre.z + Math.cos(az) * c);
}

/** Where window star `i` is: the spiral bent into the painted heart at the end of the hall (src/world.js). */
export function windowStarPosition(i, hallLength) {
  const p = wishWindowSpot(i);
  // the heart is centred, about 3.3 m wide, its lobes up to y ~ 8.4, the dip between them at ~ 7, the tip at ~ 3:
  // narrower towards the tip, the sides lifted into the lobes
  return {
    x: p.x * 1.6 * (0.55 + 0.45 * (p.y + 1) * 0.5),
    y: 5.35 + p.y * 1.4 + Math.abs(p.x) * 1.4,
    z: -hallLength + 0.32,
  };
}

/**
 * How far the lantern has to drift (as a multiple of lanternPath's own drift) to go out at elevation `elev` as
 * seen from `back` metres behind where it started: so it becomes its star right where the star is.
 */
export function driftFor(elev, back = 4) {
  const end = LANTERN.rise;
  const y = 0.9 * end + 0.33 * end * end;
  const forward = 0.9 * end + 0.35 * end * end;
  return Math.max(0.6, (y / Math.tan(Math.max(0.12, elev)) - back) / forward);
}

const smooth = (k) => {
  const x = Math.min(1, Math.max(0, k));
  return x * x * (3 - 2 * x);
};
const easeInOut = (k) => {
  const x = Math.min(1, Math.max(0, k));
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
};

/**
 * Everything of the lantern in the castle's grounds. hooks: { toast(text, ms), say(el, text), onFilm(on),
 * releaseLook(), canShow() (nothing else has her: no dialog, film, memory or ride) }.
 * Call update(dt, t) every frame after the follow camera has been placed: while a lantern flies, its camera has
 * the last word.
 */
export function createGardenLantern({ scene, camera, controls, hero, audio, data, plaza, hallLength, hooks }) {
  const store = (() => { try { return window.localStorage; } catch { return null; } })();
  let wishes = loadWishes(store, data.storageKey);

  // the crate on the square
  const at = crateSpot(plaza);
  const stand = buildLanternStand();
  stand.group.position.set(at.x, 0.022, at.z);
  stand.group.rotation.y = at.turn;
  scene.add(stand.group);

  // the lantern that flies (hidden until then; built now, so its shaders are compiled with the rest)
  const flying = buildLantern();
  flying.group.visible = false;
  scene.add(flying.group);

  // the stars: over the garden, and in the heart window at the end of the hall
  const sky = createWishStars({ size: 6.5, at: (i) => gardenStarPosition(i, plaza) });
  const window_ = createWishStars({ size: 0.4, at: (i) => windowStarPosition(i, hallLength) });
  sky.setCount(wishes.length);
  window_.setCount(wishes.length);
  scene.add(sky.points, window_.points);

  // Danial's lines under it: the memories' subtitle (src/style.css, .trip-line), in a layer of its own
  const film = document.createElement('div');
  film.className = 'trip lantern-film';
  const line = document.createElement('p');
  line.className = 'trip-line';
  line.setAttribute('role', 'status');
  line.setAttribute('aria-live', 'polite');
  line.setAttribute('aria-atomic', 'true');
  const who = document.createElement('b');
  who.className = 'trip-who';
  who.textContent = `${data.who ?? 'دانیال'}:`;
  const said = document.createElement('span');
  line.append(who, said);
  film.append(line);
  (document.querySelector('#app') ?? document.body).append(film);
  let lineTimer = 0;
  function showLine(text) {
    hooks.say(said, text);
    line.classList.remove('is-on');
    void line.offsetWidth;
    line.classList.add('is-on');
    lineTimer = 5;
    audio?.chime?.(783.99);
  }

  let sheet = null;
  let flight = null;
  let hinted = false;
  let calm = 0; // seconds she has been free to look round, for the hint

  const tmp = new THREE.Vector3();
  const tmp2 = new THREE.Vector3();
  const look = new THREE.Vector3();

  function near() {
    const her = hero.root.position;
    return Math.hypot(her.x - at.x, her.z - at.z) < REACH;
  }

  function open() {
    if (flight) return false;
    if (!sheet) sheet = createWishSheet(data, hooks.say);
    hooks.releaseLook?.();
    sheet.open((text) => release(text));
    return true;
  }

  /** Let a lantern go, with `text` as its wish (possibly none). */
  function release(text = '') {
    if (flight) return false;
    wishes = saveWish(store, data.storageKey, text);
    const index = Math.min(wishes.length, MAX_STARS) - 1;
    // the newborn star is not lit until the lantern gets there
    sky.setCount(index);
    window_.setCount(index);
    const her = hero.root.position;
    // face the star it is going to be: out over the garden
    const star = gardenStarPosition(index, plaza);
    const fwd = new THREE.Vector3(star.x - her.x, 0, star.z - her.z).normalize();
    controls.faceToward(her.x + fwd.x * 10, her.z + fwd.z * 10);
    // he stands on her right as she faces it; the lantern starts between the two of them, a step in front
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    const start = new THREE.Vector3(her.x, 1.05, her.z).addScaledVector(right, 0.43).addScaledVector(fwd, 0.8);
    const low = new THREE.Vector3(her.x, 0.95, her.z).addScaledVector(right, 0.43).addScaledVector(fwd, -3.6);
    const elev = Math.atan2(star.y - low.y, Math.hypot(star.x - low.x, star.z - low.z));
    flight = {
      t: 0, index, start, fwd, right, low,
      drift: driftFor(elev, 3.6 + 1.4),
      camA: camera.position.clone(),
      lookA: controls.focus.clone(),
      her: new THREE.Vector3(her.x, 0, her.z),
      held: new THREE.Vector3(),
      heldLook: new THREE.Vector3(),
      lines: 0,
      born: false,
    };
    flying.group.position.copy(start);
    flying.set(0, 0);
    flying.group.visible = true;
    hooks.onFilm(true);
    hooks.releaseLook?.();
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

  function fly(dt) {
    flight.t += dt;
    const ft = flight.t;
    const phase = lanternPhase(ft);
    const p = lanternPath(ft);
    const g = flying.group;
    // lanternPath drifts towards -z: here that is `fwd`, as far as it takes to reach its star
    g.position.copy(flight.start)
      .addScaledVector(flight.right, p.x)
      .addScaledVector(flight.fwd, -p.z * flight.drift);
    g.position.y += p.y;
    g.rotation.z = p.sway;
    g.rotation.y = ft * 0.4;
    g.scale.setScalar(p.scale);
    flying.set(p.glow, p.fade);
    // far off it is a point of light: the glow keeps it there
    flying.glow.scale.multiplyScalar(1 + camera.position.distanceTo(g.position) / 22);
    const lines = data.lines ?? [];
    if (flight.lines < 1 && ft > LANTERN.line1 && lines[0]) { flight.lines = 1; showLine(lines[0]); }
    if (flight.lines < 2 && ft > LANTERN.line2 && lines[1]) { flight.lines = 2; showLine(lines[1]); }
    // the follow camera, as controls.update has just put it
    tmp2.copy(camera.position);
    look.copy(g.position);
    look.y += 0.25;
    if (phase === 'light') {
      const e = easeInOut(ft / LANTERN.light);
      orbitBetween(camera.position, flight.camA, flight.low, flight.her, e);
      camera.lookAt(tmp.lerpVectors(flight.lookA, look, e));
    } else if (phase === 'rise' || phase === 'star') {
      const k = smooth((ft - LANTERN.light) / LANTERN.rise);
      camera.position.copy(flight.low).addScaledVector(flight.fwd, -1.4 * k);
      camera.position.y += 0.5 * k;
      camera.lookAt(look);
      flight.held.copy(camera.position);
      flight.heldLook.copy(look);
      if (phase === 'star' && !flight.born) {
        // where it goes out, its star is born
        flight.born = true;
        sky.setCount(flight.index + 1);
        window_.setCount(flight.index + 1);
        audio?.chime?.(1318.51);
      }
      if (flight.born) sky.flash(flight.index, 1 - smooth((ft - LANTERN.light - LANTERN.rise) / (LANTERN.star + LANTERN.back)));
    } else if (phase === 'back') {
      const e = easeInOut((ft - LANTERN.light - LANTERN.rise - LANTERN.star) / LANTERN.back);
      camera.position.lerpVectors(flight.held, tmp2, e);
      camera.lookAt(tmp.lerpVectors(flight.heldLook, controls.focus, e));
      sky.flash(flight.index, 0.4 * (1 - e));
    }
    if (phase === 'done') {
      flying.group.visible = false;
      sky.flash(flight.index, 0);
      flight = null;
      hooks.onFilm(false);
      if (data.done) hooks.toast(data.done, 5600);
    }
  }

  return {
    /** She is beside the crate and may let one go: the prompt's label, or null. */
    prompt() {
      if (flight || !near()) return null;
      return data.label;
    },
    open,
    release,
    get flying() { return !!flight; },
    get wishes() { return wishes.length; },
    /** Every frame, after the follow camera. */
    update(dt, t) {
      sky.update(t);
      window_.update(t);
      if (lineTimer > 0) {
        lineTimer -= dt;
        if (lineTimer <= 0) line.classList.remove('is-on');
      }
      if (flight) {
        fly(dt);
        return;
      }
      // the first time, until she has let one go: a word about the crate, once she has been free to walk about
      // the garden for a little while (after the start's own words)
      if (!hinted && !wishes.length && data.hint) {
        const free = hooks.canShow() && hero.root.position.z > 1;
        calm = free ? calm + dt : 0;
        if (calm > 7) {
          hinted = true;
          hooks.toast(data.hint, 5600);
        }
      }
    },
    debug: () => ({ wishes: wishes.length, flying: flight ? +flight.t.toFixed(2) : null, crate: [at.x, at.z], sky: sky.count, window: window_.count, hinted, calm: +calm.toFixed(2), free: hooks.canShow() }),
  };
}
