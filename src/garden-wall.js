// The garden wall: a knee-to-waist-high wall of dark grey concrete blocks round the three open sides of the
// garden -- the far (south) end behind where they come in, the east side with an opening onto the path to the
// motorbike track, and the west side down to where the lane's own low wall takes over. Lamps on the two piers
// of the opening.
//
// The blocks are drawn on a canvas, modelled on Poly Haven's "Concrete Block Wall 03" (CC0): beveled blocks in
// running bond, sharp joints with grime in them, tiny pores, chipped edges, a gritty matte face. The texture is
// laid on in world coordinates, so the courses run on unbroken from one stretch of wall to the next.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { STREET } from './town-night.js';
import { TRACK } from './moto-track.js';

// one tile of the texture: four blocks across and eight courses up, 40 x 20 cm blocks
export const BLOCK_TILE = 1.6;

const LANE_WALL_X = STREET.x - (STREET.halfWidth + 0.85); // the lane's west low wall (src/town.js)

export const GARDEN_WALL = Object.freeze({
  height: 1.0, // five courses
  thick: 0.26,
  pier: { size: 0.44, height: 1.2, every: 3.2 },
  cap: 0.06,
  south: 26.3,
  east: 22.2,
  west: LANE_WALL_X,
  // the opening in the east side, in line with the gate in the track's fence
  opening: { z0: TRACK.gate.z0 - 0.5, z1: TRACK.gate.z1 + 0.5 },
  // where the east side stops short of the castle, and the west side meets the lane's own wall
  eastEnd: 1.0,
  westEnd: 16,
});

/** The wall's straight stretches, each from (x0, z0) to (x1, z1), along x or along z. */
export function wallRuns(w = GARDEN_WALL) {
  return [
    { x0: w.west, z0: w.south, x1: w.east, z1: w.south },
    { x0: w.east, z0: w.south, x1: w.east, z1: w.opening.z1 },
    { x0: w.east, z0: w.opening.z0, x1: w.east, z1: w.eastEnd },
    { x0: w.west, z0: w.south, x1: w.west, z1: w.westEnd },
  ];
}

/** Where the piers stand: both ends of every stretch and every `pier.every` metres along it, no two together. */
export function pierSpots(w = GARDEN_WALL) {
  const spots = [];
  const add = (x, z, gate = false) => {
    const near = spots.find((s) => Math.hypot(s.x - x, s.z - z) < 0.5);
    if (near) { near.gate ||= gate; return; }
    spots.push({ x, z, gate });
  };
  wallRuns(w).forEach((r) => {
    const len = Math.hypot(r.x1 - r.x0, r.z1 - r.z0);
    const n = Math.max(1, Math.round(len / w.pier.every));
    for (let i = 0; i <= n; i += 1) {
      const k = i / n;
      const atGate = (i === 0 || i === n) && r.x0 === w.east && [w.opening.z0, w.opening.z1].some((z) => Math.abs(z - (i === 0 ? r.z0 : r.z1)) < 1e-6);
      add(r.x0 + (r.x1 - r.x0) * k, r.z0 + (r.z1 - r.z0) * k, atGate);
    }
  });
  return spots;
}

const RUNS = wallRuns();
const PIERS = pierSpots();

/** Is the point (x, z) at height y inside the wall, grown by `margin`? Asked many times a frame: cheap. */
export function gardenWallSolid(x, y, z, margin = 0.3, w = GARDEN_WALL) {
  if (y > w.pier.height + 0.3) return false;
  // well inside the garden: nowhere near it
  const reach = w.pier.size / 2 + margin + 0.05;
  if (x > w.west + reach && x < w.east - reach && z < w.south - reach) return false;
  const runs = w === GARDEN_WALL ? RUNS : wallRuns(w);
  const piers = w === GARDEN_WALL ? PIERS : pierSpots(w);
  const half = w.thick / 2 + margin;
  for (const r of runs) {
    const minX = Math.min(r.x0, r.x1) - half;
    const maxX = Math.max(r.x0, r.x1) + half;
    const minZ = Math.min(r.z0, r.z1) - half;
    const maxZ = Math.max(r.z0, r.z1) + half;
    if (x > minX && x < maxX && z > minZ && z < maxZ && y < w.height + w.cap + 0.05) return true;
  }
  const ph = w.pier.size / 2 + margin;
  return piers.some((p) => Math.abs(x - p.x) < ph && Math.abs(z - p.z) < ph);
}

// ---------- the texture ------------------------------------------------------------------------------------------

