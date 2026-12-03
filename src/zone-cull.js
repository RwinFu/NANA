// Not drawing what cannot be seen: the castle's inside from out in the garden, and the town, the flower shop and
// the castle's own outer walls from inside the hall.
//
// The house is closed. The hall and the photo room are shut in by their walls and vault, and the only way to see
// from inside to outside -- or the other way -- is through the front doorway. three.js does not know that: it
// draws everything that is in front of the camera, so from the middle of the hall it was drawing the flower shop,
// the town's lanterns and every block of the castle's outer walls behind the hall's own (three hundred draw calls
// of things that are never on screen), and from the garden the whole hall behind the castle's front.
//
// So, per frame, an object on the other side of the doorway from the camera is drawn only if it can be seen
// through the doorway: its bounding sphere has to pass the four planes from the camera through the doorway's
// edges. The test is conservative (a sphere is bigger than what it holds), so nothing that could be seen is
// ever left out -- the picture is the same, only with less work behind it.
//
// What is never touched: anything big (walls, floors, the vault, the sky, the ground: they wrap the rooms), anything
// that straddles the doorway or a wall, anything three.js itself does not cull (frustumCulled = false), and
// anything that is not part of the world as it was built (the couple, the cats, the birds, the decor: they move
// between inside and out). Hiding is done on the object's layers, not its `visible`, so it never fights the
// game's own showing and hiding.
import * as THREE from 'three';

const BIG = 12; // a bounding sphere this big is a wall, a floor or a sky: never culled
const HIDDEN = 0; // a layers mask no camera sees

/** Is `p` inside any of `boxes` (THREE.Box3), grown by `margin` (negative shrinks)? */
export function insideAny(p, boxes, margin = 0) {
  return boxes.some((b) => p.x >= b.min.x - margin && p.x <= b.max.x + margin
    && p.y >= b.min.y - margin && p.y <= b.max.y + margin
    && p.z >= b.min.z - margin && p.z <= b.max.z + margin);
}

/** Does the sphere lie wholly inside one of the boxes? */
export function sphereWithin(sphere, boxes) {
  const { center: c, radius: r } = sphere;
  return boxes.some((b) => c.x - r >= b.min.x && c.x + r <= b.max.x && c.y - r >= b.min.y && c.y + r <= b.max.y
    && c.z - r >= b.min.z && c.z + r <= b.max.z);
}

/** Does the sphere touch any of the boxes (grown by `margin`)? */
export function sphereTouches(sphere, boxes, margin = 0) {
  const { center: c, radius: r } = sphere;
  return boxes.some((b) => {
    const dx = Math.max(b.min.x - margin - c.x, 0, c.x - b.max.x - margin);
    const dy = Math.max(b.min.y - margin - c.y, 0, c.y - b.max.y - margin);
    const dz = Math.max(b.min.z - margin - c.z, 0, c.z - b.max.z - margin);
    return dx * dx + dy * dy + dz * dz <= r * r;
  });
}

/**
 * The four side planes of the view through a doorway (a rectangle in the plane z = door.z, x0..x1, y0..y1) from
 * `eye`, each with its normal pointing into the view. `out` is reused when given.
 */
export function portalPlanes(eye, door, out = [new THREE.Plane(), new THREE.Plane(), new THREE.Plane(), new THREE.Plane()]) {
  const { x0, x1, y0, y1, z } = door;
  const corners = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const mid = new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, z);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  for (let i = 0; i < 4; i += 1) {
    const [ax, ay] = corners[i];
    const [bx, by] = corners[(i + 1) % 4];
    a.set(ax, ay, z);
    b.set(bx, by, z);
    out[i].setFromCoplanarPoints(eye, a, b);
    if (out[i].distanceToPoint(mid) < 0) out[i].negate();
  }
  return out;
}

/**
 * Can any of the sphere be seen from `eye` through the doorway? It must be on the far side of the doorway's plane
 * from the eye, and inside all four side planes (within its radius).
 */
