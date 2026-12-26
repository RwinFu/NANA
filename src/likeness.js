// Likeness: faces and hair modelled on a real couple, for an edition that asks for it (edition.likeness).
//
// The default characters are a storybook princess and boy: round eyes, braids, curls. An edition made for two
// real people can describe them instead -- her long highlighted hair and bold brows, his fade and beard -- and
// this module builds those heads in place of addPrincessFace / addBoyFace and the default hair. Nothing here
// runs unless edition.likeness has an entry for that character, so the other editions are untouched.
//
// Two kinds of geometry are used:
//   * real meshes for what has depth -- eyes, lids, nose, lips, ears, the volume of hair on top;
//   * painted shells for what lies on the skin -- a beard, a fade, a hairline, the part and the streaks of a
//     balayage. A shell is a sphere a hair's breadth outside the head with a canvas texture; shapes are drawn
//     in head space (x right, y up, on the front of the face), so a beard is a polygon along the jaw rather
//     than a set of hand-tuned sphere slices, and its edges are soft.
import * as THREE from 'three';
import { edition } from './memories.js';
import { physMat, place, frontZ, tubeThrough } from './charmats.js';

export const LIKENESS = edition.likeness ?? {};

const shineMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });

// ---------------------------------------------------------------------------------------------------------
// Painted shells

const TAU = Math.PI * 2;
// The shell's seam is at the back of the head (phiStart below), so a sideburn never straddles it.
const PHI_START = Math.PI * 1.5;

/**
 * A sphere of radius `r` around the head with a canvas texture. `draw(ctx, map)` paints it; `map` turns head-
 * space points into canvas pixels: map.front(x, y) for a point on the face (z > 0), map.around(theta, A) for
 * any point (theta from the crown, A around the head from the front, positive toward +x).
 */
function paintedShell(head, r, { width = 1024, height = 512, transparent = true, alphaTest = 0, roughness = 0.8, sheen = 0, sheenColor = '#ffffff', thetaLength = Math.PI, renderOrder = 1 } = {}, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const toPx = (theta, phi) => {
    let u = (phi - PHI_START) / TAU;
    u -= Math.floor(u);
    // three spreads the texture's height over the shell's own theta range, not over a full PI
    return [u * width, (theta / thetaLength) * height];
  };
  const map = {
    width,
    height,
    // three's sphere: x = -cos(phi) sin(theta), y = cos(theta), z = sin(phi) sin(theta)
    around: (theta, A) => toPx(theta, Math.atan2(Math.cos(A), -Math.sin(A))),
    front: (x, y) => {
      const yy = Math.max(-r * 0.999, Math.min(r * 0.999, y));
      const theta = Math.acos(yy / r);
      const z = Math.sqrt(Math.max(1e-8, r * r - x * x - yy * yy));
      return toPx(theta, Math.atan2(z, -x));
    },
    // pixels per head-space metre near the front of the face, for line widths and blurs
    scale: width / (TAU * r),
  };
  draw(ctx, map);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const mat = physMat({
    map: texture, transparent, alphaTest, depthWrite: !transparent, roughness, sheen, sheenColor: new THREE.Color(sheenColor),
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 64, 40, PHI_START, TAU, 0, thetaLength), mat);
  mesh.renderOrder = renderOrder;
  head.add(mesh);
  return mesh;
}

// Fill a head-space polygon with a soft edge. The blur comes from a shadow cast by a copy drawn off-canvas,
// which every browser supports (ctx.filter is not everywhere).
function softFill(ctx, pts, color, blur) {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  ctx.shadowOffsetX = 10000;
  ctx.fillStyle = color;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x - 10000, y) : ctx.moveTo(x - 10000, y)));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// A smooth closed outline through head-space points, as pixels (Catmull-Rom, sampled densely).
function outline(map, pts, project = map.front, samples = 8) {
  const out = [];
  const n = pts.length;
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let k = 0; k < samples; k += 1) {
      const t = k / samples;
      const t2 = t * t;
      const t3 = t2 * t;
      const c = (a, b, cc, d) => 0.5 * (2 * b + (-a + cc) * t + (2 * a - 5 * b + 4 * cc - d) * t2 + (-a + 3 * b - 3 * cc + d) * t3);
      out.push(project(c(p0[0], p1[0], p2[0], p3[0]), c(p0[1], p1[1], p2[1], p3[1])));
    }
  }
  return out;
}

// Deterministic jitter in [0, 1)
function jit(i, j = 0) {
  return Math.abs(Math.sin((i + 1) * 12.9898 + (j + 1) * 78.233) * 43758.5453) % 1;
}