function hash(x, y, seed) {
  let h = (x * 374761393 + y * 668265263 + seed * 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
// value noise that repeats every `px` cells across and `py` down, so the tile is seamless
function tnoise(x, y, px, py, seed) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const wx = (v) => ((v % px) + px) % px;
  const wy = (v) => ((v % py) + py) % py;
  const a = hash(wx(xi), wy(yi), seed);
  const b = hash(wx(xi + 1), wy(yi), seed);
  const c = hash(wx(xi), wy(yi + 1), seed);
  const d = hash(wx(xi + 1), wy(yi + 1), seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/**
 * The block face, as two canvases of `size` pixels for one BLOCK_TILE: colour, and height (white the block's face,
 * black the bottom of a joint) for the bump map.
 */
export function blockCanvases(size = 512) {
  const bw = size / 4; // a block, 40 cm
  const bh = size / 8; // a course, 20 cm
  const joint = Math.max(2, Math.round(size / 200)); // half a joint
  const bevel = Math.max(3, Math.round(size / 110));
  const colour = new Uint8ClampedArray(size * size * 4);
  const height = new Uint8ClampedArray(size * size * 4);
  // a few chips knocked out of each block's edges
  const chips = [];
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      const n = 1 + Math.floor(hash(col, row, 11) * 3);
      for (let k = 0; k < n; k += 1) {
        const along = hash(col * 7 + k, row, 12);
        const side = Math.floor(hash(col, row * 5 + k, 13) * 4);
        const off = (row % 2) * (bw / 2);
        const x0 = col * bw - off;
        const y0 = row * bh;
        let cx;
        let cy;
        if (side === 0) { cx = x0 + along * bw; cy = y0 + joint; }
        else if (side === 1) { cx = x0 + along * bw; cy = y0 + bh - joint; }
        else if (side === 2) { cx = x0 + joint; cy = y0 + along * bh; }
        else { cx = x0 + bw - joint; cy = y0 + along * bh; }
        chips.push({ x: cx, y: cy, r: size * (0.004 + hash(k, row * 3 + col, 14) * 0.009) });
      }
    }
  }
  for (let py = 0; py < size; py += 1) {
    const row = Math.floor(py / bh);
    const off = (row % 2) * (bw / 2);
    const by = py - row * bh;
    for (let px = 0; px < size; px += 1) {
      const sx = (px + off) % size;
      const col = Math.floor(sx / bw);
      const bx = sx - col * bw;
      const dx = Math.min(bx, bw - bx);
      const dy = Math.min(by, bh - by);
      const e = Math.min(dx, dy) - joint;
      const u = px / size;
      const t = py / size;
      const fine = tnoise(u * 256, t * 256, 256, 256, 1);
      const mid = tnoise(u * 32, t * 32, 32, 32, 2);
      const big = tnoise(u * 6, t * 6, 6, 6, 3);
      let h;
      let v;
      if (e < 0) {
        // the joint: deep, dark with grime
        h = 0.05 + fine * 0.08;
        v = 34 + fine * 14 + mid * 10;
      } else {
        const tone = 92 + (hash(col, row, 4) - 0.5) * 18; // each block a shade of its own
        v = tone + (mid - 0.5) * 16 + (big - 0.5) * 18 + (fine - 0.5) * 14;
        h = 0.9 + (fine - 0.5) * 0.06 + (mid - 0.5) * 0.05;
        if (e < bevel) {
          // the bevel: lit from above, the top edge pale, the bottom one in shadow
          const k = e / bevel;
          h = 0.25 + (h - 0.25) * k;
          if (dy <= dx) v += by < bh / 2 ? 16 * (1 - k) : -22 * (1 - k);
          else v -= 6 * (1 - k);
        }
        // grime gathering towards the bottom of each block, and streaks running down from the joints above
        v -= (by / bh) * 9;
        v -= Math.max(0, tnoise(u * 96, t * 10, 96, 10, 5) - 0.62) * 60 * (1 - by / bh);
        // pores: tiny dark pits
        if (hash(px, py, 6) > 0.985) { v -= 28; h -= 0.12; }
      }
      const i = (py * size + px) * 4;
      colour[i] = v;
      colour[i + 1] = v;
      colour[i + 2] = v - 3;
      colour[i + 3] = 255;
      const hv = Math.max(0, Math.min(1, h)) * 255;
      height[i] = height[i + 1] = height[i + 2] = hv;
      height[i + 3] = 255;
    }
  }
  // the chips: knocked into the faces already drawn, each over its own few pixels
  for (const c of chips) {
    const r = Math.ceil(c.r);
    for (let oy = -r; oy <= r; oy += 1) {
      for (let ox = -r; ox <= r; ox += 1) {
        const d = Math.hypot(ox, oy);
        if (d >= c.r) continue;
        const k = 1 - d / c.r;
        const px = ((Math.round(c.x) + ox) % size + size) % size;
        const py = ((Math.round(c.y) + oy) % size + size) % size;
        const i = (py * size + px) * 4;
        height[i] = height[i + 1] = height[i + 2] = Math.min(height[i], (0.9 - 0.5 * k) * 255);
        colour[i] += 10 * k;
        colour[i + 1] += 10 * k;
        colour[i + 2] += 10 * k;
      }
    }
  }
  const canvas = (data) => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData ? ctx.createImageData(size, size) : null;
    if (img && img.data) {
      img.data.set(data);
      ctx.putImageData(img, 0, 0);
    }
    return c;
  };
  return { colour: canvas(colour), height: canvas(height) };
}

