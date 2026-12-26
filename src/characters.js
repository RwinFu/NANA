import { bedAt, avoidBed } from './bed-bounds.js';
import { portraitMotion } from './portrait-motion.js';
import * as THREE from 'three';
import { surfaceNormal, clothWeave } from './surface.js';
import { CHAR } from './charpalette.js';
import { edition } from './memories.js';
import { physMat, charMats } from './charmats.js';
import { blinkFactor, addPrincessFace, addBoyFace } from './faces.js';
import { createSkirt, addBodiceDetail, addHemPearls, dressMaterials } from './dress.js';
import { addPrincessHairDetail, addBoyHair } from './hairdetail.js';
import { guest, GUEST_LOOK, assetUrl } from './guest.js';
import { LIKENESS, addHerHair, addHerFace, addHisHair, addHisFace } from './likeness.js';
import { buildHerOutfit, buildHisOutfit, poseHerLegs, placeLimb } from './outfits.js';
import { mergeStaticMeshes, markDynamic } from './merge-static.js';
import { createRidePose } from './ride-pose.js';
import { createRideHelmet } from './ride-helmet.js';
import { perf } from './perf.js';

// An edition made for two real people describes their faces and hair (edition.likeness, see src/likeness.js).
const HER_LIKE = LIKENESS.her ?? null;
const HIS_LIKE = LIKENESS.him ?? null;
const KEEP_PAIR = edition.keepPair === true;

// The colours themselves live in charpalette.js, as one family; see the note there.
const SKIN = CHAR.skin;
const HAIR = CHAR.hair;
const COAT = CHAR.coat;
const PANTS = CHAR.trousers;
const SHOE = CHAR.boyShoe;
const ARM_R = 0.07;
const TAU = Math.PI * 2;
// The princess is a small figure: her whole body is scaled down, so she is shorter than the boy
// and every part keeps the same proportions. An edition made for two real people can bring her closer to his
// height (edition.likeness.her.scale).
const PRINCESS_SCALE = HER_LIKE?.scale ?? 0.68;
// Sitting, her folded skirt rests 0.79 of her own height units above her feet; this is how far her body drops
// to put that on the bench's seat (0.447 m), whatever her scale. At 0.68 it is the 0.09 it always was.
const SIT_DROP = 0.79 * PRINCESS_SCALE - 0.447;
// The boy walks beside her on her right side (her -x), a little behind, and follows her
const FOLLOW_SIDE = 0.95;
const FOLLOW_BACK = 0.45; // standing still: a step behind her
const FOLLOW_BACK_WALKING = 0.05; // walking, guest house only: level with her, so the pair walks side by side
const HOLD_HAND_DROP = 0.44; // lower than the shoulder midpoint, between the friends at a comfortable clasp height
const FOLLOW_RATE = 16; // higher means the boy keeps closer to his spot
// Distance (in metres) the couple covers in one full stride cycle (two steps)
const STRIDE = 3.4;
const HAIR_LIMIT = 1.3; // radians; keeps the hair from folding through the body
const up = new THREE.Vector3(0, 1, 0);
// The two-person dances, in the order the dance button cycles through them. Each edition can give them a fitting name.
const DANCE_NAMES = edition.danceNames ?? ['والس', 'چرخش دونفره', 'دست بالا'];

function part(mesh, parent, x = 0, y = 0, z = 0) {
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// Fatemeh's fine-line sunburst sternum tattoo, mapped to a curved chest patch so it sits on the body rather
// than floating like a flat sticker. The texture is generated locally; it adds no external image dependency.
function addFatemehTattoo(parent) {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');
  ctx.strokeStyle = 'rgba(16, 13, 16, .94)';
  ctx.fillStyle = 'rgba(16, 13, 16, .94)';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const cx = 192;
  const cy = 334;

  // Central compass sun: a soft dark core, fine spokes, and a few long cardinal points.
  for (let i = 0; i < 36; i += 1) {
    const a = (i / 36) * Math.PI * 2;
    const inner = i % 3 === 0 ? 22 : 28;
    const outer = i % 3 === 0 ? 103 : 65 + (i % 2) * 10;
    ctx.lineWidth = i % 3 === 0 ? 1.8 : 0.9;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
    ctx.stroke();
  }
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(cx, cy, 24, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(16, 13, 16, .38)';
  ctx.beginPath(); ctx.arc(cx, cy, 9, 0, Math.PI * 2); ctx.fill();

  // A small compass spark high on the sternum stays visible through the modest sweetheart notch.
  const peekY = 48;
  ctx.strokeStyle = 'rgba(16, 13, 16, .94)';
  ctx.lineWidth = 1.8;
  for (let i = 0; i < 20; i += 1) {
    const a = (i / 20) * Math.PI * 2;
    const inner = i % 2 ? 7 : 5;
    const outer = i % 2 ? 25 : 31;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, peekY + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * outer, peekY + Math.sin(a) * outer);
    ctx.stroke();
  }
  ctx.lineWidth = 1.35;
  ctx.beginPath(); ctx.arc(cx, peekY, 4, 0, Math.PI * 2); ctx.stroke();

  // Fine sternum line and ornamental compass stars above and below the sun.
  ctx.strokeStyle = 'rgba(16, 13, 16, .88)';
  ctx.lineWidth = 1.35;
  ctx.beginPath(); ctx.moveTo(cx, 72); ctx.lineTo(cx, cy - 108); ctx.moveTo(cx, cy + 108); ctx.lineTo(cx, 566); ctx.stroke();
  for (const [y, size] of [[112, 19], [544, 21]]) {
    ctx.beginPath();
    ctx.moveTo(cx, y - size); ctx.lineTo(cx + 4, y - 4); ctx.lineTo(cx + size, y);
    ctx.lineTo(cx + 4, y + 4); ctx.lineTo(cx, y + size); ctx.lineTo(cx - 4, y + 4);
    ctx.lineTo(cx - size, y); ctx.lineTo(cx - 4, y - 4); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, y, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  [160, 185, 210, 458, 483, 508].forEach((y, i) => {
    ctx.beginPath(); ctx.arc(cx, y, i % 2 ? 1.6 : 2.3, 0, Math.PI * 2); ctx.fill();
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  const columns = 28;
  const rows = 44;
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let row = 0; row <= rows; row += 1) {
    const v = row / rows;
    const y = 1.105 + v * 0.55;
    const radius = 0.31 + (0.26 - 0.31) * v;
    for (let col = 0; col <= columns; col += 1) {
      const u = col / columns;
      const angle = (u - 0.5) * 1.12;
      positions.push(Math.sin(angle) * radius, y, Math.cos(angle) * radius * 0.8 + 0.014);
      uvs.push(u, v);
    }
  }
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < columns; col += 1) {
      const a = row * (columns + 1) + col;
      const b = a + columns + 1;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = new THREE.MeshBasicMaterial({
    map: texture, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const tattoo = new THREE.Mesh(geometry, material);
  tattoo.name = 'fatemeh-sternum-tattoo';
  parent.add(tattoo);
  return tattoo;
}

let gothicGrid = null;
function gothicGridTexture() {
  if (gothicGrid) return gothicGrid;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#101014';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#d5d2d9';
  ctx.lineWidth = 2.6;
  for (let i = 0; i < 128; i += 32) {
    ctx.beginPath(); ctx.moveTo(i + 0.5, 0); ctx.lineTo(i + 0.5, 128); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i + 0.5); ctx.lineTo(128, i + 0.5); ctx.stroke();
  }
  gothicGrid = new THREE.CanvasTexture(canvas);
  gothicGrid.colorSpace = THREE.SRGBColorSpace;
  gothicGrid.wrapS = gothicGrid.wrapT = THREE.RepeatWrapping;
  // Eight repeats around the torso and ten rows down it make the checks read as a fine woven grid.
  gothicGrid.repeat.set(8, 2.5);
  gothicGrid.anisotropy = 8;
  return gothicGrid;
}

// A curved checked shell around Fatemeh's torso. Its front panel has a true sweetheart edge: a low center dip,
// two rounded bust lobes and a narrow glimpse of the tattoo, while the fabric stays closed below the neckline.
function addFatemehGridBodice(parent, fabric, skin) {
  const topY = 1.655;
  const bottomY = 1.105;
  const rows = 40;
  const columns = 96;
  const positions = [];
  const uvs = [];
  const indices = [];
  const radiusAt = (y) => 0.26 + 0.05 * ((topY - y) / (topY - bottomY));
  // The top edge is sampled across the front half-width: a slight center dip, two rounded heart lobes,
  // then a rise toward the shoulders. Below the dip the checked front is fully joined.
  const neckline = [[0, 0.003]];
  for (let i = 0; i <= 32; i += 1) {
    const halfWidth = 0.255 * i / 32;
    const lobe = 0.02 * Math.exp(-(((halfWidth - 0.09) / 0.06) ** 2));
    const t = halfWidth / 0.255;
    const edgeY = 1.555 + 0.1 * t * t + lobe;
    neckline.push([(edgeY - bottomY) / (topY - bottomY), Math.max(0.003, halfWidth)]);
  }
  const openingAt = (y) => {
    const v = (y - bottomY) / (topY - bottomY);
    for (let i = 1; i < neckline.length; i += 1) {
      const [end, width] = neckline[i];
      if (v > end) continue;
      const [start, from] = neckline[i - 1];
      const t = (v - start) / (end - start);
      const smooth = t * t * (3 - 2 * t);
      return from + (width - from) * smooth;
    }
    return neckline[neckline.length - 1][1];
  };

  for (let row = 0; row <= rows; row += 1) {
    const v = row / rows;
    const y = bottomY + v * (topY - bottomY);
    const radius = radiusAt(y);
    const gap = Math.asin(Math.min(0.95, openingAt(y) / radius));
    const shellRadius = radius + 0.022;
    for (let col = 0; col <= columns; col += 1) {
      const u = col / columns;
      const angle = gap + u * (TAU - 2 * gap);
      positions.push(shellRadius * Math.sin(angle), y, shellRadius * 0.8 * Math.cos(angle));
      uvs.push(u, v);
    }
  }
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < columns; col += 1) {
      const a = row * (columns + 1) + col;
      const b = a + columns + 1;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const shell = new THREE.Mesh(geometry, fabric);
  shell.name = 'fatemeh-gothic-grid-bodice';
  parent.add(shell);

  // A small skin inset is the only visible opening; the checked base beneath the shell keeps the torso covered
  // even if a distant or low-resolution draw loses a few shell pixels.
  const insetTop = topY - 0.003;
  const insetBottom = 1.555;
  const insetRows = 24;
  const insetColumns = 16;
  const insetPositions = [];
  const insetIndices = [];
  for (let row = 0; row <= insetRows; row += 1) {
    const v = row / insetRows;
    const y = insetBottom + v * (insetTop - insetBottom);
    const halfWidth = Math.min(0.12, Math.max(0, openingAt(y) - 0.008) * 0.9);
    const frontRadius = radiusAt(y) + 0.012;
    for (let col = 0; col <= insetColumns; col += 1) {
      const u = col / insetColumns;
      const x = (u * 2 - 1) * halfWidth;
      const z = 0.8 * Math.sqrt(Math.max(0, frontRadius * frontRadius - x * x));
      insetPositions.push(x, y, z);
    }
  }
  for (let row = 0; row < insetRows; row += 1) {
    for (let col = 0; col < insetColumns; col += 1) {
      const a = row * (insetColumns + 1) + col;
      const b = a + insetColumns + 1;
      insetIndices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const insetGeometry = new THREE.BufferGeometry();
  insetGeometry.setAttribute('position', new THREE.Float32BufferAttribute(insetPositions, 3));
  insetGeometry.setIndex(insetIndices);
  insetGeometry.computeVertexNormals();
  const inset = new THREE.Mesh(insetGeometry, skin);
  inset.name = 'fatemeh-sweetheart-skin-peek';
  parent.add(inset);

  const edgeMat = physMat({ color: '#aaa5ae', roughness: 0.72 });
  [-1, 1].forEach((side) => {
    const edge = [];
    for (let i = 0; i <= 40; i += 1) {
      const v = i / 40;
      const y = topY - v * (topY - bottomY);
      const radius = radiusAt(y);
      const inner = openingAt(y);
      if (inner <= 0.004) continue; // Keep piping only on the sweetheart curve, not down the closed bodice.
      const shellRadius = radius + 0.027;
      const x = side * (inner / radius) * shellRadius;
      const z = 0.8 * Math.sqrt(Math.max(0, shellRadius * shellRadius - x * x));
      edge.push(new THREE.Vector3(x, y, z));
    }
    const seam = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge, false, 'centripetal'), 48, 0.0024, 6, false), edgeMat);
    seam.name = `fatemeh-sweetheart-neckline-${side}`;
    parent.add(seam);
  });
  return shell;
}

function makeFatemehBoot(leatherMat, soleMat, cuffMat) {
  const boot = new THREE.Group();
  boot.name = 'fatemeh-leather-boot';
  const sole = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.024, 0.31), soleMat);
  sole.position.set(0, -0.047, 0.025);
  boot.add(sole);
  const heel = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.045, 0.09), soleMat);
  heel.position.set(0, -0.034, -0.075);
  boot.add(heel);
  const toe = new THREE.Mesh(new THREE.SphereGeometry(0.09, 18, 12), leatherMat);
  toe.position.set(0, -0.004, 0.025);
  toe.scale.set(0.98, 0.62, 1.55);
  boot.add(toe);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.071, 0.084, 0.37, 20), leatherMat);
  shaft.position.set(0, 0.19, -0.035);
  boot.add(shaft);
  const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.073, 0.006, 7, 24), cuffMat);
  cuff.rotation.x = Math.PI / 2;
  cuff.position.set(0, 0.36, -0.035);
  boot.add(cuff);

  const addLace = (a, b) => {
    const delta = new THREE.Vector3().subVectors(b, a);
    const length = delta.length();
    const lace = new THREE.Mesh(new THREE.CylinderGeometry(0.0024, 0.0024, length, 6), cuffMat);
    lace.position.copy(a).add(b).multiplyScalar(0.5);
    lace.quaternion.setFromUnitVectors(up, delta.normalize());
    boot.add(lace);
  };
  for (let row = 0; row < 4; row += 1) {
    const y0 = 0.065 + row * 0.056;
    const y1 = y0 + 0.056;
    const left = new THREE.Vector3(-0.027, y0, 0.051);
    const right = new THREE.Vector3(0.027, y0, 0.051);
    const nextLeft = new THREE.Vector3(-0.027, y1, 0.051);
    const nextRight = new THREE.Vector3(0.027, y1, 0.051);
    addLace(left, nextRight);
    addLace(right, nextLeft);
  }
  mergeStaticMeshes(boot, { ignoreConflicts: true, keepOrder: true });
  return boot;
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// A smooth ribbon that follows a list of points (in the space of its parent). It is rebuilt
// each frame from the hair joints, so the hair reads as one flowing strand, not as beads.
function createRibbon(material, radialSegs = 8, spine = 14, braid = null) {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array((spine + 1) * (radialSegs + 1) * 3);
  const indices = [];
  for (let i = 0; i < spine; i += 1) {
    for (let j = 0; j < radialSegs; j += 1) {
      const a = i * (radialSegs + 1) + j;
      const b = (i + 1) * (radialSegs + 1) + j;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  geometry.setIndex(indices);
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  const ref = new THREE.Vector3(1, 0, 0);
  const alt = new THREE.Vector3(0, 0, 1);
  const T = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();

  function update(points, r0, r1) {
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
    const pts = curve.getSpacedPoints(spine);
    for (let i = 0; i <= spine; i += 1) {
      const p = pts[i];
      T.subVectors(pts[Math.min(spine, i + 1)], pts[Math.max(0, i - 1)]).normalize();
      N.crossVectors(T, Math.abs(T.x) > 0.9 ? alt : ref).normalize();
      B.crossVectors(T, N).normalize();
      const r = THREE.MathUtils.lerp(r0, r1, i / spine);
      for (let j = 0; j <= radialSegs; j += 1) {
        const a = (j / radialSegs) * Math.PI * 2;
        // a braid: the radius swells and thins in two diagonal strands that twist along the hair
        const rr = braid ? 1 + braid.amp * Math.cos(2 * a + braid.freq * i) : 1;
        const c = Math.cos(a) * r * rr;
        const d = Math.sin(a) * r * rr;
        const k = (i * (radialSegs + 1) + j) * 3;
        positions[k] = p.x + c * N.x + d * B.x;
        positions[k + 1] = p.y + c * N.y + d * B.y;
        positions[k + 2] = p.z + c * N.z + d * B.z;
      }
    }
    geometry.attributes.position.needsUpdate = true;
    geometry.computeVertexNormals();
    return pts[spine];
  }

  return { mesh, update };
}

// A chain of hinged joints that hangs from `anchor`. Each joint is a spring pulled toward its
// rest angle, damped, and pushed by the head's acceleration, so the hair lags behind every move.
// The hair itself is a smooth ribbon that follows the joints.
function createHairChain({ parent, anchor, lengths, radii, rest, stiffness, damping, drive, material, braid = null }) {
  const base = new THREE.Group();
  base.position.set(anchor.x, anchor.y, anchor.z);
  parent.add(base);
  const joints = [];
  let owner = base;
  lengths.forEach((len, i) => {
    const g = new THREE.Group();
    if (i > 0) g.position.y = -lengths[i - 1];
    owner.add(g);
    joints.push({
      g,
      len,
      ax: 0,
      az: 0,
      vx: 0,
      vz: 0,
      // the rest pose is spread over the segments, so the whole chain hangs in a curve
      restX: i === 0 ? rest.x : rest.x * 0.2,
      restZ: i === 0 ? rest.z : rest.z * 0.5,
      k: stiffness * (1 - 0.12 * i),
      drive: drive * (1 + 0.45 * i),
    });
    owner = g;
  });

  const ribbon = createRibbon(material, 12, 22, braid);
  base.add(ribbon.mesh);
  const inv = new THREE.Matrix4();
  const tmp = new THREE.Vector3();
  const tip = new THREE.Vector3();
  const tipCap = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), material);
  base.add(tipCap);
  const r0 = radii[0];
  const r1 = radii[radii.length - 1] * 0.6;

  function step(dt, accLocal, sway) {
    const d = Math.min(dt, 0.05);
    joints.forEach((j, i) => {
      const targetX = j.restX + sway * (i === 0 ? 1 : 0.5);
      j.vx += (-j.k * (j.ax - targetX) - damping * j.vx + j.drive * accLocal.z) * d;
      j.vz += (-j.k * (j.az - j.restZ) - damping * j.vz - j.drive * accLocal.x) * d;
      j.ax = clamp(j.ax + j.vx * d, -HAIR_LIMIT, HAIR_LIMIT);
      j.az = clamp(j.az + j.vz * d, -HAIR_LIMIT, HAIR_LIMIT);
      j.g.rotation.set(j.ax, 0, j.az);
    });

    // Joint pivots and the tip, in the chain's own space
    let top = base;
    while (top.parent) top = top.parent;
    top.updateMatrixWorld(true);
    inv.copy(base.matrixWorld).invert();
    const last = joints[joints.length - 1];
    const pts = [new THREE.Vector3(0, 0, 0)];
    joints.forEach((j, i) => {
      if (i === 0) return;
      j.g.getWorldPosition(tmp).applyMatrix4(inv);
      pts.push(tmp.clone());
    });
    tip.set(0, -last.len, 0);
    last.g.localToWorld(tip).applyMatrix4(inv);
    pts.push(tip.clone());
    const end = ribbon.update(pts, r0, r1);
    tipCap.position.copy(end);
    tipCap.scale.setScalar(r1);
  }

  return { step, end: joints[joints.length - 1].g, angles: () => joints.map((j) => [+j.ax.toFixed(3), +j.az.toFixed(3)]) };
}