// Fine strokes inside the current clip, to give hair or a beard a grain instead of a flat colour.
function grain(ctx, map, color, count, len, width, region, angle = () => 0) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i += 1) {
    const [x, y] = region(jit(i, 1), jit(i, 2));
    const a = angle(x, y) + (jit(i, 3) - 0.5) * 0.5;
    const [px, py] = map.front(x, y);
    const l = len * (0.6 + 0.8 * jit(i, 4)) * map.scale;
    ctx.lineWidth = width * map.scale * (0.6 + 0.8 * jit(i, 5));
    ctx.beginPath();
    ctx.moveTo(px - Math.cos(a) * l * 0.5, py + Math.sin(a) * l * 0.5);
    ctx.lineTo(px + Math.cos(a) * l * 0.5, py - Math.sin(a) * l * 0.5);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------------------------------------
// Features shared by both faces

// An almond eye: a flattened white, an iris and pupil, catch-lights, an upper lid line (with an optional
// wing), a skin-coloured hood over the top for a calmer, heavier-lidded look, and optional lashes.
function almondEye(head, side, o) {
  const s = o.size;
  const eye = new THREE.Group();
  eye.position.set(side * o.x, o.y, frontZ(o.x, o.y, o.R) - 0.005);
  eye.rotation.z = side * (o.tilt ?? 0);
  head.add(eye);
  const w = 0.034 * s;
  const h = 0.034 * s * o.open;
  place(new THREE.Mesh(new THREE.SphereGeometry(0.03 * s, 24, 18), o.sclera), eye).scale.set(1.18, 1.1 * o.open, 0.5);
  const iris = place(new THREE.Mesh(new THREE.SphereGeometry(0.0185 * s, 20, 16), o.iris), eye, 0, -0.001 * s, 0.011 * s);
  iris.scale.set(1, 1, 0.55);
  place(new THREE.Mesh(new THREE.SphereGeometry(0.0092 * s, 16, 12), o.pupil), eye, 0, -0.001 * s, 0.0172 * s).scale.set(1, 1, 0.5);
  const sp = o.sparkle ?? 1;
  place(new THREE.Mesh(new THREE.SphereGeometry(0.0048 * s * sp, 10, 8), shineMat), eye, 0.006 * s, 0.006 * s, 0.0225 * s);
  place(new THREE.Mesh(new THREE.SphereGeometry(0.0022 * s * sp, 8, 6), shineMat), eye, -0.006 * s, -0.006 * s, 0.021 * s);

  // the hood: the top of a skin-coloured ball, drawn down over the upper part of the eye
  if (o.hood) {
    const hood = place(new THREE.Mesh(new THREE.SphereGeometry(0.031 * s, 20, 10, 0, TAU, 0, Math.PI * 0.5), o.hood), eye, 0, h * o.hoodDrop, 0.002 * s);
    hood.scale.set(1.24, 0.75, 0.62);
  }
  // upper lid line: an almond arc, highest a little toward the outer corner
  const lid = [];
  for (let k = 0; k <= 14; k += 1) {
    const t = k / 14; // 0 inner corner, 1 outer corner
    const x = (-1 + 2 * t) * w * 1.12;
    const y = Math.sin(Math.PI * Math.pow(t, 0.85)) * h * 0.95 - 0.002 * s;
    const yy = o.hood ? Math.min(y, h * o.hoodDrop + 0.002 * s) : y;
    lid.push(new THREE.Vector3(side * x, yy, 0.01 * s + 0.006 * s * Math.sin(Math.PI * t)));
  }
  if (o.wing) lid.push(new THREE.Vector3(side * w * 1.55, h * 0.55, 0.008 * s));
  eye.add(tubeThrough(lid, o.lidRadius * s, o.lidMat, 28));
  if (o.lowerMat) {
    const low = [];
    for (let k = 0; k <= 10; k += 1) {
      const t = k / 10;
      const x = (-1 + 2 * t) * w * 1.0;
      low.push(new THREE.Vector3(side * x, -Math.sin(Math.PI * t) * h * 0.78, 0.008 * s));
    }
    eye.add(tubeThrough(low, 0.0018 * s, o.lowerMat, 16));
  }
  if (o.lashes) {
    for (let k = 0; k < o.lashes; k += 1) {
      const t = o.lashes === 1 ? 0.95 : 0.35 + (k / (o.lashes - 1)) * 0.6; // a lone lash sits at the outer corner
      const base = new THREE.Vector3(side * (-1 + 2 * t) * w * 1.12, Math.sin(Math.PI * Math.pow(t, 0.85)) * h * 0.95, 0.012 * s);
      const dir = new THREE.Vector3(side * (0.2 + 0.9 * (t - 0.35)), 0.85, 0.15).normalize();
      const len = (0.007 + 0.009 * (t - 0.35)) * s;
      const tip = base.clone().addScaledVector(dir, len);
      tip.y += 0.002 * s;
      eye.add(tubeThrough([base, base.clone().addScaledVector(dir, len * 0.55), tip], 0.0019 * s, o.lidMat, 6, 4));
    }
  }
  return eye;
}

// A brow as a tapered ribbon of overlapping dabs: thick at the head, thinning to a point at the tail.
function brow(head, side, pts, R, material, thick, { taper = 0.35, flat = 0.5 } = {}) {
  const path = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(side * x, y, 0)), false, 'centripetal');
  const N = 26;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const geo = new THREE.SphereGeometry(1, 10, 8);
  for (let i = 0; i <= N; i += 1) {
    const t = i / N;
    path.getPoint(t, a);
    path.getPoint(Math.min(1, t + 0.02), b);
    if (t === 1) path.getPoint(0.98, b).sub(a).negate().add(a);
    // full through the head and the arch, then tapering to the tail
    const r = thick * (t < 0.6 ? 1 - 0.12 * (1 - t / 0.6) : 1 - (1 - taper) * ((t - 0.6) / 0.4));
    const dab = new THREE.Mesh(geo, material);
    dab.position.set(a.x, a.y, frontZ(a.x, a.y, R) - 0.0015);
    dab.scale.set(r * 2.2, r * flat * 1.6, r * 0.5);
    dab.rotation.z = Math.atan2(b.y - a.y, b.x - a.x);
    head.add(dab);
  }
}