export function seenThroughDoor(sphere, eye, door, planes) {
  const { center: c, radius: r } = sphere;
  if (eye.z > door.z ? c.z - r > door.z : c.z + r < door.z) return false;
  for (let i = 0; i < 4; i += 1) if (planes[i].distanceToPoint(c) < -r) return false;
  return true;
}

/**
 * Where the camera is: 'in' (inside the closed rooms), 'out' (outside them, away from the doorway) or null (in or
 * near the doorway itself, where nothing is culled).
 */
export function zoneOf(eye, interior, door, band = 0.8) {
  const nearDoor = Math.abs(eye.z - door.z) < band && eye.x > door.x0 - band && eye.x < door.x1 + band;
  if (nearDoor) return null;
  if (insideAny(eye, interior, -0.05)) return 'in';
  if (!insideAny(eye, interior, 0.3)) return 'out';
  return null;
}

/**
 * `roots`: the world's own objects (the scene's children once the world is built). `interior`: Box3s of the closed
 * rooms. `doors`: the openings between inside and out, each { x0, x1, y0, y1, z } in one plane z (the first is
 * the front doorway, round which nothing is culled). Call `update()` each frame before the castle is drawn.
 */
export function createZoneCull({ camera, roots, interior, doors }) {
  const door = doors[0];
  let zone = null;
  let list = []; // [{ object, mask }]: what may be hidden in this zone, and its own layers to give back
  let hidden = 0;
  let enabled = true;
  const sphere = new THREE.Sphere();
  const eye = new THREE.Vector3();
  const planes = doors.map((d) => portalPlanes(new THREE.Vector3(0, 1, 5), d));

  function worldSphere(o, out) {
    let s = o.isInstancedMesh ? o.boundingSphere : null;
    if (o.isInstancedMesh && !s) { o.computeBoundingSphere(); s = o.boundingSphere; }
    if (!s) {
      const g = o.geometry;
      if (!g?.attributes?.position) return null;
      if (!g.boundingSphere) g.computeBoundingSphere();
      s = g.boundingSphere;
    }
    out.copy(s).applyMatrix4(o.matrixWorld);
    return out;
  }

  function restore() {
    list.forEach((e) => { e.object.layers.mask = e.mask; });
    list = [];
    hidden = 0;
  }

  function rebuild(next) {
    restore();
    zone = next;
    if (!zone) return;
    roots.forEach((root) => root.updateMatrixWorld(true));
    roots.forEach((root) => root.traverse((o) => {
      if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || o.frustumCulled === false) return;
      const s = worldSphere(o, sphere);
      if (!s || !Number.isFinite(s.radius) || s.radius > BIG) return;
      // inside: the town, the shop, the outer walls (never touching the rooms). Outside: what is wholly in a room.
      const candidate = zone === 'in' ? !sphereTouches(s, interior, 0.2) : sphereWithin(s, interior) && s.center.z + s.radius < door.z;
      if (candidate) list.push({ object: o, mask: o.layers.mask });
    }));
  }

  return {
    /** Before the castle is drawn from `cam` (the game's camera, or another one looking into it: the portal home). */
    update(cam = camera) {
      if (!enabled) return;
      cam.getWorldPosition(eye);
      const next = zoneOf(eye, interior, door);
      if (next !== zone) rebuild(next);
      if (!zone) return;
      doors.forEach((d, i) => portalPlanes(eye, d, planes[i]));
      hidden = 0;
      for (const e of list) {
        const s = worldSphere(e.object, sphere);
        const seen = !s || doors.some((d, i) => seenThroughDoor(s, eye, d, planes[i]));
        e.object.layers.mask = seen ? e.mask : HIDDEN;
        if (!seen) hidden += 1;
      }
    },
    /** Turn it off (everything drawn as before) or on again: for comparing the two. */
    set enabled(v) {
      enabled = !!v;
      if (!enabled) { restore(); zone = null; }
    },
    get enabled() { return enabled; },
    get zone() { return zone; },
    get hidden() { return hidden; },
    get watched() { return list.length; },
  };
}
