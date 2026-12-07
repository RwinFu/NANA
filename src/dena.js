// A black IKCO Dena, parked in the middle of the long road (the plain, src/memory-worlds.js), made in code like
// everything else in the places.
//
// The body is lofted: a cross-section is worked out every 2.5 cm from the tail to the nose -- the sill, the sides
// swelling out to their widest a little under the shoulder, the shoulder line, and over it either the bonnet and
// boot lid's gentle crown or the glasshouse leaning in to the roof -- and the sections are stitched into one smooth
// skin. The wheel arches are cut into the sections' foot, the ends rounded off. The windows, the door shut lines
// and the trim are patches of that same skin lifted a few millimetres off it, so they follow every curve.
// The paint, the glass and the chrome reflect a small sky (a cube of gradients), which is what makes black paint
// read as black paint rather than as a hole.
//
// Its own +z is its nose; about 4.6 m long, 1.72 m wide (without the mirrors) and 1.45 m high, standing on y 0.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const DENA = Object.freeze({ length: 4.66, width: 1.72, height: 1.45, wheelbase: 2.67, wheel: 0.31 });

const FRONT_AXLE = 1.36;
const REAR_AXLE = FRONT_AXLE - DENA.wheelbase;
const NOSE = 2.3;
const TAIL = -2.29;
const ARCH = { r: 0.39, cy: 0.31 };
// the glasshouse along the car: windscreen foot, roof front and back, back window foot
const SCREEN_FOOT = 1.02;
const ROOF_FRONT = 0.22;
const ROOF_BACK = -0.86;
const REAR_FOOT = -1.62;
const ROOF = 1.405;

// ---------- the shape, as pure functions of z (tests/dena.test.js) ---------------------------------------------

/** A smooth curve through (z, value) rows: cubic between them, never overshooting. */
function table(rows) {
  const n = rows.length;
  const slope = (k) => {
    const a = rows[Math.max(0, k - 1)];
    const b = rows[Math.min(n - 1, k + 1)];
    return (b[1] - a[1]) / (b[0] - a[0]);
  };
  return (z) => {
    if (z <= rows[0][0]) return rows[0][1];
    if (z >= rows[n - 1][0]) return rows[n - 1][1];
    let i = 0;
    while (z > rows[i + 1][0]) i += 1;
    const [z0, v0] = rows[i];
    const [z1, v1] = rows[i + 1];
    const h = z1 - z0;
    const d = v1 - v0;
    let m0 = slope(i) * h;
    let m1 = slope(i + 1) * h;
    if (d === 0) { m0 = 0; m1 = 0; } else {
      if (m0 / d < 0) m0 = 0;
      if (m1 / d < 0) m1 = 0;
      const lim = 3 * Math.abs(d);
      m0 = Math.max(-lim, Math.min(lim, m0));
      m1 = Math.max(-lim, Math.min(lim, m1));
    }
    const t = (z - z0) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * v0 + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * v1 + (t3 - t2) * m1;
  };
}

/** Half the body's width at z, at its widest (a little under the shoulder). */
export const halfWidth = table([[TAIL, 0.775], [-2.15, 0.83], [-1.9, 0.855], [-1.5, 0.86], [1.35, 0.86], [1.85, 0.85], [2.12, 0.815], [NOSE, 0.745]]);
/** The shoulder: the waist line along the doors, the bonnet at the front, the boot lid at the back. */
export const belt = table([[TAIL, 0.93], [-2.2, 0.978], [-2.06, 0.996], [-1.75, 1.0], [-1.6, 0.995], [SCREEN_FOOT, 0.935], [1.5, 0.908], [1.9, 0.866], [2.15, 0.822], [NOSE, 0.785]]);
const floorLine = table([[TAIL, 0.33], [-2.18, 0.285], [-2.0, 0.265], [2.0, 0.265], [2.18, 0.275], [NOSE, 0.3]]);