// Lips: an upper and a lower lip shaped from flattened balls, a parting line that turns up at the corners.
function lips(head, R, y, o) {
  const upper = [-1, 1].map((side) => {
    const m = place(new THREE.Mesh(new THREE.SphereGeometry(0.012 * o.size, 14, 10), o.lip), head, side * 0.0085 * o.size, y + 0.004 * o.size, frontZ(side * 0.0085 * o.size, y + 0.004 * o.size, R) - 0.0035);
    m.scale.set(1.45 * o.width, 0.5 * o.full, 0.6);
    m.rotation.z = side * -0.18;
    return m;
  });
  const lower = place(new THREE.Mesh(new THREE.SphereGeometry(0.014 * o.size, 16, 10), o.lip), head, 0, y - 0.009 * o.size, frontZ(0, y - 0.009 * o.size, R) - 0.0035);
  lower.scale.set(1.7 * o.width, 0.62 * o.full, 0.65);
  const corner = o.smile * 0.006 * o.size;
  const line = [-0.026, -0.013, 0, 0.013, 0.026].map((x, i) => {
    const xx = x * o.size * o.width;
    const yy = y + (i === 0 || i === 4 ? corner : i === 2 ? -0.0015 * o.size : corner * 0.25);
    return new THREE.Vector3(xx, yy, frontZ(xx, yy, R) - 0.0005);
  });
  head.add(tubeThrough(line, 0.0018 * o.size, o.line, 16));
  if (o.gloss) {
    const g = place(new THREE.Mesh(new THREE.SphereGeometry(0.0045, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.4 })), head, 0.003, y - 0.0085 * o.size, frontZ(0.003, y - 0.0085 * o.size, R));
    g.scale.set(1.8, 0.6, 0.4);
  }
  return { upper, lower };
}

// A nose with a little more character than a dot: a bridge, a rounded tip and two soft wings.
function nose(head, R, o) {
  const s = o.size;
  if (o.bridge) {
    const pts = [o.top, (o.top + o.tipY) / 2, o.tipY + 0.008 * s].map((y, i) => new THREE.Vector3(0, y, frontZ(0, y, R) - 0.006 + i * 0.003 * s * o.bridge));
    head.add(tubeThrough(pts, 0.0095 * s, o.bridgeMat ?? o.mat, 10, 8));
  }
  const tip = place(new THREE.Mesh(new THREE.SphereGeometry(0.0125 * s, 16, 12), o.mat), head, 0, o.tipY, frontZ(0, o.tipY, R) - 0.006 + 0.004 * s * o.project);
  tip.scale.set(1, 0.9, 0.85);
  [-1, 1].forEach((side) => {
    const x = side * 0.0115 * s;
    const yy = o.tipY - 0.004 * s;
    const wing = place(new THREE.Mesh(new THREE.SphereGeometry(0.0085 * s, 12, 10), o.mat), head, x, yy, frontZ(x, yy, R) - 0.004);
    wing.scale.set(0.95, 0.8, 0.7);
    // nostril shadow under each wing
    const nx = side * 0.0075 * s;
    const ny = o.tipY - 0.0105 * s;
    const hole = place(new THREE.Mesh(new THREE.SphereGeometry(0.0034 * s, 8, 6), o.shadow), head, nx, ny, frontZ(nx, ny, R) - 0.0015 + 0.003 * s * o.project);
    hole.scale.set(1.3, 0.6, 0.4);
  });
  return tip;
}

// Fine round frames, curved to follow the face rather than sitting as two flat circles in front of it.
function addRoundGlasses(head, R, L) {
  const frame = physMat({ color: L.glassesFrame ?? '#17141a', roughness: 0.34, metalness: 0.08, clearcoat: 0.45, clearcoatRoughness: 0.22 });
  const bridge = physMat({ color: L.glassesMetal ?? '#847d88', roughness: 0.28, metalness: 0.65 });
  const group = new THREE.Group();
  group.name = 'fatemeh-round-glasses';
  head.add(group);
  const y = -0.016;
  const radius = 0.052;
  const zLift = 0.016;

  [-1, 1].forEach((side) => {
    const cx = side * 0.08;
    const points = [];
    for (let i = 0; i < 48; i += 1) {
      const a = (i / 48) * TAU;
      const x = cx + Math.cos(a) * radius;
      const yy = y + Math.sin(a) * radius;
      points.push(new THREE.Vector3(x, yy, frontZ(x, yy, R) + zLift));
    }
    const rim = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), 48, 0.0032, 7, true), frame);
    group.add(rim);

    // The temples taper back along the cheek to the hairline, which keeps the glasses in place in profile.
    const outerX = side * (0.08 + radius);
    const temple = [
      new THREE.Vector3(outerX, y, frontZ(outerX, y, R) + zLift),
      new THREE.Vector3(side * 0.16, y - 0.004, frontZ(side * 0.16, y - 0.004, R) + 0.011),
      new THREE.Vector3(side * 0.198, y - 0.018, frontZ(side * 0.198, y - 0.018, R) + 0.006),
    ];
    group.add(tubeThrough(temple, 0.0027, frame, 18, 6));
    const hinge = place(new THREE.Mesh(new THREE.SphereGeometry(0.0045, 8, 6), bridge), group, outerX, y, frontZ(outerX, y, R) + zLift);
    hinge.scale.set(1.15, 0.82, 0.75);
  });

  const bridgePts = [-0.028, 0, 0.028].map((x, i) => {
    const yy = y + (i === 1 ? 0.0025 : 0);
    return new THREE.Vector3(x, yy, frontZ(x, yy, R) + zLift + 0.0015);
  });
  group.add(tubeThrough(bridgePts, 0.0031, frame, 14, 7));
  return group;
}