// ---------- the wall ---------------------------------------------------------------------------------------------

/** A box at (x, y, z), its UVs taken from where its faces are in the world, one BLOCK_TILE to a tile. */
function worldBox(w, h, d, x, y, z) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i += 1) {
    const ax = Math.abs(n.getX(i));
    const ay = Math.abs(n.getY(i));
    const px = p.getX(i);
    const py = p.getY(i);
    const pz = p.getZ(i);
    if (ay > 0.5) uv.setXY(i, px / BLOCK_TILE, pz / BLOCK_TILE);
    else if (ax > 0.5) uv.setXY(i, pz / BLOCK_TILE, py / BLOCK_TILE);
    else uv.setXY(i, px / BLOCK_TILE, py / BLOCK_TILE);
  }
  return g;
}

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,236,200,1)');
  g.addColorStop(0.25, 'rgba(255,200,140,0.55)');
  g.addColorStop(1, 'rgba(255,190,120,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/** Build the wall into `scene`. `track(x)` keeps a geometry or material for disposal and returns it. */
export function buildGardenWall(scene, track = (x) => x, { anisotropy = 8 } = {}) {
  const w = GARDEN_WALL;
  const group = new THREE.Group();
  group.name = 'garden-wall';
  const { colour, height } = blockCanvases(512);
  const map = new THREE.CanvasTexture(colour);
  map.colorSpace = THREE.SRGBColorSpace;
  const bump = new THREE.CanvasTexture(height);
  [map, bump].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = anisotropy;
  });
  const blockMat = track(new THREE.MeshStandardMaterial({ color: '#ecebe8', map, bumpMap: bump, bumpScale: 2.2, roughness: 0.95 }));
  const capMat = track(new THREE.MeshStandardMaterial({ color: '#b8b5ae', map, bumpMap: bump, bumpScale: 0.6, roughness: 0.9 }));

  const blocks = [];
  const caps = [];
  wallRuns(w).forEach((r) => {
    const alongX = r.z0 === r.z1;
    const len = Math.hypot(r.x1 - r.x0, r.z1 - r.z0);
    const cx = (r.x0 + r.x1) / 2;
    const cz = (r.z0 + r.z1) / 2;
    blocks.push(alongX ? worldBox(len, w.height, w.thick, cx, w.height / 2, cz) : worldBox(w.thick, w.height, len, cx, w.height / 2, cz));
    const ct = w.thick + 0.08;
    caps.push(alongX ? worldBox(len, w.cap, ct, cx, w.height + w.cap / 2, cz) : worldBox(ct, w.cap, len, cx, w.height + w.cap / 2, cz));
  });
  const piers = pierSpots(w);
  piers.forEach((p) => {
    const ph = p.gate ? w.pier.height + 0.2 : w.pier.height;
    blocks.push(worldBox(w.pier.size, ph, w.pier.size, p.x, ph / 2, p.z));
    caps.push(worldBox(w.pier.size + 0.1, w.cap * 1.5, w.pier.size + 0.1, p.x, ph + w.cap * 0.75, p.z));
  });
  const wall = new THREE.Mesh(track(mergeGeometries(blocks)), blockMat);
  wall.name = 'garden-wall-blocks';
  const coping = new THREE.Mesh(track(mergeGeometries(caps)), capMat);
  coping.name = 'garden-wall-coping';
  blocks.forEach((g) => g.dispose());
  caps.forEach((g) => g.dispose());
  group.add(wall, coping);

  // a lamp on each pier of the opening onto the track path: a lit glass box and its glow, no real light
  const lampMat = track(new THREE.MeshStandardMaterial({ color: '#2a2622', roughness: 0.6, metalness: 0.4 }));
  const glassMat = track(new THREE.MeshStandardMaterial({ color: '#ffe2b0', emissive: '#ffc070', emissiveIntensity: 1.6, roughness: 0.4 }));
  const glowMat = track(new THREE.SpriteMaterial({ map: glowTexture(), color: '#ffcf96', transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
  piers.filter((p) => p.gate).forEach((p) => {
    const top = w.pier.height + 0.2 + w.cap * 1.5;
    const base = new THREE.Mesh(track(new THREE.BoxGeometry(0.2, 0.04, 0.2)), lampMat);
    base.position.set(p.x, top + 0.02, p.z);
    const glass = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.2, 0.14)), glassMat);
    glass.position.set(p.x, top + 0.14, p.z);
    const roof = new THREE.Mesh(track(new THREE.ConeGeometry(0.15, 0.1, 4)), lampMat);
    roof.position.set(p.x, top + 0.29, p.z);
    roof.rotation.y = Math.PI / 4;
    const glow = new THREE.Sprite(glowMat);
    glow.position.set(p.x, top + 0.15, p.z);
    glow.scale.setScalar(1.1);
    group.add(base, glass, roof, glow);
  });
  scene.add(group);
  return group;
}
