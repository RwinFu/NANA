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

// The real car (IKCO's figures): 4559 mm long, 1720 wide without the mirrors, 1460 high, a 2671 mm wheelbase,
// about 0.9 m of overhang in front and a metre behind; 205/60 R15 tyres. The shape below is read off photographs
// of it (front three-quarter, rear three-quarter, side): a long bonnet that falls a little to a tall blunt face, a
// steep long windscreen, the roof's crown over the B pillar, a long back window onto a short high boot, a waist
// line rising toward the back and a sharp shoulder crease at door-handle height running from the headlamps to
// the tail lamps.
export const DENA = Object.freeze({ length: 4.61, width: 1.72, height: 1.46, wheelbase: 2.671, wheel: 0.31 });

const FRONT_AXLE = 1.38;
const REAR_AXLE = FRONT_AXLE - DENA.wheelbase;
const NOSE = 2.28;
const TAIL = -2.28;
const ARCH = { r: 0.385, cy: 0.31 };
// the glasshouse along the car: windscreen foot, roof front and back, back window foot
const SCREEN_FOOT = 0.95;
const ROOF_FRONT = 0.05;
const ROOF_BACK = -0.95;
const REAR_FOOT = -1.68;
const ROOF = 1.415;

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
export const halfWidth = table([[TAIL, 0.775], [-2.15, 0.83], [-1.95, 0.852], [-1.6, 0.86], [1.5, 0.86], [1.9, 0.85], [2.14, 0.82], [NOSE, 0.755]]);
/** The waist: the window sills along the doors (rising toward the back), the bonnet at the front, the boot lid at the back. */
export const belt = table([[TAIL, 0.965], [-2.17, 1.005], [-1.98, 1.02], [-1.7, 1.015], [-1.2, 1.0], [0, 0.965], [SCREEN_FOOT, 0.94], [1.25, 0.922], [1.6, 0.895], [1.95, 0.862], [2.16, 0.835], [NOSE, 0.805]]);
const floorLine = table([[TAIL, 0.31], [-2.16, 0.27], [-1.95, 0.25], [1.95, 0.25], [2.16, 0.255], [NOSE, 0.27]]);

/** The body's foot: the sill, and over each wheel the arch. */
export function bottom(z) {
  let y = floorLine(z);
  for (const a of [FRONT_AXLE, REAR_AXLE]) {
    const d = z - a;
    if (Math.abs(d) < ARCH.r) y = Math.max(y, ARCH.cy + Math.sqrt(ARCH.r * ARCH.r - d * d));
  }
  return y;
}

const roofAt = (z) => ROOF + 0.03 * (1 - Math.min(1, ((z + 0.38) / 0.62) ** 2));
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
/** The shoulder crease: a hand under the waist, where the side is widest. */
export const crease = (z) => belt(z) - 0.115;