// ---------------------------------------------------------------------------------------------------------
// Her

/**
 * Her hair, in place of the crown cap, back shell, bangs and braids: a painted shell with a side part and
 * edition-colored highlights, plus long hair falling past her shoulders and two face-framing pieces. Returns
 * the meshes' materials (for the environment map).
 */
export function addHerHair(head, L, R) {
  const root = L.hairRoot;
  const mid = L.hairMid;
  const ends = L.hairEnds;
  const streak = L.highlight;
  const part = L.part ?? 0.025; // the part, a little to her left (+x)

  // 1. The crown: a shell painted with the hairline, the part and streaks that run from the part down.
  const shellR = R + 0.012;
  paintedShell(head, shellR, { transparent: false, alphaTest: 0.5, roughness: 0.42, sheen: 0.6, sheenColor: L.sheen ?? '#f0dcc0', thetaLength: Math.PI * 0.72 }, (ctx, map) => {
    const W = map.width;
    const H = map.height;
    // base: everything above the hairline. The hairline is drawn as the face's opening: a rounded arch over
    // the forehead that comes down at the temples, in front of the ears.
    const grad = ctx.createLinearGradient(0, 0, 0, H * 0.72);
    grad.addColorStop(0, root);
    grad.addColorStop(0.45, mid);
    grad.addColorStop(1, mid);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    // the face opening (cut out of the shell)
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    const face = outline(map, [
      [part, 0.172], [0.07, 0.165], [0.13, 0.135], [0.17, 0.085], [0.19, 0.02], [0.2, -0.08], [0.1, -0.2], [-0.1, -0.2], [-0.2, -0.08],
      [-0.19, 0.02], [-0.17, 0.09], [-0.12, 0.145], [-0.05, 0.17],
    ]);
    ctx.beginPath();
    face.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // streaks: thin bright strokes from the part, sweeping down to each side and toward the back
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    ctx.lineCap = 'round';
    const [px, py] = map.around(0.18, Math.asin(part / shellR));
    for (let i = 0; i < 90; i += 1) {
      const A = -Math.PI + (i / 90) * TAU + (jit(i) - 0.5) * 0.05;
      const [ex, ey] = map.around(Math.PI * 0.72, A);
      const light = jit(i, 7) > 0.45;
      ctx.strokeStyle = light ? streak : root;
      ctx.globalAlpha = light ? 0.55 + 0.35 * jit(i, 8) : 0.35;
      ctx.lineWidth = (light ? 5 : 3) * (0.6 + jit(i, 9));
      ctx.beginPath();
      // a stroke from the part that bends around the head; drawn in texture space it is a straight-ish line
      // from the part's column down to the edge at its own angle, which the sphere wraps into an arc
      const sx = Math.abs(ex - px) > W / 2 ? ex : px + (ex - px) * 0.05;
      ctx.moveTo(sx, py + 4);
      ctx.quadraticCurveTo(ex, py + (ey - py) * 0.35, ex, ey);
      ctx.stroke();
    }
    ctx.restore();
    // the part itself: a fine darker line from the hairline toward the crown
    ctx.save();
    ctx.strokeStyle = root;
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.9;
    const a = map.front(part, 0.172);
    const b = map.around(0.15, Math.asin(part / shellR) * 0.5);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
    ctx.restore();
  });

  // 2. The long hair: a curtain hanging from around the head, behind the face, down past the shoulders.
  //    Vertex colours carry the balayage: dark at the roots, light at the ends, with lighter ribbons.
  const curtainMat = physMat({
    vertexColors: true, roughness: 0.4, clearcoat: 0.35, clearcoatRoughness: 0.35, sheen: 0.6,
    sheenColor: new THREE.Color(L.sheen ?? '#f0dcc0'), sheenRoughness: 0.45, side: THREE.DoubleSide,
  });
  const cols = 56;
  const rows = 14;
  const A0 = 1.05; // the curtain spans from A0 to 2PI - A0 around the head, i.e. everything but the face
  const pos = [];
  const col = [];
  const idx = [];
  const cRoot = new THREE.Color(root);
  const cMid = new THREE.Color(mid);
  const cEnd = new THREE.Color(ends);
  const cStreak = new THREE.Color(streak);
  const tmp = new THREE.Color();
  const length = L.length ?? 0.46;
  for (let j = 0; j <= rows; j += 1) {
    const v = j / rows; // 0 at the top, 1 at the ends
    for (let i = 0; i <= cols; i += 1) {
      const u = i / cols;
      const A = A0 + u * (TAU - 2 * A0);
      // at the top the curtain hugs the head just above the ears; it falls straight and flares a little
      const y = 0.17 - v * (length + 0.11);
      const sideness = Math.abs(Math.sin(A)); // 1 at the sides, 0 at the back
      const hug = R + 0.016 + 0.01 * v + 0.05 * v * v * (0.5 + 0.5 * sideness);
      const r = y > 0 ? Math.sqrt(Math.max(0, hug * hug - y * y)) : hug;
      // the front edges (near A0) come forward a little over the shoulders, framing the face
      const edge = 1 - Math.min(1, Math.min(A - A0, TAU - A0 - A) / 0.5);
      const fwd = 0.03 * edge * v;
      const wobble = (jit(i, 11) - 0.5) * 0.006 * v;
      pos.push(r * Math.sin(A) + wobble, y, r * Math.cos(A) + fwd);
      // colour: root -> mid -> ends, with ribbons of highlight that brighten toward the ends
      const t = Math.min(1, Math.max(0, (v - 0.05) / 0.9));
      if (t < 0.4) tmp.copy(cRoot).lerp(cMid, t / 0.4);
      else tmp.copy(cMid).lerp(cEnd, (t - 0.4) / 0.6);
      const ribbon = Math.pow(Math.max(0, Math.sin(u * 37.0 + Math.sin(u * 11) * 2)), 6) * (0.25 + 0.75 * t);
      tmp.lerp(cStreak, ribbon * 0.6);
      col.push(tmp.r, tmp.g, tmp.b);
    }
  }
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      const a = j * (cols + 1) + i;
      const b = a + 1;
      const c = a + cols + 1;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const curtain = new THREE.Mesh(geo, curtainMat);
  head.add(curtain);

  // 3. Face-framing hair: strands that leave the part, sweep over the top of the forehead to the temple and
  //    fall straight beside the cheek onto the shoulders -- the way her hair frames her face in the photos.
  //    Many thin overlapping strands rather than a few thick ones, so it reads as hair and not as planks.
  const lockMat = physMat({
    vertexColors: true, roughness: 0.4, clearcoat: 0.35, clearcoatRoughness: 0.3, sheen: 0.7, sheenColor: new THREE.Color(L.sheen ?? '#f0dcc0'), sheenRoughness: 0.4,
  });
  const STRANDS = 9;
  [-1, 1].forEach((side) => {
    for (let s = 0; s < STRANDS; s += 1) {
      const f = s / (STRANDS - 1); // 0 = the innermost strand, at the part; 1 = the outermost, over the ear
      const jitter = (jit(s, side + 3) - 0.5) * 0.012;
      const start = new THREE.Vector3(part + side * (0.006 + 0.01 * f), R + 0.004, 0.035 - 0.05 * f);
      const ctrl = [
        start,
        // over the top of the forehead, a little out from the skull
        new THREE.Vector3(side * (0.06 + 0.06 * f), 0.19 - 0.02 * f, 0.13 - 0.06 * f),
        // at the temple, outside the hairline
        new THREE.Vector3(side * (0.152 + 0.04 * f + jitter), 0.09 - 0.02 * f, 0.162 - 0.1 * f),
        // beside the cheek
        new THREE.Vector3(side * (0.188 + 0.04 * f + jitter), -0.08, 0.13 - 0.1 * f),
        // below the jaw, beginning to lie on the shoulders
        new THREE.Vector3(side * (0.215 + 0.05 * f + jitter), -0.24 - 0.02 * jit(s, 7), 0.1 - 0.1 * f),
        new THREE.Vector3(side * (0.225 + 0.06 * f + jitter), -0.36 - 0.05 * jit(s, 8), 0.07 - 0.1 * f),
      ];
      if (L.faceLocks) {
        // Sweep from the off-centre part over the temples and in front of the sleeves.
        ctrl[2].x -= side * 0.026 * (1 - f);
        ctrl[2].z += 0.023 * (1 - f);
        ctrl[3].z += 0.042;
        ctrl[4].z += 0.117;
        ctrl[5].set(side * (0.197 + 0.077 * f + jitter), -0.42 - 0.058 * jit(s, 8), 0.219 - 0.07 * f);
      }
      const radius = 0.0135 - 0.003 * f + 0.002 * jit(s, 9);
      const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ctrl), 40, radius, 6, false);
      // flatten toward the end, so the strands taper like hair
      const p3 = tube.attributes.position;
      const n = p3.count;
      const colors = new Float32Array(n * 3);
      const ring = 7;
      const streaky = jit(s, side + 11) > 0.55;
      for (let v = 0; v < n; v += 1) {
        const t = Math.floor(v / ring) / 40; // 0 at the part, 1 at the tip
        if (t < 0.35) tmp.copy(cRoot).lerp(cMid, t / 0.35);
        else tmp.copy(cMid).lerp(cEnd, (t - 0.35) / 0.65);
        if (streaky) tmp.lerp(cStreak, 0.5 * Math.min(1, t * 1.6));
        colors.set([tmp.r, tmp.g, tmp.b], v * 3);
      }
      tube.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      head.add(new THREE.Mesh(tube, lockMat));
    }
  });
  return { curtain };
}