/** The body's foot: the sill, and over each wheel the arch. */
export function bottom(z) {
  let y = floorLine(z);
  for (const a of [FRONT_AXLE, REAR_AXLE]) {
    const d = z - a;
    if (Math.abs(d) < ARCH.r) y = Math.max(y, ARCH.cy + Math.sqrt(ARCH.r * ARCH.r - d * d));
  }
  return y;
}

const roofAt = (z) => ROOF + 0.025 * (1 - Math.min(1, ((z + 0.32) / 0.62) ** 2));
/** The top of the glasshouse at z (the shoulder where there is none). */
export function cabinTop(z) {
  const b = belt(z);
  if (z >= SCREEN_FOOT || z <= REAR_FOOT) return b;
  if (z > ROOF_FRONT) {
    const s = (z - ROOF_FRONT) / (SCREEN_FOOT - ROOF_FRONT);
    return b + (roofAt(ROOF_FRONT) - b) * (1 - s ** 1.55);
  }
  if (z < ROOF_BACK) {
    const t = (ROOF_BACK - z) / (ROOF_BACK - REAR_FOOT);
    return b + (roofAt(ROOF_BACK) - b) * (1 - t ** 1.8);
  }
  return roofAt(z);
}

const lerp = (a, b, k) => a + (b - a) * k;
const smooth01 = (x) => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};

/**
 * The cross-section's eleven control points at z, for the right half: from the middle of the underside (0), out
 * along the sill, up the side to the shoulder (6), and on over the bonnet -- or up the side window (7 to 8) to the
 * roof's edge (9) -- to the middle of the top (10).
 */
export function section(z) {
  const yb = bottom(z);
  const yt = belt(z);
  const W = halfWidth(z);
  const hg = cabinTop(z);
  const h = yt - yb;
  const c = smooth01((hg - yt) / 0.1);
  const glassFoot = W * 0.865;
  const roofEdge = W * 0.7;
  return [
    [0, yb],
    [W * 0.93, yb],
    [W * 0.985, yb + 0.2 * h],
    [W, yb + 0.58 * h],
    [W * 0.995, yb + 0.86 * h],
    [W * 0.972, yt - 0.01],
    [W * 0.925, yt + 0.006],
    [lerp(W * 0.75, glassFoot, c), lerp(yt + 0.018, yt + 0.022, c)],
    [lerp(W * 0.52, roofEdge + 0.045, c), lerp(yt + 0.026, hg - 0.055, c)],
    [lerp(W * 0.27, roofEdge, c), lerp(yt + 0.03, hg - 0.008, c)],
    [0, lerp(yt + 0.032, hg + 0.012, c)],
  ];
}

// a centripetal Catmull-Rom between p1 and p2, so the short segments at the shoulder do not loop
function centripetal(p0, p1, p2, p3, t) {
  const d = (a, b) => Math.max(1e-5, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));
  const t1 = d(p0, p1);
  const t2 = t1 + d(p1, p2);
  const t3 = t2 + d(p2, p3);
  const u = t1 + (t2 - t1) * t;
  const L = (a, b, ta, tb) => {
    const k = (u - ta) / (tb - ta);
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  };
  const A1 = L(p0, p1, 0, t1);
  const A2 = L(p1, p2, t1, t2);
  const A3 = L(p2, p3, t2, t3);
  const B1 = L(A1, A2, 0, t2);
  const B2 = L(A2, A3, t1, t3);
  return L(B1, B2, t1, t2);
}

/** The point at `s` (0..10, the control points' index) round the right half of the section P. */
function onSection(P, s) {
  const i = Math.max(0, Math.min(9, Math.floor(s)));
  const t = s - i;
  // ghosts mirrored across the middle, so the curve crosses it level
  const p0 = i === 0 ? [-P[1][0], P[1][1]] : P[i - 1];
  const p3 = i + 2 > 10 ? [-P[9][0], P[9][1]] : P[i + 2];
  return centripetal(p0, P[i], P[i + 1], p3, t);
}