export function section(z) {
  const yb = bottom(z);
  const yt = belt(z);
  const W = halfWidth(z);
  const hg = cabinTop(z);
  const yc = Math.max(yb + 0.08, crease(z));
  const hl = yc - yb;
  const c = smooth01((hg - yt) / 0.1);
  const glassFoot = W * 0.875;
  const roofEdge = W * 0.7;
  return [
    [0, yb],
    [W * 0.94, yb],
    [W * 0.975, yb + Math.min(0.06, hl * 0.2)],
    [W * 0.968, yb + 0.34 * hl], // the doors' lower sculpt, a little hollow
    [W * 0.993, yc - 0.06],
    [W, yc], // the crease
    [W * 0.945, yt], // up the shoulder, leaning in, to the window sill
    [lerp(W * 0.78, glassFoot, c), lerp(yt + 0.016, yt + 0.02, c)],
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

function* loftBody() {
  const zs = [];
  const step = 0.025;
  for (let z = TAIL; z < NOSE - 1e-6; z += step) zs.push(z);
  zs.push(NOSE);
  // the ends, rounded off: two more rings, a little smaller each, beyond each end
  const rings = [
    { z: TAIL - 0.04, k: 0.9, at: TAIL },
    { z: TAIL - 0.032, k: 0.95, at: TAIL },
    { z: TAIL - 0.02, k: 0.978, at: TAIL },
    { z: TAIL - 0.008, k: 0.994, at: TAIL },
    ...zs.map((z) => ({ z, k: 1, at: z })),
    { z: NOSE + 0.008, k: 0.994, at: NOSE },
    { z: NOSE + 0.02, k: 0.978, at: NOSE },
    { z: NOSE + 0.032, k: 0.95, at: NOSE },
    { z: NOSE + 0.04, k: 0.9, at: NOSE },
  ];
  const n = ring(0).length;
  const pos = [];
  for (let i = 0; i < rings.length; i += 1) {
    const r = rings[i];
    ring(r.at, r.k).forEach(([x, y]) => pos.push(x, y, r.z));
    if (i % 48 === 47) yield;
  }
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
  yield;
  g.computeVertexNormals();
  yield;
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
/**
 * One mesh per material, in steps: the pieces put into the car's own frame, then each material's merged on its
 * own step. Kept indexed (a flat piece gets a plain index of its own), so the shared corners of the skin stay
 * shared -- a third of the vertices a non-indexed merge would make, and a third the work.
 */
function* mergeByMaterial(group) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const buckets = new Map();
  const meshes = [];
  group.traverse((o) => { if (o.isMesh && !o.userData.keep) meshes.push(o); });
  const local = new THREE.Matrix4();
  for (let i = 0; i < meshes.length; i += 1) {
    const o = meshes[i];
    const g = o.geometry.clone().applyMatrix4(local.multiplyMatrices(inv, o.matrixWorld));
    if (!o.material.map) g.deleteAttribute('uv');
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.index) {
      const n = g.attributes.position.count;
      const ix = new (n > 65535 ? Uint32Array : Uint16Array)(n);
      for (let k = 0; k < n; k += 1) ix[k] = k;
      g.setIndex(new THREE.BufferAttribute(ix, 1));
    }
    g.clearGroups();
    const list = buckets.get(o.material) ?? [];
    list.push(g);
    buckets.set(o.material, list);
    if (i % 24 === 23) yield;
  }
  const keep = group.children.filter((o) => o.userData.keep);
  group.clear();
  const names = (g) => Object.keys(g.attributes).sort().join();
  for (const [mat, list] of buckets) {
    const want = names(list[0]);
    group.add(new THREE.Mesh(mergeGeometries(list.filter((g) => names(g) === want)), mat));
    yield;
  }
  keep.forEach((o) => group.add(o));
}

// ---------- the face and the tail: flat pieces laid on the end faces -------------------------------------------

/** The IKCO lion's head, in profile, in a unit square: the badge on the grille and the boot. */
const LION = [[-0.05, 0.5], [0.22, 0.6], [0.45, 0.55], [0.58, 0.36], [0.5, 0.14], [0.56, -0.08], [0.48, -0.32], [0.32, -0.5],
  [0.12, -0.44], [0.06, -0.24], [-0.14, -0.22], [-0.36, -0.12], [-0.5, 0.02], [-0.42, 0.14], [-0.26, 0.18], [-0.2, 0.34]];

/** The edges of a polygon, cut every `step` metres, so a bent piece bends smoothly. */
function dense(pts, step = 0.025) {
  const out = [];
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 0; k < n; k += 1) out.push([a[0] + (b[0] - a[0]) * (k / n), a[1] + (b[1] - a[1]) * (k / n)]);
  });
  return out;
}

/** A ring `w` wide round a polygon: its outline grown by w, with the polygon as the hole. */
function outline(pts, w) {
  const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length;
  const cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  const grow = pts.map(([x, y]) => {
    const d = Math.hypot(x - cx, y - cy) || 1;
    return [x + ((x - cx) / d) * w, y + ((y - cy) / d) * w];
  });
  return { outer: grow, hole: pts };
}

/** A thin band `w` high along a polyline. */
function strip(line, w) {
  return [...line.map(([x, y]) => [x, y + w / 2]), ...line.slice().reverse().map(([x, y]) => [x, y - w / 2])];
}

const bendAt = (x, { bendFrom = Infinity, bendTo = 1, bendBy = 0 } = {}) => {
  const ax = Math.abs(x);
  return ax > bendFrom ? bendBy * ((ax - bendFrom) / (bendTo - bendFrom)) ** 2 : 0;
};

/**
 * A flat piece `depth` thick, from a polygon (or { outer, hole }) in the end face's (x, y), standing `at` metres
 * proud of the face at `z`; on the tail (`rear`) it faces back. Its outer ends can bend back round the corners.
 */