// A princess tiara that wraps across the front of the head, above the bangs: a curved gold band
// with a row of points (the tallest in the middle, with a pink jewel), blue gems and pearls.
function addTiara(head, goldMat) {
  const R = HER_LIKE ? 0.25 : 0.29; // distance from the head centre (her own hair lies flatter than the bangs)
  const TH = 0.6; // polar angle from the crown: it sits above the bangs
  const onBand = (a, r = R) => {
    const s = Math.sin(TH);
    return new THREE.Vector3(r * s * Math.sin(a), r * Math.cos(TH), r * s * Math.cos(a));
  };
  const span = 1.5;
  const band = onBand;
  const bandPts = [];
  for (let i = 0; i <= 8; i += 1) bandPts.push(band(-span + (i / 8) * span * 2));
  head.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bandPts), 40, 0.013, 8, false), goldMat));

  const gemPink = physMat({ color: '#ffa8c4', roughness: 0.18, metalness: 0.1, emissive: '#5c1830', emissiveIntensity: 0.4 });
  const gemBlue = physMat({ color: '#8ec5ff', roughness: 0.2, metalness: 0.1 });
  const pearlMat = physMat({ color: '#fff6ee', roughness: 0.3 });
  const up = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3();
  const quat = new THREE.Quaternion();

  // Points: tallest in the middle, shorter toward the sides
  const points = [
    { a: -0.9, h: 0.075, r: 0.02 },
    { a: -0.45, h: 0.09, r: 0.022 },
    { a: 0, h: 0.14, r: 0.03 },
    { a: 0.45, h: 0.09, r: 0.022 },
    { a: 0.9, h: 0.075, r: 0.02 },
  ];
  points.forEach(({ a, h, r }) => {
    const base = onBand(a, R - 0.004);
    dir.copy(base).normalize();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 10).translate(0, h / 2, 0), goldMat);
    quat.setFromUnitVectors(up, dir);
    cone.quaternion.copy(quat);
    cone.position.copy(base);
    head.add(cone);
    const tip = base.clone().addScaledVector(dir, h);
    const gem = new THREE.Mesh(new THREE.SphereGeometry(a === 0 ? 0.022 : 0.012, 12, 10), a === 0 ? gemPink : gemBlue);
    gem.position.copy(tip);
    head.add(gem);
  });

  // Pearls between the points, on the band
  [-1.12, -0.68, -0.22, 0.22, 0.68, 1.12].forEach((a) => {
    const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), pearlMat);
    pearl.position.copy(onBand(a));
    head.add(pearl);
  });
}