/** A point of the skin, (x, y, z), on the right side at (z, s). */
export function skin(z, s) {
  const [x, y] = onSection(section(z), s);
  return new THREE.Vector3(x, y, z);
}

function skinNormal(z, s) {
  const ds = 0.01;
  const dz = 0.004;
  const ts = skin(z, Math.min(10, s + ds)).sub(skin(z, Math.max(0, s - ds)));
  const tz = skin(z + dz, s).sub(skin(z - dz, s));
  return ts.cross(tz).normalize();
}

// where round each section the skin is sampled: finer at the shoulder, the side window and the roof
const SUBDIV = [2, 3, 3, 3, 3, 3, 2, 5, 3, 4];
const RING_S = (() => {
  const s = [];
  SUBDIV.forEach((n, i) => {
    for (let k = 0; k < n; k += 1) s.push(i + k / n);
  });
  s.push(10);
  return s;
})();

// ---------- building the skin ----------------------------------------------------------------------------------

function ring(z, scale = 1) {
  const P = section(z);
  const right = RING_S.map((s) => onSection(P, s));
  const yc = (P[0][1] + P[6][1]) / 2;
  const pts = [...right, ...right.slice(1, -1).reverse().map(([x, y]) => [-x, y])];
  return pts.map(([x, y]) => [x * scale, yc + (y - yc) * scale]);
}