/** Her face: bold brows, almond eyes with a winged liner, a soft nose and a small beauty mark. Editions may
 * deepen the eye makeup, choose a dramatic lip, or add round glasses. Returns the blink list (the eye groups). */
export function addHerFace(head, L, R, skinMat) {
  const gothic = L.gothic === true;
  const natural = L.natural === true;
  const sclera = physMat({ color: natural ? '#f0e7e1' : '#fbf6f2', roughness: 0.3, clearcoat: 0.45, clearcoatRoughness: 0.18 });
  const iris = physMat({ color: L.iris ?? '#4a2a18', roughness: 0.18, clearcoat: 0.8, clearcoatRoughness: 0.06 });
  const pupil = physMat({ color: '#120a07', roughness: 0.24 });
  const liner = physMat({ color: L.eyeliner ?? (gothic ? '#08070b' : '#17100d'), roughness: gothic ? 0.3 : 0.5 });
  const lower = physMat({ color: gothic ? '#2a1b24' : natural ? '#76544d' : '#9a6e5e', roughness: 0.65 });
  const browMat = physMat({ color: L.brow ?? '#3a2820', roughness: 0.75 });
  const skinTone = physMat({ color: L.skinShade ?? '#e3ad8c', roughness: 0.65 });
  const shadow = physMat({ color: natural ? '#81594f' : '#a8705a', roughness: 0.75 });
  const lipMat = physMat({ color: L.lip ?? '#c7707a', roughness: gothic ? 0.58 : natural ? 0.52 : 0.32, clearcoat: gothic ? 0.12 : natural ? 0.16 : 0.6, clearcoatRoughness: 0.2 });
  const lipLine = physMat({ color: gothic ? '#030205' : natural ? '#81474b' : '#8e4652', roughness: 0.55 });
  const blush = physMat({ color: gothic ? '#76606b' : natural ? '#a96f68' : '#f58ea0', roughness: 0.9, transparent: true, opacity: gothic ? 0.16 : natural ? 0.1 : 0.28, depthWrite: false });
  const lid = physMat({ color: L.lid ?? '#c99582', roughness: 0.7, transparent: true, opacity: gothic ? 0.58 : natural ? 0.16 : 0.35, depthWrite: false });

  const blinks = [];
  [-1, 1].forEach((side) => {
    const eye = almondEye(head, side, {
      x: 0.08, y: natural ? -0.006 : -0.016, R, size: natural ? 1.16 : 1.24, open: natural ? 0.86 : 0.9, tilt: natural ? 0 : -0.04,
      sclera, iris, pupil, lidMat: liner, lidRadius: gothic ? 0.0048 : natural ? 0.0026 : 0.0032,
      hood: skinMat ?? null, hoodDrop: natural ? 0.58 : 0.92, wing: !natural, lowerMat: gothic || natural ? lower : null,
      lashes: natural ? 1 : gothic ? 4 : 3, sparkle: natural ? 1.05 : 1.5,
    });
    blinks.push({ mesh: eye, base: 1 });
    // a little colour on the lid, above the liner
    const lx = side * 0.083;
    const shade = place(new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 8, 0, TAU, 0, Math.PI / 2), lid), head, lx, 0.004, frontZ(lx, 0.004, R) - 0.012);
    shade.scale.set(1.25, 0.7, 0.45);
    // Natural brows sit closer to the eyes and follow the soft, gently arched shape in Mahshid's portrait.
    const browPoints = natural
      ? [[0.034, 0.046], [0.062, 0.055], [0.096, 0.056], [0.124, 0.049], [0.148, 0.039]]
      : [[0.034, 0.078], [0.062, 0.086], [0.096, 0.09], [0.124, 0.086], [0.148, 0.074]];
    brow(head, side, L.browPoints ?? browPoints, R, browMat, L.browWidth ?? (natural ? 0.0058 : gothic ? 0.0062 : 0.0052), { taper: natural ? 0.42 : 0.35, flat: natural ? 0.72 : 0.6 });
    const cx = side * 0.125;
    const cheek = place(new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), blush), head, cx, -0.072, frontZ(cx, -0.072, R) - 0.004);
    cheek.scale.set(1.0, 0.55, 0.1);
  });
  nose(head, R, { size: natural ? 0.58 : 0.68, top: -0.022, tipY: -0.05, project: natural ? 0.38 : 0.5, bridge: natural ? 0.24 : 0.3, mat: skinTone, bridgeMat: skinMat, shadow });
  if (L.mole && !natural) {
    const [mx, my] = L.mole;
    place(new THREE.Mesh(new THREE.SphereGeometry(0.0028, 8, 6), physMat({ color: '#5a3426', roughness: 0.7 })), head, mx, my, frontZ(mx, my, R) - 0.0012);
  }
  lips(head, R, -0.094, {
    size: natural ? 0.9 : 0.86, width: L.smileWidth ?? (natural ? 1.02 : 0.95), full: natural ? 1.18 : 1.15,
    smile: L.smile ?? (natural ? 0.3 : 1.8), lip: lipMat, line: lipLine, gloss: !gothic && !natural,
  });
  if (L.glasses) addRoundGlasses(head, R, L);
  return blinks;
}