// The walking princess (you) and the boy who follows her and holds her hand.
// Her front is +z; her two braids hang down her back (-z).
export function createCouple(dressColor, rooms = []) {
  const beds = rooms.map(bedAt), companion = new THREE.Vector3();
  // A guest is not the princess, so she is not dressed as one: see src/guest.js. The two differences are
  // made here, at the two places that build them, rather than by a setting of colours alone -- a tiara is
  // geometry, not a colour, and so is a bow tie.
  const nazanin = edition.id === 'nazi';
  const birthdayTattoo = edition.id === 'nocturnal-think';
  const birthdayFatemeh = birthdayTattoo && guest && HER_LIKE?.gothic === true;
  const birthdayMahshid = birthdayTattoo && guest && HIS_LIKE?.feminine === true;
  const birthdayCharacterPair = birthdayFatemeh && birthdayMahshid;
  const helmetAccent = edition.motorbike?.color ?? '#42e500';
  const gothicSkirtScale = birthdayTattoo ? 0.68 : 1;
  const herDress = guest ? GUEST_LOOK.her.dress : dressColor;
  const herHair = guest ? (CHAR.guestHair ?? GUEST_LOOK.her.hair) : HAIR;
  const root = new THREE.Group();
  const body = new THREE.Group(); // bobs and sways while walking
  body.scale.setScalar(PRINCESS_SCALE);
  root.add(body);

  // The family's satin keeps its colored jacquard; guests wear plain fabric, except Fatemeh's birthday look,
  // whose fine pale grid is painted into the cloth itself.
  const dressMat = physMat({
    color: birthdayTattoo ? '#ffffff' : herDress,
    map: birthdayTattoo ? gothicGridTexture() : guest ? null : clothWeave('satin', 3),
    roughness: birthdayTattoo ? 0.62 : guest ? 0.62 : 0.44,
    side: THREE.DoubleSide,
    sheen: birthdayTattoo ? 0.22 : guest ? 0.3 : 1,
    sheenColor: new THREE.Color(birthdayTattoo ? '#5c5661' : guest ? GUEST_LOOK.her.dressDeep : CHAR.dressLight),
    sheenRoughness: 0.42,
    normalMap: guest ? null : surfaceNormal('satin', 5),
    normalScale: new THREE.Vector2(0.34, 0.34),
  });
  const pinkGemMatBody = physMat({ color: '#ff6f9d', roughness: 0.08, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.03, emissive: '#4a1226', emissiveIntensity: 0.35 });
  // Skin: warm, a little subsurface-looking. Clearcoat alone made it plasticky; a low sheen and a
  // slightly rosier sheen colour read as skin instead.
  const skinMat = physMat({
    color: SKIN, roughness: 0.58, sheen: 0.4, sheenColor: new THREE.Color('#ffab92'), sheenRoughness: 0.75,
    clearcoat: 0.06, clearcoatRoughness: 0.55,
  });
  // Mahshid's portrait has a warmer, deeper complexion than the shared storybook palette. Keep that tint on
  // her fallback rig only; the loaded reference GLB uses the same edition-specific color.
  const boySkinMat = guest && GUEST_LOOK.him.skin ? physMat({
    color: GUEST_LOOK.him.skin, roughness: 0.62, sheen: 0.32, sheenColor: new THREE.Color('#d28e7e'), sheenRoughness: 0.8,
    clearcoat: 0.04, clearcoatRoughness: 0.6,
  }) : skinMat;
  const hairMat = physMat({
    color: herHair, roughness: 0.34, clearcoat: 0.45, clearcoatRoughness: 0.3,
    sheen: 0.5, sheenColor: new THREE.Color(CHAR.hairSheen), sheenRoughness: 0.45,
    normalMap: surfaceNormal('strands', 2), normalScale: new THREE.Vector2(0.4, 0.4),
  });
  const goldMat = physMat({ color: CHAR.gold, metalness: 1, roughness: 0.18, clearcoat: 0.5, clearcoatRoughness: 0.12 });
  const shoeMat = physMat({ color: CHAR.shoe, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.07 });
  const gothicBootMat = birthdayTattoo ? physMat({ color: GUEST_LOOK.her.shoe, roughness: 0.26, clearcoat: 0.92, clearcoatRoughness: 0.16 }) : null;
  const gothicSoleMat = birthdayTattoo ? physMat({ color: '#08080c', roughness: 0.38, clearcoat: 0.35 }) : null;
  const gothicBootCuffMat = birthdayTattoo ? physMat({ color: '#77717d', roughness: 0.44, metalness: 0.2 }) : null;

  // Skirt: a lathe with a soft bell shape. Her feet move under it while she walks.
  const skirtProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.72, 0.0),
    new THREE.Vector2(0.58, 0.55),
    new THREE.Vector2(0.38, 0.98),
    new THREE.Vector2(0.3, 1.1),
  ];
  // A guest's dress is plain: no lace, no pearls, no sash -- those are the princess's trim. The materials are
  // still made (the skirt asks for them), but nothing is added to the dress.
  const dressDet = dressMaterials();
  const skirt = createSkirt(dressMat, guest ? null : dressDet.lace, { embroidery: !guest, crystals: !guest, lightweight: nazanin });
  skirt.position.y = 0.12;
  body.add(skirt);

  // The storybook dresses use a light petticoat; Fatemeh's checked gothic skirt hides it and falls above her boots.
  const petticoat = new THREE.Mesh(
    new THREE.LatheGeometry(skirtProfile.map((p) => new THREE.Vector2(p.x * 0.93, p.y * 0.97)), 112),
    physMat({ color: birthdayTattoo ? '#17151a' : CHAR.petticoat, roughness: 0.68, side: THREE.DoubleSide, map: birthdayTattoo ? null : clothWeave('satin', 4), sheen: 0.7, sheenColor: new THREE.Color('#ffffff'), sheenRoughness: 0.5 }),
  );
  petticoat.position.y = 0.1;
  petticoat.visible = !birthdayTattoo;
  body.add(petticoat);
  const petLaceMat = physMat({ color: birthdayTattoo ? '#c4bec8' : CHAR.lace, roughness: 0.55, sheen: 1, sheenColor: new THREE.Color('#ffffff'), sheenRoughness: 0.45 });
  if (!guest) {
    const hem = part(new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.024, 12, 120), petLaceMat), body, 0, 0.13, 0);
    hem.rotation.x = Math.PI / 2;
    addHemPearls(body, dressDet.pearl);
  }

  // Gather the entire skirt, lace and hem under one waist-level pivot. This lets
  // the dress settle onto the seat without squashing her head and torso.
  const skirtPose = new THREE.Group();
  skirtPose.position.y = 1.1;
  skirtPose.scale.y = gothicSkirtScale;
  const skirtParts = [...body.children];
  body.add(skirtPose);
  skirtParts.forEach((part) => {
    body.remove(part);
    part.position.y -= skirtPose.position.y;
    skirtPose.add(part);
  });

  // A sash at the waist with a bow at the back -- the princess's, not the guest's.
  // A warm, saturated sash: it has to separate from the dress, which is already pink-red.
  if (!guest) {
    const sashMat = physMat({ color: CHAR.sash, roughness: 0.26, sheen: 0.9, sheenColor: new THREE.Color('#ffe0ec'), sheenRoughness: 0.35, map: clothWeave('satin', 2) });
    const sash = part(new THREE.Mesh(new THREE.TorusGeometry(0.275, 0.034, 10, 40), sashMat), body, 0, 1.19, 0);
    sash.rotation.x = Math.PI / 2;
    [-1, 1].forEach((side) => {
      const loop = part(new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), sashMat), body, side * 0.06, 1.19, -0.3);
      loop.scale.set(0.9, 0.6, 0.45);
    });
    part(new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), sashMat), body, 0, 1.19, -0.31);
  }

  const feet = [];
  const boots = [];
  const shoeRest = [-0.14, 0.14];
  shoeRest.forEach((x) => {
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), shoeMat);
    shoe.scale.set(1, 0.55, 1.5);
    part(shoe, body, x, 0.06, 0.12);
    feet.push(shoe);
    if (birthdayTattoo) {
      shoe.visible = false;
      const boot = makeFatemehBoot(gothicBootMat, gothicSoleMat, gothicBootCuffMat);
      boot.position.copy(shoe.position);
      body.add(boot);
      boots.push(boot);
    }
  });

  let gothicLegs = null;
  if (birthdayTattoo) {
    const tightsMat = physMat({ color: '#1b181e', roughness: 0.82 });
    const legGeo = new THREE.CylinderGeometry(1, 0.88, 1, 12);
    const group = new THREE.Group();
    group.name = 'fatemeh-gothic-tights';
    const legs = [-1, 1].map(() => ({ thigh: new THREE.Mesh(legGeo, tightsMat), shin: new THREE.Mesh(legGeo, tightsMat) }));
    legs.forEach((leg) => group.add(leg.thigh, leg.shin));
    body.add(group);
    gothicLegs = { legs, group };
    poseHerLegs(gothicLegs, feet, 0);
  }

  // The checked bodice meets in front below a sweetheart neckline; only the tattoo's upper tip peeks above its edge.
  const bodiceMat = birthdayTattoo || nazanin ? dressMat : skinMat;
  const bodice = part(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.31, 0.55, 20), bodiceMat), body, 0, 1.38, 0);
  bodice.scale.z = 0.8;
  if (birthdayTattoo) {
    addFatemehGridBodice(body, dressMat, skinMat);
    addFatemehTattoo(body);
  }
  if (!guest) addBodiceDetail(body, dressDet, nazanin);
  part(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.12, 12), skinMat), body, 0, 1.72, 0);
  // A gold choker with a pink pendant: hers, not the guest's (the guest's only jewellery is the earrings,
  // which are part of the face rather than the dress).
  if (!guest) {
    const choker = part(new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.012, 8, 28), goldMat), body, 0, 1.68, 0);
    choker.rotation.x = Math.PI / 2;
    part(new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), pinkGemMatBody), body, 0, 1.56, 0.22);
  }

  // How far her flower arm is swung out from her side (0 = the normal walk, 1 = holding a bouquet).
  // Set from the game when she buys roses; see flowerArmPose() in src/flower-shop.js.
  let flowerPose = 0;
  let delight = 0;
  const arms = [];
  [-1, 1].forEach((side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.3, 1.6, 0);
    body.add(pivot);
    part(new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.42, 8, 16), dressMat), pivot, 0, -0.25, 0.02);
    part(new THREE.Mesh(new THREE.SphereGeometry(0.08, 18, 14), skinMat), pivot, 0, -0.5, 0.03);
    arms.push(pivot);
  });

  // Puffed sleeves with a lace cuff, on both arms
  const puffs = []; // [inner (his side), outer]: where a bird can stand, see perchPoints()
  arms.forEach((pv) => {
    const puff = part(new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), dressMat), pv, 0, -0.02, 0);
    puff.scale.set(birthdayTattoo ? 0.82 : 1, birthdayTattoo ? 0.78 : 0.85, birthdayTattoo ? 0.82 : 1);
    puffs.push(puff);
    const cuff = part(new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.014, 8, 20), petLaceMat), pv, 0, -0.4, 0);
    cuff.rotation.x = Math.PI / 2;
  });

  // The arm on the boy's side reaches out to hold his hand
  const handL = new THREE.Object3D();
  handL.position.set(0, -0.5, 0.03);
  arms[0].add(handL);

  // Her free hand stays empty until she buys flowers at the castle shop; no default red prop is attached.
  // `handBouquet` is the group a bought rose is added to. See src/flower-shop.js.
  const handBouquet = new THREE.Group();
  handBouquet.position.set(0.06, -0.5, 0.06);
  // Tilted out to her side, not in: a positive z rotation would lay the blooms against her bodice
  // Tilted up and FORWARD (a positive x rotation brings the blooms round to her front; negative
  // lays them along her back) and out to her side (negative z). With a shallower tilt the stem of
  // her own rose grazed the waist of her dress.
  handBouquet.rotation.set(0.42, 0, -0.36);
  arms[1].add(handBouquet);


  const head = part(new THREE.Mesh(new THREE.SphereGeometry(0.22, 40, 28), skinMat), body, 0, 2.0, 0);
  let princessBlinks;
  if (nazanin) head.scale.set(0.96, 1.055, 1);
  if (HER_LIKE) {
    // her own hair and face, after the photographs (src/likeness.js)
    addHerHair(head, HER_LIKE, 0.22);
    princessBlinks = addHerFace(head, HER_LIKE, 0.22, skinMat);
  } else {
    // Hair covers the crown and the back of the head, so the face stays visible
    part(new THREE.Mesh(new THREE.SphereGeometry(0.245, 40, 28, 0, Math.PI * 2, 0, Math.PI * 0.36), hairMat), head, 0, 0.03, 0);
    // Back of the head: a hair shell over the back half of the skull, down to the nape.
    // phi in [PI, 2PI] is the back (z <= 0), so no skin shows from behind.
    part(new THREE.Mesh(new THREE.SphereGeometry(0.252, 40, 28, Math.PI, Math.PI, 0, Math.PI * 0.62), hairMat), head, 0, 0, 0);
    addPrincessHairDetail(head, hairMat, 0.245);
    princessBlinks = addPrincessFace(head);
  }
  // A guest wears no tiara: the crown is what makes her the princess of this story, and the guests are not.
  const tiaraFrom = head.children.length;
  if (!guest) addTiara(head, goldMat);
  // hidden while she wears an outfit of her own (setOutfit): gathered in one group at the same place among the
  // head's parts, so it is drawn in the same order and can be welded as a piece of its own
  const tiaraParts = [];
  if (head.children.length > tiaraFrom) {
    const tiara = new THREE.Group();
    tiara.name = 'tiara';
    const parts = head.children.slice(tiaraFrom);
    parts.forEach((p) => head.remove(p));
    tiara.add(...parts);
    tiara.parent = head;
    head.children.splice(tiaraFrom, 0, tiara);
    tiaraParts.push(tiara);
  }

  // Earrings: gold studs with a pink drop
  const pinkGemMat = physMat({ color: '#ff5f8f', roughness: 0.08, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.03, emissive: '#3a0f1f' });
  // (a likeness can ask for her own earrings instead: a small metal drop in its colour)
  const earMetal = HER_LIKE?.earring ? physMat({ color: HER_LIKE.earring, metalness: 1, roughness: 0.2 }) : null;
  [-1, 1].forEach((side) => {
    part(new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 8), earMetal ?? goldMat), head, side * 0.216, -0.03, 0);
    part(new THREE.Mesh(new THREE.SphereGeometry(earMetal ? 0.013 : 0.02, 10, 8), earMetal ?? pinkGemMat), head, side * 0.222, earMetal ? -0.06 : -0.075, 0);
  });
  // A small pink bow on the side of the hair. A guest has her hair down and plain, so no bow.
  if (!guest) {
    const bowMat = physMat({ color: '#ffa8c4', roughness: 0.32, sheen: 0.7, sheenColor: new THREE.Color('#ffe0ec'), clearcoat: 0.5, clearcoatRoughness: 0.2 });
    // (a likeness has her own hair, which has no bow in it)
    if (!HER_LIKE) [-1, 1].forEach((side) => {
      const loop = part(new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), bowMat), head, 0.2 + side * 0.03, 0.13, 0.12);
      loop.scale.set(1, 0.6, 0.5);
      loop.rotation.z = side * 0.5;
    });
    if (!HER_LIKE) part(new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), bowMat), head, 0.2, 0.13, 0.125);
  }

  // Two braids down her back. Each is a physics chain with a braided ribbon and a pink tie at the end
  const tieMat = physMat({ color: '#ffa8c4', roughness: 0.32, sheen: 0.7, sheenColor: new THREE.Color('#ffe0ec'), clearcoat: 0.5, clearcoatRoughness: 0.2 });
  // (a likeness wears her hair down, so there are no braids)
  const braidFrom = head.children.length;
  const braids = (HER_LIKE ? [] : [-1, 1]).map((side) => {
    const braid = createHairChain({
      parent: head,
      anchor: { x: side * 0.17, y: 0.02, z: -0.13 },
      lengths: [0.13, 0.13, 0.125, 0.12, 0.115],
      radii: [0.064, 0.064, 0.061, 0.058, 0.054],
      rest: { x: 0.1, z: side * 0.12 },
      stiffness: 30,
      damping: 4.5,
      drive: 2.2,
      material: hairMat,
      braid: { amp: 0.2, freq: 0.9 },
    });
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.018, 8, 18), tieMat);
    tie.rotation.x = Math.PI / 2;
    tie.position.y = -0.1;
    braid.end.add(tie);
    return braid;
  });
  const braidParts = head.children.slice(braidFrom); // physics chains: they move every frame

  // Fatemeh and Mahshid get matching green-and-black helmets only in their birthday edition. They are attached
  // to each head, and their visibility follows the eased riding pose below, so the shell moves with the rider.
  const princessHelmet = birthdayTattoo ? createRideHelmet({ accent: helmetAccent, scale: 0.22 / 0.23 }) : null;
  if (princessHelmet) {
    princessHelmet.position.set(0, 0.015, -0.005);
    princessHelmet.userData.rider = 'fatemeh';
    head.add(princessHelmet);
  }

  // ----- the boy: his own group, moved to his place beside her each frame -----
  const boy = new THREE.Group();
  boy.name = 'boy';
  root.add(boy);
  // Who is who. The body above is the one the name and the stick depend on: the cats follow the character in
  // front, the footprint trail spawns under the feet in front, and the decorations are measured from the head
  // in front. A guest can walk in as the boy (see setSwap below), and then that character is the one standing
  // here -- so the labels move with the role. The family's house never swaps.
  let leadName = 'princess';
  let secondName = 'boy';
  // His coat: a slate blue with a real tweed on both slots, so it is cloth at arm's length and does not
  // read as a silhouette beside her.
  // A guest wears a suit: coat and trousers in one cloth, no tweed, no epaulettes, a plain tie instead of a
  // bow tie. Everything below reads `guest` and leaves the family's boy exactly as he was.
  const leatherGuest = guest && GUEST_LOOK.him.leather;
  const coatMat = physMat(guest
    ? { color: GUEST_LOOK.him.suit, roughness: leatherGuest ? 0.24 : 0.52, clearcoat: leatherGuest ? 0.92 : 0.5, clearcoatRoughness: leatherGuest ? 0.16 : 0.3, sheen: 0.55, sheenColor: new THREE.Color(GUEST_LOOK.him.suitLight), sheenRoughness: 0.28 }
    : { color: COAT, roughness: 0.54, sheen: 0.85, sheenColor: new THREE.Color(CHAR.coatLight), sheenRoughness: 0.42, map: clothWeave('tweed', 5), normalMap: surfaceNormal('tweed', 4), normalScale: new THREE.Vector2(0.5, 0.5) });
  const pantsMat = physMat(guest
    ? { color: GUEST_LOOK.him.suit, roughness: leatherGuest ? 0.27 : 0.58, clearcoat: leatherGuest ? 0.82 : 0.4, clearcoatRoughness: 0.18, sheen: 0.5, sheenColor: new THREE.Color(GUEST_LOOK.him.suitLight), sheenRoughness: 0.3 }
    : { color: PANTS, roughness: 0.62, sheen: 0.5, sheenColor: new THREE.Color('#55608c'), sheenRoughness: 0.5, map: clothWeave('tweed', 9), normalMap: surfaceNormal('tweed', 8), normalScale: new THREE.Vector2(0.35, 0.35) });
  const boyHairMat = physMat({ color: guest ? GUEST_LOOK.him.hair : CHAR.boyHair, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3, sheen: 0.4, sheenColor: new THREE.Color('#8a5a44'), sheenRoughness: 0.5, normalMap: surfaceNormal('curl', 1), normalScale: new THREE.Vector2(0.42, 0.42) });
  const boyHairLightMat = physMat({ color: guest ? '#3a2a22' : CHAR.boyHairLight, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3, sheen: 0.45, sheenColor: new THREE.Color('#c08464'), sheenRoughness: 0.5, normalMap: surfaceNormal('curl', 1), normalScale: new THREE.Vector2(0.42, 0.42) });
  const boyBody = new THREE.Group();
  boy.add(boyBody);
  const torso = part(new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 0.55, 12, 32), coatMat), boyBody, 0, 1.05, 0);
  const boyHead = part(new THREE.Mesh(new THREE.SphereGeometry(0.23, 40, 28), boySkinMat), boyBody, 0, 1.75, 0);
  let boyBlinks;
  if (HIS_LIKE?.feminine) {
    // Some guest editions have two female protagonists; use the same illustrated face and long-hair treatment
    // for the second character while preserving the shared movement rig.
    addHerHair(boyHead, HIS_LIKE, 0.23);
    boyBlinks = addHerFace(boyHead, HIS_LIKE, 0.23, boySkinMat);
  } else if (HIS_LIKE) {
    // his own hair and face, after the photographs (src/likeness.js)
    addHisHair(boyHead, HIS_LIKE, 0.23, boyHairMat);
    boyBlinks = addHisFace(boyHead, HIS_LIKE, 0.23, boySkinMat);
  } else {
    addBoyHair(boyHead, boyHairMat, boyHairLightMat, 0.235);
    boyBlinks = addBoyFace(boyHead, boySkinMat);
  }
  const boyHelmet = birthdayTattoo ? createRideHelmet({ accent: helmetAccent }) : null;
  if (boyHelmet) {
    boyHelmet.position.set(0, 0.015, -0.005);
    boyHelmet.userData.rider = 'mahshid';
    boyHead.add(boyHelmet);
  }
  // Neck, a white collar with a pink bow tie, a dark vest with gold buttons, lapels and a belt
  const boyShirtMat = physMat({ color: guest ? GUEST_LOOK.him.shirt : CHAR.shirt, roughness: 0.48, sheen: 0.4, sheenColor: new THREE.Color('#ffffff'), map: guest ? null : clothWeave('tweed', 8) });
  const vestMat = physMat({ color: guest ? GUEST_LOOK.him.tie : CHAR.vest, roughness: 0.55, sheen: 0.7, sheenColor: new THREE.Color(CHAR.coatLight), sheenRoughness: 0.45, map: guest ? null : clothWeave('tweed', 6), normalMap: guest ? null : surfaceNormal('tweed', 5), normalScale: new THREE.Vector2(0.45, 0.45) });
  const lapelMat = physMat({ color: guest ? GUEST_LOOK.him.suitLight : '#232a49', roughness: leatherGuest ? 0.25 : 0.65, clearcoat: leatherGuest ? 0.9 : 0.2, clearcoatRoughness: 0.17, sheen: 0.5, sheenColor: new THREE.Color(guest ? GUEST_LOOK.him.suitLight : '#5d6b9e'), map: guest ? null : clothWeave('tweed', 10) });
  const goldBtnMat = physMat({ color: CHAR.gold, metalness: 1, roughness: 0.2, clearcoat: 0.4 });
  const beltMat = physMat({ color: CHAR.belt, roughness: 0.45, clearcoat: 0.35, clearcoatRoughness: 0.4, normalMap: surfaceNormal('tweed', 12), normalScale: new THREE.Vector2(0.3, 0.3) });
  const bowTieMat = physMat({ color: CHAR.bowTie, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.18, map: clothWeave('satin', 6) });
  part(new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.2, 12), boySkinMat), boyBody, 0, 1.6, 0);
  [-1, 1].forEach((side) => {
    const collar = part(new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.035, 0.02), boyShirtMat), boyBody, side * 0.065, 1.48, 0.2);
    collar.rotation.z = side * -0.5;
  });
  if (guest) {
    // A tie: one flat blade down the front of the shirt, from the collar to the belt.
    const tieMat = physMat({ color: GUEST_LOOK.him.tie, roughness: 0.4, sheen: 0.6, sheenColor: new THREE.Color('#5b6478') });
    const knot = part(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, 0.03), tieMat), boyBody, 0, 1.44, 0.25);
    knot.rotation.x = 0.1;
    const blade = part(new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.34, 0.02), tieMat), boyBody, 0, 1.26, 0.265);
    blade.rotation.x = 0.04;
  } else {
    [-1, 1].forEach((side) => {
      const wing = part(new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.09, 10), bowTieMat), boyBody, side * 0.045, 1.43, 0.25);
      wing.rotation.z = side * Math.PI / 2;
    });
    part(new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), bowTieMat), boyBody, 0, 1.43, 0.25);
  }
  // The waistcoat with its three gold buttons is the family's boy; a guest's jacket is closed over his shirt.
  if (!guest) {
    part(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.42, 0.04), vestMat), boyBody, 0, 1.15, 0.262);
    [1.22, 1.12, 1.02].forEach((y) => {
      part(new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), goldBtnMat), boyBody, 0, y, 0.29);
    });
  }
  [-1, 1].forEach((side) => {
    const lapel = part(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 0.03), lapelMat), boyBody, side * 0.11, 1.25, 0.27);
    lapel.rotation.z = side * -0.35;
  });
  const belt = part(new THREE.Mesh(new THREE.TorusGeometry(0.272, 0.022, 8, 40), beltMat), boyBody, 0, 0.66, 0);
  belt.rotation.x = Math.PI / 2;
  part(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.02), goldBtnMat), boyBody, 0, 0.66, 0.29);

  // Legs: hip, knee and foot, so the knee bends through each step
  const legs = [];
  const shins = [];
  const soleMat = physMat({ color: '#efe6dc', roughness: 0.6 });
  const shoeLaceMat = physMat({ color: '#ffffff' });
  [-0.13, 0.13].forEach((x) => {
    const hip = new THREE.Group();
    hip.position.set(x, 0.62, 0);
    boyBody.add(hip);
    part(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.31, 18), pantsMat), hip, 0, -0.155, 0);
    const knee = new THREE.Group();
    knee.position.set(0, -0.31, 0);
    hip.add(knee);
    part(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.31, 18), pantsMat), knee, 0, -0.155, 0);
    part(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.26), physMat({ color: SHOE, roughness: 0.35, clearcoat: 0.9, clearcoatRoughness: 0.1 })), knee, 0, -0.335, 0.05);
    part(new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.03, 0.28), soleMat), knee, 0, -0.39, 0.05);
    part(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.014, 0.03), shoeLaceMat), knee, 0, -0.282, 0.12);
    legs.push(hip);
    shins.push(knee);
  });

  // The tailoring that makes a coat a coat. Without it the torso was one flat capsule of slate blue:
  // no lapel line, no pockets, no cuffs, nothing to tell the eye it is wool. These are all small
  // boxes and tori sitting a few millimetres proud of the same capsule.
  {
    const coatTrim = physMat({ color: guest ? GUEST_LOOK.him.suitLight : '#232a49', roughness: leatherGuest ? 0.24 : 0.62, clearcoat: leatherGuest ? 0.92 : 0.2, clearcoatRoughness: 0.16, sheen: 0.6, sheenColor: new THREE.Color(guest ? GUEST_LOOK.him.suitLight : CHAR.coatLight), map: guest ? null : clothWeave('tweed', 8) });
    const brass = physMat({ color: CHAR.gold, metalness: 1, roughness: 0.25 });
    // a front seam down the coat's placket, and the two side seams
    part(new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.62, 0.015), coatTrim), boyBody, 0, 1.1, 0.272);
    // an open notch collar: two flat wedges turned out from the chest
    [-1, 1].forEach((side) => {
      const notch = part(new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.16, 0.015), coatTrim), boyBody, side * 0.11, 1.36, 0.24);
      notch.rotation.z = side * -0.5;
      notch.rotation.y = side * 0.35;
    });
    // flap pockets at the hips, with a button on each
    [-1, 1].forEach((side) => {
      const pocket = part(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.055, 0.02), coatTrim), boyBody, side * 0.15, 0.78, 0.245);
      pocket.rotation.z = side * 0.06;
      part(new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 6), brass), boyBody, side * 0.15, 0.755, 0.262);
    });
    // shoulder epaulettes, so the silhouette has a corner at each shoulder -- the family's boy only: a suit
    // has a plain shoulder.
    if (!guest) {
      [-1, 1].forEach((side) => {
        const ep = part(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.02, 0.1), coatTrim), boyBody, side * 0.2, 1.335, 0.02);
        ep.rotation.z = side * -0.28;
        part(new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), brass), boyBody, side * 0.265, 1.363, 0.02);
      });
    }
    // vent seams at the back, and a half belt across the back of the coat
    part(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.035, 0.02), coatTrim), boyBody, 0, 0.86, -0.262);
    [-1, 1].forEach((side) => {
      part(new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 6), brass), boyBody, side * 0.12, 0.86, -0.272);
    });
  }

  // Free arm (his right) swings against his leg; the inner arm (his left) is stretched to her hand
  const freeArm = new THREE.Group();
  freeArm.position.set(-0.34, 1.35, 0);
  boyBody.add(freeArm);
  part(new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.42, 8, 16), coatMat), freeArm, 0, -0.27, 0);
  // a turned-back cuff in the darker wool, so the sleeve ends in something
  part(new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.06, 14), physMat({ color: '#232a49', roughness: 0.6, map: clothWeave('tweed', 8) })), freeArm, 0, -0.44, 0);
  part(new THREE.Mesh(new THREE.SphereGeometry(0.085, 18, 14), boySkinMat), freeArm, 0, -0.56, 0);

  // His arm on her side, and her arm on his: which side that is depends on where they stand (side_sign), so
  // the arm is placed from the shoulder's own x rather than from a fixed positive one.
  const innerShoulder = new THREE.Vector3(0.34, 1.35, 0);
  const innerArm = new THREE.Mesh(new THREE.CylinderGeometry(ARM_R, ARM_R, 1, 10), coatMat);
  boy.add(innerArm);
  const innerHand = new THREE.Mesh(new THREE.SphereGeometry(0.085, 18, 14), boySkinMat);
  boy.add(innerHand);

  const innerSleeve = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 12), coatMat);
  innerSleeve.visible = false;
  boy.add(innerSleeve);
  const sleeveEnd = new THREE.Vector3();
  const handWorld = new THREE.Vector3();
  const holdShoulderWorld = new THREE.Vector3();
  const holdPointWorld = new THREE.Vector3();
  const handLocal = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const mid = new THREE.Vector3();

  const reachLocal = new THREE.Vector3();
  const hangLocal = new THREE.Vector3();
  const shoulderNow = new THREE.Vector3();
  // Place the inner arm from the boy's shoulder to its target (in boy-local space). The hidden target for the
  // birthday models sits between their inner shoulders; the hand otherwise hangs by his side as he walks.
  function stretchInnerArm(hold, s, walk) {
    if (alone) hold = 0;
    root.updateMatrixWorld(true);
    const fatemehShoulder = birthdayFatemehRig?.bones.get('Shoulder_R');
    const mahshidShoulder = birthdayMahshidRig?.bones.get('Shoulder_L');
    if (birthdayCharacterPair && fatemehShoulder && mahshidShoulder) {
      fatemehShoulder.getWorldPosition(handWorld);
      mahshidShoulder.getWorldPosition(holdShoulderWorld);
      holdPointWorld.copy(handWorld).add(holdShoulderWorld).multiplyScalar(0.5);
      holdPointWorld.y -= HOLD_HAND_DROP;
      boy.worldToLocal(reachLocal.copy(holdPointWorld));
    } else {
      (birthdayFatemehRig?.bones.get('Hand_R') ?? handL).getWorldPosition(handWorld);
      boy.worldToLocal(reachLocal.copy(handWorld));
    }
    hangLocal.set(innerShoulder.x, innerShoulder.y - 0.56, -0.28 * s * walk);
    handLocal.copy(hangLocal).lerp(reachLocal, hold);
    const shoulder = shoulderNow.copy(innerShoulder);
    if (rideAmount > 0.001 && lastBike) {
      // on the bike: from his leaned shoulder to the left grip
      boyBody.updateMatrix();
      shoulder.applyMatrix4(boyBody.matrix);
      lastBike.grips[1].getWorldPosition(handWorld);
      boy.worldToLocal(reachLocal.copy(handWorld));
      handLocal.lerp(reachLocal, rideAmount);
    } else {
      freeArm.scale.y = 1;
    }
    dir.copy(handLocal).sub(shoulder);
    const len = dir.length();
    if (len < 1e-4) return;
    mid.copy(shoulder).add(handLocal).multiplyScalar(0.5);
    innerArm.position.copy(mid);
    innerArm.quaternion.setFromUnitVectors(up, dir.divideScalar(len));
    innerArm.scale.set(1, len, 1);
    innerHand.position.copy(handLocal);
    // a short sleeve (his T-shirt): the top of the same line, from the shoulder a fifth of the way down
    if (innerSleeve.visible) {
      sleeveEnd.copy(shoulder).addScaledVector(dir, Math.min(0.2, len * 0.36));
      placeLimb(innerSleeve, shoulder, sleeveEnd, 0.088);
    }
  }

  // Hair physics: the head's acceleration, in head space, drives the chains
  const headPos = new THREE.Vector3();
  const prevHead = new THREE.Vector3();
  const vel = new THREE.Vector3();
  const prevVel = new THREE.Vector3();
  const raw = new THREE.Vector3();
  const smooth = new THREE.Vector3();
  const accLocal = new THREE.Vector3();
  const headQ = new THREE.Quaternion();
  let hairReady = false;

  function updateHair(dt, sway) {
    head.getWorldPosition(headPos);
    if (!hairReady) {
      prevHead.copy(headPos);
      hairReady = true;
      return;
    }
    if (dt < 1e-4) return;
    vel.copy(headPos).sub(prevHead).divideScalar(dt);
    raw.copy(vel).sub(prevVel).divideScalar(dt);
    if (raw.length() > 40) raw.setLength(40);
    smooth.lerp(raw, Math.min(1, dt * 10));
    prevHead.copy(headPos);
    prevVel.copy(vel);
    head.getWorldQuaternion(headQ).invert();
    accLocal.copy(smooth).applyQuaternion(headQ);
    braids.forEach((braid) => braid.step(dt, accLocal, sway));
  }

  // ----- movement state -----
  const prevRoot = new THREE.Vector3();
  const rootPos = new THREE.Vector3();
  const boyTarget = new THREE.Vector3();
  const boyWorld = new THREE.Vector3();
  const offsetLocal = new THREE.Vector3();
  let boyYaw = 0;
  let rootReady = false;
  // +1 puts him beside her right hand, -1 beside his left. -1 is a guest who walks in as the boy (setSwap).
  let side_sign = 1;
  // A guest walks in alone: the second character is hidden and its place beside her is emptied (setSwap). The
  // family's house has the two of them, so this is false for it and every line below that reads it is a no-op.
  let alone = false;
  let activeBoy = false; // when Mahshid is selected, she leads and Fatemeh follows beside her
  // Where the second character stands, a step behind and to one side. Written once here and looked at every
  // frame, so a swap made after this line (and after the model is built) is picked up on the next frame.
  const offset = new THREE.Vector3(-FOLLOW_SIDE, 0, -FOLLOW_BACK);
  function sideOf(back, hold, sit) {
    offset.x = side_sign * -THREE.MathUtils.lerp(FOLLOW_SIDE, 0.75, hold);
    offset.z = -back * (1 - sit);
    // Alone, he is put level with her and very close: a hidden character still has to be *somewhere*, and this
    // is the one place that cannot be seen even if it turned out to be in the way.
    if (alone) {
      offset.x = 0;
      offset.z = 0;
    }
    return offset;
  }
  let phase = 0; // stride phase: advances with the distance the couple walks, so feet do not slide
  let amount = 0; // 0 standing, 1 walking, eased in and out
  let airAmount = 0; // 0 on the ground, 1 mid-jump, eased in and out
  let idleTime = 0;
  let waveAmount = 0;
  let lookYaw = 0; // how far the boy turns his head toward her

  // ----- hand holding and dances -----
  let sitting = false;
  let sitAmount = 0;
  // On the motorbike (src/motorbike.js): { bike, lean } while riding, null on foot. rideAmount eases 0..1.
  let ride = null;
  let rideAmount = 0;
  let holding = false; // the player asked him to hold her hand
  let holdAmount = 0; // eased: 0 hand down, 1 hands joined
  let danceId = -1; // -1 no dance, otherwise an index into DANCE_NAMES
  let danceT = 0; // time spent in the current dance
  let danceAmount = 0; // eased: 0 walking, 1 dancing
  // ---- the turn ---------------------------------------------------------------------------------------
  // `facing` is where she is *really* pointed (the controls own it); `turnYaw` is where the model is drawn,
  // which lags a little behind it and eases into it. The gap is the animation: head first, body after, and the
  // things that hang off her trailing behind that. See the turn block inside `animate`.
  let facingYaw = 0;
  let turnYaw = null; // starts synced to the facing on the first frame
  let turnSpeed = 0;