function facePiece(pts, depth, { z, rear = false, at = 0.004, scale = 1, dx = 0, dy = 0, ...bend }) {
  const tf = (p) => p.map(([x, y]) => [x * scale + dx, y * scale + dy]);
  const ring = Array.isArray(pts) ? { outer: pts } : pts;
  const flip = (p) => (rear ? p.map(([x, y]) => [-x, y]) : p);
  const v = (p) => p.map(([x, y]) => new THREE.Vector2(x, y));
  const shape = new THREE.Shape(v(flip(dense(tf(ring.outer)))));
  if (ring.hole) shape.holes.push(new THREE.Path(v(flip(dense(tf(ring.hole))))));
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 2 });
  g.translate(0, 0, at - depth);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i += 1) p.setZ(i, p.getZ(i) - bendAt(p.getX(i), bend));
  if (rear) g.rotateY(Math.PI);
  g.translate(0, 0, z);
  g.computeVertexNormals();
  return g;
}

function meshTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#050506';
  ctx.fillRect(0, 0, 32, 32);
  // a diamond mesh: the bars catch the light along their tops
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#2b2e33';
  ctx.beginPath();
  ctx.moveTo(-16, 16); ctx.lineTo(16, -16); ctx.moveTo(0, 32); ctx.lineTo(32, 0); ctx.moveTo(16, 48); ctx.lineTo(48, 16);
  ctx.moveTo(-16, 16); ctx.lineTo(16, 48); ctx.moveTo(0, 0); ctx.lineTo(32, 32); ctx.moveTo(16, -16); ctx.lineTo(48, 16);
  ctx.stroke();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = '#5a5f66';
  ctx.beginPath();
  ctx.moveTo(-16, 15); ctx.lineTo(16, -17); ctx.moveTo(0, 31); ctx.lineTo(32, -1); ctx.moveTo(16, 47); ctx.lineTo(48, 15);
  ctx.stroke();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(30, 30);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// ---------- the car ----------------------------------------------------------------------------------------------

/** The car: a group standing on y 0, its nose at +z. */
/** The car, built all at once. */
export function buildDena(opts) {
  const steps = denaSteps(opts);
  let r = steps.next();
  while (!r.done) r = steps.next();
  return r.value;
}

/**
 * The car's building steps (a generator): each a slice of a few milliseconds, so the place it stands in can be built
 * between frames while she walks about the hall, without a stall on the way to a frame.
 */