// ---------------------------------------------------------------------------------------------------------
// Him

/** His hair: a skin fade at the sides and back (painted, dark at the top and vanishing toward the ears and
 * the nape), a dark crown, and textured volume on top swept up and back from the front. */
export function addHisHair(head, L, R, hairMat) {
  const color = L.hair ?? '#1d1613';
  // 1. the fade
  paintedShell(head, R + 0.004, { roughness: 0.85, thetaLength: Math.PI * 0.75 }, (ctx, map) => {
    const W = map.width;
    const H = map.height;
    // a vertical gradient: full at the crown, still solid at the temples, fading out above the ears
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    const c = new THREE.Color(color);
    const rgba = (a) => `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${a})`;
    // (the canvas height covers the shell's 0..0.75 PI: 0.6 is about level with the brows, 0.95 the nape)
    grad.addColorStop(0, rgba(1));
    grad.addColorStop(0.6, rgba(1));
    grad.addColorStop(0.7, rgba(0.85));
    grad.addColorStop(0.8, rgba(0.5));
    grad.addColorStop(0.9, rgba(0.15));
    grad.addColorStop(1, rgba(0));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    // the face: cut out below a hairline with the slight recession at the temples he has
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    const face = outline(map, [
      [0, 0.148], [0.05, 0.146], [0.095, 0.138], [0.13, 0.142], [0.165, 0.11], [0.2, 0.06], [0.215, -0.01], [0.2, -0.2],
      [-0.2, -0.2], [-0.215, -0.01], [-0.2, 0.06], [-0.165, 0.11], [-0.13, 0.142], [-0.095, 0.138], [-0.05, 0.146],
    ]);
    softFill(ctx, face, 'rgba(0,0,0,1)', 6);
    ctx.restore();
    // short-hair grain over what is left
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    ctx.strokeStyle = 'rgba(255,240,230,0.07)';
    for (let i = 0; i < 1600; i += 1) {
      const x = jit(i, 1) * W;
      const y = jit(i, 2) * H * 0.95;
      ctx.lineWidth = 1 + jit(i, 3);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (jit(i, 4) - 0.5) * 4, y + 5);
      ctx.stroke();
    }
    ctx.restore();
  });

  // 2. the top: a smooth swept-back volume over the crown -- higher at the front, where it is brushed up off
  //    the forehead -- with strands combed back across it, over a cap that hugs the scalp at the edges.
  const cap = new THREE.Mesh(new THREE.SphereGeometry(R + 0.008, 40, 16, 0, TAU, 0, Math.PI * 0.3), hairMat);
  head.add(cap);
  const volume = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), hairMat);
  volume.position.set(0, R * 0.74, 0.012);
  volume.scale.set(R * 0.72, R * 0.42, R * 0.86);
  volume.rotation.x = -0.22; // the front rides higher than the back
  head.add(volume);
  // strands: arcs over the volume from the hairline back toward the crown, in a slightly lighter brown
  const strandMat = physMat({ color: new THREE.Color(color).lerp(new THREE.Color('#6b4b3a'), 0.35), roughness: 0.55, sheen: 0.4, sheenColor: new THREE.Color('#8a6a58') });
  const n = L.clumps ?? 15;
  volume.updateMatrix();
  for (let i = 0; i < n; i += 1) {
    const u = -1 + (2 * i) / (n - 1) + (jit(i, 1) - 0.5) * 0.08;
    const pts = [];
    for (let k = 0; k <= 8; k += 1) {
      const w = k / 8;
      // on the unit sphere: start at the front, go over the top to the back, fanning out slightly
      const ang = 0.05 + w * 2.0; // angle from the front (+z) over the top (+y) toward the back (-z)
      const spread = u * (0.85 + 0.25 * w);
      const v = new THREE.Vector3(Math.sin(spread), Math.sin(ang) * Math.cos(spread), Math.cos(ang) * Math.cos(spread)).multiplyScalar(1.01);
      pts.push(v.applyMatrix4(volume.matrix));
    }
    head.add(tubeThrough(pts, 0.0042 + 0.0015 * jit(i, 4), strandMat, 24, 5));
  }
}