let turnVel = 0;
let boyVel = 0;
  let headLead = 0;
  let turnSwing = 0;
  // The turn is a bell curve, not an exponential: the angular velocity ramps up, holds, and eases into the new
// facing. At these numbers a ninety-degree turn takes about a third of a second and the body is never more than
// ~14 degrees behind where she is really pointed, so she does not visibly slide sideways while it catches up.
const TURN_GAIN = 14; // how hard it pulls towards the target angle
const TURN_MAX_VEL = 7.5; // radians/second
const TURN_ACCEL = 60; // radians/second squared: the ramp at the start and the brake at the end
  function shortestArc(from, to) {
    let d = to - from;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }
  let spinAngle = 0; // how far she has turned in the spin dance
  // eased dance poses, so switching dances never snaps
  let armX = 0;
  let armZ = -0.12;
  let freeZ = 0;
  let turn = 0;

  function lerpAngle(a, b, t) {
    let diff = b - a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
  }

  // Each dance has a rhythm (beats per bar) and its own poses. Times are in seconds.
  const NEUTRAL = { phi: -Math.PI / 2, R: 0.8, turn: 0, armX: 0, armZ: -0.12, freeZ: 0, roll: 0, bounce: 0, bounceAmt: 0, legRate: 0, legAmp: 0, feetAmp: 0 };
  function danceMotion() {
    if (danceId === 0) {
      // Waltz: 3 beats per bar. He stands in front-left and sways across her front; she turns a little toward him and holds his hand forward at chest height
      const b = (danceT * Math.PI * 2) / 2.0;
      return {
        phi: -Math.PI / 2 + 0.35 * Math.sin(b),
        R: 0.75,
        turn: -0.35 + 0.1 * Math.sin(b),
        armX: -0.9,
        armZ: -0.3,
        freeZ: 0,
        roll: 0.05 * Math.sin(b),
        bounce: 0.5 - 0.5 * Math.cos(3 * b),
        bounceAmt: 0.04,
        legRate: (Math.PI * 2) / 1.33, // one step each beat
        legAmp: 0.22,
        feetAmp: 0.6,
      };
    }
    if (danceId === 1) {
      // Spin: she turns once per bar, her hand held high, and he circles her, facing her. His free arm lifts.
      const b = (danceT * Math.PI * 2) / 2.4;
      return {
        phi: -Math.PI / 2 + spinAngle,
        R: 0.8,
        turn: 0,
        armX: -0.2,
        armZ: -2.3,
        freeZ: -1.1 + 0.15 * Math.sin(2 * b),
        roll: 0,
        bounce: 0.5 - 0.5 * Math.cos(2 * b),
        bounceAmt: 0.03,
        legRate: (Math.PI * 2) / 2.4,
        legAmp: 0.08,
        feetAmp: 0.15,
      };
    }
    if (danceId === 2) {
      // Lifted-hand sway: side steps and a body roll, her hand raised and waving gently
      const b = (danceT * Math.PI * 2) / 1.6;
      return {
        phi: -Math.PI / 2 + 0.3 * Math.sin(b),
        R: 0.8,
        turn: 0,
        armX: 0.3 * Math.sin(b),
        armZ: -1.35,
        freeZ: 0,
        roll: 0.08 * Math.sin(b),
        bounce: 0.5 - 0.5 * Math.cos(4 * b),
        bounceAmt: 0.035,
        legRate: (Math.PI * 2) / 1.6,
        legAmp: 0.3,
        feetAmp: 0.7,
      };
    }
    return NEUTRAL;
  }

  // The boy keeps his place beside her, or at the dance spot, and catches up if she moves on
  function followPrincess(dt, m) {
    root.getWorldPosition(rootPos);
    const yaw = root.rotation.y;
    if (KEEP_PAIR && activeBoy) {
      // Mahshid is the controlled leader at the root; Fatemeh keeps pace beside her.
      body.position.set(FOLLOW_SIDE, 0, -0.08);
      body.rotation.y = 0;
      boy.position.set(0, 0, 0);
      boy.rotation.y = 0;
      boyWorld.copy(rootPos);
      boyYaw = yaw;
      rootReady = true;
      return;
    }
    if (KEEP_PAIR) {
      body.position.set(0, 0, 0);
      body.rotation.y = 0;
    }
    // Holding hands brings him in closer. The step back is no longer a constant: standing still he is beside
    // her and a step behind, and the moment they walk he comes level with her, so his walk -- his own face
    // turned to the way they are going -- is the pair walking side by side instead of one pair of feet
    // behind the other. The dances own their own place (m.phi), so it is only the walk this moves.
    // Alone, the second character is the one the camera is looking at: its offset from the root is zero, so the
    // character the guest chose stands exactly where the pair's middle was, under the same camera.
    const lone = alone ? 0 : 1;
    const side = side_sign * lone * THREE.MathUtils.lerp(FOLLOW_SIDE, 0.75, holdAmount);
    const back = lone * THREE.MathUtils.lerp(FOLLOW_BACK, guest ? FOLLOW_BACK_WALKING : FOLLOW_BACK, amount) * (1 - holdAmount) * (1 - sitAmount);
    if (!rootReady) {
      prevRoot.copy(rootPos);
      boyWorld.copy(rootPos).add(sideOf(back, holdAmount, sitAmount).clone().applyAxisAngle(up, yaw));
      boyYaw = yaw;
      rootReady = true;
    }
    offsetLocal
      .set(
        THREE.MathUtils.lerp(-side, side_sign * m.R * Math.sin(m.phi), danceAmount),
        0,
        THREE.MathUtils.lerp(-back, m.R * Math.cos(m.phi), danceAmount),
      )
      .applyAxisAngle(up, yaw);
    boyTarget.copy(rootPos).add(offsetLocal);
    boyWorld.lerp(boyTarget, 1 - Math.exp(-dt * FOLLOW_RATE));
    boyWorld.y = rootPos.y; // he rises and lands with her when she jumps
    const faceHer = lerpAngle(0, m.phi + Math.PI, danceAmount);
    // He does not snap round either. The rate below is his *position*, which has to keep up or he trails her
    // like a balloon; his facing gets the same bell curve she has, or he pivots on the spot the instant she turns.
    const boyWant = shortestArc(boyYaw, yaw + faceHer);
    boyVel += clamp(clamp(boyWant * TURN_GAIN, -TURN_MAX_VEL, TURN_MAX_VEL) - boyVel, -TURN_ACCEL * dt, TURN_ACCEL * dt);
    boyYaw += boyVel * dt;
    if (Math.abs(shortestArc(boyYaw, yaw + faceHer)) < 0.004) { boyYaw = yaw + faceHer; boyVel = 0; }
    boy.position.copy(root.worldToLocal(boyWorld.clone()));
    boy.rotation.y = shortestArc(0, boyYaw - turnYaw);
  }

  function animate(dt, t, moving, airborne = false, cinematic = false) {
    if (alone) { holding = false; danceId = -1; }
    const step = Math.min(dt, 0.05);
    // The birthday garden has a slow, changing cross-breeze; it moves loose hair and hems without changing navigation.
    const wind = edition.id === 'nocturnal-think'
      ? Math.sin(t * 0.21) * 0.035 + Math.sin(t * 0.57 + 1.4) * 0.018
      : 0;
    // distance walked since the last frame (ignores large jumps such as teleports)
    root.getWorldPosition(rootPos);
    const walked = Math.min(rootPos.distanceTo(prevRoot), 3.6 * step * 1.5);
    prevRoot.copy(rootPos);
    if (moving) phase += (walked / STRIDE) * Math.PI * 2;
    amount += ((moving ? 1 : 0) - amount) * Math.min(1, dt * 8);
    airAmount += ((airborne ? 1 : 0) - airAmount) * Math.min(1, dt * 14);
    const air = airAmount;

    sitAmount += ((sitting ? 1 : 0) - sitAmount) * (1 - Math.exp(-dt * 4));
    rideAmount += ((ride ? 1 : 0) - rideAmount) * (1 - Math.exp(-dt * 7));
    if (princessHelmet) {
      const helmetsOn = rideAmount > 0.08;
      princessHelmet.visible = helmetsOn;
      boyHelmet.visible = helmetsOn;
    }
    if (ride) { danceId = -1; holding = false; }
    // Walking ends a dance; a dance holds hands
    if (moving) danceId = -1;
    const dancing = danceId >= 0;
    if (dancing) danceT += step;
    danceAmount += ((dancing ? 1 : 0) - danceAmount) * Math.min(1, dt * 4);
    holdAmount += ((holding || dancing ? 1 : 0) - holdAmount) * Math.min(1, dt * 6);

    // ---- the turn -----------------------------------------------------------------------------------
    // `root.rotation.y` is what the controls set the instant she changes direction, which snaps her whole body
    // round: 18 degrees on the first frame of a turn at 60 fps, 36 at 30, and then a constant-rate spin for the
    // rest of it. That is what "the turning looks artificial" is -- a body is not a turntable.
    //
    // So the model lags behind the *true* facing, smoothly, and the lag is what gets animated: her head goes
    // first, her body follows on an ease, and what hangs off her (skirt, hair, the arm on his side) keeps
    // trailing a moment after the body has stopped. All of it is cosmetic -- the facing the game uses for
    // walking, for the camera and for the necklace is untouched.
    if (turnYaw === null) { turnYaw = facingYaw; root.rotation.y = turnYaw; }
    const wantArc = shortestArc(turnYaw, facingYaw);
    // how fast we *want* to be turning: proportional to how far there is left, capped
    const wantVel = clamp(wantArc * TURN_GAIN, -TURN_MAX_VEL, TURN_MAX_VEL);
    // ...and the angular velocity itself ramps, so the very first frame of a turn is the slowest, not the fastest
    turnVel += clamp(wantVel - turnVel, -TURN_ACCEL * step, TURN_ACCEL * step);
    const turnRate = turnYaw + turnVel * step;
    const turnDelta = shortestArc(turnYaw, turnRate);
    turnYaw = turnRate;
    // never overshoot the target: if we would pass it this frame, land on it and stop
    if (Math.abs(shortestArc(turnYaw, facingYaw)) < 0.004 || Math.sign(turnVel) !== Math.sign(shortestArc(turnYaw, facingYaw))) {
      if (Math.abs(shortestArc(turnYaw, facingYaw)) < 0.004) { turnYaw = facingYaw; turnVel = 0; }
    }
    // how hard is she turning right now, in radians per second
    const turnNow = Math.abs(turnDelta) / Math.max(step, 1e-4);
    turnSpeed += (turnNow - turnSpeed) * Math.min(1, step * 10);
    const turning = Math.min(1, turnSpeed / 2.6);
    // her head leads the turn, and settles after it
    headLead += ((turnDelta / Math.max(step, 1e-4)) * 0.045 - headLead) * Math.min(1, step * 9);
    headLead = clamp(headLead, -0.34, 0.34);
    // and what she is wearing swings out sideways while she turns
    turnSwing += (clamp(-(turnDelta / Math.max(step, 1e-4)) * 0.055, -0.24, 0.24) - turnSwing) * Math.min(1, step * 4);
    // on the bike the frame's heading is the facing, exactly: the bike turns, the riders do not swing round on it
    if (ride) { turnYaw = facingYaw; turnVel = 0; headLead = 0; turnSwing = 0; }
    root.rotation.y = turnYaw;
    // ...and they lean with it, about the line where the tyres touch the ground (the root is on the ground)
    root.rotation.z = (ride?.lean ?? 0) * rideAmount;
    // a short step under her, so a turn has feet in it (a quarter of a stride, only while she is turning)
    phase += turning * step * 2.0;

    // Her turn: she spins during the spin dance, then unwinds to face forward
    if (danceId === 1) {
      spinAngle += step * ((Math.PI * 2) / 2.4);
    } else {
      spinAngle = Math.atan2(Math.sin(spinAngle), Math.cos(spinAngle));
      spinAngle += -spinAngle * Math.min(1, dt * 2);
    }

    const m = danceMotion();
    const ease = Math.min(1, dt * 5);
    armX += (m.armX - armX) * ease;
    armZ += (m.armZ - armZ) * ease;
    freeZ += (m.freeZ - freeZ) * ease;
    turn += (m.turn - turn) * ease;

    // After five seconds standing still, the free hand waves; holding hands resets the idle timer.
    idleTime = cinematic || moving || dancing || sitting || ride || holding ? 0 : idleTime + dt;
    if (cinematic) waveAmount = 0;
    else waveAmount += ((idleTime > 5 ? 1 : 0) - waveAmount) * Math.min(1, dt * 4);
    const idle = 1 - amount;
    const d = danceAmount;
    const walk = 1 - d;
    const s = Math.sin(phase); // walking stride
    const fd = danceT * m.legRate; // dance step rhythm
    const bounce = m.bounce * m.bounceAmt * d;

    followPrincess(dt, m);

    // He glances at her while he walks beside her, and keeps looking at her when he stands
    const toPrincess = Math.atan2(rootPos.x - boyWorld.x, rootPos.z - boyWorld.z) - boyYaw;
    const lookWant = clamp(toPrincess, -0.5, 0.5) * (1 - 0.5 * amount) * (1 - d) * (1 - rideAmount);
    lookYaw += (lookWant - lookYaw) * Math.min(1, dt * 3);
    // He glances at her, idles, and leads his own turn with his head -- all in one place, after lookYaw is
    // current. (This used to be split: the glance set here, the head lead set earlier in followPrincess from
    // the previous frame's value, which meant his head was a frame behind his body and often not set at all.)
    boyHead.rotation.y = lookYaw - Math.sin(t * 0.6) * 0.05 * idle + clamp(boyVel * 0.05, -0.2, 0.2);

    // Princess: body bobs twice per stride and sways; her feet step under the skirt
    bodice.scale.y = 1 + 0.012 * Math.sin(t * 1.9) * idle;
    body.position.y = Math.abs(s) * 0.04 * amount * walk + Math.sin(t * 1.6) * 0.01 * idle + bounce - sitAmount * SIT_DROP;
    // Fold only the skirt at its waist; the upper body keeps its natural proportions.
    const seated = Math.max(sitAmount, rideAmount);
    skirtPose.scale.y = gothicSkirtScale * (1 - 0.72 * seated + 0.2 * rideAmount); // on the bike it hangs a little over the seat's sides
    skirtPose.scale.z = 1 + 0.15 * seated - 0.4 * rideAmount; // ...and is gathered in, front to back and across
    skirtPose.scale.x = 1 - 0.38 * rideAmount;
    body.rotation.y = spinAngle + turn * d - headLead * 0.55;
    body.rotation.z = s * 0.025 * amount * walk + m.roll * d + turnSwing * 0.12;
    skirt.rotation.z = s * 0.05 * amount * walk + m.roll * d * 0.6 + turnSwing * 0.7 + wind * 0.7;
    skirt.rotation.x = Math.abs(s) * 0.03 * amount * walk - turnSwing * 0.3 + wind * 0.22;
    shoeRest.forEach((x, i) => {
      const fw = phase + i * Math.PI;
      const fi = fd + i * Math.PI;
      feet[i].position.set(
        x,
        THREE.MathUtils.lerp(0.06 + Math.max(0, Math.cos(fw)) * 0.07 * amount * walk + Math.max(0, Math.cos(fi)) * 0.07 * m.feetAmp * d + 0.05 * air, 0.30, seated),
        THREE.MathUtils.lerp(0.12 + Math.sin(fw) * 0.14 * amount * walk + Math.sin(fi) * 0.14 * m.feetAmp * d, 0.55, seated),
      );
      if (boots[i]) boots[i].position.copy(feet[i].position);
    });
    // In her own outfit, or the birthday tights and boots, her legs follow the animated feet.
    if (outfit) poseHerLegs(outfit.her, feet, seated);
    else if (gothicLegs) poseHerLegs(gothicLegs, feet, seated);
    // Her arm on his side: hangs by default, reaches for his hand when holding, and takes the dance pose. With
    // nobody there it turns in a little, holding the rose out in front of her instead of out to one side.
    arms[0].rotation.x = Math.sin(phase) * 0.04 * amount * walk + armX * d + 0.16 * (alone ? 1 : 0);
    arms[0].rotation.z = THREE.MathUtils.lerp(THREE.MathUtils.lerp(-0.12, -0.6, holdAmount), armZ, d) - 0.35 * air + turnSwing * 0.8;
    arms[1].rotation.x = -s * 0.35 * amount * walk * (1 - 0.6 * flowerPose) + 0.15 * idle - 0.15 * d * Math.sin(fd) + 0.1 * flowerPose;
    // With flowers in her hand the arm swings out and forward instead of brushing the skirt.
    // This arm sits at +x, so a positive z rotation is the one that carries it away from her.
    arms[1].rotation.z = 0.62 * flowerPose + Math.sin(t * 1.1) * 0.03 * flowerPose;
    // leaning out from her side; the more she carries, the further out it leans
    handBouquet.rotation.z = -0.33 - 0.10 * flowerPose + Math.sin(t * 0.9) * 0.03 * flowerPose;
    head.rotation.y = Math.sin(t * 0.7) * 0.08 * idle + headLead;
    head.rotation.z = m.roll * 0.5 * d;
    updateHair(dt, Math.sin(phase) * amount * 0.12 + Math.sin(t * 1.3) * 0.02 * idle + m.roll * d + turnSwing * 1.6 + wind * 2.2);

    // Boy: legs step in time with hers; knees bend in the forward swing
    legs.forEach((hip, i) => {
      const fw = phase + i * Math.PI;
      const fi = fd + i * Math.PI;
      hip.rotation.x = Math.sin(fw) * 0.5 * amount * walk + Math.sin(fi) * m.legAmp * d - 0.6 * air;
      shins[i].rotation.x = 0.85 * Math.max(0, Math.cos(fw)) * amount * walk + 2 * m.legAmp * Math.max(0, Math.cos(fi)) * d + 1.0 * air;
      hip.rotation.x = THREE.MathUtils.lerp(hip.rotation.x, -Math.PI * 0.48, sitAmount);
      shins[i].rotation.x = THREE.MathUtils.lerp(shins[i].rotation.x, Math.PI * 0.48, sitAmount);
    });
    boyBody.position.y = Math.abs(s) * 0.035 * amount * walk + Math.sin(t * 1.4 + 1) * 0.01 * idle + bounce - 0.06 * sitAmount;
    boyBody.rotation.z = s * 0.025 * amount * walk + m.roll * d + clamp(-boyVel * 0.045, -0.12, 0.12) + wind * 0.32;
    const wave = waveAmount;
    freeArm.rotation.x = -s * 0.5 * amount * (1 - wave) * walk;
    freeArm.rotation.z = wave * (-2.4 + Math.sin(t * 7) * 0.25) + freeZ * d;
    // (his head lead is set with his yaw in followPrincess; this keeps the idle look on top of it)
    torso.scale.y = 1 + 0.012 * Math.sin(t * 2.1) * idle;
    // blinks: the eyes close for a moment every few seconds, at different times for each of them
    const pOpen = blinkFactor(t, 0, 4.1);
    princessBlinks.forEach((b) => {
      b.mesh.scale.y = b.base * pOpen;
    });
    const bOpen = blinkFactor(t, 1.7, 3.6);
    boyBlinks.forEach((b) => {
      b.mesh.scale.y = b.base * bOpen;
    });

    // what only the ride turns, put back for the walk (rideNow sets them again while riding)
    // (anything the walk itself does not set every frame has to be put back here, or it stays the way the ride
    // left it: his legs splayed round the tank, her body still back on the pillion)
    body.rotation.x = 0;
    if (!(KEEP_PAIR && activeBoy)) {
      body.position.x = 0;
      body.position.z = 0;
    }
    boyBody.rotation.x = 0;
    boyBody.position.z = 0;
    freeArm.rotation.y = 0;
    legs.forEach((hip) => { hip.rotation.y = 0; hip.rotation.z = 0; });
    if (rideAmount > 0.001) rideNow(rideAmount);
    if (beds.length && !cinematic && Math.abs(root.position.x)>5 && root.position.z<0) {
      const follower=activeBoy ? body : boy;
      follower.getWorldPosition(companion);
      for(const bed of beds) avoidBed(bed,rootPos,companion);
      follower.position.copy(root.worldToLocal(companion));
    }
    updateBirthdayCharacterAnimations(step, t, moving, airborne, dancing, walked / Math.max(step, 1e-4), wind);
    if(cinematic && holding){
      for(const rig of [birthdayMahshidRig,birthdayFatemehRig])rig?.headBone.rotateX(-.23*holdAmount);
    }
    if (rideAmount > 0.03 && ride?.bike?.pegs) {
      const tuck = THREE.MathUtils.smoothstep(Math.abs(ride.speed || 0), 1, 21);
      riderPose.seat(birthdayMahshidRig, ride.bike, true, rideAmount, tuck);
      riderPose.seat(birthdayFatemehRig, ride.bike, false, rideAmount, tuck);
      riderPose.hands(birthdayMahshidRig, ride.bike, true, rideAmount);
      riderPose.hands(birthdayFatemehRig, ride.bike, false, rideAmount);
      applyBirthdayCharacterLegIK(birthdayFatemehRig, ride.bike.pegs.pillion, rideAmount);
      applyBirthdayCharacterLegIK(birthdayMahshidRig, ride.bike.pegs.rider, rideAmount);
      // Keep the procedural fallback's feet on the same real pillion pegs.
      root.updateMatrixWorld(true);
      body.updateWorldMatrix(true, false);
      ride.bike.pegs.pillion.forEach((peg, index) => {
        peg.getWorldPosition(rideLegTargetWorld);
        rideLegTargetWorld.y += 0.045;
        body.worldToLocal(rideLegTargetLocal.copy(rideLegTargetWorld));
        feet[index].position.copy(rideLegTargetLocal);
        if (boots[index]) boots[index].position.copy(rideLegTargetLocal);
      });
    }
    stretchInnerArm(holdAmount, s, amount * walk);
    applyBirthdayMahshidHandIK(holdAmount);
    applyBirthdayFatemehHandIK(holdAmount);
    if(birthdayFatemehRig && flowerPose>.001){
      const rig=birthdayFatemehRig;
      handBouquet.visible=!ride && !dancing;
      const lift=Math.min(1,flowerPose*3);
      if(rig.grip)rig.grip.value=handBouquet.visible?lift:0;
      if(handBouquet.visible){
        const hand=rig.bones.get('Hand_L');
        rig.root.localToWorld(bloomTarget.set(.31,1.02+.045*Math.sin(t*1.7),.32));
        aimBirthdayHand(rig,'L',lift,bloomTarget);
        hand.getWorldQuaternion(handBouquet.quaternion).invert();
        handBouquet.quaternion.multiply(rig.root.getWorldQuaternion(bloomRotation)).multiply(bloomTilt);
      }
    }
  }

  // ---- riding ---------------------------------------------------------------------------------------------
  // He sits on the rider's seat leaning a little toward the bars, his legs round the tank and down to the pegs,
  // his hands on the grips (they turn with the steering). She sits on the pillion behind him, her folded skirt
  // over the seat, leaning in with her arms round his waist. Everything is blended by `k`, so getting on and
  // off eases rather than snaps.
  const RIDE_FORWARD = 0.3; // his lean toward the bars, radians
  const BOY_HIP = 0.62; // the hip joints in his body's own space
  const gripWorld = new THREE.Vector3();
  const gripLocal = new THREE.Vector3();
  const seatLocal = new THREE.Vector3();
  const armDown = new THREE.Vector3(0, -1, 0);
  const armDir = new THREE.Vector3();
  const armQ = new THREE.Quaternion();
  const FREE_SHOULDER = new THREE.Vector3(-0.34, 1.35, 0);
  function rideNow(k) {
    const bike = ride?.bike ?? lastBike;
    if (!bike) return;
    lastBike = bike;
    const lerp = THREE.MathUtils.lerp;
    const P = bike.seats.pillion;
    const Rd = bike.seats.rider;
    // her: hips on the pillion (her folded skirt's underside is 0.79 of her height units up), leaning in
    body.position.set(lerp(body.position.x, P.x, k), lerp(body.position.y, P.y + 0.01 - 0.79 * PRINCESS_SCALE, k), lerp(body.position.z, P.z, k));
    body.rotation.x = 0.14 * k;
    arms[0].rotation.set(lerp(arms[0].rotation.x, -1.3, k), 0, lerp(arms[0].rotation.z, 0.42, k));
    arms[1].rotation.set(lerp(arms[1].rotation.x, -1.3, k), 0, lerp(arms[1].rotation.z, -0.42, k));
    head.rotation.z = lerp(head.rotation.z, 0.12, k);
    // him: the seat under his hips, his own facing the bike's
    seatLocal.set(Rd.x, Rd.y + 0.04 - BOY_HIP, Rd.z);
    boy.position.lerp(seatLocal, k);
    boy.rotation.y = lerp(boy.rotation.y, 0, k);
    if (k > 0.5) {
      boyYaw = turnYaw;
      boyVel = 0;
      root.updateMatrixWorld(true);
      boy.getWorldPosition(boyWorld);
      boyWorld.y = rootPos.y;
    }
    // lean forward from the hips: turn the body, then move it so the hips stay where they were
    const a = RIDE_FORWARD * k;
    boyBody.rotation.x = a;
    boyBody.position.y += BOY_HIP * (1 - Math.cos(a));
    boyBody.position.z = -BOY_HIP * Math.sin(a);
    // legs: thighs forward and splayed round the tank, shins back down to the pegs
    legs.forEach((hip, i) => {
      const side = i === 0 ? -1 : 1;
      hip.rotation.set(lerp(hip.rotation.x, -0.95 - a, k), 0, side * 0.24 * k);
      shins[i].rotation.x = lerp(shins[i].rotation.x, 1.25, k);
    });
    // his right hand on the right grip: the free arm, aimed from its shoulder and stretched to reach
    root.updateMatrixWorld(true);
    bike.grips[0].getWorldPosition(gripWorld);
    boyBody.worldToLocal(gripLocal.copy(gripWorld));
    armDir.copy(gripLocal).sub(FREE_SHOULDER);
    const reach = armDir.length();
    armQ.setFromUnitVectors(armDown, armDir.normalize());
    freeArm.quaternion.slerp(armQ, k);
    freeArm.scale.y = lerp(1, clamp(reach / 0.56, 0.8, 1.45), k);
    freeArm.position.copy(FREE_SHOULDER);
  }
  let lastBike = null;

  function applyBirthdayModelEnvironment(rig) {
    if (!envTexture || !rig) return;
    rig.root.traverse((node) => {
      if (!node.isMesh) return;
      const materials = Array.isArray(node.material) ? node.material : [node.material];
      materials.forEach((material) => {
        if (!material) return;
        material.envMap = envTexture;
        material.needsUpdate = true;
      });
    });
  }

  function applyBirthdayCharacterEnvironment() {
    applyBirthdayModelEnvironment(birthdayFatemehRig);
    applyBirthdayModelEnvironment(birthdayMahshidRig);
  }

  function setBirthdayCharacterClip(rig, name) {
    if (!rig?.mixer) return;
    const clip = rig.clips.get(name) ?? rig.clips.get('Idle');
    if (!clip || rig.actionName === clip.name) return;
    const previous = rig.action;
    const next = rig.mixer.clipAction(clip);
    next.reset();
    next.enabled = true;
    next.setLoop(THREE.LoopRepeat, Infinity);
    next.clampWhenFinished = false;
    next.fadeIn(0.18).play();
    if (previous) previous.fadeOut(0.18);
    rig.action = next;
    rig.actionName = clip.name;
  }

  function updateBirthdayCharacterRig(rig, clipName, dt, headMotion, wind = 0) {
    if (!rig?.mixer) return;
    rig.root.position.copy(rig.restPosition);
    // Three skips writes for unchanged tracks. Restore the last sampled clip pose
    // before mixing, so a held key never flashes the bind pose or retains IK.
    for (const [bone, pose] of rig.clipPose) bone.quaternion.copy(pose);
    for (const item of rig.windBones ?? []) item.bone.quaternion.copy(item.restQuaternion);
    const activeClipName = rig.clips.has(clipName) ? clipName : 'Idle';
    setBirthdayCharacterClip(rig, activeClipName);
    rig.mixer.update(dt);
    for (const [bone, pose] of rig.clipPose) pose.copy(bone.quaternion);
    // Wave already animates the head together with the raised arm. Layering the game's follower-look on top
    // twists the skinned head at the clip transition, so let the authored wave pose own the head for that clip.
    if (rig.headBone && headMotion && activeClipName !== 'Wave') {
      rig.headBone.quaternion.multiply(headMotion.quaternion);
    }
    if (wind) {
      for (const item of rig.windBones ?? []) {
        const hair = /hair|braid|ponytail|bang|fringe/i.test(item.name);
        const sway = hair ? 1 : 0.55;
        const gust = new THREE.Quaternion().setFromEuler(new THREE.Euler(wind * 0.45 * sway, 0, wind * 0.9 * sway));
        item.bone.quaternion.multiply(gust);
      }
      if (rig.headBone) rig.headBone.rotation.z += wind * 0.12;
    }
  }

  function updateBirthdayCharacterAnimations(dt, t, moving, airborne, dancing, speed, wind = 0) {
    if (!birthdayCharacterPair) return;
    delight = Math.max(0,delight-dt);
    // These supplied rigs have Idle, Walk, Run and Wave clips. Use the closest authored movement
    // for jumps/seated pauses instead of asking the mixer for clips the models do not contain.
    const locomotion = moving || airborne ? (speed > 4.8 ? 'Run' : 'Walk') : 'Idle';
    const fatemehClip = ride ? 'Idle' : dancing ? 'Wave' : locomotion;
    const mahshidWaves = waveAmount > 0.22 && !moving && !airborne && !dancing && !holding;
    const mahshidClip = ride ? 'Idle' : dancing || mahshidWaves ? 'Wave' : locomotion;
    updateBirthdayCharacterRig(birthdayFatemehRig, fatemehClip, dt, head, wind);
    updateBirthdayCharacterRig(birthdayMahshidRig, mahshidClip, dt, boyHead, wind);
    const look = !moving && !ride && !dancing && (holding || sitting || delight>0 || Math.sin(t*.73)>.82);
    for(const rig of [birthdayFatemehRig,birthdayMahshidRig]){
      if (!rig) continue;
      rig.expression(dt,t,look,holding || delight>0 || dancing,rig.headBone);
      if(rig.fold)rig.fold.value=ride?0:sitAmount;
      if (sitAmount>.001 && !ride) {
        const k=sitAmount;
        const hip=rig.bones.get('UpperLeg_L');
        rig.root.localToWorld(seatPoint.set(0,0,0));
        const base=seatPoint.y;
        hip.getWorldPosition(seatPoint);
        const scale=rig.root.parent.getWorldScale(seatScale).y;
        // Correct for the procedural parent's existing drop and the two different GLB hip heights.
        const drop=rig===birthdayFatemehRig?SIT_DROP:.06;
        rig.root.position.y+=k*((.651-(seatPoint.y-base))/scale+drop);
        for (const side of ['L','R']) {
          const leg=rig.bones.get('UpperLeg_'+side);
          leg.rotation.x=THREE.MathUtils.lerp(leg.rotation.x,-1.47,k);
          leg.rotation.z=(side==='L'?1:-1)*.075*k;
          const shin=rig.bones.get('LowerLeg_'+side);
          shin.rotation.x=THREE.MathUtils.lerp(shin.rotation.x,1.52,k);
          rig.root.localToWorld(seatPoint.set(side==='L' ? .15 : -.15,rig===birthdayFatemehRig ? .964 : 1,.29));
          aimBirthdayHand(rig,side,k,seatPoint);
        }
      }
    }
    root.updateMatrixWorld(true);
  }

  const seatPoint=new THREE.Vector3(), seatScale=new THREE.Vector3();
  const bloomTarget=new THREE.Vector3(), bloomRotation=new THREE.Quaternion();
  const bloomTilt=new THREE.Quaternion().setFromEuler(new THREE.Euler(.32,0,-.18));
  function applyBirthdayCharacterHandIK(rig, side, weight) {
    aimBirthdayHand(rig,side,weight,null);
  }
  function aimBirthdayHand(rig, side, weight, target) {
    if (!rig || weight < 0.01 || rideAmount > 0.2) return;
    const shoulder = rig.bones.get(`Shoulder_${side}`);
    const upper = rig.bones.get(`UpperArm_${side}`);
    const forearm = rig.bones.get(`ForeArm_${side}`);
    const hand = rig.bones.get(`Hand_${side}`);
    if (!shoulder || !upper || !forearm || !hand) return;

    root.updateMatrixWorld(true);
    if(target) mahshidIKTargetWorld.copy(target);
    else innerHand.getWorldPosition(mahshidIKTargetWorld);
    shoulder.updateWorldMatrix(true, false);
    mahshidIKTargetLocal.copy(mahshidIKTargetWorld);
    shoulder.worldToLocal(mahshidIKTargetLocal);
    mahshidIKStart.copy(upper.position);
    mahshidIKDirection.subVectors(mahshidIKTargetLocal, mahshidIKStart);
    const requestedDistance = mahshidIKDirection.length();
    const upperLength = forearm.position.length();
    const forearmLength = hand.position.length();
    if (requestedDistance < 1e-5 || upperLength < 1e-5 || forearmLength < 1e-5) return;

    const minDistance = Math.abs(upperLength - forearmLength) + 0.002;
    const maxDistance = upperLength + forearmLength - 0.002;
    const distance = THREE.MathUtils.clamp(requestedDistance, minDistance, maxDistance);
    mahshidIKDirection.normalize();
    mahshidIKTargetLocal.copy(mahshidIKStart).addScaledVector(mahshidIKDirection, distance);

    const along = (upperLength * upperLength + distance * distance - forearmLength * forearmLength) / (2 * distance);
    const height = Math.sqrt(Math.max(0, upperLength * upperLength - along * along));
    // Bend each elbow away from its torso, not across the chest.
    mahshidIKPole.set(side === 'L' ? 1 : -1, 0, -0.2);
    // Fold down and back, keeping the inside elbows out of the clasp.
    mahshidIKPole.x *= target ? .32 : .09;
    mahshidIKPole.y = -.45;
    mahshidIKPole.z = -.95;
    mahshidIKBendDirection.copy(mahshidIKPole).addScaledVector(mahshidIKDirection, -mahshidIKPole.dot(mahshidIKDirection));
    if (mahshidIKBendDirection.lengthSq() < 1e-8) mahshidIKBendDirection.set(0, 0, 1);
    mahshidIKBendDirection.normalize();
    mahshidIKElbow.copy(mahshidIKStart)
      .addScaledVector(mahshidIKDirection, along)
      .addScaledVector(mahshidIKBendDirection, height);

    mahshidIKUpperDirection.subVectors(mahshidIKElbow, mahshidIKStart).normalize();
    mahshidIKForeDirection.subVectors(mahshidIKTargetLocal, mahshidIKElbow).normalize();
    // GLB arm bones are diagonal in their rest pose, so aim their real child-bone axes rather than assuming +X.
    mahshidIKUpperAxis.copy(forearm.position).normalize();
    mahshidIKForeAxis.copy(hand.position).normalize();
    mahshidIKUpperRotation.setFromUnitVectors(mahshidIKUpperAxis, mahshidIKUpperDirection);
    mahshidIKInverseUpper.copy(mahshidIKUpperRotation).invert();
    mahshidIKForeDirection.applyQuaternion(mahshidIKInverseUpper).normalize();
    mahshidIKForeRotation.setFromUnitVectors(mahshidIKForeAxis, mahshidIKForeDirection);
    upper.quaternion.slerp(mahshidIKUpperRotation, weight);
    forearm.quaternion.slerp(mahshidIKForeRotation, weight);
    root.updateMatrixWorld(true);
  }

  const rideLegTargetWorld = new THREE.Vector3();
  const rideLegTargetLocal = new THREE.Vector3();
  const riderPose = createRidePose();
  function applyBirthdayCharacterLegIK(rig, pegs, weight) {
    riderPose.legs(rig, pegs, ride.bike, weight);
  }

  function applyBirthdayMahshidHandIK(weight) {
    applyBirthdayCharacterHandIK(birthdayMahshidRig, 'L', weight);
  }

  function applyBirthdayFatemehHandIK(weight) {
    applyBirthdayCharacterHandIK(birthdayFatemehRig, 'R', weight);
  }

  function installBirthdayCharacterModel(gltf, { parent, name, targetHeight, helmet, helmetScale, hideExtra = [] }) {
    const model = gltf.scene;
    const bones = new Map();
    let skinnedMeshes = 0;
    model.traverse((node) => {
      if (node.name) bones.set(node.name, node);
      if (node.isSkinnedMesh) skinnedMeshes += 1;
      if (node.isMesh) {
        node.castShadow = true;
        node.receiveShadow = true;
      }
    });

    const required = [
      'Hips', 'Head', 'Shoulder_R', 'UpperArm_R', 'ForeArm_R', 'Hand_R', 'UpperLeg_R', 'LowerLeg_R', 'Foot_R',
      'Shoulder_L', 'UpperArm_L', 'ForeArm_L', 'Hand_L', 'UpperLeg_L', 'LowerLeg_L', 'Foot_L',
    ];
    if (skinnedMeshes === 0 || required.some((bone) => !bones.has(bone))) {
      console.warn(`${name} GLB is missing its skinned character rig; keeping the built-in birthday character.`);
      return null;
    }

    model.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(model);
    const sourceHeight = bounds.max.y - bounds.min.y;
    if (!Number.isFinite(sourceHeight) || sourceHeight < 1.2 || sourceHeight > 2.4) {
      console.warn(`${name} GLB has an unexpected character height; keeping the built-in birthday character.`);
      return null;
    }

    const scale = targetHeight / sourceHeight;
    model.scale.setScalar(scale);
    model.position.y = -bounds.min.y * scale;
    model.name = name;
    model.userData.birthdayCharacter = true;
    const rig = {
      root: model,
      expression: portraitMotion(model, name.startsWith('Mahshid')),
      restPosition: model.position.clone(),
      bones,
      windBones: [...bones.entries()]
        .filter(([key, node]) => node.isBone && /hair|braid|ponytail|bang|fringe|skirt|dress|coat|cloth|cape|hem/i.test(key))
        .map(([name, bone]) => ({ name, bone, restQuaternion: bone.quaternion.clone() })),
      headBone: bones.get('Head'),
      mixer: gltf.animations.length ? new THREE.AnimationMixer(model) : null,
      clips: new Map(gltf.animations.map((clip) => [clip.name, clip])),
      clipPose: ['Head', 'UpperArm_L', 'ForeArm_L', 'UpperArm_R', 'ForeArm_R',
        'UpperLeg_L', 'LowerLeg_L', 'Foot_L', 'UpperLeg_R', 'LowerLeg_R', 'Foot_R']
        .map(key => bones.get(key)).map(bone => [bone, bone.quaternion.clone()]),
      action: null,
      actionName: null,
    };

    parent.add(model);
    parent.children.forEach((child) => { if (child !== model) child.visible = false; });
    hideExtra.forEach((object) => { if (object) object.visible = false; });

    if (helmet && rig.headBone) {
      helmet.removeFromParent();
      rig.headBone.add(helmet);
      helmet.position.set(0, 0.096, 0.001);
      helmet.scale.setScalar(helmetScale);
    }
    applyBirthdayModelEnvironment(rig);
    setBirthdayCharacterClip(rig, 'Idle');
    root.updateMatrixWorld(true);
    return rig;
  }

  function loadBirthdayCharacterModels() {
    if (!birthdayCharacterPair) return;
    import('three/addons/loaders/GLTFLoader.js').then(({ GLTFLoader }) => {
      const loader = new GLTFLoader();
      loader.load(assetUrl('models/fatemeh.glb'), (gltf) => {
        const rig = installBirthdayCharacterModel(gltf, {
          parent: body,
          name: 'Fatemeh_GLTF',
          targetHeight: 2.22,
          helmet: princessHelmet,
          helmetScale: 0.645,
        });
        if (!rig) return;
        birthdayFatemehRig = rig;
        // Front skirt panels follow the lap while seated. Exclude the boots and back train.
        rig.fold={value:0};
        rig.root.traverse(mesh=>{
          if(!mesh.isSkinnedMesh || !/^(Pearl chiffon|Ivory lace|Gilt brocade|Onyx|Piping)$/.test(mesh.material.name))return;
          mesh.material.side=THREE.DoubleSide;
          mesh.material.onBeforeCompile=shader=>{
            shader.uniforms.fold=rig.fold;
            shader.vertexShader='uniform float fold;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
              #include <begin_vertex>
              if(position.y>.35 && position.y<.975 && abs(position.x)<.36){
                float front=smoothstep(-.075,.115,position.z);
                float weight=fold*smoothstep(.0,.13,.975-position.y);
                vec2 lap=vec2(.785+.161*front-.095*smoothstep(.15,.295,abs(position.x))-.07*smoothstep(.34,.45,.97-position.y),.965-position.y+.04);
                transformed.yz=mix(position.yz,lap,weight*front);
                transformed.y=mix(transformed.y,max(.734,transformed.y),weight*(1.-front));
              }
            `);
          };
        });
        const freeHand = rig.bones.get('Hand_L');
        if (freeHand) {
          handBouquet.removeFromParent();
          freeHand.add(handBouquet);
          handBouquet.position.set(.052,-.054,.014);
          // This model has no individual finger joints. Curl the distal vertices in bind space.
          rig.root.traverse(mesh=>{
            if(!mesh.isSkinnedMesh || mesh.material.name!=='Skin')return;
            const index=mesh.skeleton.bones.indexOf(freeHand);
            if(index<0)return;
            const grip={value:0};
            rig.grip=grip;
            mesh.material.onBeforeCompile=shader=>{
              shader.uniforms.grip=grip;
              shader.vertexShader='uniform float grip;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
                #include <begin_vertex>
                if(int(skinIndex.x)==${index}){
                  float along=dot(position.xy-vec2(.468085,.914894),vec2(.707,-.707));
                  float curl=smoothstep(.061,.144,along)*grip;
                  transformed.xy+=vec2(-.064,.049)*curl;
                  transformed.z+=.021*sin(curl*2.7);
                }
              `);
            };
          });
          handBouquet.rotation.set(0.42, 0, -0.36);
        }
      }, undefined, (cause) => {
        console.warn('Could not load Fatemeh GLB; keeping the built-in birthday character.', cause);
      });
      loader.load(assetUrl('models/mahshid-steampunk.glb'), (gltf) => {
        const rig = installBirthdayCharacterModel(gltf, {
          parent: boyBody,
          name: 'Mahshid_Steampunk_GLTF',
          targetHeight: 1.82,
          helmet: boyHelmet,
          helmetScale: 0.66,
          hideExtra: [innerArm, innerHand, innerSleeve],
        });
        if (rig) birthdayMahshidRig = rig;
      }, undefined, (cause) => {
        console.warn('Could not load Mahshid-Steampunk GLB; keeping the built-in birthday character.', cause);
      });
    }).catch((cause) => {
      console.warn('Could not initialize the birthday character GLBs; keeping the built-in characters.', cause);
    });
  }

  // The environment map (set once by the main scene) gives the materials real reflections.
  function setEnvironment(texture) {
    envTexture = texture;
    charMats.forEach((m) => {
      m.envMap = texture;
      m.needsUpdate = true;
    });
    applyBirthdayCharacterEnvironment();
  }

  // The guest start screen asks which friend is leading. Most guest editions show only that character; an edition
  // with KEEP_PAIR (the birthday house) keeps both visible and lets the selected friend lead the walk.
  //
  // The rig is always the same pair. In a solo guest house, `alone` hides the second character and mirrors the
  // lead's body so her free hand carries flowers instead of reaching into empty space. Pair-only waves and dances
  // are suppressed there too; KEEP_PAIR leaves them available for the two friends in the birthday edition.
  function setSwap(asHim) {
    activeBoy = asHim;
    if (KEEP_PAIR) alone = false;
    else alone = true;
    // In the birthday edition both avatars remain visible; the chosen one leads while the other follows.
    if (KEEP_PAIR) {
      boy.visible = true;
      body.visible = true;
    } else {
      boy.visible = asHim;
      body.visible = !asHim;
    }
    if (KEEP_PAIR) {
      body.position.set(asHim ? FOLLOW_SIDE : 0, 0, asHim ? -0.08 : 0);
      body.scale.set(PRINCESS_SCALE, PRINCESS_SCALE, PRINCESS_SCALE);
    } else {
      // The standard guest mode mirrors her free hand when only the second avatar is shown.
      body.scale.set((asHim ? -1 : 1) * PRINCESS_SCALE, PRINCESS_SCALE, PRINCESS_SCALE);
    }
    leadName = asHim ? 'boy' : 'princess';
    secondName = asHim ? 'princess' : 'boy';
    // Clear the old pose when the selected lead changes; the new lead starts with a neutral, ready-to-interact pair.
    holding = false;
    danceId = -1;
    holdAmount = 0;
    danceAmount = 0;
    waveAmount = 0;
  }

  // `color` is a colour, or nothing. Nothing means "leave her as she was built": a guest's dress colour comes
  // from GUEST_LOOK, and every caller that used to repaint her now passes nothing for a guest (see setHerDress()
  // in main.js). Ignoring an empty value here is the belt to that braces: no stored colour can reach her.
  function setDress(color) {
    if (!color) return;
    dressMat.color.set(color);
  }

  // Heights and hair angles, for checks
  function measure() {
    const princessBox = new THREE.Box3().setFromObject(body);
    const boyBox = new THREE.Box3().setFromObject(boy);
    return {
      // `princessTop` is the head of whoever is in front -- the pair is what the house's decor (the hair
      // sparkles over her head) and the necklaces are measured from, and after setSwap() that is him.
      princessTop: +(leadName === 'boy' ? boyBox.max.y : princessBox.max.y).toFixed(3),
      boyTop: +boyBox.max.y.toFixed(3),
      braids: braids.map((b) => b.angles()),
      boyWorld: [+boyWorld.x.toFixed(3), +boyWorld.z.toFixed(3)],
      princessWorld: [+rootPos.x.toFixed(3), +rootPos.z.toFixed(3)],
    };
  }

  // Where a bird stands on her: the top of each puffed sleeve, [outer, inner] -- the outer one away from him (her
  // arm on his side, arms[0], is the one at -x). Read off the sleeve itself, in the world, as it is drawn this
  // frame -- so a bird on it moves with her walk, her turn, her arm and her sitting down, and stays on the sleeve
  // whatever the likeness has done to her proportions. A touch outwards, clear of her hair. See SHOULDER in birds.js.
  const perchOn = [new THREE.Vector3(0.055, 0.09, -0.01), new THREE.Vector3(-0.055, 0.09, -0.01)];
  function perchPoints(out) {
    puffs[1].updateWorldMatrix(true, false);
    puffs[0].updateWorldMatrix(false, false);
    return out.map((v, k) => v.copy(perchOn[k]).applyMatrix4(puffs[1 - k].matrixWorld));
  }

  function toggleHolding() {
    if (alone) return false; // there is nobody beside her to take by the hand
    holding = !holding;
    return holding;
  }
  function isHolding() {
    return holding;
  }
  function danceName() {
    return danceId >= 0 ? DANCE_NAMES[danceId] : null;
  }
  // Cycles: no dance, then each dance in turn, then no dance again
  function nextDance() {
    if (alone) return null; // the dances are for two
    danceId += 1;
    if (danceId >= DANCE_NAMES.length) danceId = -1;
    danceT = 0;
    return danceName();
  }

  // `r` is { bike, lean } every frame while riding (bike: the object from createMotorbike), or null to get off
  function setRide(r) {
    ride = r && r.bike ? r : null;
    if (ride) { sitting = false; danceId = -1; holding = false; spinAngle = 0; }
  }

  function setSitting(value) {
    sitting = value;
    if (value) { danceId = -1; spinAngle = 0; }
  }

  // After a jump of place (into a memory and back out of it): no turn still easing, no walk still winding down,
  // him back at her side at once instead of running the distance, and a seat or a held hand already taken.
  function settle() {
    if (turnYaw !== null) root.rotation.y = facingYaw;
    turnYaw = facingYaw;
    turnVel = 0;
    turnSpeed = 0;
    headLead = 0;
    turnSwing = 0;
    boyVel = 0;
    amount = 0;
    airAmount = 0;
    sitAmount = sitting ? 1 : 0;
    holdAmount = holding ? 1 : 0;
    if (danceId < 0) danceAmount = 0;
    rootReady = false;
  }

  // ---- what they wear in a photo they have walked into (src/outfits.js, src/memory-trips.js) ----
  // `spec`: { her, him } or null for the castle's own (her gown and tiara, his coat and bow tie). The gown's and
  // the coat's own parts are hidden, the parts that stay (her bodice and sleeves, his torso, sleeves and trousers)
  // take the outfit's materials, and the outfit's own pieces are added. Each outfit is built once and kept.
  let outfit = null;
  let envTexture = null;
  let birthdayFatemehRig = null;
  let birthdayMahshidRig = null;
  const mahshidIKTargetWorld = new THREE.Vector3();
  const mahshidIKTargetLocal = new THREE.Vector3();
  const mahshidIKStart = new THREE.Vector3();
  const mahshidIKDirection = new THREE.Vector3();
  const mahshidIKPole = new THREE.Vector3();
  const mahshidIKBendDirection = new THREE.Vector3();
  const mahshidIKElbow = new THREE.Vector3();
  const mahshidIKUpperDirection = new THREE.Vector3();
  const mahshidIKForeDirection = new THREE.Vector3();
  const mahshidIKUpperAxis = new THREE.Vector3();
  const mahshidIKForeAxis = new THREE.Vector3();
  const mahshidIKUpperRotation = new THREE.Quaternion();
  const mahshidIKForeRotation = new THREE.Quaternion();
  const mahshidIKInverseUpper = new THREE.Quaternion();
  const outfits = new WeakMap();
  const undo = []; // [object, 'visible' | 'material', previous value]
  function remember(obj, key, value) {
    undo.push([obj, key, obj[key]]);
    obj[key] = value;
  }
  function setOutfit(spec) {
    if (outfit) {
      takeOffArm();
      while (undo.length) {
        const [obj, key, value] = undo.pop();
        obj[key] = value;
      }
      body.remove(outfit.her.group);
      boyBody.remove(outfit.him.group);
      outfit = null;
    }
    if (!spec || guest || !spec.her || !spec.him) return;
    let built = outfits.get(spec);
    if (!built) {
      built = { her: buildHerOutfit(spec.her), him: buildHisOutfit(spec.him) };
      built.him.sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.2, 12), built.him.mats.sleeves);
      built.him.sleeve.position.y = -0.1;
      if (built.him.cuffMat) {
        built.him.cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.083, 0.083, 0.06, 14), built.him.cuffMat);
        built.him.cuff.position.y = -0.44;
      }
      if (envTexture) [built.her.group, built.him.group, built.him.sleeve].forEach((g) => g.traverse((o) => { if (o.material) { o.material.envMap = envTexture; o.material.needsUpdate = true; } }));
      outfits.set(spec, built);
    }
    outfit = built;
    const { her, him } = built;
    // her: no gown, no sash, no choker, no crown, no rose; the bodice and the sleeves in the outfit
    body.children.forEach((c) => {
      if (c === head || c === bodice || arms.includes(c) || feet.includes(c) || c.material === skinMat) return;
      if (c.visible) remember(c, 'visible', false);
    });
    remember(bodice, 'material', her.mats.top);
    tiaraParts.forEach((c) => remember(c, 'visible', false));
    arms.forEach((pv) => pv.children.forEach((c) => {
      if (c === handBouquet) remember(c, 'visible', false);
      else if (c.material === dressMat) remember(c, 'material', her.mats.sleeves);
      else if (c.material === petLaceMat) remember(c, 'visible', false);
    }));
    feet.forEach((f) => remember(f, 'material', her.mats.shoes));
    body.add(her.group);
    // him: no waistcoat, bow tie, lapels, belt or tailoring; the torso, the sleeves and the trousers in the outfit
    boyBody.children.forEach((c) => {
      if (c === torso || c === boyHead || c === freeArm || legs.includes(c) || c.material === skinMat) return;
      if (c.visible) remember(c, 'visible', false);
    });
    remember(torso, 'material', him.mats.top);
    const arm = him.short ? skinMat : him.mats.sleeves;
    freeArm.children.forEach((c) => {
      if (c.material === coatMat) remember(c, 'material', arm);
      else if (c.material !== skinMat) remember(c, 'visible', false);
    });
    remember(innerArm, 'material', arm);
    if (him.short) {
      remember(innerSleeve, 'material', him.mats.sleeves);
      remember(innerSleeve, 'visible', true);
      freeArm.add(him.sleeve);
    } else freeArm.remove(him.sleeve);
    if (him.cuff) freeArm.add(him.cuff);
    legs.forEach((hip, i) => {
      [...hip.children, ...shins[i].children].forEach((c) => {
        if (c.material === pantsMat) remember(c, 'material', him.mats.trousers);
        else if (c.isMesh && c.material !== soleMat && c.material !== shoeLaceMat) remember(c, 'material', him.mats.shoes);
      });
    });
    boyBody.add(him.group);
  }
  // the outfit's extra pieces live on the arm and are taken off again with it
  const takeOffArm = () => {
    if (!outfit) return;
    freeArm.remove(outfit.him.sleeve);
    if (outfit.him.cuff) freeArm.remove(outfit.him.cuff);
  };

  function setFlowerPose(amount) {
    flowerPose = Math.min(1, Math.max(0, amount));
  }

  // Fewer draw calls, the same picture (src/merge-static.js). The two of them were five hundred little meshes --
  // every lock of hair, lash, pearl and crystal its own draw call, drawn every frame wherever they are. Parts that
  // never move against each other (a head's hair and face, the gown's lace, pearls and crystals, his collar,
  // buttons and coat seams) are welded into one mesh per material, in their own parent's space, so nothing moves.
  // Kept as they are: whatever is animated or touched on its own after this point -- the blinking eyes, the
  // braids' physics, the tiara (an outfit hides it), his torso (it breathes; an outfit re-colours it) and his
  // head itself (it turns).
  // (`?perf=0` builds them the old way, a mesh per part, like the world: see src/perf.js)
  if (perf.merge) weldCouple();
  function weldCouple() {
    const weld = { ignoreConflicts: true, keepOrder: true };
    // an eye blinks as a whole (its group is squashed), so its own parts can be welded inside it first
    [...princessBlinks, ...boyBlinks].forEach((b) => {
      mergeStaticMeshes(b.mesh, weld);
      b.mesh.userData.noMerge = true;
    });
    tiaraParts.forEach((t) => {
      mergeStaticMeshes(t, weld);
      t.userData.noMerge = true;
    });
    braidParts.forEach(markDynamic);
    boots.forEach(markDynamic);
    if (gothicLegs) markDynamic(gothicLegs.group);
    mergeStaticMeshes(head, weld);
    mergeStaticMeshes(boyHead, weld);
    mergeStaticMeshes(skirtPose, weld);
    torso.userData.noMerge = true;
    boyHead.userData.noMerge = true;
    mergeStaticMeshes(boyBody, weld);
    // her bodice's lace and pearls, the choker, the sash: not the bodice itself (it breathes; an outfit re-colours
    // it), her head or her shoes (an outfit re-colours them)
    [bodice, head, ...feet].forEach((m) => { m.userData.noMerge = true; });
    mergeStaticMeshes(body, { ...weld, shallow: true });
  }
  loadBirthdayCharacterModels();

  return {
    root, animate, settle, setOutfit, outfitOn: () => !!outfit, setSitting, setRide, riding: () => rideAmount > 0.5, setDress, setEnvironment, measure, feet, stride: () => phase, toggleHolding, isHolding, nextDance, danceName, perchPoints,
    // The game owns where she is really pointed; the model eases its own facing towards it so turns are animated
    // rather than snapped. `setFacing` is called every frame from the walk controls with the true heading.
    setFacing(yaw) { facingYaw = yaw; },
    facing: () => facingYaw,
    drawnFacing: () => turnYaw,
    // Who is in front -- 'princess' (the family's house, always) or 'boy' (a guest who chose him). The cats
    // read this instead of assuming names: they follow the character the player is walking.
    lead: () => leadName,
    second: () => secondName,
    setSwap,
    // for the flower shop: her free arm, the group a bought rose hangs from, and the pose it needs
    flowerArm: arms[1],
    bouquetGroup: handBouquet,
    // Her dress's own frame: the skirt profile lives here (the body is scaled as a whole), so any
    // check on what she carries has to be expressed in it.
    dressSpace: body,
    celebrate(seconds=3) { delight=seconds; },
    setFlowerPose,
  };
}