function loftBody() {
  const zs = [];
  const step = 0.025;
  for (let z = TAIL; z < NOSE - 1e-6; z += step) zs.push(z);
  zs.push(NOSE);
  // the ends, rounded off: two more rings, a little smaller each, beyond each end
  const rings = [
    { z: TAIL - 0.026, k: 0.935, at: TAIL },
    { z: TAIL - 0.014, k: 0.982, at: TAIL },
    ...zs.map((z) => ({ z, k: 1, at: z })),
    { z: NOSE + 0.014, k: 0.982, at: NOSE },
    { z: NOSE + 0.026, k: 0.935, at: NOSE },
  ];
  const n = ring(0).length;
  const pos = [];
  rings.forEach((r) => ring(r.at, r.k).forEach(([x, y]) => pos.push(x, y, r.z)));
  const idx = [];
  for (let i = 0; i < rings.length - 1; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const a = i * n + j;
      const b = i * n + ((j + 1) % n);
      const c = (i + 1) * n + j;
      const d = (i + 1) * n + ((j + 1) % n);
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // the two end faces, flat, on vertices of their own
  const cap = (r, front) => {
    const pts = ring(r.at, r.k);
    const cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    const p = [0, cy, r.z];
    pts.forEach(([x, y]) => p.push(x, y, r.z));
    const ix = [];
    for (let j = 0; j < pts.length; j += 1) {
      const a = 1 + j;
      const b = 1 + ((j + 1) % pts.length);
      if (front) ix.push(0, a, b); else ix.push(0, b, a);
    }
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    cg.setIndex(ix);
    cg.computeVertexNormals();
    return cg;
  };
  return mergeGeometries([g, cap(rings[0], false), cap(rings[rings.length - 1], true)]);
}

/** A patch of the skin over z0..z1 and s0..s1, lifted `lift` metres off it, on both sides of the car. */
function patch(z0, z1, s0, s1, lift, nz = 12, ns = 8) {
  const geos = [1, -1].map((side) => {
    const pos = [];
    for (let i = 0; i <= nz; i += 1) {
      const z = lerp(z0, z1, i / nz);
      for (let j = 0; j <= ns; j += 1) {
        const s = lerp(s0, s1, j / ns);
        const p = skin(z, s).addScaledVector(skinNormal(z, s), lift);
        pos.push(p.x * side, p.y, p.z);
      }
    }
    const idx = [];
    for (let i = 0; i < nz; i += 1) {
      for (let j = 0; j < ns; j += 1) {
        const a = i * (ns + 1) + j;
        const b = a + 1;
        const c = a + ns + 1;
        const d = c + 1;
        if (side > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  });
  return mergeGeometries(geos);
}

// ---------- what it is painted with ----------------------------------------------------------------------------

let skyCube = null;
/** A small sky to reflect: blue overhead, a pale horizon, the warm earth of the plain below. */
function reflections() {
  if (skyCube) return skyCube;
  const face = (kind) => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    if (kind === 'up') ctx.fillStyle = '#4b86d2';
    else if (kind === 'down') ctx.fillStyle = '#2e2a24';
    else {
      const g = ctx.createLinearGradient(0, 0, 0, 64);
      g.addColorStop(0, '#3f7ccc');
      g.addColorStop(0.42, '#a9c8e8');
      g.addColorStop(0.5, '#eef3f6');
      g.addColorStop(0.53, '#8a7a5a');
      g.addColorStop(0.62, '#4a4234');
      g.addColorStop(1, '#2e2a24');
      ctx.fillStyle = g;
    }
    ctx.fillRect(0, 0, 64, 64);
    return c;
  };
  skyCube = new THREE.CubeTexture([face('side'), face('side'), face('up'), face('down'), face('side'), face('side')]);
  skyCube.colorSpace = THREE.SRGBColorSpace;
  skyCube.needsUpdate = true;
  return skyCube;
}

function plateTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 56;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f4f4f0';
  ctx.fillRect(0, 0, 256, 56);
  // the blue strip with the flag on it, at the left
  ctx.fillStyle = '#1d3f9a';
  ctx.fillRect(0, 0, 30, 56);
  ctx.fillStyle = '#239f40';
  ctx.fillRect(6, 8, 18, 5);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(6, 13, 18, 5);
  ctx.fillStyle = '#da0000';
  ctx.fillRect(6, 18, 18, 5);
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, 253, 53);
  ctx.beginPath();
  ctx.moveTo(196, 3);
  ctx.lineTo(196, 53);
  ctx.stroke();
  ctx.fillStyle = '#111111';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = "700 34px 'Vazirmatn Variable', Tahoma, sans-serif";
  // each part on its own, so the right-to-left letter cannot turn the order round: two digits, a letter, three
  ctx.fillText('۱۴', 60, 30);
  ctx.fillText('ن', 104, 28);
  ctx.fillText('۰۲۰', 154, 30);
  ctx.font = "600 12px 'Vazirmatn Variable', Tahoma, sans-serif";
  ctx.fillText('ایران', 226, 13);
  ctx.font = "700 26px 'Vazirmatn Variable', Tahoma, sans-serif";
  ctx.fillText('۱۴', 226, 36);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function badgeTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 64);
  const g = ctx.createLinearGradient(0, 8, 0, 56);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.5, '#9aa1aa');
  g.addColorStop(1, '#e6e9ed');
  ctx.fillStyle = g;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = "800 46px 'Arial Black', Arial, sans-serif";
  if (ctx.letterSpacing !== undefined) ctx.letterSpacing = '10px';
  ctx.fillText('DENA', 128, 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function shadowTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d');
  // an ellipse, fading out before every edge of the square it is drawn in
  ctx.scale(1, 2);
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, 'rgba(0,0,0,0.66)');
  g.addColorStop(0.6, 'rgba(0,0,0,0.42)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// ---------- small parts ----------------------------------------------------------------------------------------

/** A box whose outer end (toward +x) is raised by `raise` and pulled back by `back`: a swept lamp. */
function sweptBox(w, h, d, raise, back) {
  const g = new THREE.BoxGeometry(w, h, d, 4, 1, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const k = p.getX(i) / w + 0.5; // 0 inner end, 1 outer
    p.setY(i, p.getY(i) + raise * k * k);
    p.setZ(i, p.getZ(i) - back * k * k);
  }
  g.computeVertexNormals();
  return g;
}

function mirrorX(g) {
  const m = g.clone();
  m.scale(-1, 1, 1);
  // scaling by -1 turns the triangles inside out: put the winding back
  const idx = m.index;
  if (idx) {
    for (let i = 0; i < idx.count; i += 3) {
      const a = idx.getX(i + 1);
      idx.setX(i + 1, idx.getX(i + 2));
      idx.setX(i + 2, a);
    }
  }
  m.computeVertexNormals();
  return m;
}

function wheel(side, mats) {
  const w = new THREE.Group();
  // the tyre: a rounded section turned round the axle
  const prof = [[0.2, -0.1], [0.27, -0.106], [0.298, -0.097], [0.31, -0.06], [0.31, 0.06], [0.298, 0.097], [0.27, 0.106], [0.2, 0.1]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  const tyre = new THREE.LatheGeometry(prof, 32);
  tyre.rotateZ(Math.PI / 2);
  w.add(new THREE.Mesh(tyre, mats.tyre));
  const face = new THREE.Group();
  face.position.x = side * 0.07;
  w.add(face);
  const disc = new THREE.CylinderGeometry(0.19, 0.19, 0.02, 24);
  disc.rotateZ(Math.PI / 2);
  const back = new THREE.Mesh(disc, mats.dark);
  back.position.x = -side * 0.03;
  face.add(back);
  const brake = new THREE.CylinderGeometry(0.15, 0.15, 0.025, 24);
  brake.rotateZ(Math.PI / 2);
  const brakeMesh = new THREE.Mesh(brake, mats.brake);
  brakeMesh.position.x = -side * 0.01;
  face.add(brakeMesh);
  // five double spokes
  const spoke = new THREE.BoxGeometry(0.024, 0.15, 0.03);
  spoke.translate(0, 0.118, 0);
  for (let k = 0; k < 5; k += 1) {
    [-0.14, 0.14].forEach((o) => {
      const m = new THREE.Mesh(spoke, mats.rim);
      m.rotation.x = (k / 5) * Math.PI * 2 + o;
      m.position.x = side * 0.012;
      face.add(m);
    });
  }
  const lip = new THREE.TorusGeometry(0.196, 0.013, 8, 36);
  lip.rotateY(Math.PI / 2);
  const lipMesh = new THREE.Mesh(lip, mats.rim);
  lipMesh.position.x = side * 0.018;
  face.add(lipMesh);
  const hub = new THREE.CylinderGeometry(0.055, 0.06, 0.04, 20);
  hub.rotateZ(Math.PI / 2);
  const hubMesh = new THREE.Mesh(hub, mats.rim);
  hubMesh.position.x = side * 0.018;
  face.add(hubMesh);
  const cap = new THREE.CylinderGeometry(0.03, 0.03, 0.012, 16);
  cap.rotateZ(Math.PI / 2);
  const capMesh = new THREE.Mesh(cap, mats.dark);
  capMesh.position.x = side * 0.04;
  face.add(capMesh);
  return w;
}

/** Every mesh in `group` that shares a material, merged into one: a dozen draws for the whole car. */
function mergeByMaterial(group) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const buckets = new Map();
  group.traverse((o) => {
    if (!o.isMesh || o.userData.keep) return;
    const g = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    const flat = g.index ? g.toNonIndexed() : g;
    if (!o.material.map) flat.deleteAttribute('uv');
    if (!flat.attributes.normal) flat.computeVertexNormals();
    const list = buckets.get(o.material) ?? [];
    list.push(flat);
    buckets.set(o.material, list);
  });
  const keep = group.children.filter((o) => o.userData.keep);
  group.clear();
  buckets.forEach((list, mat) => {
    const names = (g) => Object.keys(g.attributes).sort().join();
    const want = names(list[0]);
    const same = list.filter((g) => names(g) === want);
    group.add(new THREE.Mesh(mergeGeometries(same), mat));
  });
  keep.forEach((o) => group.add(o));
}

// ---------- the car ----------------------------------------------------------------------------------------------

/** The car: a group standing on y 0, its nose at +z. */
export function buildDena({ paint = '#07080a' } = {}) {
  const env = reflections();
  const car = new THREE.Group();
  car.name = 'dena';
  // physically based, so the reflections are faint looking straight at the paint and strong along it, as on a
  // real car: black paint under a clear coat, dark glass, chrome that is a mirror
  const std = (o) => new THREE.MeshStandardMaterial({ envMap: env, ...o });
  const mats = {
    paint: new THREE.MeshPhysicalMaterial({ color: paint, metalness: 0, roughness: 0.5, clearcoat: 1, clearcoatRoughness: 0.06, envMap: env }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#06090d', metalness: 0, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, envMap: env }),
    chrome: std({ color: '#ffffff', metalness: 1, roughness: 0.12 }),
    rim: std({ color: '#cfd4da', metalness: 0.9, roughness: 0.3 }),
    lens: std({ color: '#dfe7ef', metalness: 0.95, roughness: 0.08, emissive: '#2a313a' }),
    red: std({ color: '#9b1019', metalness: 0.2, roughness: 0.18, emissive: '#2c0306' }),
    amber: std({ color: '#d97f18', metalness: 0.2, roughness: 0.2, emissive: '#331c00' }),
    trim: new THREE.MeshLambertMaterial({ color: '#0d0d0f' }),
    shut: new THREE.MeshBasicMaterial({ color: '#000000' }),
    dark: new THREE.MeshLambertMaterial({ color: '#08080a', side: THREE.DoubleSide }),
    brake: new THREE.MeshLambertMaterial({ color: '#5d5f63' }),
    tyre: new THREE.MeshLambertMaterial({ color: '#161616' }),
    plate: new THREE.MeshLambertMaterial({ map: plateTexture() }),
    badge: std({ map: badgeTexture(), alphaTest: 0.4, metalness: 0.8, roughness: 0.2 }),
  };
  const add = (geo, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    car.add(m);
    return m;
  };

  // the skin
  add(loftBody(), mats.paint);
  // the glass: the windscreen and the back window over the top, two windows a side either side of the B pillar
  add(patch(ROOF_FRONT + 0.04, SCREEN_FOOT - 0.02, 8.55, 10, 0.004, 18, 10), mats.glass);
  add(patch(REAR_FOOT + 0.035, ROOF_BACK - 0.04, 8.55, 10, 0.004, 16, 10), mats.glass);
  add(patch(-0.04, 0.93, 7.08, 7.93, 0.004, 18, 6), mats.glass);
  add(patch(-1.24, -0.15, 7.08, 7.93, 0.004, 18, 6), mats.glass);
  // the shut lines: the doors' edges down the sides, round the bonnet and the boot lid
  const line = 0.0045;
  [0.91, -0.095, -1.18].forEach((z) => add(patch(z - line, z + line, 1.15, 6.9, 0.0025, 1, 16), mats.shut));
  add(patch(1.06 - line, 1.06 + line, 6.3, 10, 0.0025, 1, 10), mats.shut);
  add(patch(1.06, NOSE - 0.06, 6.62, 6.68, 0.0025, 24, 1), mats.shut);
  add(patch(-1.69 - line, -1.69 + line, 6.3, 10, 0.0025, 1, 10), mats.shut);
  add(patch(TAIL + 0.07, -1.69, 6.62, 6.68, 0.0025, 12, 1), mats.shut);
  // a matt black sill between the arches, and black wells over the wheels
  add(patch(REAR_AXLE + ARCH.r + 0.02, FRONT_AXLE - ARCH.r - 0.02, 1.0, 1.55, 0.003, 20, 3), mats.trim);
  [FRONT_AXLE, REAR_AXLE].forEach((z) => {
    const well = new THREE.CylinderGeometry(ARCH.r - 0.01, ARCH.r - 0.01, 1.3, 20, 1, true, 0, Math.PI);
    well.rotateZ(Math.PI / 2);
    add(well, mats.dark, 0, ARCH.cy, z);
  });

  // the nose: the swept headlights, the chrome grille with the lion between them, the bumper below
  const front = NOSE + 0.026;
  [1, -1].forEach((side) => {
    const g = sweptBox(0.42, 0.11, 0.07, 0.04, 0.08);
    const lamp = add(side > 0 ? g : mirrorX(g), mats.lens, side * 0.49, 0.675, front - 0.014);
    lamp.rotation.y = side * 0.16;
    const housing = sweptBox(0.44, 0.14, 0.064, 0.04, 0.08);
    add(side > 0 ? housing : mirrorX(housing), mats.trim, side * 0.49, 0.675, front - 0.018).rotation.y = side * 0.16;
    const brow = sweptBox(0.42, 0.016, 0.074, 0.04, 0.08);
    add(side > 0 ? brow : mirrorX(brow), mats.chrome, side * 0.49, 0.741, front - 0.014).rotation.y = side * 0.16;
    // the two lamps behind the lens
    [0.36, 0.52].forEach((x, k) => {
      const r = 0.036 - k * 0.004;
      const bezel = new THREE.CylinderGeometry(r + 0.008, r + 0.008, 0.016, 20);
      bezel.rotateX(Math.PI / 2);
      add(bezel, mats.trim, side * x, 0.672 + k * 0.016, front + 0.022 - k * 0.016);
      const pr = new THREE.SphereGeometry(r, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2);
      pr.rotateX(Math.PI / 2);
      add(pr, mats.lens, side * x, 0.672 + k * 0.016, front + 0.026 - k * 0.016);
    });
    const ind = sweptBox(0.06, 0.04, 0.06, 0.012, 0.05);
    add(side > 0 ? ind : mirrorX(ind), mats.amber, side * 0.68, 0.71, front - 0.07).rotation.y = side * 0.5;
    // fog lamps in the bumper, ringed in chrome
    const fog = new THREE.CylinderGeometry(0.042, 0.042, 0.03, 20);
    fog.rotateX(Math.PI / 2);
    add(fog, mats.lens, side * 0.5, 0.405, front - 0.004);
    const ring = new THREE.TorusGeometry(0.048, 0.008, 6, 20);
    add(ring, mats.chrome, side * 0.5, 0.405, front + 0.012);
  });
  add(new THREE.BoxGeometry(0.5, 0.11, 0.03), mats.trim, 0, 0.68, front);
  for (let i = 0; i < 3; i += 1) add(new THREE.BoxGeometry(0.48, 0.012, 0.022), mats.chrome, 0, 0.65 + i * 0.03, front + 0.012);
  [[0.52, 0.014, 0, 0.738], [0.46, 0.014, 0, 0.624]].forEach(([w, h, x, y]) => add(new THREE.BoxGeometry(w, h, 0.03), mats.chrome, x, y, front + 0.008));
  [1, -1].forEach((side) => add(new THREE.BoxGeometry(0.014, 0.12, 0.03), mats.chrome, side * 0.255, 0.681, front + 0.008));
  const lion = new THREE.CylinderGeometry(0.042, 0.042, 0.016, 24);
  lion.rotateX(Math.PI / 2);
  add(lion, mats.chrome, 0, 0.683, front + 0.026);
  const lionFace = new THREE.CylinderGeometry(0.03, 0.03, 0.006, 20);
  lionFace.rotateX(Math.PI / 2);
  add(lionFace, mats.trim, 0, 0.683, front + 0.034);
  add(new THREE.BoxGeometry(0.018, 0.05, 0.008), mats.chrome, 0, 0.683, front + 0.038);
  // the lower intake, a chrome lip over it, the plate between it and the grille
  add(new THREE.BoxGeometry(0.78, 0.1, 0.03), mats.trim, 0, 0.405, front - 0.004);
  add(new THREE.BoxGeometry(0.8, 0.012, 0.03), mats.chrome, 0, 0.462, front + 0.002);
  add(new THREE.PlaneGeometry(0.52, 0.114), mats.plate, 0, 0.53, front + 0.006);

  // the tail: the wide red lamps, a chrome strip over the plate, the badge, reflectors, the tailpipe
  const rear = TAIL - 0.026;
  [1, -1].forEach((side) => {
    const g = sweptBox(0.4, 0.12, 0.07, 0.02, -0.07);
    const lamp = add(side > 0 ? g : mirrorX(g), mats.red, side * 0.49, 0.8, rear + 0.012);
    lamp.rotation.y = -side * 0.1;
    add(new THREE.BoxGeometry(0.09, 0.04, 0.074), mats.lens, side * 0.38, 0.78, rear + 0.008);
    add(new THREE.BoxGeometry(0.09, 0.035, 0.074), mats.amber, side * 0.38, 0.83, rear + 0.008);
    add(new THREE.BoxGeometry(0.12, 0.03, 0.03), mats.red, side * 0.56, 0.44, rear + 0.004);
  });
  add(new THREE.BoxGeometry(0.56, 0.026, 0.03), mats.chrome, 0, 0.735, rear - 0.004);
  const badge = add(new THREE.PlaneGeometry(0.2, 0.05), mats.badge, -0.38, 0.7, rear - 0.006);
  badge.rotation.y = Math.PI;
  const plateBack = add(new THREE.PlaneGeometry(0.52, 0.114), mats.plate, 0, 0.61, rear - 0.006);
  plateBack.rotation.y = Math.PI;
  add(new THREE.BoxGeometry(1.2, 0.04, 0.03), mats.trim, 0, 0.47, rear - 0.002);
  const pipe = new THREE.CylinderGeometry(0.033, 0.033, 0.14, 16, 1, true);
  pipe.rotateX(Math.PI / 2);
  add(pipe, mats.chrome, 0.42, 0.29, TAIL + 0.02);

  // mirrors on the doors, door handles, the aerial, the wipers
  [1, -1].forEach((side) => {
    const at = skin(0.8, 6.5);
    const arm = add(new THREE.BoxGeometry(0.1, 0.035, 0.06), mats.trim, side * (at.x + 0.03), at.y + 0.04, 0.78);
    arm.rotation.y = side * 0.1;
    const shell = new THREE.SphereGeometry(1, 14, 10);
    shell.scale(0.05, 0.065, 0.11);
    add(shell, mats.paint, side * (at.x + 0.11), at.y + 0.075, 0.76);
    const face = new THREE.PlaneGeometry(0.075, 0.1);
    face.rotateY(Math.PI);
    add(face, mats.glass, side * (at.x + 0.11), at.y + 0.075, 0.705);
    [0.3, -0.82].forEach((z) => {
      const p = skin(z, 5.0);
      const n = skinNormal(z, 5.0);
      add(new THREE.BoxGeometry(0.025, 0.028, 0.16), mats.chrome, side * (p.x + n.x * 0.01), p.y, z);
    });
  });
  const aerial = new THREE.ConeGeometry(0.025, 0.07, 4);
  aerial.scale(0.6, 1, 2.4);
  add(aerial, mats.trim, 0, cabinTop(-0.72) + 0.045, -0.72);
  [-0.26, 0.24].forEach((x) => {
    const wiper = add(new THREE.BoxGeometry(0.52, 0.012, 0.02), mats.trim, x, belt(0.99) + 0.045, 0.985);
    wiper.rotation.y = 0.12;
    wiper.rotation.x = -0.55;
  });

  // the wheels
  [[FRONT_AXLE, 1], [FRONT_AXLE, -1], [REAR_AXLE, 1], [REAR_AXLE, -1]].forEach(([z, side]) => {
    const w = wheel(side, mats);
    w.position.set(side * 0.745, DENA.wheel, z);
    car.add(w);
  });

  mergeByMaterial(car);

  // a soft shadow under it, so it stands on the road rather than floating over it
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 5.7),
    new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, color: '#000000' }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  shadow.renderOrder = -1;
  shadow.name = 'dena-shadow';
  car.add(shadow);
  return car;
}
