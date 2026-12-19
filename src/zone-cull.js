import * as THREE from 'three';

const BIG = 12;
const HIDDEN = 0;

export function insideAny(p, boxes, margin = 0) {
  return boxes.some((b) => p.x >= b.min.x - margin && p.x <= b.max.x + margin
    && p.y >= b.min.y - margin && p.y <= b.max.y + margin
    && p.z >= b.min.z - margin && p.z <= b.max.z + margin);
}
export function sphereWithin(sphere, boxes) {
  const { center: c, radius: r } = sphere;
  return boxes.some((b) => c.x - r >= b.min.x && c.x + r <= b.max.x && c.y - r >= b.min.y && c.y + r <= b.max.y
    && c.z - r >= b.min.z && c.z + r <= b.max.z);
}
export function sphereTouches(sphere, boxes, margin = 0) {
  const { center: c, radius: r } = sphere;
  return boxes.some((b) => {
    const dx = Math.max(b.min.x - margin - c.x, 0, c.x - b.max.x - margin);
    const dy = Math.max(b.min.y - margin - c.y, 0, c.y - b.max.y - margin);
    const dz = Math.max(b.min.z - margin - c.z, 0, c.z - b.max.z - margin);
    return dx * dx + dy * dy + dz * dz <= r * r;
  });
}
const doorList = (value) => Array.isArray(value) ? value : value ? [value] : [];
const axisOf = (door) => door.axis === 'x' ? 'x' : 'z';
const coordinateOf = (door) => axisOf(door) === 'x' ? door.x : door.z;
function cornersOf(door) {
  if (door.axis === 'x') return [
    [door.x, door.y0, door.z0], [door.x, door.y0, door.z1],
    [door.x, door.y1, door.z1], [door.x, door.y1, door.z0],
  ];
  return [
    [door.x0, door.y0, door.z], [door.x1, door.y0, door.z],
    [door.x1, door.y1, door.z], [door.x0, door.y1, door.z],
  ];
}
function sphereOnFarSide(sphere, eye, door) {
  const axis = axisOf(door), plane = coordinateOf(door);
  return eye[axis] > plane ? sphere.center[axis] + sphere.radius < plane : sphere.center[axis] - sphere.radius > plane;
}

export function portalPlanes(eye, door, out = [new THREE.Plane(), new THREE.Plane(), new THREE.Plane(), new THREE.Plane()]) {
  const corners = cornersOf(door);
  const mid = new THREE.Vector3(
    corners.reduce((sum, p) => sum + p[0], 0) / 4,
    corners.reduce((sum, p) => sum + p[1], 0) / 4,
    corners.reduce((sum, p) => sum + p[2], 0) / 4
  );
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 0; i < 4; i += 1) {
    a.set(...corners[i]); b.set(...corners[(i + 1) % 4]);
    out[i].setFromCoplanarPoints(eye, a, b);
    if (out[i].distanceToPoint(mid) < 0) out[i].negate();
  }
  return out;
}
export function seenThroughDoor(sphere, eye, door, planes) {
  if (!sphereOnFarSide(sphere, eye, door)) return false;
  for (let i = 0; i < 4; i += 1) if (planes[i].distanceToPoint(sphere.center) < -sphere.radius) return false;
  return true;
}
export function zoneOf(eye, interior, doorOrDoors, band = 0.8) {
  const doors = doorList(doorOrDoors);
  const nearDoor = doors.some((door) => door.axis === 'x'
    ? Math.abs(eye.x - door.x) < band && eye.y > door.y0 - band && eye.y < door.y1 + band && eye.z > door.z0 - band && eye.z < door.z1 + band
    : Math.abs(eye.z - door.z) < band && eye.x > door.x0 - band && eye.x < door.x1 + band && eye.y > door.y0 - band && eye.y < door.y1 + band);
  if (nearDoor) return null;
  if (insideAny(eye, interior, -0.05)) return 'in';
  if (!insideAny(eye, interior, 0.3)) return 'out';
  return null;
}
export function createZoneCull({ camera, roots, interior, doors }) {
  const portals = doorList(doors);
  let zone = null, list = [], hidden = 0, enabled = true;
  const sphere = new THREE.Sphere(), eye = new THREE.Vector3();
  const planes = portals.map(() => [new THREE.Plane(), new THREE.Plane(), new THREE.Plane(), new THREE.Plane()]);
  function worldSphere(o, out) {
    let s = o.isInstancedMesh ? o.boundingSphere : null;
    if (o.isInstancedMesh && !s) { o.computeBoundingSphere(); s = o.boundingSphere; }
    if (!s) {
      const g = o.geometry;
      if (!g?.attributes?.position) return null;
      if (!g.boundingSphere) g.computeBoundingSphere();
      s = g.boundingSphere;
    }
    out.copy(s).applyMatrix4(o.matrixWorld); return out;
  }
  function restore() { list.forEach((e) => { e.object.layers.mask = e.mask; }); list = []; hidden = 0; }
  function rebuild(next) {
    restore(); zone = next;
    if (!zone) return;
    roots.forEach((root) => root.updateMatrixWorld(true));
    roots.forEach((root) => root.traverse((o) => {
      if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || o.frustumCulled === false) return;
      const s = worldSphere(o, sphere);
      if (!s || !Number.isFinite(s.radius) || s.radius > BIG) return;
      const candidate = zone === 'in'
        ? !sphereTouches(s, interior, 0.2)
        : sphereWithin(s, interior) && portals.some((door) => sphereOnFarSide(s, eye, door));
      if (candidate) list.push({ object: o, mask: o.layers.mask });
    }));
  }
  return {
    update(cam = camera) {
      if (!enabled) return;
      cam.getWorldPosition(eye);
      const next = zoneOf(eye, interior, portals);
      if (next !== zone) rebuild(next);
      if (!zone) return;
      portals.forEach((door, i) => portalPlanes(eye, door, planes[i]));
      hidden = 0;
      for (const e of list) {
        const s = worldSphere(e.object, sphere);
        const seen = !s || portals.some((door, i) => seenThroughDoor(s, eye, door, planes[i]));
        e.object.layers.mask = seen ? e.mask : HIDDEN;
        if (!seen) hidden += 1;
      }
    },
    set enabled(v) { enabled = !!v; if (!enabled) { restore(); zone = null; } },
    get enabled() { return enabled; },
    get zone() { return zone; },
    get hidden() { return hidden; },
    get watched() { return list.length; },
  };
}