export function* denaSteps({ paint = '#07080a' } = {}) {
  const env = reflections();
  const car = new THREE.Group();
  car.name = 'dena';
  // physically based, so the reflections are faint looking straight at the paint and strong along it, as on a
  // real car: black paint under a clear coat, dark glass, chrome that is a mirror
  const std = (o) => new THREE.MeshStandardMaterial({ envMap: env, ...o });
  const mats = {
    paint: new THREE.MeshPhysicalMaterial({ color: paint, metalness: 0, roughness: 0.5, clearcoat: 1, clearcoatRoughness: 0.06, envMap: env }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#06090d', metalness: 0, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, envMap: env }),
    chrome: std({ color: '#ffffff', metalness: 1, roughness: 0.14, emissive: '#3a3e44', emissiveIntensity: 0.6 }),
    rim: std({ color: '#cfd4da', metalness: 0.9, roughness: 0.3 }),
    lens: std({ color: '#dfe7ef', metalness: 0.95, roughness: 0.08, emissive: '#2a313a' }),
    red: std({ color: '#9b1019', metalness: 0.2, roughness: 0.18, emissive: '#2c0306' }),
    amber: std({ color: '#d97f18', metalness: 0.2, roughness: 0.2, emissive: '#331c00' }),
    redDark: std({ color: '#5c070c', metalness: 0.3, roughness: 0.15, emissive: '#1a0204' }),
    // the lamps' silver insides: seen from above a mirror would show only the dark ground, so they light a little
    lamp: std({ color: '#b9bec6', metalness: 0.7, roughness: 0.3, emissive: '#6a7079', emissiveIntensity: 0.55 }),
    led: std({ color: '#ffffff', emissive: '#eaf4ff', emissiveIntensity: 1.1, roughness: 0.3 }),
    mesh: std({ map: meshTexture(), color: '#ffffff', metalness: 0.5, roughness: 0.45 }),
    pillar: new THREE.MeshPhysicalMaterial({ color: '#020203', roughness: 0.15, clearcoat: 1, envMap: env }),
    trim: new THREE.MeshLambertMaterial({ color: '#0d0d0f' }),
    shut: new THREE.MeshBasicMaterial({ color: '#000000' }),
    dark: new THREE.MeshLambertMaterial({ color: '#08080a', side: THREE.DoubleSide }),
    brake: new THREE.MeshLambertMaterial({ color: '#5d5f63' }),
    tyre: new THREE.MeshLambertMaterial({ color: '#161616' }),
    plate: new THREE.MeshLambertMaterial({ map: plateTexture() }),
    badge: std({ map: badgeTexture(), alphaTest: 0.4, metalness: 0.8, roughness: 0.2 }),
  };
  const add = (geo, mat, x = 0, y = 0, z = 0) => {
    if (!geo) return null;
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    car.add(m);
    return m;
  };

  yield;
  // the skin
  add(yield* loftBody(), mats.paint);
  yield;

  // ---- the glass, and the black round it ----
  // the windscreen and the back window over the top
  add(patch(ROOF_FRONT + 0.04, SCREEN_FOOT - 0.02, 8.55, 10, 0.004, 18, 10), mats.glass);
  add(patch(REAR_FOOT + 0.035, ROOF_BACK - 0.04, 8.55, 10, 0.004, 16, 10), mats.glass);
  yield;
  // the side windows: the front door's, a gloss-black B pillar, the rear door's with its fixed quarter light behind
  // a black bar, and a black triangle at the front corner where the mirror stands
  add(patch(-0.1, 0.88, 7.08, 7.93, 0.004, 18, 6), mats.glass);
  add(patch(-0.25, -0.1, 7.02, 7.99, 0.005, 3, 6), mats.pillar);
  add(patch(-1.36, -0.25, 7.08, 7.93, 0.004, 18, 6), mats.glass);
  add(patch(-1.075, -1.05, 7.05, 7.96, 0.007, 1, 6), mats.trim);
  add(patch(0.7, 0.9, 7.05, 7.95, 0.006, 4, 6), mats.trim);

  yield;
  // ---- shut lines: the doors' edges, round the bonnet and the boot lid, the sill's top ----
  const line = 0.0045;
  [0.93, -0.17, -1.15].forEach((z) => add(patch(z - line, z + line, 1.15, 6.95, 0.0025, 1, 16), mats.shut));
  add(patch(SCREEN_FOOT + 0.04 - line, SCREEN_FOOT + 0.04 + line, 6.1, 10, 0.0025, 1, 10), mats.shut);
  add(patch(SCREEN_FOOT + 0.04, NOSE - 0.04, 6.13, 6.19, 0.0025, 24, 1), mats.shut);
  add(patch(REAR_FOOT - 0.03 - line, REAR_FOOT - 0.03 + line, 6.1, 10, 0.0025, 1, 10), mats.shut);
  add(patch(TAIL + 0.03, REAR_FOOT - 0.03, 6.13, 6.19, 0.0025, 12, 1), mats.shut);
  add(patch(REAR_AXLE + ARCH.r + 0.03, FRONT_AXLE - ARCH.r - 0.03, 2.3, 2.36, 0.0025, 20, 1), mats.shut);

  yield;
  // ---- the wheel arches: a lip round each, black wells over the wheels ----
  [FRONT_AXLE, REAR_AXLE].forEach((z) => {
    const well = new THREE.CylinderGeometry(ARCH.r - 0.01, ARCH.r - 0.01, 1.3, 20, 1, true, 0, Math.PI);
    well.rotateZ(Math.PI / 2);
    add(well, mats.dark, 0, ARCH.cy, z);
    [1, -1].forEach((side) => {
      const lip = new THREE.TorusGeometry(ARCH.r + 0.004, 0.013, 6, 28, Math.PI);
      lip.rotateY(Math.PI / 2);
      add(lip, mats.paint, side * halfWidth(z) * 0.968, ARCH.cy, z);
    });
  });

  yield;
  // ---- the face: the "X" of the Dena ----
  const front = NOSE + 0.04;
  const face = (pts, depth, mat, opts = {}) => add(facePiece(pts, depth, { z: front, ...opts }), mat);
  for (const side of [1, -1]) {
    const f = (pts) => pts.map(([x, y]) => [x * side, y]);
    const m = (pts) => (Array.isArray(pts) ? f(pts) : { outer: f(pts.outer), hole: f(pts.hole) });
    const bend = {};
    // the headlamps: angular, the top edge level, the bottom rising toward the wing, swept back round the corner
    const lamp = [[0.31, 0.762], [0.63, 0.786], [0.656, 0.77], [0.652, 0.71], [0.5, 0.645], [0.31, 0.62]];
    face(m(lamp), 0.03, mats.lamp, { ...bend, at: 0.005 });
    face(m(outline(lamp, 0.01)), 0.026, mats.chrome, { ...bend, at: 0.004 });
    // the projector, a second reflector, and the light strip along the lamp's foot
    [[0.395, 0.696, 0.032], [0.545, 0.722, 0.026]].forEach(([x, y, r]) => {
      const bezel = new THREE.CylinderGeometry(r + 0.005, r + 0.005, 0.012, 20);
      bezel.rotateX(Math.PI / 2);
      add(bezel, mats.trim, side * x, y, front + 0.022 - bendAt(x, bend));
      const lens = new THREE.SphereGeometry(r, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2);
      lens.rotateX(Math.PI / 2);
      add(lens, mats.chrome, side * x, y, front + 0.024 - bendAt(x, bend));
    });
    face(m(strip([[0.33, 0.636], [0.5, 0.66], [0.64, 0.722]], 0.009)), 0.034, mats.led, { ...bend, at: 0.006 });
    // fog lamps in the bumper's corners, a chrome strip under each running in to the lower grille
    face(m([[0.555, 0.335], [0.665, 0.34], [0.655, 0.41], [0.575, 0.405]]), 0.02, mats.trim, { at: 0.004 });
    face(m([[0.578, 0.35], [0.645, 0.354], [0.638, 0.395], [0.59, 0.392]]), 0.024, mats.lens, { at: 0.006 });
    face(m(strip([[0.56, 0.425], [0.66, 0.428]], 0.006)), 0.026, mats.chrome, { at: 0.006 });
  }
  yield;
  yield;
  // the upper grille: a wide hexagon of black mesh in a chrome frame, the lion on it
  const grille = [[-0.3, 0.765], [0.3, 0.765], [0.27, 0.61], [-0.27, 0.61]];
  face(grille, 0.02, mats.mesh, { at: 0.002 });
  face(outline(grille, 0.012), 0.024, mats.chrome, { at: 0.004 });
  face(LION, 0.012, mats.chrome, { at: 0.016, scale: 0.075, dx: 0, dy: 0.692 });
  // the lower grille, the Plus's big one: a black mesh trapezoid widening toward the ground across most of the
  // bumper, a chrome lip along its foot, and the plate standing in it
  const lower = [[-0.36, 0.585], [0.36, 0.585], [0.52, 0.305], [-0.52, 0.305]];
  face(lower, 0.02, mats.mesh, { at: 0.002 });
  face(outline(lower, 0.01), 0.022, mats.trim, { at: 0.003 });
  face(strip([[-0.5, 0.322], [0.5, 0.322]], 0.008), 0.024, mats.chrome, { at: 0.005 });
  add(new THREE.PlaneGeometry(0.52, 0.114), mats.plate, 0, 0.46, front + 0.006);

  yield;
  // ---- the tail: wide lamps wrapping round the corners, the plate on the boot lid with a chrome strip over it ----
  const rear = TAIL - 0.04;
  const back = (pts, depth, mat, opts = {}) => add(facePiece(pts, depth, { z: rear, rear: true, ...opts }), mat);
  [1, -1].forEach((side) => {
    const f = (pts) => pts.map(([x, y]) => [x * side, y]);
    const m = (pts) => (Array.isArray(pts) ? f(pts) : { outer: f(pts.outer), hole: f(pts.hole) });
    const bend = {};
    const lamp = [[0.3, 0.925], [0.64, 0.932], [0.66, 0.9], [0.66, 0.79], [0.4, 0.775], [0.3, 0.815]];
    back(m(lamp), 0.03, mats.red, { ...bend, at: 0.006 });
    back(m([[0.34, 0.815], [0.46, 0.79], [0.47, 0.84], [0.32, 0.855]]), 0.034, mats.lens, { at: 0.008 });
    back(m(strip([[0.5, 0.885], [0.645, 0.888]], 0.014)), 0.034, mats.redDark, { ...bend, at: 0.008 });
    // round the corner onto the wing
    add(side > 0 ? patch(TAIL + 0.004, TAIL + 0.2, 4.4, 5.9, 0.004, 6, 4) : null, mats.red);
    // reflectors low on the bumper's corners
    back(m([[0.58, 0.42], [0.66, 0.425], [0.655, 0.47], [0.585, 0.466]]), 0.02, mats.red, { at: 0.004 });
  });
  yield;
  // the boot lid: its shut line under the lamps, the plate in a dark recess, the chrome strip over it, the badge
  back([[-0.32, 0.765], [0.32, 0.765], [0.32, 0.771], [-0.32, 0.771]], 0.012, mats.shut, { at: 0.002 });
  back([[-0.28, 0.79], [0.28, 0.79], [0.28, 0.915], [-0.28, 0.915]], 0.012, mats.trim, { at: 0.002 });
  const plateBack = add(new THREE.PlaneGeometry(0.52, 0.114), mats.plate, 0, 0.852, rear - 0.006);
  plateBack.rotation.y = Math.PI;
  back([[-0.29, 0.922], [0.29, 0.922], [0.29, 0.934], [-0.29, 0.934]], 0.016, mats.chrome, { at: 0.006 });
  const badge = add(new THREE.PlaneGeometry(0.16, 0.04), mats.badge, -0.47, 0.745, rear - 0.004);
  badge.rotation.y = Math.PI;
  back(LION, 0.01, mats.chrome, { at: 0.006, scale: 0.05, dx: 0.47, dy: 0.745 });
  // a black band low across the bumper, and the tailpipe tucked under it
  back([[-0.68, 0.335], [0.68, 0.335], [0.66, 0.39], [-0.66, 0.39]], 0.012, mats.trim, { at: 0.002 });
  const pipe = new THREE.CylinderGeometry(0.03, 0.03, 0.12, 16, 1, true);
  pipe.rotateX(Math.PI / 2);
  add(pipe, mats.chrome, 0.42, 0.29, TAIL + 0.02);

  yield;
  // ---- mirrors on the black triangles, door handles under the crease, the fin aerial, the wipers ----
  [1, -1].forEach((side) => {
    const at = skin(0.8, 7.2);
    const base = add(new THREE.BoxGeometry(0.06, 0.06, 0.1), mats.trim, side * (at.x + 0.02), at.y + 0.01, 0.8);
    base.rotation.y = side * 0.15;
    const shell = new THREE.SphereGeometry(1, 16, 10);
    shell.scale(0.055, 0.075, 0.125);
    shell.translate(0, 0, 0.02);
    const mirror = add(shell, mats.paint, side * (at.x + 0.12), at.y + 0.035, 0.79);
    mirror.rotation.y = side * 0.12;
    const glassFace = new THREE.CircleGeometry(1, 16);
    glassFace.scale(0.045, 0.06, 1);
    glassFace.rotateY(Math.PI);
    add(glassFace, mats.glass, side * (at.x + 0.12), at.y + 0.035, 0.79 - 0.088);
    [0.22, -0.88].forEach((z) => {
      const p = skin(z, 4.62);
      const n = skinNormal(z, 4.62);
      add(new THREE.BoxGeometry(0.026, 0.03, 0.17), mats.chrome, side * (p.x + n.x * 0.012), p.y, z);
    });
  });
  const fin = new THREE.ConeGeometry(0.03, 0.06, 4);
  fin.scale(0.6, 1, 2.6);
  add(fin, mats.trim, 0, cabinTop(-0.9) + 0.03, -0.9);
  [-0.27, 0.23].forEach((x) => {
    const wiper = add(new THREE.BoxGeometry(0.55, 0.012, 0.02), mats.trim, x, belt(SCREEN_FOOT - 0.03) + 0.045, SCREEN_FOOT - 0.035);
    wiper.rotation.y = 0.12;
    wiper.rotation.x = -0.5;
  });

  yield;
  // the wheels
  [[FRONT_AXLE, 1], [FRONT_AXLE, -1], [REAR_AXLE, 1], [REAR_AXLE, -1]].forEach(([z, side]) => {
    const w = wheel(side, mats);
    w.position.set(side * 0.745, DENA.wheel, z);
    car.add(w);
  });

  yield;
  yield* mergeByMaterial(car);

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