/** His face: thick straight dark brows, calm hooded almond eyes, a stronger nose, a neat full beard and
 * moustache (painted, with a soft edge along the cheek line), ears that stand out a little, and a quiet
 * closed smile under the moustache. Returns the blink list. */
export function addHisFace(head, L, R, skinMat) {
  const sclera = physMat({ color: '#f7f3ef', roughness: 0.25, clearcoat: 0.6, clearcoatRoughness: 0.15 });
  const iris = physMat({ color: L.iris ?? '#2b1a12', roughness: 0.2, clearcoat: 0.8, clearcoatRoughness: 0.06 });
  const pupil = physMat({ color: '#0d0706', roughness: 0.3 });
  const lineMat = physMat({ color: '#1c1311', roughness: 0.5 });
  const browMat = physMat({ color: L.brow ?? '#1c1411', roughness: 0.8 });
  const skinShade = physMat({ color: L.skinShade ?? '#dfa585', roughness: 0.6 });
  const shadow = physMat({ color: '#8f5a46', roughness: 0.7 });
  const lipMat = physMat({ color: L.lip ?? '#b5716f', roughness: 0.45, clearcoat: 0.2, clearcoatRoughness: 0.4 });
  const lipLine = physMat({ color: '#6e3a38', roughness: 0.55 });
  const earInner = physMat({ color: '#d99a7c', roughness: 0.6 });

  const blinks = [];
  [-1, 1].forEach((side) => {
    const eye = almondEye(head, side, {
      x: 0.08, y: -0.01, R, size: 1.12, open: 0.84, tilt: 0.0, sclera, iris, pupil, lidMat: lineMat, lidRadius: 0.004,
      hood: skinMat, hoodDrop: 0.72, wing: false, lowerMat: null, lashes: 0, sparkle: 1.35,
    });
    blinks.push({ mesh: eye, base: 1 });
    // thick, nearly straight brows, set low and close over the eyes
    brow(head, side, [[0.026, 0.07], [0.06, 0.077], [0.1, 0.079], [0.138, 0.07]], R, browMat, 0.0082, { taper: 0.45, flat: 0.66 });
    // ears: larger, standing out a little from the head
    const ear = place(new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), skinMat), head, side * 0.226, -0.012, -0.008);
    ear.scale.set(0.42, 1, 0.78);
    ear.rotation.y = side * 0.35;
    const inner = place(new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), earInner), head, side * 0.236, -0.012, -0.002);
    inner.scale.set(0.3, 0.72, 0.6);
    inner.rotation.y = side * 0.35;
  });
  nose(head, R, { size: 1.05, top: 0.008, tipY: -0.046, project: 1, bridge: 1, mat: skinShade, bridgeMat: skinMat, shadow });
  lips(head, R, -0.1, { size: 0.9, width: 1.05, full: 0.9, smile: 1.5, lip: lipMat, line: lipLine, gloss: false });

  // the beard and moustache, painted on a shell just outside the skin
  const beard = L.beard ?? '#211915';
  paintedShell(head, R + 0.0035, { roughness: 0.95, renderOrder: 2 }, (ctx, map) => {
    const px = (pts) => outline(map, pts);
    // the beard: sideburns from the ears, along the cheek line down to the mouth corners, round the chin
    const beardShape = [
      // sideburn and the cheek line, low and clean, down to the corners of the mouth
      [0.212, 0.035], [0.222, -0.04], [0.2, -0.12], [0.16, -0.175], [0.1, -0.208], [0.0, -0.222], [-0.1, -0.208], [-0.16, -0.175],
      [-0.2, -0.12], [-0.222, -0.04], [-0.212, 0.035], [-0.195, 0.0], [-0.175, -0.06], [-0.14, -0.1], [-0.095, -0.118], [-0.055, -0.11],
      [-0.035, -0.128], [0.0, -0.134], [0.035, -0.128],
      [0.055, -0.11], [0.095, -0.118], [0.14, -0.1], [0.175, -0.06], [0.195, 0.0],
    ];
    // a short beard: not quite opaque on the cheeks, so a little skin shows through as it would
    ctx.globalAlpha = 0.86;
    softFill(ctx, px(beardShape), beard, 9);
    ctx.globalAlpha = 1;
    // denser along the jaw and on the chin
    softFill(ctx, px([[0.15, -0.15], [0.08, -0.16], [0, -0.165], [-0.08, -0.16], [-0.15, -0.15], [-0.1, -0.205], [0, -0.22], [0.1, -0.205]]), beard, 12);
    // the moustache, joined to the beard at the corners of the mouth
    softFill(ctx, px([[0.056, -0.1], [0.045, -0.08], [0.02, -0.071], [0, -0.073], [-0.02, -0.071], [-0.045, -0.08], [-0.056, -0.1], [-0.04, -0.09], [0, -0.086], [0.04, -0.09]]), beard, 4);
    // a soul patch under the lower lip
    softFill(ctx, px([[0.012, -0.12], [0, -0.118], [-0.012, -0.12], [0, -0.13]]), beard, 3);
    // grain: short strokes that give it texture
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    grain(ctx, map, 'rgba(120,90,75,0.25)', 900, 0.008, 0.0012, (a, b) => [(a - 0.5) * 0.42, -0.07 - b * 0.15], (x) => -Math.PI / 2 + x * 2);
    grain(ctx, map, 'rgba(0,0,0,0.3)', 700, 0.008, 0.0012, (a, b) => [(a - 0.5) * 0.42, -0.07 - b * 0.15], (x) => -Math.PI / 2 + x * 2);
    ctx.restore();
  });
  return blinks;
}
