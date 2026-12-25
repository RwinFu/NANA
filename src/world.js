import { crownInlay, doorInlay, frameInlay, stainedGlass, lancetTexture } from './nocturnal-tracery.js';
import * as THREE from 'three';
import { weaveRunner, paintSlate } from './nocturnal-hall.js';
import { edition, memories as memoryList, soloMemories, soloVideo } from './memories.js';
import { buildCastle } from './castle.js';
import { buildCastleOuter } from './castle-outer.js';
import { buildFlowerShop } from './flower-shop.js';
import { stoneMaterial, boxUV } from './castle-stone.js';
import { createRugGlint, createStoneGlint } from './rugglint.js';
import { stoneNormal, doorNormal, giltNormal, ribbonNormal, heartGlass, leadedGlass } from './architecture.js';
import { buildTown } from './town.js';
import { buildGardenWall } from './garden-wall.js';
import { advanceHallProgress } from './house-reactivity.js';
import { outdoorNormal } from './outdoor-textures.js';
import { roomFrameSlot, hallFrameSlot, birthdayBays } from './room-frame-layout.js';
import { createGardenGrass } from './garden-grass.js';
import { gateGreeting, GATE_TRIGGER } from './town-night.js';
import { perf } from './perf.js';
import { mergeStaticMeshes, markDynamic } from './merge-static.js';
import { createVideoPlayback, shouldPlayVideo } from './video-screen.js';
import { skyLightForEdition } from './night-light.js';
import { castleStone, castleTheme, hallInterior, worldPalette } from './palette.js';
import { masonryMap, masonryBump } from './castle-stone.js';
import { photoImage, startPhotos } from './photo-cache.js';
import { createSign } from './sign.js';
import { buildPrivateRoomInteriors } from './private-rooms.js';

// Layout (metres). The garden sits at z > 0, the house front is at z = 0,
// and the gallery hall runs from z = 0 to z = -40 with the finale at its end.
export const LAYOUT = {
  hallHalfWidth: 3.85,
  hallHeight: 10, // the crown of the round vault
  hallSpring: 6.15, // where the vault starts (hallHeight - hallHalfWidth)
  hallLength: 40,
  doorHalfWidth: 1.5,
  doorHeight: 4.9, // springline of the round top; the crown is 1.5 m higher
  gardenHalfWidth: 22,
  gardenDepth: 26,
  spawn: new THREE.Vector3(0, 0, 19),
  // The little cobbled square round the fountain (FOUNTAIN in src/decor.js, which imports this file): a ring from
  // under the basin's wall out to `r`, the bench at its edge, the lane to town just beyond. In her house the wish
  // lantern's crate stands on it (src/garden-lantern.js). The grass keeps off it (src/garden-grass.js).
  fountainSquare: { x: -14, z: 8, inner: 1.5, r: 3.2 },
  // The big envelope standing in front of the heart window at the end of the hall
  envelope: { x: 0, y: 0.6, z: -38.9, w: 3.4, h: 2.2 },
  // The two bedrooms face each other across the hall.
  privateRooms: [
    { id: 'mahshid', name: 'اتاق مهشید', side: -1, x0: -12.0, x1: -4.15, innerX: -4.15, outerX: -12.0, z0: -13.2, z1: -4.8, height: 6.4, door: { z0: -10.55, z1: -7.45, top: 4.9 } },
    { id: 'fatemeh', name: 'اتاق فاطمه', side: 1, x0: 4.15, x1: 12.0, innerX: 4.15, outerX: 12.0, z0: -13.2, z1: -4.8, height: 6.4, door: { z0: -10.55, z1: -7.45, top: 4.9 } },
  ],
  room: edition.id === 'nocturnal-think' ? null : {
    height: 6.4,
    // Outside faces, including the 0.34 m of masonry built around the room (castle-outer.js); the
    // wall itself is `masonry`. The east side is the hall's own wall.
    ox0: -16.34, ox1: -3.85, oz0: -23.74, oz1: -16.26, // outside faces (the hall wall is its east side)
    // The room's own faces, inside that stone. Its east side is the hall's west wall, whose outer face
    // (ix1) is where the annex must stop: building past it puts stone inside the hall.
    ix0: -16.0, ix1: -4.15, iz0: -23.4, iz1: -16.6,
    masonry: 0.34,
    x0: -15.6, x1: -4.15, z0: -23.0, z1: -17.0, // inside faces: 11.5 m long, 6 m wide
    door: { z0: -21.3, z1: -18.7, top: 6.0 }, // doorway in the hall's west wall, centred on the hall's middle (z0 is the far edge)
  },
};

// Chandeliers hang at this height; the hall lights sit just under them
const CHANDELIER_Y = 7.7;
const FRAME_Z_STEP = 3.6;
const FRAME_Z_START = -8.5;
const MAX_FRAME_H = 1.9;
const MAX_FRAME_W = 2.6;

// ---------- canvas helpers -------------------------------------------------

function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  draw(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function heartPath(ctx, x, y, size) {
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.35);
  ctx.bezierCurveTo(x, y, x - size * 0.5, y - size * 0.1, x - size * 0.5, y + size * 0.2);
  ctx.bezierCurveTo(x - size * 0.5, y + size * 0.55, x, y + size * 0.7, x, y + size);
  ctx.bezierCurveTo(x, y + size * 0.7, x + size * 0.5, y + size * 0.55, x + size * 0.5, y + size * 0.2);
  ctx.bezierCurveTo(x + size * 0.5, y - size * 0.1, x, y, x, y + size * 0.35);
  ctx.closePath();
}

function crescentShape(width = 0.72, height = 0.48) {
  const shape = new THREE.Shape();
  shape.moveTo(0, -height / 2);
  shape.quadraticCurveTo(width, 0, 0, height / 2);
  shape.quadraticCurveTo(width * 0.22, 0, 0, -height / 2);
  return shape;
}

// Wrap Persian text on word boundaries. Returns the lines that fit.
export function wrapText(ctx, text, maxWidth, maxLines) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth || !line) {
      line = test;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = `${kept[maxLines - 1]}…`;
    return kept;
  }
  return lines;
}

const FONT = '"Vazirmatn Variable", Vazirmatn, sans-serif';

// ---------- world ----------------------------------------------------------

// Castle doors keep their geometry, swing and trigger distance across editions; only the local material set
// changes. The original keeps its rose-and-gold leaves, while the nocturnal birthday house uses moonstone,
// silver trim, violet glass and a warm window glow. Closed, the leaves meet with no rail or seam between them.
// Local frame: x runs along the wall, y is up, and z points to the side the doors face.
function buildDoorPair({ scene, track, centre, rotY, halfWidth, spring, swing = 1, theme = castleTheme }) {
  const R = halfWidth;
  const group = new THREE.Group();
  group.position.copy(centre);
  group.rotation.y = rotY;
  scene.add(group);

  const ornate = edition.id === 'nocturnal-think';
  const doorTheme = theme.door;
  const leafMat = track(new THREE.MeshStandardMaterial({
    color: doorTheme.leaf, roughness: 0.45, side: THREE.DoubleSide, normalMap: doorNormal(2, 2), normalScale: new THREE.Vector2(0.9, 0.9),
  }));
  const panelMat = track(new THREE.MeshStandardMaterial({ color: doorTheme.panel, roughness: 0.4 }));
  const goldMat = track(new THREE.MeshStandardMaterial({ color: theme.doorMetal, metalness: 0.7, roughness: 0.3, normalMap: giltNormal(4, 1), normalScale: new THREE.Vector2(0.8, 0.8) }));
  // The gothic door has leaded lancet glass; the storybook door keeps its heart-shaped panes.
  const hg = theme.style === 'moonlit-gothic' ? leadedGlass(1.5, 1.5) : heartGlass(1.5, 1.5);
  const glassMat = track(
    new THREE.MeshStandardMaterial({
      color: doorTheme.glass,
      emissive: doorTheme.glow,
      emissiveIntensity: doorTheme.glassGlowIntensity,
      emissiveMap: ornate ? lancetTexture(track) : hg.emissiveMap,
      normalMap: hg.normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughness: 0.2,
      side: THREE.DoubleSide,
    })
  );
  const heartMat = track(new THREE.MeshStandardMaterial({ color: doorTheme.heart, emissive: doorTheme.heartGlow, emissiveIntensity: doorTheme.heartGlowIntensity, roughness: 0.35 }));
  const bowMat = track(new THREE.MeshStandardMaterial({ color: doorTheme.bow, emissive: doorTheme.bowGlow, emissiveIntensity: doorTheme.bowGlowIntensity, roughness: 0.3 }));
  const jewelMat = track(new THREE.MeshStandardMaterial({ color: doorTheme.jewel, emissive: doorTheme.jewelGlow, emissiveIntensity: doorTheme.jewelGlowIntensity, roughness: 0.2 }));
  const boxGeo = track(new THREE.BoxGeometry(1, 1, 1));
  const ballGeo = track(new THREE.SphereGeometry(1, 14, 10));
  const leaves = [];

  // In a leaf's frame, s is the distance from its hinge (0 at the hinge, R at the centre) and v is the height.
  // The leaf's local x is -side * s, so it runs from its hinge towards the centre.
  const at = (side, s, v, z) => new THREE.Vector3(-side * s, v, z);
  // Height of the top at distance s from the hinge. Storybook: a half circle centred on the springline.
  // Moonlit gothic: a pointed (equilateral) arch, whose two arcs are struck from the far springline.
  const archTop = theme.style === 'moonlit-gothic'
    ? (s) => spring + Math.sqrt(Math.max(0, 4 * R * R - (2 * R - s) * (2 * R - s)))
    : (s) => spring + Math.sqrt(Math.max(0, R * R - (R - s) * (R - s)));

  // One edition-specific crest, shared by both leaves.
  let ornamentShape;
  if (theme.motif === 'crescent') {
    ornamentShape = crescentShape();
  } else if (theme.motif === 'gear') {
    ornamentShape = new THREE.Shape();
    const teeth = 12;
    for (let i = 0; i < teeth * 4; i += 1) {
      const a = (i / (teeth * 4)) * Math.PI * 2;
      const r = i % 4 < 2 ? 0.32 : 0.25;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ornamentShape.moveTo(x, y); else ornamentShape.lineTo(x, y);
    }
    ornamentShape.closePath();
  } else {
    ornamentShape = new THREE.Shape();
    for (let i = 0; i <= 48; i += 1) {
      const t = (i / 48) * Math.PI * 2;
      const hx = 16 * Math.sin(t) ** 3;
      const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      if (i === 0) ornamentShape.moveTo(hx * 0.013, hy * 0.013);
      else ornamentShape.lineTo(hx * 0.013, hy * 0.013);
    }
  }
  const ornamentGeo = track(new THREE.ExtrudeGeometry(ornamentShape, { depth: 0.04, bevelEnabled: false }));

  // A thin gold line that follows points given in the leaf's frame
  // straight: true gives straight edges with sharp corners (for the rectangle panel frame)
  function piping(hinge, pts, side, z, radius, closed, straight = false) {
    let run = pts;
    if (straight) {
      // Dense points along every edge keep the edges straight with sharp corners
      run = [];
      pts.forEach((a, i) => {
        const b = pts[(i + 1) % pts.length];
        if (!closed && i === pts.length - 1) return;
        for (let k = 0; k < 10; k += 1) {
          run.push([a[0] + ((b[0] - a[0]) * k) / 10, a[1] + ((b[1] - a[1]) * k) / 10]);
        }
      });
    }
    const curve = new THREE.CatmullRomCurve3(run.map(([s, v]) => at(side, s, v, z)), closed, 'centripetal');
    // How many segments this pipe needs. It used to be `pts.length * 14`, and the window frame is handed
    // 160 points -- so it became a 2240-segment tube: 35,840 triangles for a gold line 2.5 cm across, four on
    // each door. Eight of those were 286,720 of the scene's 356,480 tube triangles, all of them on the front
    // door, which is why the game is heaviest exactly where the couple come out.
    //
    // Six segments per input point is still a segment every few millimetres on an outline this size -- far
    // finer than a 55-degree camera can resolve on a 2.5 cm pipe -- and it keeps every corner in the point
    // list. The point list itself was the other half of the problem, and it is now sampled to match.
    const segments = pts.length * 6;
    hinge.add(new THREE.Mesh(track(new THREE.TubeGeometry(curve, segments, radius, 8, closed)), goldMat));
  }

  [-1, 1].forEach((side) => {
    const hinge = new THREE.Group();
    hinge.position.set(side * R, 0, 0);
    // The leaf swings, and its trims are laid almost flush on its face: welding them would change which
    // surface wins the depth test. A few dozen draw calls; the leaf keeps its own meshes.
    markDynamic(hinge);
    group.add(hinge);
    leaves.push({ hinge, side });

    // The leaf body, with its round top
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(R, 0);
    shape.lineTo(R, spring + R);
    for (let i = 0; i <= 24; i += 1) {
      const s = R - (i / 24) * R;
      shape.lineTo(s, archTop(s));
    }
    shape.closePath();
    const body = track(
      new THREE.ExtrudeGeometry(shape, {
        depth: 0.1,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.02,
        bevelSegments: 2,
        curveSegments: 24,
      })
    );
    body.translate(0, 0, -0.05);
    body.scale(-side, 1, 1);
    hinge.add(new THREE.Mesh(body, leafMat));

    // The details are built once for the front (+z) and mirrored for the back (-z), so both faces are decorated
    [1, -1].forEach((zs) => {
      const face = new THREE.Group();
      face.scale.z = zs;
      hinge.add(face);

      // Gold piping along the round top
      const arch = [];
      for (let i = 0; i <= 30; i += 1) {
        const s = (i / 30) * R;
        arch.push([s, archTop(s) + 0.03]);
      }
      piping(face, arch, side, 0.07, 0.03, false);

      // A raised pink panel in a gold frame, low on the leaf
      const p0 = R * 0.18;
      const p1 = R * 0.82;
      const q0 = spring * 0.09;
      const q1 = spring * 0.47;
      const panel = new THREE.Mesh(boxGeo, panelMat);
      panel.scale.set(p1 - p0, q1 - q0, 0.04);
      panel.position.copy(at(side, (p0 + p1) / 2, (q0 + q1) / 2, 0.09));
      face.add(panel);
      if (ornate) doorInlay(panel, track);
      piping(face, [[p0, q0], [p1, q0], [p1, q1], [p0, q1]], side, 0.105, 0.025, true, true);

      // An arched window that glows, with a gold frame and two gold bars
      const ww = R * 0.6;
      const wc = R * 0.5;
      const wv0 = spring * 0.56;
      const wv1 = spring * 0.9;
      const win = new THREE.Shape();
      win.moveTo(wc - ww / 2, wv0);
      win.lineTo(wc + ww / 2, wv0);
      win.lineTo(wc + ww / 2, wv1);
      win.absarc(wc, wv1, ww / 2, 0, Math.PI, false);
      win.lineTo(wc - ww / 2, wv0);
      const winGeo = track(new THREE.ShapeGeometry(win, 24));
      if (ornate) {
        const { position, uv } = winGeo.attributes;
        for (let i = 0; i < position.count; i++) {
          uv.setXY(i, (position.getX(i) - wc) / ww + 0.5, (position.getY(i) - wv0) / (wv1 - wv0 + ww / 2));
        }
      }
      winGeo.scale(-side, 1, 1);
      winGeo.translate(0, 0, 0.09);
      face.add(new THREE.Mesh(winGeo, glassMat));
      // Evenly spaced points along the outline, so the gold frame follows the glass edge exactly (sharp bottom corners)
      const winPts = win.getSpacedPoints(48).map((p) => [p.x, p.y]);
      const first = winPts[0];
      const last = winPts[winPts.length - 1];
      if (Math.abs(last[0] - first[0]) < 1e-6 && Math.abs(last[1] - first[1]) < 1e-6) winPts.pop();
      piping(face, winPts, side, 0.1, 0.025, true);
      const mullion = new THREE.Mesh(boxGeo, goldMat);
      mullion.scale.set(0.035, wv1 - wv0, 0.03);
      mullion.position.copy(at(side, wc, (wv0 + wv1) / 2, 0.11));
      face.add(mullion);
      const transom = new THREE.Mesh(boxGeo, goldMat);
      transom.scale.set(ww, 0.035, 0.03);
      transom.position.copy(at(side, wc, wv0 + (wv1 - wv0) * 0.55, 0.11));
      face.add(transom);

      // A gold kick-plate along the bottom
      const kick = new THREE.Mesh(boxGeo, goldMat);
      kick.scale.set(R * 0.9, 0.2, 0.05);
      kick.position.copy(at(side, R * 0.5, 0.1, 0.085));
      face.add(kick);

      // The house crest sits in the upper panel; in the moonlit edition it becomes an amethyst crescent.
      const crest = new THREE.Mesh(ornamentGeo, heartMat);
      crest.scale.x = -side; // mirror the asymmetric crescent so the two faces point toward the centre seam
      crest.position.copy(at(side, R * 0.5, spring + R * 0.42, 0.07));
      face.add(crest);
      if (ornate) crownInlay(face, side, R, spring, track);

      // A pink bow between the lower panel and the window: two loops, a knot and two tails
      const bowV = spring * 0.515;
      [-1, 1].forEach((k) => {
        const loop = new THREE.Mesh(ballGeo, bowMat);
        loop.scale.set(0.085, 0.06, 0.03);
        loop.position.copy(at(side, R * 0.5 + k * 0.085, bowV, 0.13));
        loop.rotation.z = k * 0.45;
        face.add(loop);
        const tail = new THREE.Mesh(boxGeo, bowMat);
        tail.scale.set(0.04, 0.2, 0.025);
        tail.position.copy(at(side, R * 0.5 + k * 0.05, bowV - 0.13, 0.13));
        tail.rotation.z = -k * 0.25;
        face.add(tail);
      });
      const knot = new THREE.Mesh(ballGeo, bowMat);
      knot.scale.setScalar(0.032);
      knot.position.copy(at(side, R * 0.5, bowV, 0.15));
      face.add(knot);

      // A gold knob with a pink jewel, near the meeting edge
      const knob = new THREE.Mesh(ballGeo, goldMat);
      knob.scale.setScalar(0.08);
      knob.position.copy(at(side, R - 0.2, spring * 0.36, 0.13));
      face.add(knob);
      const jewel = new THREE.Mesh(ballGeo, jewelMat);
      jewel.scale.setScalar(0.035);
      jewel.position.copy(at(side, R - 0.2, spring * 0.36, 0.2));
      face.add(jewel);
    });
  });

  // A gold finial with a pink jewel at the crown
  const finial = new THREE.Mesh(ballGeo, goldMat);
  finial.scale.setScalar(0.14);
  finial.position.set(0, spring + R + 0.14, 0.08);
  group.add(finial);
  const crownJewel = new THREE.Mesh(ballGeo, jewelMat);
  crownJewel.scale.setScalar(0.06);
  crownJewel.position.set(0, spring + R + 0.32, 0.08);
  group.add(crownJewel);

  let open = 0;
  let latched = false;
  // Closed by default. Once the couple comes within reach, the doors swing open and stay open.
  function update(dt, px, pz) {
    if (Math.hypot(px - centre.x, pz - centre.z) < 2.6) latched = true;
    const target = latched ? 1 : 0;
    open += THREE.MathUtils.clamp(target - open, -dt * 2.5, dt * 2.5);
    const k = open * open * (3 - 2 * open);
    leaves.forEach(({ hinge, side }) => {
      hinge.rotation.y = swing * side * (Math.PI / 2) * k;
    });
  }

  return { update, get isOpen() { return open >= 0.8; } };
}

export function buildWorld(scene, camera) {
  const disposables = [];
  const track = (obj) => {
    disposables.push(obj);
    return obj;
  };
  const environment = worldPalette;
  const sceneLight = skyLightForEdition(edition.id);

  // The birthday edition gets a midnight-indigo horizon; other editions keep the established plum sky.
  const HORIZON = environment.sky.horizon;
  scene.background = new THREE.Color(HORIZON);
  // Started further out than before: the lane to town must not be washed into the horizon colour
  scene.fog = new THREE.Fog(HORIZON, 46, 165);
  const domeMat = track(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        topColor: { value: new THREE.Color(environment.sky.top) },
        midColor: { value: new THREE.Color(environment.sky.mid) },
        horizonColor: { value: new THREE.Color(HORIZON) },
        glowColor: { value: new THREE.Color(environment.sky.glow) },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform vec3 glowColor;
        varying vec3 vDir;
        void main() {
          float h = clamp(vDir.y, 0.0, 1.0);
          vec3 c = mix(horizonColor, midColor, smoothstep(0.0, 0.3, h));
          c = mix(c, topColor, smoothstep(0.25, 0.85, h));
          // a soft rose glow low in the sky, behind the castle
          c += glowColor * exp(-h * 9.0) * 0.55;
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    })
  );
  const dome = new THREE.Mesh(track(new THREE.SphereGeometry(190, 40, 20)), domeMat);
  dome.renderOrder = -10;
  scene.add(dome);

  // Stars: a round soft sprite, tinted for the active edition, in two sizes
  const starTex = canvasTexture(64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.22, 'rgba(255,255,255,0.85)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  const starTints = environment.sky.stars.map((color) => new THREE.Color(color));
  const addStarLayer = (count, size, opacity) => {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.12 + Math.random() * 0.88);
      const r = 150 + Math.random() * 10;
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.cos(phi);
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const tint = starTints[Math.random() < 0.6 ? 0 : Math.random() < 0.6 ? 1 : 2];
      const k = 0.7 + Math.random() * 0.3;
      col[i * 3] = tint.r * k;
      col[i * 3 + 1] = tint.g * k;
      col[i * 3 + 2] = tint.b * k;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const points = track(
      new THREE.Points(
        geo,
        new THREE.PointsMaterial({
          size,
          map: starTex,
          vertexColors: true,
          transparent: true,
          opacity,
          depthWrite: false,
          sizeAttenuation: true,
          fog: false,
        })
      )
    );
    scene.add(points);
    return points;
  };
  addStarLayer(900, 1.6, 0.95); // bright, larger stars
  addStarLayer(1400, 0.8, 0.7); // a fine field of smaller stars

  // Moon: a cratered disc with a soft halo
  const moonTex = canvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = environment.sky.moon;
    ctx.fillRect(0, 0, w, h);
    const craters = [
      [0.32, 0.38, 0.12], [0.62, 0.3, 0.08], [0.55, 0.62, 0.14],
      [0.28, 0.7, 0.07], [0.74, 0.56, 0.06], [0.45, 0.2, 0.05],
    ];
    craters.forEach(([x, y, r]) => {
      const g = ctx.createRadialGradient(x * w, y * h, r * w * 0.2, x * w, y * h, r * w);
      g.addColorStop(0, environment.sky.crater);
      g.addColorStop(1, environment.sky.craterEdge);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x * w, y * h, r * w, 0, Math.PI * 2);
      ctx.fill();
    });
  });
  const moon = track(
    new THREE.Mesh(
      new THREE.SphereGeometry(5, 48, 32),
      new THREE.MeshBasicMaterial({ map: moonTex, fog: false, toneMapped: false })
    )
  );
  moon.position.set(-40, 62, -90);
  scene.add(moon);
  const haloTex = canvasTexture(256, 256, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, w * 0.12, w / 2, h / 2, w / 2);
    g.addColorStop(0, environment.sky.haloCore);
    g.addColorStop(0.35, environment.sky.haloMid);
    g.addColorStop(1, environment.sky.haloEdge);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  const halo = new THREE.Sprite(
    track(new THREE.SpriteMaterial({ map: haloTex, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }))
  );
  halo.scale.set(40, 40, 1);
  halo.position.copy(moon.position);
  scene.add(halo);

  // A few soft clouds drifting low behind the castle
  const cloudTex = canvasTexture(256, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, environment.sky.cloud);
    g.addColorStop(1, environment.sky.cloudEdge);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  const cloudMat = track(
    new THREE.SpriteMaterial({ map: cloudTex, transparent: true, opacity: environment.sky.cloudOpacity, depthWrite: false, fog: false })
  );
  const clouds = [];
  [
    [-70, 16, -120, 60, 14],
    [40, 12, -135, 80, 16],
    [-10, 22, -150, 100, 18],
    [95, 14, -95, 50, 12],
    [-110, 18, -100, 60, 13],
  ].forEach(([x, y, z, w, hgt]) => {
    const cloud = new THREE.Sprite(cloudMat);
    cloud.position.set(x, y, z);
    cloud.scale.set(w, hgt, 1);
    clouds.push({ cloud, x, phase: clouds.length * 1.1 });
    scene.add(cloud);
  });

  // Lights
  //
  // It is a moonlit night, not a black one. The old pair was a warm hemisphere at 1.05 and one warm
  // moon at 0.95 from the north-west: any wall the moon did not face — which is the whole lane side
  // of the town and most of the castle's flanks — received nothing but the hemisphere's *ground*
  // colour, and read as a black slab. See src/night-light.js for the numbers.
  const hemi = new THREE.HemisphereLight(sceneLight.color, sceneLight.groundColor, sceneLight.intensity);
  scene.add(hemi);
  const moonLight = new THREE.DirectionalLight(sceneLight.keyColor, sceneLight.keyIntensity);
  moonLight.position.set(-30, 50, 20);
  scene.add(moonLight);
  // A soft, cool fill from the opposite side: shadowed faces get shape and a blue-violet cast
  // (moonlight bouncing off the sky) instead of going to black.
  const fillLight = new THREE.DirectionalLight(sceneLight.fillColor, sceneLight.fillIntensity);
  fillLight.position.set(26, 18, -34);
  scene.add(fillLight);
  // ... and a warm bounce from the ground, so a wall's lower half is not darker than its top.
  const bounceLight = new THREE.DirectionalLight(sceneLight.bounceColor, sceneLight.bounceIntensity);
  bounceLight.position.set(0, -6, 8);
  scene.add(bounceLight);

  // A gradual dawn is an opt-in controller for the nocturnal birthday route.
  const dawnBase = {
    top: domeMat.uniforms.topColor.value.clone(),
    mid: domeMat.uniforms.midColor.value.clone(),
    horizon: domeMat.uniforms.horizonColor.value.clone(),
    glow: domeMat.uniforms.glowColor.value.clone(),
    hemi: hemi.color.clone(),
    ground: hemi.groundColor.clone(),
    moon: moonLight.color.clone(),
    fill: fillLight.color.clone(),
    bounce: bounceLight.color.clone(),
    fog: scene.fog.color.clone(),
  };
  const dawnTarget = {
    top: new THREE.Color('#66738e'),
    mid: new THREE.Color('#b57f88'),
    horizon: new THREE.Color('#e3a47f'),
    glow: new THREE.Color('#e9a17c'),
    hemi: new THREE.Color('#f0c4ae'),
    ground: new THREE.Color('#75636c'),
    moon: new THREE.Color('#e6bda8'),
    fill: new THREE.Color('#b8c5df'),
    bounce: new THREE.Color('#e3a782'),
    fog: new THREE.Color('#b9959b'),
  };
  const dawnBaseLight = {
    hemi: hemi.intensity,
    moon: moonLight.intensity,
    fill: fillLight.intensity,
    bounce: bounceLight.intensity,
    fogNear: scene.fog.near,
    fogFar: scene.fog.far,
  };

  const hallLights = [];
  [-8, -19, -30].forEach((z) => {
    const light = new THREE.PointLight('#ffb771', 22, 15, 1.6);
    light.position.set(0, CHANDELIER_Y - 0.5, z);
    scene.add(light);
    hallLights.push(light);
  });

  // One shared warm accent follows the selected frame, avoiding a light per photo.
  const frameAccent = new THREE.PointLight('#ffd6a0', 0, 4.8, 2);
  scene.add(frameAccent);
  const accentPosition = new THREE.Vector3();
  let accentFrameIndex = -1;

  // Ground
  const grass = track(
    new THREE.Mesh(
      new THREE.PlaneGeometry(160, 120),
      new THREE.MeshStandardMaterial({ color: environment.ground.grass, roughness: 1 })
    )
  );
  grass.rotation.x = -Math.PI / 2;
  grass.position.set(0, 0, -20);
  scene.add(grass);
  const gardenGrass = createGardenGrass(scene, grass.material);

  // Hall floor: inlaid parquet planks with a gold border line on every tile
  const parquetTex = canvasTexture(256, 256, (ctx, w, h) => {
    if (edition.id === 'nocturnal-think') return paintSlate(ctx, w);
    const plank = 64;
    for (let row = 0; row < h / plank; row += 1) {
      // a warmer, lighter parquet: the floor is what the chandeliers are actually lighting, and the
      // old #5a3726 planks swallowed that light and left the corridor floor black
      ctx.fillStyle = row % 2 ? hallInterior.floorLight : hallInterior.floorDark;
      ctx.fillRect(0, row * plank, w, plank);
      ctx.strokeStyle = 'rgba(52,28,16,0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, row * plank);
      ctx.lineTo(w, row * plank);
      const offset = (row % 2) * 96;
      ctx.moveTo(offset, row * plank);
      ctx.lineTo(offset, row * plank + plank);
      ctx.stroke();
    }
    ctx.strokeStyle = environment.hall.floorInlay;
    ctx.lineWidth = 5;
    ctx.strokeRect(8, 8, w - 16, h - 16);
  });
  parquetTex.wrapS = THREE.RepeatWrapping;
  parquetTex.wrapT = THREE.RepeatWrapping;
  parquetTex.repeat.set(edition.id === 'nocturnal-think' ? 4 : 2, 20);

  // Hall floor and rug
  const floor = track(
    new THREE.Mesh(
      new THREE.PlaneGeometry(LAYOUT.hallHalfWidth * 2, LAYOUT.hallLength),
      new THREE.MeshStandardMaterial({ map: parquetTex, roughness: 0.55, metalness: 0.05 })
    )
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.01, -LAYOUT.hallLength / 2);
  scene.add(floor);

  // The runner: a rose-red carpet with gold borders and a diamond pattern, from the front door to the far end.
  // The texture is one square tile repeated along the length, so the pattern keeps its shape.
  const RUG = { z0: 0.3, z1: -37.6 };
  const RUG_W = 2.2;
  const RUG_LEN = RUG.z0 - RUG.z1;
  const rugTex = edition.id === 'nocturnal-think' ? weaveRunner(track) : canvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = environment.hall.runner;
    ctx.fillRect(0, 0, w, h);
    // the gold borders along both edges, each with a thin dark line inside
    ctx.fillStyle = environment.hall.runnerMetal;
    ctx.fillRect(18, 0, 16, h);
    ctx.fillRect(w - 34, 0, 16, h);
    ctx.fillStyle = environment.hall.runnerShade;
    ctx.fillRect(38, 0, 4, h);
    ctx.fillRect(w - 42, 0, 4, h);
    // a diamond motif down the middle, with a gold centre
    for (let row = 0; row < 2; row += 1) {
      const cy = (row + 0.5) * (h / 2);
      ctx.fillStyle = environment.hall.runnerAccent;
      ctx.beginPath();
      ctx.moveTo(w / 2, cy - 150);
      ctx.lineTo(w / 2 + 90, cy);
      ctx.lineTo(w / 2, cy + 150);
      ctx.lineTo(w / 2 - 90, cy);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = environment.hall.runnerMetal;
      ctx.beginPath();
      ctx.arc(w / 2, cy, 14, 0, Math.PI * 2);
      ctx.fill();
    }
    // a gold line where the tiles meet, so the repeat is not seen
    ctx.fillStyle = environment.hall.runnerMetal;
    ctx.fillRect(0, 0, w, 6);
    ctx.fillRect(0, h - 6, w, 6);
  });
  rugTex.wrapS = THREE.RepeatWrapping;
  rugTex.wrapT = THREE.RepeatWrapping;
  rugTex.repeat.set(1, RUG_LEN / RUG_W);
  const rug = track(
    new THREE.Mesh(
      new THREE.PlaneGeometry(RUG_W, RUG_LEN),
      new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.85 })
    )
  );
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, 0.02, (RUG.z0 + RUG.z1) / 2);
  scene.add(rug);
  const rugGlint = createRugGlint(scene, rug, { x: 0, z: (RUG.z0 + RUG.z1) / 2, halfW: RUG_W / 2, halfD: RUG_LEN / 2 });


  // Hall walls and a round barrel vault: a half circle across the hall that springs from the wall tops
  const R_HALL = LAYOUT.hallHalfWidth;
  const SPRING = LAYOUT.hallSpring;
  // The hall's own walls and vault: a warm, deep rose-violet, not a near-black one. Lit only by the
  // chandeliers, a #3a2a3f wall was a black band down both sides of the corridor.
  //
  // Walls and vault share ONE stone map at ONE scale (see HALL_TILE below). They did not before: the
  // right wall was a BoxGeometry whose UVs ran 0..1, so a single tile was stretched over all 40 m
  // (huge, blurred blocks), while the left wall was an ExtrudeGeometry with UVs in metres (tiny
  // blocks), and the vault had no map at all. Three surfaces, three different looks, in one corridor.
  const HALL_TILE = 1.6; // metres per texture tile, the same as the castle's outside stone
  const vaultMat = track(new THREE.MeshStandardMaterial({
    color: hallInterior.vault,
    map: track(masonryMap({ tone: 208, seed: 79, rows: 8 })),
    bumpMap: track(masonryBump(208)),
    bumpScale: 0.035,
    roughness: 0.9,
    side: THREE.DoubleSide,
  }));
  const vaultGeo = track(new THREE.BufferGeometry());
  const VSEG = 36;
  const vPos = [];
  [0.2, -LAYOUT.hallLength].forEach((z) => {
    for (let i = 0; i <= VSEG; i += 1) {
      const t = (i / VSEG) * Math.PI;
      vPos.push(R_HALL * Math.cos(t), SPRING + R_HALL * Math.sin(t), z);
    }
  });
  const vIdx = [];
  for (let i = 0; i < VSEG; i += 1) {
    const a = i;
    const b = i + 1;
    const c = VSEG + 1 + i;
    const d = VSEG + 2 + i;
    vIdx.push(a, c, b, b, c, d);
  }
  vaultGeo.setAttribute('position', new THREE.Float32BufferAttribute(vPos, 3));
  // UVs in tiles, measured on the surface: u runs round the barrel (arc length), v down the hall, so
  // the courses of stone curve with the vault instead of smearing across it
  const vUv = [];
  for (let j = 0; j < 2; j += 1) {
    for (let i = 0; i <= VSEG; i += 1) {
      const t = (i / VSEG) * Math.PI;
      vUv.push((R_HALL * t) / HALL_TILE, (j === 0 ? 0.2 : -LAYOUT.hallLength) / HALL_TILE);
    }
  }
  vaultGeo.setAttribute('uv', new THREE.Float32BufferAttribute(vUv, 2));
  vaultGeo.setIndex(vIdx);
  vaultGeo.computeVertexNormals();
  scene.add(new THREE.Mesh(vaultGeo, vaultMat));

  // dressed stone inside too: the same course-and-joint map as outside, at a smaller scale, so the
  // corridor walls read as masonry rather than as flat panels
  const wallMat = new THREE.MeshStandardMaterial({
    color: hallInterior.wall,
    map: vaultMat.map,
    bumpMap: vaultMat.bumpMap,
    bumpScale: 0.035,
    roughness: 0.88,
    side: THREE.DoubleSide,
  });
  const wallThickness = 0.3;
  const DR = LAYOUT.room?.door;
  const privateWest = LAYOUT.privateRooms.find((room) => room.side < 0);
  const privateEast = LAYOUT.privateRooms.find((room) => room.side > 0);
  // One shared stone profile cuts all arched openings while keeping the hall's metric masonry UVs.
  const sideWallGeo = (openings) => {
    const shape = new THREE.Shape();
    shape.moveTo(-0.2, 0);
    [...openings].sort((a, b) => b.z1 - a.z1).forEach((opening) => {
      const radius = (opening.z1 - opening.z0) / 2;
      const centre = (opening.z0 + opening.z1) / 2;
      const spring = opening.top - radius;
      shape.lineTo(-opening.z1, 0);
      shape.lineTo(-opening.z1, spring);
      for (let i = 0; i <= 24; i += 1) {
        const a = (i / 24) * Math.PI;
        shape.lineTo(-(centre + radius * Math.cos(a)), spring + radius * Math.sin(a));
      }
      shape.lineTo(-opening.z0, 0);
    });
    shape.lineTo(LAYOUT.hallLength, 0);
    shape.lineTo(LAYOUT.hallLength, SPRING);
    shape.lineTo(-0.2, SPRING);
    shape.closePath();
    const geo = track(new THREE.ExtrudeGeometry(shape, { depth: wallThickness, bevelEnabled: false }));
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) / HALL_TILE, uv.getY(i) / HALL_TILE);
    uv.needsUpdate = true;
    return geo;
  };
  const leftWall = new THREE.Mesh(sideWallGeo(DR ? [DR, privateWest.door] : [privateWest.door]), wallMat);
  leftWall.rotation.y = Math.PI / 2;
  leftWall.position.set(-LAYOUT.hallHalfWidth - wallThickness, 0, 0);
  scene.add(leftWall);
  const rightWall = new THREE.Mesh(sideWallGeo([privateEast.door]), wallMat);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.scale.x = -1;
  rightWall.position.set(LAYOUT.hallHalfWidth + wallThickness, 0, 0);
  scene.add(rightWall);

  let roomDoor;
  if (DR) {
    const doorR = (DR.z1 - DR.z0) / 2;
    const doorZc = (DR.z0 + DR.z1) / 2;
    const doorSpring = DR.top - doorR;
    // Gold trim around the doorway: jambs up to the springline, and a round gold arch on top
    const doorTrimMat = track(new THREE.MeshStandardMaterial({ color: castleTheme.archMetal, metalness: 0.8, roughness: 0.3, normalMap: giltNormal(4, 1), normalScale: new THREE.Vector2(0.8, 0.8) }));
    [DR.z1, DR.z0].forEach((z) => {
      const jamb = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, doorSpring, 0.14)), doorTrimMat);
      jamb.position.set(-3.89, doorSpring / 2, z);
      scene.add(jamb);
    });
    const doorArch = new THREE.Mesh(track(new THREE.TorusGeometry(doorR, 0.07, 8, 32, Math.PI)), doorTrimMat);
    doorArch.rotation.y = Math.PI / 2;
    doorArch.position.set(-3.89, doorSpring, doorZc);
    scene.add(doorArch);
    const doorCrest = new THREE.Mesh(track(new THREE.SphereGeometry(0.13, 12, 10)), doorTrimMat);
    doorCrest.position.set(-3.89, DR.top + 0.12, doorZc);
    scene.add(doorCrest);
    // Photo room door: closed by default, opens as the couple comes near
    roomDoor = buildDoorPair({
      scene,
      track,
      centre: new THREE.Vector3(-3.9, 0, doorZc),
      rotY: -Math.PI / 2,
      halfWidth: (DR.z1 - DR.z0) / 2,
      spring: doorSpring,
    });
  }
  const mahshidDoorTheme = {
    ...castleTheme, style: 'storybook', motif: 'gear', doorMetal: '#bd8b4e',
    door: { ...castleTheme.door, leaf: '#292725', panel: '#41352d', glass: '#617b6e', glow: '#e1b46c',
      glassGlowIntensity: 0.46, heart: '#c28a4c', heartGlow: '#7c4828', heartGlowIntensity: 0.3,
      bow: '#8e6747', bowGlow: '#5d3c2a', bowGlowIntensity: 0.18, jewel: '#d8b06c', jewelGlow: '#a06b38', jewelGlowIntensity: 0.28 },
  };
  const fatemehDoorTheme = {
    ...castleTheme, style: 'moonlit-gothic', motif: 'crescent', doorMetal: '#d0c7e4',
    door: { ...castleTheme.door, leaf: '#211a2d', panel: '#30243f', glass: '#9b82c9', glow: '#d9c0ff',
      glassGlowIntensity: 0.78, heart: '#d8cde9', heartGlow: '#9277ba', heartGlowIntensity: 0.3,
      bow: '#b7a4d6', bowGlow: '#78628f', bowGlowIntensity: 0.2, jewel: '#f0e8ff', jewelGlow: '#b79de7', jewelGlowIntensity: 0.38 },
  };
  const privateRoomDoors = LAYOUT.privateRooms.map((room) => {
    const radius = (room.door.z1 - room.door.z0) / 2;
    const centreZ = (room.door.z0 + room.door.z1) / 2;
    const spring = room.door.top - radius;
    const x = room.side * (LAYOUT.hallHalfWidth + 0.05);
    const facing = room.side > 0 ? -Math.PI / 2 : Math.PI / 2;
    const trimMat = track(new THREE.MeshStandardMaterial({
      color: room.id === 'fatemeh' ? '#c8bde0' : '#bd8b4e', metalness: 0.82, roughness: 0.28,
      emissive: room.id === 'fatemeh' ? '#6d578f' : '#63432a', emissiveIntensity: 0.16,
    }));
    [room.door.z0, room.door.z1].forEach((z) => {
      const jamb = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, spring, 0.16)), trimMat);
      jamb.position.set(x, spring / 2, z); scene.add(jamb);
    });
    const arch = new THREE.Mesh(track(new THREE.TorusGeometry(radius, 0.065, 8, 36, Math.PI)), trimMat);
    arch.rotation.y = facing; arch.position.set(x, spring, centreZ); scene.add(arch);
    const plaqueCanvas = document.createElement('canvas');
    plaqueCanvas.width = 640; plaqueCanvas.height = 160;
    const ctx = plaqueCanvas.getContext('2d');
    ctx.fillStyle = room.id === 'fatemeh' ? '#241b32' : '#292522';
    ctx.fillRect(0, 0, 640, 160);
    ctx.strokeStyle = room.id === 'fatemeh' ? '#c8bde0' : '#bd8b4e';
    ctx.lineWidth = 9; ctx.strokeRect(12, 12, 616, 136);
    ctx.fillStyle = '#f5efff'; ctx.font = 'bold 58px Vazirmatn, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.direction = 'rtl';
    ctx.fillText(room.name, 320, 80);
    const texture = track(new THREE.CanvasTexture(plaqueCanvas));
    texture.colorSpace = THREE.SRGBColorSpace;
    const plaque = new THREE.Mesh(track(new THREE.PlaneGeometry(1.95, 0.48)), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
    plaque.position.set(x - room.side * 0.11, 5.35, centreZ); plaque.rotation.y = facing; scene.add(plaque);
    return buildDoorPair({
      scene, track, centre: new THREE.Vector3(x, 0, centreZ), rotY: facing,
      halfWidth: radius, spring, theme: room.id === 'fatemeh' ? fatemehDoorTheme : mahshidDoorTheme, swing: -1,
    });
  });


  // Royal hall decoration: gold ribs across the vault and a gold cornice where the walls meet it
  const hallGold = track(new THREE.MeshStandardMaterial({ color: environment.hall.floorInlay, metalness: 0.8, roughness: 0.3 }));
  const ribRadius = LAYOUT.hallHalfWidth - 0.06;
  for (let k = 0; k < 8; k += 1) {
    const rib = new THREE.Mesh(track(new THREE.TorusGeometry(ribRadius, 0.1, 8, 40, Math.PI)), hallGold);
    rib.position.set(0, LAYOUT.hallSpring, -2.5 - k * 5);
    scene.add(rib);
  }
  const cornice = track(new THREE.BoxGeometry(0.22, 0.4, LAYOUT.hallLength));
  [-1, 1].forEach((side) => {
    const piece = new THREE.Mesh(cornice, hallGold);
    piece.position.set(side * (LAYOUT.hallHalfWidth - 0.11), LAYOUT.hallSpring - 0.2, -LAYOUT.hallLength / 2);
    scene.add(piece);
  });

  // Crystal chandeliers: a gold chain, two tiers of candle bulbs and pink crystal drops
  const chandBulbMaterials = [];
  const candles=[];
  let lighting=0;
  const chandBulbColor = new THREE.Color(environment.hall.bulb);
  const crystalMat = track(new THREE.MeshStandardMaterial({ color: environment.hall.crystal, emissive: environment.hall.crystalGlow, emissiveIntensity: environment.hall.crystalIntensity, roughness: 0.15, metalness: 0.1 }));
  const chainGeo = track(new THREE.CylinderGeometry(0.025, 0.025, 1, 6));
  const ringGeo = track(new THREE.TorusGeometry(1, 0.045, 8, 40));
  const bulbGeo = track(new THREE.SphereGeometry(0.075, 10, 8));
  const dropGeo = track(new THREE.ConeGeometry(0.06, 0.22, 8));
  const hubGeo = track(new THREE.SphereGeometry(0.32, 16, 12));
  const canopyGeo = track(new THREE.CylinderGeometry(0.22, 0.3, 0.22, 16));
  const addChandelier = (z) => {
    const chandBulbMat = track(new THREE.MeshBasicMaterial({ color: chandBulbColor.clone().multiplyScalar(0.12), fog: false }));
    chandBulbMaterials.push(chandBulbMat);
    const group = new THREE.Group();
    group.position.set(0, CHANDELIER_Y, z);
    scene.add(group);
    const drop = LAYOUT.hallHeight - CHANDELIER_Y; // from the chandelier up to the ceiling
    const chain = new THREE.Mesh(chainGeo, hallGold);
    chain.scale.y = drop;
    chain.position.y = drop / 2;
    group.add(chain);
    const canopy = new THREE.Mesh(canopyGeo, hallGold);
    canopy.position.y = drop - 0.1;
    group.add(canopy);
    group.add(new THREE.Mesh(hubGeo, hallGold));
    const tiers = [
      { r: 1.15, y: -0.55, bulbs: 12 },
      { r: 0.75, y: -1.1, bulbs: 8 },
    ];
    const royal=edition.id==='nocturnal-think' && z===-19;
    if(royal){
      tiers.unshift({r:1.75,y:.16,bulbs:16});
      const dark=track(new THREE.MeshStandardMaterial({color:0x261726,metalness:.65,roughness:.36}));
      const gem=track(new THREE.MeshStandardMaterial({color:0xbb87ff,emissive:0x582577,metalness:.3,roughness:.15}));
      const cut=track(new THREE.OctahedronGeometry(.098));
      const wax=track(new THREE.CylinderGeometry(.047,.06,.25,9));
      const cord=points=>group.add(new THREE.Mesh(track(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),12,.018,5,false)),hallGold));
      for(const {r,y,bulbs} of tiers){
        const trim=new THREE.Mesh(ringGeo,dark);
        trim.position.y=y-.067;trim.rotation.x=Math.PI/2;trim.scale.setScalar(r);group.add(trim);
        for(let i=0;i<bulbs;i++){
          const a=2*Math.PI*i/bulbs,x=r*Math.cos(a),v=r*Math.sin(a);
          const candle=new THREE.Mesh(wax,hallGold);candle.position.set(x,y+.135,v);group.add(candle);
          const jewel=new THREE.Mesh(cut,i%2?gem:crystalMat);
          jewel.position.set(x,y-.29,v);jewel.scale.y=i%2?2.45:1.6;group.add(jewel);
          const b=a+Math.PI*2/bulbs;
          cord([jewel.position.clone().setY(y),new THREE.Vector3(r*Math.cos((a+b)/2),y-.26,r*Math.sin((a+b)/2)),new THREE.Vector3(r*Math.cos(b),y,r*Math.sin(b))]);
          if(i%4===0)cord([new THREE.Vector3(0,1.9,0),new THREE.Vector3(x*.42,y+.48,v*.42),new THREE.Vector3(x,y,v)]);
        }
      }
    }
    tiers.forEach((tier) => {
      const ring = new THREE.Mesh(ringGeo, hallGold);
      ring.scale.setScalar(tier.r);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = tier.y;
      group.add(ring);
      for (let k = 0; k < tier.bulbs; k += 1) {
        const a = (k / tier.bulbs) * Math.PI * 2;
        const bulb = new THREE.Mesh(bulbGeo, chandBulbMat);
        bulb.position.set(Math.cos(a) * tier.r, tier.y + 0.08, Math.sin(a) * tier.r);
        if(royal){
          bulb.position.y=tier.y+.35;
          bulb.material=track(chandBulbMat.clone());
          candles.push(markDynamic(bulb));
        }
        group.add(bulb);
        if (tier.bulbs === 12) {
          const crystal = new THREE.Mesh(dropGeo, crystalMat);
          crystal.rotation.x = Math.PI;
          crystal.position.set(Math.cos(a) * tier.r, tier.y - 0.16, Math.sin(a) * tier.r);
          group.add(crystal);
        }
      }
    });
    const pear = new THREE.Mesh(dropGeo, crystalMat);
    pear.scale.setScalar(1.8);
    pear.rotation.x = Math.PI;
    pear.position.y = -1.55;
    group.add(pear);
  };
  [-8, -19, -30].forEach(addChandelier);

  // Back wall of the hall: a glowing heart window with a night sky
  // The back wall is a round-topped window with the same cross-section as the hall
  const WR = LAYOUT.hallHalfWidth;
  const windowShape = new THREE.Shape();
  windowShape.moveTo(-WR, 0);
  windowShape.lineTo(WR, 0);
  windowShape.lineTo(WR, LAYOUT.hallSpring);
  for (let i = 0; i <= 36; i += 1) {
    const a = (i / 36) * Math.PI;
    windowShape.lineTo(WR * Math.cos(a), LAYOUT.hallSpring + WR * Math.sin(a));
  }
  windowShape.closePath();
  const windowGeo = track(new THREE.ShapeGeometry(windowShape, 36));
  const wpos = windowGeo.attributes.position;
  const wuv = windowGeo.attributes.uv;
  for (let i = 0; i < wpos.count; i += 1) {
    wuv.setXY(i, (wpos.getX(i) + WR) / (2 * WR), wpos.getY(i) / (LAYOUT.hallSpring + WR));
  }
  const heartWindow = track(
    new THREE.Mesh(
      windowGeo,
      new THREE.MeshBasicMaterial({
        map: canvasTexture(1024, 820, (ctx, w, h) => {
          if (edition.id === 'nocturnal-think') return stainedGlass(ctx, w, h);
          const g = ctx.createRadialGradient(w / 2, h * 0.55, 40, w / 2, h / 2, w * 0.7);
          g.addColorStop(0, environment.hall.windowCore);
          g.addColorStop(0.6, environment.hall.windowMid);
          g.addColorStop(1, environment.hall.windowEdge);
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);
          for (let i = 0; i < 160; i += 1) {
            ctx.fillStyle = `rgba(255,244,224,${0.3 + Math.random() * 0.7})`;
            ctx.beginPath();
            ctx.arc(Math.random() * w, Math.random() * h * 0.75, Math.random() * 2.2 + 0.4, 0, Math.PI * 2);
            ctx.fill();
          }
          const glow = ctx.createRadialGradient(w / 2, h * 0.42, 10, w / 2, h * 0.42, 340);
          glow.addColorStop(0, environment.hall.windowGlow);
          glow.addColorStop(1, environment.hall.windowGlowEdge);
          ctx.fillStyle = glow;
          ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = environment.hall.windowStroke;
          ctx.lineWidth = 8;
          // (heartPath's x is the heart's middle: it used to be given its left edge, so the heart sat off to the left)
          heartPath(ctx, w / 2, h * 0.12, 460);
          ctx.stroke();
        }),
        fog: false,
      })
    )
  );
  heartWindow.position.set(0, 0, -LAYOUT.hallLength + 0.16);
  heartWindow.rotation.y = 0;
  scene.add(heartWindow);

  // The hall seen from outside: masonry walls, a tiled barrel roof and a stone rear wall. This used
  // to be three flat cream panels, which read as a blank box from the garden.
  const castleShell = buildCastleOuter(scene, track, {
    hallHalfWidth: LAYOUT.hallHalfWidth,
    spring: LAYOUT.hallSpring,
    length: LAYOUT.hallLength,
    room: LAYOUT.room,
    privateRooms: LAYOUT.privateRooms,
  });
  const bedrooms = buildPrivateRoomInteriors(scene, track, LAYOUT.privateRooms, { computers: !LAYOUT.room });

  // House front (facade) with the door opening
  // The front wall is ashlar like the rest of the castle, with the map in metres (a 9 m pier and a
  // 8 m filler used to get one stretched tile each).
  const facadeMat = track(stoneMaterial({ color: castleStone.hallWall, tone: 216, seed: 63, rows: 7, normal: 0.55, roughness: 0.85 }));
  const facadeHeight = 8;
  const halfW = 10;
  const dw = LAYOUT.doorHalfWidth;
  const dh = LAYOUT.doorHeight;
  const facadeParts = [
    [-(halfW + dw) / 2, facadeHeight / 2, halfW - dw, facadeHeight],
    [(halfW + dw) / 2, facadeHeight / 2, halfW - dw, facadeHeight],
  ];
  facadeParts.forEach(([x, y, w, h]) => {
    const part = track(new THREE.Mesh(boxUV(new THREE.BoxGeometry(w, h, 0.6), w, h, 0.6), facadeMat));
    part.position.set(x, y, 0);
    scene.add(part);
  });

  // The solid facade above the door is cut to the doorway's top: a half circle in the storybook house,
  // a pointed arch in the moonlit gothic one (its apex is √3 × half-width above the springline, 7.5 m here).
  const facadeTop = new THREE.Shape();
  facadeTop.moveTo(-dw, dh);
  facadeTop.lineTo(-dw, facadeHeight);
  facadeTop.lineTo(dw, facadeHeight);
  facadeTop.lineTo(dw, dh);
  if (castleTheme.style === 'moonlit-gothic') {
    for (let i = 0; i <= 48; i += 1) {
      const x = dw - (i / 48) * 2 * dw;
      const e = dw - Math.abs(x); // distance in from the nearer jamb
      facadeTop.lineTo(x, dh + Math.sqrt(Math.max(0, 4 * dw * dw - (2 * dw - e) * (2 * dw - e))));
    }
  } else {
    for (let i = 0; i <= 24; i += 1) {
      const a = (i / 24) * Math.PI;
      facadeTop.lineTo(Math.cos(a) * dw, dh + Math.sin(a) * dw);
    }
  }
  const archGeo = track(new THREE.ExtrudeGeometry(facadeTop, { depth: 0.6, bevelEnabled: false }));
  // ExtrudeGeometry's UVs are in metres already; bring them to the stone map's tile size
  {
    const uv = archGeo.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) / 1.6, uv.getY(i) / 1.6);
    uv.needsUpdate = true;
  }
  const facadeArch = new THREE.Mesh(archGeo, facadeMat);
  facadeArch.position.set(0, 0, -0.3);
  scene.add(facadeArch);

  // The vault's front end, closed.
  //
  // The front wall stops at `facadeHeight` (8 m) but the barrel vault carries on to the crown of the round
  // ceiling (10 m). Nothing filled the difference, so standing in the hall above the front door there was a
  // two-metre opening the shape of the cap of a circle -- and through it you saw the outside: the keep on
  // its plinth and the flank towers, sitting on the ceiling. It read as a hole in the roof with the castle
  // floating above it.
  //
  // So the cap is walled in: the exact piece of the vault's cross-section that the facade does not reach,
  // faced with the hall's own dressed stone, so from the corridor it is the lunette above the door.
  //
  // Inside only, and on purpose. A first attempt carried the front wall up to the roof's profile on the
  // outside too, and from the garden that read as a new pale stone half-dome stuck on the facade -- the
  // client's own screenshot. From outside, the front wall and the slot between it and the roof stay exactly
  // as they always were; this piece is only ever looked at from the hall side of it.
  {
    const R = LAYOUT.hallHalfWidth;
    const S = LAYOUT.hallSpring;
    const top = facadeHeight;
    const tEdge = Math.asin(THREE.MathUtils.clamp((top - S) / R, -1, 1)); // where the vault passes 8 m
    const cap = new THREE.Shape();
    cap.moveTo(R * Math.cos(tEdge), S + R * Math.sin(tEdge));
    for (let i = 1; i <= 28; i += 1) {
      const t = tEdge + ((Math.PI - 2 * tEdge) * i) / 28;
      cap.lineTo(R * Math.cos(t), S + R * Math.sin(t)); // over the crown
    }
    cap.closePath();
    const capGeo = track(new THREE.ShapeGeometry(cap, 4));
    // The same dressed stone as the hall, facing down the corridor. Two-sided: a ShapeGeometry's front face
    // depends on the winding of the path above, and one extra draw beats a patch that is there but invisible.
    const inner = new THREE.Mesh(capGeo, new THREE.MeshStandardMaterial({
      color: hallInterior.wall, map: wallMat.map, bumpMap: wallMat.bumpMap, bumpScale: 0.035, roughness: 0.88,
      side: THREE.DoubleSide,
    }));
    inner.position.set(0, 0, -0.27);
    scene.add(inner);
  }


  // The entrance archivolt and rosettes pick up the active edition's stone, silver or warm-metal finish.
  const archPinkMat = track(new THREE.MeshStandardMaterial({ color: castleTheme.archRose, roughness: 0.45, normalMap: ribbonNormal(12, 1), normalScale: new THREE.Vector2(0.8, 0.8) }));
  const archGoldMat = track(new THREE.MeshStandardMaterial({ color: castleTheme.archMetal, metalness: 0.8, roughness: 0.3, normalMap: giltNormal(4, 1), normalScale: new THREE.Vector2(0.8, 0.8) }));
  const archJewelMat = track(new THREE.MeshStandardMaterial({ color: castleTheme.archJewel, emissive: castleTheme.door.jewelGlow, emissiveIntensity: castleTheme.door.jewelGlowIntensity, roughness: 0.2 }));
  const archRadius = dw + 0.2;
  const pinkArch = new THREE.Mesh(track(new THREE.TorusGeometry(archRadius, 0.12, 10, 48, Math.PI)), archPinkMat);
  pinkArch.position.set(0, dh, 0.3);
  scene.add(pinkArch);
  const goldArch = new THREE.Mesh(track(new THREE.TorusGeometry(archRadius, 0.035, 8, 48, Math.PI)), archGoldMat);
  goldArch.position.set(0, dh, 0.42);
  scene.add(goldArch);
  const surroundBallGeo = track(new THREE.SphereGeometry(1, 14, 10));
  [-1, 1].forEach((side) => {
    const rosette = new THREE.Mesh(surroundBallGeo, archGoldMat);
    rosette.scale.setScalar(0.2);
    rosette.position.set(side * archRadius, dh, 0.42);
    scene.add(rosette);
    const rosetteJewel = new THREE.Mesh(surroundBallGeo, archJewelMat);
    rosetteJewel.scale.setScalar(0.1);
    rosetteJewel.position.set(side * archRadius, dh, 0.56);
    scene.add(rosetteJewel);
  });
  const crown = new THREE.Mesh(surroundBallGeo, archGoldMat);
  crown.scale.setScalar(0.16);
  crown.position.set(0, dh + archRadius, 0.42);
  scene.add(crown);

  // A thin stone threshold across the doorway. It is only 4 cm high, so the couple walk on top of it
  // without their feet sinking into it (a taller step hid their lower bodies).
  const sillMat = track(new THREE.MeshStandardMaterial({ color: castleTheme.door.sill, roughness: 0.8 }));
  const sill = track(new THREE.Mesh(new THREE.BoxGeometry(dw * 2 + 0.8, 0.04, 1.0), sillMat));
  sill.position.set(0, 0.0, 0.5);
  scene.add(sill);

  // The house front becomes a princess castle
  const castle = buildCastle(scene, track);

  // Castle entrance: closed by default, opens as the couple comes near
  const frontDoor = buildDoorPair({
    scene,
    track,
    centre: new THREE.Vector3(0, 0, 0.12),
    rotY: 0,
    halfWidth: dw,
    spring: dh,
    swing: -1, // swings into the hall, away from the garden path
  });
  const doors = [frontDoor, ...privateRoomDoors];
  if (roomDoor) doors.push(roomDoor);

  // Door panels (open), warm light spilling through the glass, and dressed stone jambs with metal plinths.
  const jambMat = track(new THREE.MeshStandardMaterial({ color: castleTheme.door.jamb, roughness: 0.5, normalMap: ribbonNormal(8, 1), normalScale: new THREE.Vector2(0.7, 0.7) }));
  [-1, 1].forEach((side) => {
    const jamb = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, dh, 0.5)), jambMat);
    jamb.position.set(side * dw, dh / 2, 0.02);
    scene.add(jamb);
    const plinth = new THREE.Mesh(track(new THREE.BoxGeometry(0.3, 0.4, 0.6)), archGoldMat);
    plinth.position.set(side * dw, 0.2, 0.02);
    scene.add(plinth);
    const band = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.1, 0.56)), archGoldMat);
    band.position.set(side * dw, dh * 0.6, 0.02);
    scene.add(band);
  });

  const lightShaftMat = new THREE.MeshBasicMaterial({
    color: '#ffc57a',
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
  });
  const shaft = track(new THREE.Mesh(new THREE.PlaneGeometry(dw * 2, dh), lightShaftMat));
  shaft.position.set(0, dh / 2, 0.05);
  scene.add(shaft);
  const spill = track(new THREE.Mesh(new THREE.PlaneGeometry(dw * 2.6, 4.5), lightShaftMat));
  spill.rotation.x = -Math.PI / 2;
  spill.position.set(0, 0.03, 2.2);
  scene.add(spill);

  // The house's name over the door: cut acrylic letters, from the font's own outlines. See src/sign.js for how
  // the shapes get here, and tools/make-sign.mjs for where the outline file comes from. Built after the
  // facade so the letters are the last thing over it; the tracer that used to build them from a canvas is
  // gone, which is also why this no longer has to wait for a font to load.
  createSign({ scene, track });

  // The sign says the house's name, so the dedication the couple typed at the start is not drawn on the
  // building at all. The hook stays: the HUD and the letter read it, and callers still call this.
  function setDedication() {}

  // Garden: path, trees, bushes, lamps, flowers
  const stoneGeo = track(new THREE.CylinderGeometry(0.5, 0.55, 0.08, 10));
  const stoneMat = track(new THREE.MeshStandardMaterial({ color: environment.ground.pathStone, roughness: 0.91, normalMap: outdoorNormal('stone', 2, 2), normalScale: new THREE.Vector2(0.25, 0.25) }));
  const pathInlayMat = environment.style === 'moonlit-gothic'
    ? track(new THREE.MeshStandardMaterial({ color: environment.ground.pathMetal, metalness: 0.78, roughness: 0.34 }))
    : null;
  const pathInlayGeo = environment.style === 'moonlit-gothic' ? track(new THREE.RingGeometry(0.425, 0.485, 16)) : null;
  const stoneMeshes = [];
  for (let i = 0; i < 20; i += 1) {
    // An irregular but deterministic trail, with varying spacing and shapes.
    const stone = new THREE.Mesh(stoneGeo, track(stoneMat.clone()));
    stone.position.set(0.55 * Math.sin(i * 2.17) + 0.15 * Math.sin(i * 0.63), 0.04,
      1.5 + i * 1.18 + 0.2 * Math.sin(i * 1.31));
    stone.scale.set(0.78 + 0.15 * (0.5 + 0.5 * Math.sin(i * 2.4)), 1,
      0.75 + 0.23 * (0.5 + 0.5 * Math.cos(i * 1.7)));
    stone.rotation.y = Math.sin(i * 2.3) * 0.5;
    markDynamic(stone); // its own emissive lights up underfoot: see createStoneGlint
    scene.add(stone);
    if (pathInlayGeo) {
      const inlay = new THREE.Mesh(pathInlayGeo, pathInlayMat);
      inlay.rotation.x = -Math.PI / 2;
      inlay.position.set(stone.position.x, 0.081, stone.position.z);
      inlay.scale.set(stone.scale.x, 1, stone.scale.z);
      inlay.name = 'garden-path-stone-inlay';
      scene.add(inlay);
    }
    stoneMeshes.push(stone);
  }
  const stoneGlint = createStoneGlint(scene, stoneMeshes);

  // The square round the fountain: rings of the same pale lilac cobbles as the path, edged with a darker kerb.
  // Flat on the grass (2-3 cm), so she walks on it as on the ground; the basin stands in its middle.
  const plaza = LAYOUT.fountainSquare;
  const plazaTex = canvasTexture(1024, 1024, (ctx, w, h) => {
    const c = w / 2;
    ctx.fillStyle = environment.ground.plazaBase;
    ctx.fillRect(0, 0, w, h);
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const tone = () => {
      const k = rnd();
      const [r, g, b] = environment.ground.plazaStoneBase;
      const [dr, dg, db] = environment.ground.plazaStoneSpread;
      return `rgb(${Math.round(r + k * dr)}, ${Math.round(g + k * dg)}, ${Math.round(b + k * db)})`;
    };
    // the rings of cobbles
    for (let ring = 0, r = c * (plaza.inner / plaza.r) + 6; r < c - 34; ring += 1, r += 44) {
      const n = Math.max(10, Math.round((2 * Math.PI * r) / 46));
      const off = rnd();
      for (let i = 0; i < n; i += 1) {
        const a = ((i + off) / n) * Math.PI * 2;
        ctx.save();
        ctx.translate(c + Math.cos(a) * r, c + Math.sin(a) * r);
        ctx.rotate(a);
        ctx.fillStyle = tone();
        ctx.beginPath();
        ctx.ellipse(0, 0, 17, (Math.PI * r) / n - 3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  });
  const plazaFloor = new THREE.Mesh(
    track(new THREE.RingGeometry(plaza.inner, plaza.r, 72, 1)),
    track(new THREE.MeshStandardMaterial({ map: track(plazaTex), roughness: 0.92 }))
  );
  plazaFloor.rotation.x = -Math.PI / 2;
  plazaFloor.position.set(plaza.x, 0.022, plaza.z);
  plazaFloor.name = 'fountain-square';
  scene.add(plazaFloor);
  const plazaKerb = new THREE.Mesh(
    track(new THREE.RingGeometry(plaza.r - 0.02, plaza.r + 0.16, 64)),
    track(new THREE.MeshStandardMaterial({ color: environment.ground.plazaKerb, roughness: 0.95 }))
  );
  plazaKerb.rotation.x = -Math.PI / 2;
  plazaKerb.position.set(plaza.x, 0.03, plaza.z);
  scene.add(plazaKerb);

  const trunkGeo = track(new THREE.CylinderGeometry(0.18, 0.28, 2.2, 7));
  const trunkMat = new THREE.MeshStandardMaterial({ color: environment.garden.trunk, roughness: 0.95, normalMap: outdoorNormal('bark', 2, 1), normalScale: new THREE.Vector2(0.32, 0.32) });
  const leafGeo = track(new THREE.IcosahedronGeometry(1, 0));
  const leafGreen = new THREE.MeshStandardMaterial({ color: environment.garden.leaves, roughness: 0.9, flatShading: true });
  const leafBlossom = new THREE.MeshStandardMaterial({ color: environment.garden.blossom, roughness: 0.9, flatShading: true });
  // The lane to town leaves the garden at x = -19, so the two west trees move out of its way and
  // stand as its gateway instead.
  const treeSpots = [
    [-11, 3], [-20.8, 24.2], [-6, 22], [-17, 18], [-12, 22],
    [11, 4], [15, 10], [9, 15], [16, 20], [12, 24],
    [-20.8, 20.4], [20, 1],
  ];
  // Alternate whole trees, in path order on each side rather than array order.
  const pinkTreeIndices = new Set();
  for (const side of [-1, 1]) {
    treeSpots.map(([x, z], index) => ({ x, z, index }))
      .filter(({ x }) => Math.sign(x) === side)
      .sort((a, b) => a.z - b.z)
      .forEach(({ index }, rank) => { if (rank % 2 === 0) pinkTreeIndices.add(index); });
  }
  const swayingLeaves = [];
  treeSpots.forEach(([x, z], i) => {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 1.1;
    tree.add(trunk);
    const mat = pinkTreeIndices.has(i) ? leafBlossom : leafGreen;
    [[0, 3.1, 0, 1.5], [0.9, 2.6, 0.3, 1.0], [-0.8, 2.8, -0.2, 1.1]].forEach(([dx, dy, dz, s]) => {
      const leaf = new THREE.Mesh(leafGeo, mat);
      leaf.position.set(dx, dy, dz);
      leaf.scale.setScalar(s * 1.2);
      markDynamic(leaf); // it sways on its own: see update()
      tree.add(leaf);
      swayingLeaves.push({ leaf, phase: i * 1.3 + dx, baseX: dx });
    });
    tree.scale.setScalar(0.88 + (i % 4) * 0.09);
    tree.position.set(x, 0, z);
    tree.rotation.y = Math.random() * Math.PI;
    scene.add(tree);
  });

  const bushGeo = track(new THREE.IcosahedronGeometry(0.9, 0));
  const bushMat = new THREE.MeshStandardMaterial({ color: environment.garden.bush, roughness: 1, flatShading: true });
  for (let i = 0; i < 18; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const bush = new THREE.Mesh(bushGeo, bushMat);
    bush.position.set(side * (4.6 + Math.random() * 1.6), 0.5, 1 + Math.random() * 20);
    bush.scale.set(1.2, 0.8 + Math.random() * 0.3, 1.1);
    scene.add(bush);
  }
  // Bushes beside the facade
  [-5.6, 5.6].forEach((x) => {
    const bush = new THREE.Mesh(bushGeo, bushMat);
    bush.position.set(x, 0.7, 1.4);
    bush.scale.set(1.5, 1.1, 1.3);
    scene.add(bush);
  });

  // Moonlit clipped hedges and ball topiary sit well beyond the route, framing the garden without
  // changing its walkable corridor or any collision/navigation rule.
  if (environment.style === 'moonlit-gothic') {
    const topiaryMat = track(new THREE.MeshStandardMaterial({ color: environment.garden.topiary, roughness: 0.94, flatShading: true }));
    const topiaryTrim = track(new THREE.MeshStandardMaterial({ color: environment.garden.topiaryTrim, metalness: 0.72, roughness: 0.38 }));
    const hedgeGeo = track(new THREE.BoxGeometry(0.82, 0.46, 2.5));
    const clippedGeo = track(new THREE.IcosahedronGeometry(0.48, 1));
    const finialGeo = track(new THREE.ConeGeometry(0.075, 0.22, 6));
    [-1, 1].forEach((side) => {
      [5.5, 10.8, 16.1, 21.4].forEach((z) => {
        const x = side * 7.55;
        const hedge = new THREE.Mesh(hedgeGeo, topiaryMat);
        hedge.position.set(x, 0.28, z);
        hedge.name = 'gothic-topiary-hedge';
        scene.add(hedge);
        [-0.72, 0, 0.72].forEach((offset, i) => {
          const clipped = new THREE.Mesh(clippedGeo, topiaryMat);
          clipped.position.set(x, 0.79 + (i === 1 ? 0.1 : 0), z + offset);
          clipped.scale.set(0.9, 0.86, 1.0);
          scene.add(clipped);
        });
        const finial = new THREE.Mesh(finialGeo, topiaryTrim);
        finial.position.set(x, 1.33, z);
        scene.add(finial);
      });
    });
  }

  // Garden lamps
  const poleMat = new THREE.MeshStandardMaterial({ color: environment.garden.lampMetal, roughness: 0.62, metalness: 0.38, normalMap: giltNormal(2, 2), normalScale: new THREE.Vector2(0.2, 0.2) });
  const poleGeo = track(new THREE.CylinderGeometry(0.05, 0.07, 3, 6));
  const lampGeo = track(new THREE.SphereGeometry(0.22, 12, 10));
  const lampMat = new THREE.MeshBasicMaterial({ color: environment.garden.lampBulb, fog: false });
  const glowTex = canvasTexture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, environment.garden.lampGlowCore);
    g.addColorStop(0.35, environment.garden.lampGlowMid);
    g.addColorStop(1, environment.garden.lampGlowEdge);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  glowTex.colorSpace = THREE.NoColorSpace;
  track(glowTex);
  const glowAdd = (color, opacity) =>
    new THREE.SpriteMaterial({
      map: glowTex,
      color,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
  // Placed wide of the path so the tour start camera never sits beside a bulb
  [[-9, 3], [9, 3], [-9, 14], [9, 14]].forEach(([x, z]) => {
    const lamp = new THREE.Group();
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.y = 1.5;
    lamp.add(pole);
    const bulb = new THREE.Mesh(lampGeo, lampMat);
    bulb.position.y = 3.1;
    lamp.add(bulb);
    const halo = new THREE.Sprite(glowAdd(environment.garden.lampGlow, 0.9));
    halo.scale.setScalar(3.2);
    halo.position.y = 3.1;
    lamp.add(halo);
    lamp.position.set(x, 0, z);
    scene.add(lamp);
  });

  // Small warm path markers, kept outside the walking corridor.
  const markerGeo = track(new THREE.SphereGeometry(0.075, 8, 6));
  const markerMat = track(new THREE.MeshBasicMaterial({ color: environment.garden.pathMarker, fog: false }));
  const markers = new THREE.InstancedMesh(markerGeo, markerMat, 20);
  const markerDummy = new THREE.Object3D();
  for (let i = 0; i < 20; i += 1) {
    markerDummy.position.set((i % 2 ? 1 : -1) * 1.75, 0.16, 2.4 + Math.floor(i / 2) * 2.1);
    markerDummy.updateMatrix();
    markers.setMatrixAt(i, markerDummy.matrix);
  }
  scene.add(markers);
  // A single soft entrance light preserves the dark sky and avoids many point lights.
  const entranceLight = new THREE.PointLight(environment.garden.entranceGlow, 11, 11, 2);
  entranceLight.position.set(0, 4.2, 2.6);
  scene.add(entranceLight);

  // Fireflies in the garden
  const fireflyCount = environment.style === 'moonlit-gothic' ? 72 : 46;
  const fireflyGeo = track(new THREE.SphereGeometry(0.06, 6, 5));
  const fireflyMat = new THREE.MeshBasicMaterial({
    color: environment.garden.firefly, fog: false,
    ...(environment.style === 'moonlit-gothic' ? { transparent: true, opacity: 0.86 } : {}),
  });
  const fireflies = new THREE.InstancedMesh(fireflyGeo, fireflyMat, fireflyCount);
  const fireflyData = [];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < fireflyCount; i += 1) {
    fireflyData.push({
      base: new THREE.Vector3((i % 2 ? 1 : -1) * (4.8 + Math.random() * 3.5), 0.5 + Math.random() * 1.8, 2 + Math.random() * 22),
      phase: Math.random() * Math.PI * 2,
      speed: environment.style === 'moonlit-gothic' ? 0.18 + Math.random() * 0.24 : 0.3 + Math.random() * 0.5,
    });
    dummy.position.copy(fireflyData[i].base);
    dummy.updateMatrix();
    fireflies.setMatrixAt(i, dummy.matrix);
  }
  scene.add(fireflies);

  // Floor medallions beside the rug
  const medallionGold = track(new THREE.MeshStandardMaterial({ color: environment.ground.pathMetal, metalness: 0.8, roughness: 0.3 }));
  const medallionInner = track(new THREE.MeshStandardMaterial({ color: environment.ground.medallion, roughness: 0.7 }));
  const medallionRing = track(new THREE.RingGeometry(0.42, 0.55, 40));
  const medallionDisc = track(new THREE.CircleGeometry(0.42, 40));
  [-5, -14, -26, -35].forEach((z) => {
    [-2.5, 2.5].forEach((x) => {
      const ring = new THREE.Mesh(medallionRing, medallionGold);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(x, 0.03, z);
      scene.add(ring);
      const disc = new THREE.Mesh(medallionDisc, medallionInner);
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(x, 0.025, z);
      scene.add(disc);
    });
  });
  // The town beyond the castle, with its skyline, landmarks and drifting lanterns
  const town = buildTown(scene, track);
  // the concrete-block wall round the garden's three open sides
  buildGardenWall(scene, track);
  // The flower shop at the end of the paved walk: on the town square, west of the lane, so it stands
  // at the end of the walk without ever standing in it. Built here because here is where the town's
  // ground and its walls are made, and it needs to sit on that square, not float over the grass.
  const flowerShop = buildFlowerShop(scene, track);

  // Hanging lanterns in the hall
  const lanternCount = 64;
  const lanternGeo = track(new THREE.SphereGeometry(0.13, 10, 8));
  const lanternMat = new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false });
  const lanterns = new THREE.InstancedMesh(lanternGeo, lanternMat, lanternCount);
  const lanternData = [];
  const palette = environment.hall.lanterns;
  const tint = new THREE.Color();
  for (let i = 0; i < lanternCount; i += 1) {
    lanternData.push({
      x: (Math.random() - 0.5) * (LAYOUT.hallHalfWidth * 1.8),
      z: -2 - Math.random() * (LAYOUT.hallLength - 4),
      y: 4.8 + Math.random() * 0.8,
      phase: Math.random() * Math.PI * 2,
    });
    lanterns.setColorAt(i, tint.set(palette[i % palette.length]));
  }
  lanterns.instanceColor.needsUpdate = true;
  scene.add(lanterns);

  // Frames: the hall's photos on its walls, and the room's photos on its walls
  const frameGeo = track(new THREE.BoxGeometry(1, 1, 0.08));
  const photoGeo = track(new THREE.PlaneGeometry(1, 1));
  // Tiny repeated corner details are shared across frames to keep the gallery light.
  const frameJewelGeo = track(new THREE.OctahedronGeometry(0.045, 0));
  const frameBeadGeo = track(new THREE.SphereGeometry(0.038, 8, 6));
  function buildFrames(list, startIndex, placeAt, maxW, maxH) {
    return list.map((memory, i) => {
      const index = startIndex + i;
      const spot = placeAt(i);
      const group = new THREE.Group();
      group.position.set(spot.x, spot.y, spot.z);
      group.rotation.y = spot.rotY; // face into the hall or the room

      const frameMat = new THREE.MeshStandardMaterial({
        color: memory.frame.color,
        roughness: 0.48,
        metalness: 0.38,
        normalMap: giltNormal(2, 2),
        normalScale: new THREE.Vector2(0.22, 0.22),
      });
      const frameMesh = new THREE.Mesh(frameGeo, frameMat);
      frameMesh.position.z = -0.02;
      group.add(frameMesh);
      if (edition.id === 'nocturnal-think') markDynamic(frameInlay(frameMesh, track, index));
      const ornamentMat = track(new THREE.MeshStandardMaterial({
        color: memory.frame.glow, metalness: 0.5, roughness: 0.42,
        emissive: memory.frame.glow, emissiveIntensity: 0.08,
      }));
      const ornamentGeo = index % 2 ? frameBeadGeo : frameJewelGeo;
      const corners = index % 3 === 0 ? [[-0.44, 0.44], [0.44, 0.44], [-0.44, -0.44], [0.44, -0.44]] : [[-0.44, 0.44], [0.44, 0.44]];
      const ornaments = corners.map(([x, y]) => {
        const jewel = new THREE.Mesh(ornamentGeo, ornamentMat);
        // BoxGeometry is only 0.08 deep: keep the jewel against its front face.
        jewel.position.set(x, y, 0.08);
        // The corners are placed again, scaled against the photo's own size, once it has loaded:
        // see applyPhoto. Welded, they would stay at the placeholder's size.
        markDynamic(jewel);
        frameMesh.add(jewel);
        return { jewel, sideX: Math.sign(x), sideY: Math.sign(y) };
      });

      const placeholder = canvasTexture(256, 256, (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, memory.frame.glow);
        g.addColorStop(1, memory.frame.color);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.font = `600 22px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText('در حال بارگذاری', w / 2, h / 2);
      });
      const photoMat = new THREE.MeshStandardMaterial({
        map: placeholder,
        roughness: 0.7,
        metalness: 0,
        emissive: new THREE.Color(memory.frame.glow),
        emissiveMap: null,
        emissiveIntensity: 0.12,
      });
      const photo = new THREE.Mesh(photoGeo, photoMat);
      photo.position.z = 0.045;
      group.add(photo);

      // Picture light: a small brass gallery lamp sitting ON the top edge of the frame, leaning out
      // over the picture, plus a soft wash of light on the wall.
      //
      // It used to be a black bracket on a 3 mm stem, hung 12 cm clear above the frame with nothing
      // touching anything. From anywhere off-axis in the corridor — which is most of the time — the
      // 5 cm arm read as a black dash floating on the wall with a thin wire under it, not as a lamp.
      // Now the stem starts inside the frame's top moulding and the shade is gold, so the parts join
      // up and catch the same light as the frame.
      const lampStemH = 0.2;
      const lampArm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014, 0.02, lampStemH, 8),
        track(new THREE.MeshStandardMaterial({ color: '#8a6a34', metalness: 0.85, roughness: 0.34 }))
      );
      // the stem's lower end sits 4 cm inside the frame's top edge, so there is no gap to read
      lampArm.position.set(0, 0.75, 0.075);
      markDynamic(lampArm); // moved to the frame's top edge once the photo's size is known: see applyPhoto
      group.add(lampArm);
      // the shade: a shallow flared cap over the bulb, the way a gallery light actually looks
      const lampShade = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.11, 0.055, 0.11, 14, 1, true)),
        track(new THREE.MeshStandardMaterial({ color: '#c9a24a', metalness: 0.8, roughness: 0.3, side: THREE.DoubleSide }))
      );
      lampShade.position.set(0, 0.93, 0.13);
      lampShade.rotation.x = -0.45; // tipped down toward the picture
      markDynamic(lampShade); // moved with the arm once the photo's size is known
      group.add(lampShade);
      const lampHead = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.075, 12, 10)),
        track(new THREE.MeshBasicMaterial({ color: memory.frame.glow, fog: false }))
      );
      lampHead.position.set(0, 0.9, 0.15);
      markDynamic(lampHead); // it pulses, and its place on the frame is set once the photo's size is known
      group.add(lampHead);
      const warmGlow = new THREE.Color(memory.frame.glow).lerp(new THREE.Color('#ffd7a6'), 0.8);
      const wash = new THREE.Sprite(glowAdd(warmGlow, 0.20));
      wash.scale.set(4.6, 3.6, 1);
      wash.position.set(0, 0.2, 0.15);
      group.add(wash);

      scene.add(group);

      return {
        index,
        memory,
        group,
        photo,
        wash,
        frameMesh,
        lampHead,
        lampArm,
        lampShade,
        ornaments,
        ornamentMat,
        maxW,
        maxH,
        // world-space point the player walks toward, and where the wall is
        center: group.position.clone(),
        loaded: false, // the photo has decoded and is on the frame
        requested: false, // its download has been started
      };
    });
  }

  // West-wall photos skip the spots beside the photo room's doorway, so the doorway stays clear
  const westCount = Math.ceil(memoryList.length / 2);
  const westZ = [];
  for (let z = FRAME_Z_START + FRAME_Z_STEP; westZ.length < westCount; z -= FRAME_Z_STEP) {
    const beside = DR && z <= DR.z1 + 1.5 && z >= DR.z0 - 1.5;
    if (!beside) westZ.push(z);
  }

  const bays = DR ? null : new Map(LAYOUT.privateRooms.map(room => [room.side, birthdayBays(room.door)]));
  const hallFrames = buildFrames(memoryList, 0, (i) => {
    const slot = hallFrameSlot(i);
    const side = slot % 2 === 0 ? -1 : 1; // alternate walls
    const row = Math.floor(slot / 2);
    return {
      x: side * (LAYOUT.hallHalfWidth - 0.08),
      y: 2.7,
      z: bays ? bays.get(side).frames[row] : side < 0 ? westZ[row] : FRAME_Z_START - row * FRAME_Z_STEP,
      rotY: side < 0 ? Math.PI / 2 : -Math.PI / 2,
    };
  }, MAX_FRAME_W, MAX_FRAME_H);

  const R = LAYOUT.room;
  const roomFrames = buildFrames(soloMemories, memoryList.length, (i) => {
    if (!R) {
      const room = LAYOUT.privateRooms.find(r => soloMemories[i].id === 'portrait-' + r.id);
      return { x: room.side * 9.35, y: 2.58, z: room.z0 + 0.31, rotY: 0 };
    }
    const slot = roomFrameSlot(i);
    if (slot < 5) return { x: [-5.9, -7.9, -9.9, -11.9, -13.9][slot], y: 2.1, z: R.z0 + 0.06, rotY: 0 }; // far wall
    return { x: [-6.6, -9.0, -11.4, -13.8][slot - 5], y: 2.1, z: R.z1 - 0.06, rotY: Math.PI }; // near wall
  }, 1.6, 1.4);

  const frames = [...hallFrames, ...roomFrames];

  // The flower shop stands on the town square, at the end of the paved walk, and is built with the
  // town below: the hall keeps its own end, with the envelope in front of the heart window.

  function applyPhoto(frame, texture) {
    const previous = frame.photo.material.map;
    const aspect = texture.image.width / texture.image.height || 1.4;
    let h = Math.min(frame.maxH, frame.maxW / aspect);
    let w = h * aspect;
    if (w > frame.maxW) {
      w = frame.maxW;
      h = w / aspect;
    }
    frame.photo.scale.set(w, h, 1);
    const frameW = w + 0.26;
    const frameH = h + 0.26;
    frame.frameMesh.scale.set(frameW, frameH, 1);
    // The outer border is 0.13 wide. Position each ornament at its midpoint,
    // and cancel the parent's x/y scale so jewels don't stretch with the photo.
    frame.ornaments.forEach(({ jewel, sideX, sideY }) => {
      jewel.position.set(sideX * (0.5 - 0.065 / frameW), sideY * (0.5 - 0.065 / frameH), 0.08);
      jewel.scale.set(1 / frameW, 1 / frameH, 1);
    });
    const top = frameH / 2;
    // The stem straddles the frame's top edge: 4 cm of it inside the moulding, the rest above, so
    // the lamp is visibly fixed to the frame instead of hovering over it.
    frame.lampArm.position.y = top + 0.06;
    frame.lampShade.position.y = top + 0.24;
    frame.lampHead.position.y = top + 0.21;
    frame.wash.scale.set(w + 2.2, h + 1.6, 1);
    frame.photo.material.map = texture;
    previous?.dispose();
    frame.photo.material.emissiveIntensity = 0.04;
    frame.photo.material.needsUpdate = true;
    frame.loaded = true;
  }

  function fallbackPhoto(frame) {
    frame.photo.material.map = canvasTexture(512, 384, (ctx, w, h) => {
      ctx.fillStyle = frame.memory.frame.color;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.textAlign = 'center';
      ctx.font = `700 40px ${FONT}`;
      ctx.fillText('این عکس پیدا نشد', w / 2, h / 2);
    });
    frame.photo.material.needsUpdate = true;
  }

  // Every photo is asked for on the page's first line (see photo-cache.js and main.js), so all of them
  // are already on the wire before this function runs; the frames attach them as they land. A frame
  // shows the "در حال بارگذاری" card it was born with until its own photo has decoded, so the hall and
  // the room fill in wherever the download has got to and nothing empty is ever on screen.
  function loadPhotos(list) {
    list.forEach((frame) => {
      if (frame.loaded || frame.requested) return;
      frame.requested = true;
      photoImage(frame.memory.image).then(
        (image) => {
          let photoSource = image;
          if (frame.memory.crop) {
            const { x, y, w, h } = frame.memory.crop;
            const cropCanvas = document.createElement('canvas');
            cropCanvas.width = w;
            cropCanvas.height = h;
            const cropContext = cropCanvas.getContext('2d', { alpha: false });
            cropContext.drawImage(image, x, y, w, h, 0, 0, w, h);
            photoSource = cropCanvas;
          }
          const tex = new THREE.Texture(photoSource);
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = 4;
          tex.needsUpdate = true;
          applyPhoto(frame, tex);
        },
        () => fallbackPhoto(frame)
      );
    });
  }
  // Both walls are loaded together and as soon as the frames exist: the room's pictures are as important
  // as the hall's, and they are already downloading.
  loadPhotos(frames);

  const annex = R ? buildPhotoRoom() : null;
  function buildPhotoRoom() {
    // The photo room, a corridor inside the castle: plum velvet walls, gold trim, a chandelier,
    // nine photos along the walls, and the video in a gold frame at the far end.
    const roomGroup = new THREE.Group();
    scene.add(roomGroup);
    const velvet = track(new THREE.MeshStandardMaterial({ color: environment.hall.roomVelvet, roughness: 0.95 }));
    const roomFloor = track(new THREE.MeshStandardMaterial({ color: environment.hall.roomFloor, roughness: 0.6 }));
    const roomCeil = track(new THREE.MeshStandardMaterial({ color: environment.hall.roomCeiling, roughness: 0.9 }));
    const gold = track(new THREE.MeshStandardMaterial({ color: environment.hall.floorInlay, metalness: 0.8, roughness: 0.3, emissive: environment.hall.trimGlow, emissiveIntensity: 0.2 }));
    const unitBox = track(new THREE.BoxGeometry(1, 1, 1));
    function block(x0, x1, y0, y1, z0, z1, mat) {
      const m = new THREE.Mesh(unitBox, mat);
      m.scale.set(x1 - x0, y1 - y0, z1 - z0);
      m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      roomGroup.add(m);
      return m;
    }
    const H = R.height;
    const { x0, x1, z0, z1, ox0, ox1, oz0, oz1 } = R;
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    // Walls: west (back), far (south), near (north). The east side is the hall's west wall, which has the doorway.
    //
    // They stop at the OUTER face of the hall's wall (ox1 = -3.85 - 0.30), not at its inner face. Running
    // them to the inner face (the old -3.85) put a 0.74 m band of plum velvet exactly in the plane of the
    // hall's stone wall: from the corridor it was a black stripe down the wall, and where its faces
    // coincided with the masonry's the two z-fought. In truth 0.30 m of them were inside the hall's own
    // wall, and the rest was velvet pretending to be the hall's stone.
    const xWallOuter = -LAYOUT.hallHalfWidth - wallThickness;
    block(ox0, x0, 0, H, oz0, oz1, velvet);
    block(ox0, xWallOuter, 0, H, oz0, z0, velvet);
    block(ox0, xWallOuter, 0, H, z1, oz1, velvet);
    // Its outside faces are masonry, built with the rest of the castle shell above. The floor runs on
    // under the hall's wall to its inner face, because that last 0.30 m is the floor of the doorway
    // passage: stopping it at the outer face left a slot you could see the dark under the castle through.
    // (A floor is horizontal, so it cannot z-fight with the wall's faces the way the velvet did.)
    block(ox0, -LAYOUT.hallHalfWidth, -0.1, 0.01, oz0, oz1, roomFloor);
    block(ox0, xWallOuter, H, H + 0.2, oz0, oz1, roomCeil);
    // Gold trim along the top and the base of the inside walls (broken at the doorway)
    const trimTop = H - 0.25;
    block(x0, x1, trimTop, trimTop + 0.12, z0, z0 + 0.1, gold);
    block(x0, x1, trimTop, trimTop + 0.12, z1 - 0.1, z1, gold);
    block(x0, x0 + 0.1, trimTop, trimTop + 0.12, z0, z1, gold);
    block(x1 - 0.1, x1, trimTop, trimTop + 0.12, z0, R.door.z0, gold);
    block(x1 - 0.1, x1, trimTop, trimTop + 0.12, R.door.z1, z1, gold);
    block(x0, x1, 0, 0.18, z0, z0 + 0.06, gold);
    block(x0, x1, 0, 0.18, z1 - 0.06, z1, gold);
    block(x0, x0 + 0.06, 0, 0.18, z0, z1, gold);
    block(x1 - 0.06, x1, 0, 0.18, z0, R.door.z0, gold);
    block(x1 - 0.06, x1, 0, 0.18, R.door.z1, z1, gold);

    // Runner rug down the middle of the corridor
    const runnerTex = canvasTexture(1024, 256, (ctx, w, h) => {
      ctx.fillStyle = environment.hall.roomRunner;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = environment.hall.roomRunnerMetal;
      ctx.lineWidth = 12;
      ctx.strokeRect(20, 20, w - 40, h - 40);
      ctx.strokeStyle = environment.hall.roomRunnerAccent;
      ctx.lineWidth = 4;
      ctx.strokeRect(50, 50, w - 100, h - 100);
      for (let k = 0; k < 9; k += 1) {
        ctx.fillStyle = environment.hall.roomRunnerMetal;
        ctx.beginPath();
        const x = 90 + k * 100;
        ctx.moveTo(x, h / 2 - 34); ctx.lineTo(x + 26, h / 2); ctx.lineTo(x, h / 2 + 34); ctx.lineTo(x - 26, h / 2);
        ctx.closePath();
        ctx.fill();
      }
    });
    runnerTex.colorSpace = THREE.SRGBColorSpace;
    const roomRug = new THREE.Mesh(
      track(new THREE.PlaneGeometry(x1 - x0 - 0.8, z1 - z0 - 1.0)),
      new THREE.MeshStandardMaterial({ map: runnerTex, roughness: 0.9 })
    );
    roomRug.rotation.x = -Math.PI / 2;
    roomRug.position.set(cx, 0.02, cz);
    roomGroup.add(roomRug);

    // Chandelier: a gold ring hung from the ceiling, with pink lights
    const chandelier = new THREE.Group();
    chandelier.position.set(cx, H - 0.9, cz);
    roomGroup.add(chandelier);
    const ring = new THREE.Mesh(track(new THREE.TorusGeometry(0.9, 0.05, 10, 36)), gold);
    ring.rotation.x = Math.PI / 2;
    chandelier.add(ring);
    const rod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 8)), gold);
    rod.position.y = 0.45;
    chandelier.add(rod);
    const bulbMat = track(new THREE.MeshBasicMaterial({ color: environment.hall.roomBulb }));
    for (let k = 0; k < 8; k += 1) {
      const a = (k / 8) * Math.PI * 2;
      const bulb = new THREE.Mesh(track(new THREE.SphereGeometry(0.07, 10, 8)), bulbMat);
      bulb.position.set(Math.cos(a) * 0.9, -0.05, Math.sin(a) * 0.9);
      chandelier.add(bulb);
    }
    const chandLight = new THREE.PointLight(environment.hall.roomLight, 6, 14, 2);
    chandLight.position.set(cx, H - 1.4, cz);
    roomGroup.add(chandLight);
    // A second light over the far half, so the longer room is lit evenly
    const chandLight2 = new THREE.PointLight(environment.hall.roomLight, 5, 12, 2);
    chandLight2.position.set(x0 + 3.5, H - 1.4, cz);
    roomGroup.add(chandLight2);

    // The video frame at the end of the corridor: a little bigger than the photos. It keeps the video's proportions.
    const roomVideo = document.createElement('video');
    roomVideo.loop = true;
    roomVideo.muted = true;
    roomVideo.defaultMuted = true;
    roomVideo.playsInline = true;
    // Not autoplay: the clip is started by the loop when the couple comes near the screen. An autoplaying
    // video is a live decoder for the whole game, including the two minutes of the gate, for a screen
    // nobody is looking at yet.
    roomVideo.autoplay = false;
    // But it is downloaded from the first moment: the clip is 1.08 MB, it is the only film in the house,
    // and waiting until the couple reached its screen meant the poster (or a black rectangle) was what
    // they saw for the first seconds. `auto` fetches it through the page's start-up; the gate is two
    // minutes long, which is more than enough on any connection.
    roomVideo.preload = 'auto';
    // iOS only treats a video as inline when it is also marked this way in markup, and it only
    // decodes a video that is in the document: keep it attached, invisible, 1px in a corner.
    // The clip has no sound track at all; muted is what lets a phone start it on its own.
    roomVideo.setAttribute('muted', '');
    roomVideo.setAttribute('playsinline', '');
    roomVideo.setAttribute('webkit-playsinline', '');
    roomVideo.setAttribute('aria-hidden', 'true');
    roomVideo.tabIndex = -1;
    roomVideo.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;left:-2px;top:-2px;';
    if (soloVideo.poster) roomVideo.poster = soloVideo.poster;
    document.body.appendChild(roomVideo);
    roomVideo.src = soloVideo.src;
    // The texture re-uploads only real video frames (three.js asks the browser for them), never
    // the whole picture every render frame.
    const videoTex = track(new THREE.VideoTexture(roomVideo));
    videoTex.colorSpace = THREE.SRGBColorSpace;
    videoTex.minFilter = THREE.LinearFilter;
    videoTex.magFilter = THREE.LinearFilter;
    videoTex.generateMipmaps = false;
    const videoPlayback = createVideoPlayback(roomVideo, document, window);
    const videoWorld = new THREE.Vector3();
    // The video fits inside a box of at most 2.8 m wide and 3.0 m high, keeping its own proportions
    const fitW = 2.8;
    const fitH = 3.0;
    let screenW = fitW;
    let screenH = fitH;
    const videoY = 2.6;
    const screen = new THREE.Mesh(
      track(new THREE.PlaneGeometry(1, 1)),
      new THREE.MeshBasicMaterial({ map: videoTex, toneMapped: false })
    );
    const screenFrame = new THREE.Mesh(unitBox, gold);
    // The frame is sized from the clip's own proportions, which are not known until its metadata lands,
    // and the poster is swapped in later: both are posed after the world is built, so both keep their own
    // mesh. (Welded into the shared gold material, the frame would keep the 16:9 it was born with.)
    markDynamic(screenFrame);
    screen.position.set(x0 + 0.12, videoY, cz); // in front of its frame
    screen.rotation.y = Math.PI / 2; // face into the room
    // A still picture in front of the screen until the first video frame is ready, so the gold
    // frame is never a black rectangle while the clip buffers.
    const posterMesh = new THREE.Mesh(
      track(new THREE.PlaneGeometry(1, 1)),
      track(new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false }))
    );
    markDynamic(posterMesh);
    posterMesh.position.set(x0 + 0.13, videoY, cz);
    posterMesh.rotation.y = Math.PI / 2;
    posterMesh.visible = false;
    roomGroup.add(screen, posterMesh, screenFrame);
    const sizeScreen = (aspect) => {
      if (aspect >= fitW / fitH) {
        screenW = fitW;
        screenH = fitW / aspect;
      } else {
        screenH = fitH;
        screenW = fitH * aspect;
      }
      screen.scale.set(screenW, screenH, 1);
      posterMesh.scale.set(screenW, screenH, 1);
      screenFrame.position.set(x0 + 0.07, videoY, cz);
      screenFrame.scale.set(0.04, screenH + 0.3, screenW + 0.3);
    };
    sizeScreen(16 / 9);
    roomVideo.addEventListener('loadedmetadata', () => {
      sizeScreen(roomVideo.videoWidth / roomVideo.videoHeight || 16 / 9);
    });
    // The poster is a photo like the others, so it comes through the same cache (and is already on its
    // way from the first line of the page). It is 61 KB; the screen is never blank without it.
    const posterTexture = soloVideo.poster ? new THREE.Texture() : null;
    if (soloVideo.poster) {
      track(posterTexture);
      photoImage(soloVideo.poster).then(
        (image) => {
          posterTexture.image = image;
          posterTexture.colorSpace = THREE.SRGBColorSpace;
          posterTexture.needsUpdate = true;
          posterMesh.material.map = posterTexture;
          posterMesh.material.needsUpdate = true;
          // Keep the screen's proportions until the clip reports its own
          if (!roomVideo.videoWidth) sizeScreen(image.width / image.height);
          if (roomVideo.readyState < 2) posterMesh.visible = true;
        },
        () => {}
      );
    }
    // From the first decoded frame on, the video itself is what is on the screen.
    roomVideo.addEventListener('loadeddata', () => { posterMesh.visible = false; }, { once: true });
    // The clip is asked for as soon as the world exists, so it has the whole gate to arrive; it starts
    // *playing* when the couple comes near the screen (videoPlayback.sync) and the poster is what is on
    // the screen until the first frame has decoded.
    let roomVideoStarted = false;
    function startRoomVideo() {
      if (roomVideoStarted) return false;
      roomVideoStarted = true;
      // the download is asked for here; the poster is on the screen until the first frame has decoded
      videoPlayback.arm();
      roomVideo.load();
      return true;
    }
    // asked for now, not when the couple reaches the screen: the clip gets the whole gate to arrive
    startRoomVideo();
    scene.updateMatrixWorld(true);
    screen.getWorldPosition(videoWorld);

    // Two small sconces beside the video frame
    const sconceMat = track(new THREE.MeshBasicMaterial({ color: environment.hall.roomBulb }));
    const sconceGeo = track(new THREE.SphereGeometry(0.1, 12, 10));
    const armGeo = track(new THREE.BoxGeometry(0.1, 0.5, 0.1));
    [-1, 1].forEach((s) => {
      const glow = new THREE.Mesh(sconceGeo, sconceMat);
      glow.position.set(x0 + 0.15, 3.55, cz + s * 1.75);
      roomGroup.add(glow);
      const arm = new THREE.Mesh(armGeo, gold);
      arm.position.set(x0 + 0.1, 3.3, cz + s * 1.75);
      roomGroup.add(arm);
    });
    return {
      screen, videoWorld, videoPlayback,
      get videoStarted() { return roomVideoStarted; },
      dispose() {
        videoPlayback.dispose();
        posterMesh.material.map?.dispose();
        roomVideo.removeAttribute('src');
        roomVideo.load();
        roomVideo.remove();
      },
    };
  }

  // Rising hearts (pooled sprites) used when the love button is pressed
  const heartTex = canvasTexture(128, 128, (ctx) => {
    ctx.fillStyle = '#ff8fab';
    heartPath(ctx, 64, 30, 72);
    ctx.fill();
  });
  heartTex.colorSpace = THREE.NoColorSpace;
  track(heartTex);
  const hearts = [];
  for (let i = 0; i < 36; i += 1) {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: heartTex, transparent: true, depthWrite: false, fog: false })
    );
    sprite.visible = false;
    scene.add(sprite);
    hearts.push({ sprite, life: 0, maxLife: 1, vx: 0, vy: 0, vz: 0 });
  }
  let heartCursor = 0;

  function burstHearts(origin, count = 8) {
    for (let i = 0; i < count; i += 1) {
      const h = hearts[heartCursor];
      heartCursor = (heartCursor + 1) % hearts.length;
      h.sprite.visible = true;
      h.sprite.position.set(
        origin.x + (Math.random() - 0.5) * 0.6,
        origin.y + Math.random() * 0.3,
        origin.z + (Math.random() - 0.5) * 0.6
      );
      h.life = 0;
      h.maxLife = 1.6 + Math.random() * 0.8;
      h.vx = (Math.random() - 0.5) * 0.4;
      h.vy = 1.2 + Math.random() * 0.8;
      h.vz = (Math.random() - 0.5) * 0.4;
      h.sprite.material.color.set(i % 2 ? '#ff8fab' : '#ffd1dc');
      h.sprite.material.opacity = 1;
    }
  }

  function updateHearts(dt) {
    hearts.forEach((h) => {
      if (!h.sprite.visible) return;
      h.life += dt;
      if (h.life >= h.maxLife) {
        h.sprite.visible = false;
        return;
      }
      const k = h.life / h.maxLife;
      h.sprite.position.x += h.vx * dt;
      h.sprite.position.y += h.vy * dt;
      h.sprite.position.z += h.vz * dt;
      h.sprite.scale.setScalar(0.35 + Math.sin(Math.min(1, k) * Math.PI) * 0.35);
      h.sprite.material.opacity = 1 - k * k;
    });
  }

  let hallProgress = -1;
  const hallLightLevels = hallLights.map(() => 0.12);

  function setDawn(progress = 0) {
    const p = THREE.MathUtils.clamp(progress, 0, 1);
    const mix = (key, uniform) => uniform.value.copy(dawnBase[key]).lerp(dawnTarget[key], p);
    mix('top', domeMat.uniforms.topColor);
    mix('mid', domeMat.uniforms.midColor);
    mix('horizon', domeMat.uniforms.horizonColor);
    mix('glow', domeMat.uniforms.glowColor);
    scene.background.copy(dawnBase.horizon).lerp(dawnTarget.horizon, p);
    scene.fog.color.copy(dawnBase.fog).lerp(dawnTarget.fog, p);
    scene.fog.near = THREE.MathUtils.lerp(dawnBaseLight.fogNear, 58, p);
    scene.fog.far = THREE.MathUtils.lerp(dawnBaseLight.fogFar, 215, p);
    hemi.color.copy(dawnBase.hemi).lerp(dawnTarget.hemi, p);
    hemi.groundColor.copy(dawnBase.ground).lerp(dawnTarget.ground, p);
    moonLight.color.copy(dawnBase.moon).lerp(dawnTarget.moon, p);
    fillLight.color.copy(dawnBase.fill).lerp(dawnTarget.fill, p);
    bounceLight.color.copy(dawnBase.bounce).lerp(dawnTarget.bounce, p);
    hemi.intensity = THREE.MathUtils.lerp(dawnBaseLight.hemi, 1.55, p);
    moonLight.intensity = THREE.MathUtils.lerp(dawnBaseLight.moon, 0.42, p);
    fillLight.intensity = THREE.MathUtils.lerp(dawnBaseLight.fill, 0.62, p);
    bounceLight.intensity = THREE.MathUtils.lerp(dawnBaseLight.bounce, 0.2, p);
    fireflyMat.opacity = THREE.MathUtils.lerp(0.86, 0.1, p);
  }

  function update(t, dt, highlightIndex, playerPosition = null, grassActors = []) {
    gardenGrass.update(t, dt, grassActors);
    bedrooms.update(t);
    if (annex) {
      const { videoPlayback, videoWorld } = annex;
      videoPlayback.sync(shouldPlayVideo({
        distance: playerPosition ? playerPosition.distanceTo(videoWorld) : null,
        cameraDistance: camera.position.distanceTo(videoWorld),
        playing: videoPlayback.playing,
      }));
    }
    hallProgress = advanceHallProgress(hallProgress, playerPosition, LAYOUT.hallHalfWidth, LAYOUT.hallLength);
    castle.update(t, dt);
    town.update(t, dt); // the clock and the town's windows keep their own, slow time
    flowerShop.update(t); // the awning, the lantern and the shopkeeper
    clouds.forEach(({ cloud, x, phase }) => { cloud.position.x = x + Math.sin(t * 0.025 + phase) * 2; });
    // Slow, subtle movement shared across the garden canopy and chandeliers.
    swayingLeaves.forEach(({ leaf, phase, baseX }) => {
      leaf.position.x = baseX + Math.sin(t * 0.45 + phase) * 0.025;
      leaf.rotation.z = Math.sin(t * 0.55 + phase) * 0.025;
    });
    crystalMat.emissiveIntensity = 0.48 + 0.08 * Math.sin(t * 0.75);
    // Lanterns bob gently
    for (let i = 0; i < lanternCount; i += 1) {
      const d = lanternData[i];
      dummy.position.set(d.x, d.y + Math.sin(t * 0.8 + d.phase) * 0.12, d.z);
      const lit = hallProgress >= 0 && -d.z <= hallProgress + 4;
      d.level = THREE.MathUtils.lerp(d.level ?? 0.16, lit ? 1 : 0.16, Math.min(1, dt * 1.8));
      dummy.scale.setScalar(0.45 + d.level * 0.55);
      tint.set(palette[i % palette.length]).multiplyScalar(d.level);
      lanterns.setColorAt(i, tint);
      dummy.updateMatrix();
      lanterns.setMatrixAt(i, dummy.matrix);
    }
    lanterns.instanceMatrix.needsUpdate = true;
    lanterns.instanceColor.needsUpdate = true;

    // Fireflies drift
    for (let i = 0; i < fireflyCount; i += 1) {
      const d = fireflyData[i];
      const s = d.speed;
      dummy.position.set(
        d.base.x + Math.sin(t * s + d.phase) * 1.2,
        d.base.y + Math.sin(t * s * 1.7 + d.phase) * 0.4,
        d.base.z + Math.cos(t * s * 0.8 + d.phase) * 1.2
      );
      const blink = environment.style === 'moonlit-gothic'
        ? 0.82 + 0.18 * Math.sin(t * 1.2 + d.phase * 2)
        : 0.6 + 0.4 * Math.sin(t * 3 + d.phase * 4);
      dummy.scale.setScalar(blink);
      dummy.updateMatrix();
      fireflies.setMatrixAt(i, dummy.matrix);
    }
    fireflies.instanceMatrix.needsUpdate = true;

    // Gentle warm light: ease independently on each frame, without a sharp halo.
    const frameEase = 1 - Math.exp(-dt * 1.5);
    frames.forEach((frame) => {
      const active = frame.index === highlightIndex;
      const target = active ? 0.32 : 0.18;
      frame.wash.material.opacity += (target - frame.wash.material.opacity) * frameEase;
      const glow = active ? 0.15 : 0.08;
      frame.ornamentMat.emissiveIntensity += (glow - frame.ornamentMat.emissiveIntensity) * frameEase;
      const pulse = 1 + 0.02 * Math.sin(t * 1.1 + frame.index * 1.7);
      frame.lampHead.scale.setScalar(pulse);
    });
    const selectedFrame = frames.find((frame) => frame.index === highlightIndex);
    // Fade out before moving the shared light, so switching frames never makes it jump.
    const sameFrame = selectedFrame && selectedFrame.index === accentFrameIndex;
    const targetIntensity = sameFrame ? 1.6 : 0;
    frameAccent.intensity += (targetIntensity - frameAccent.intensity) * (1 - Math.exp(-dt * 2));
    if (selectedFrame && !sameFrame && frameAccent.intensity < 0.04) {
      accentPosition.set(0, 0.4, 0.9);
      selectedFrame.group.localToWorld(accentPosition);
      frameAccent.position.copy(accentPosition);
      frameAccent.color.set('#ffd6a0');
      accentFrameIndex = selectedFrame.index;
    }

    if(hallProgress>=0)lighting+=dt;
    candles.forEach((bulb,i)=>{
      const power=THREE.MathUtils.smoothstep(lighting-i*.065,0,.32);
      bulb.material.color.copy(chandBulbColor).multiplyScalar(.09+power*1.6);
      bulb.scale.set(.64,.2+power*(1.55+.18*Math.sin(t*7+i)),.64);
      bulb.rotation.z=.14*Math.sin(t*4+i);
    });
    // Hall lights flicker very slightly, like candles
    // The lamp nearest the envelope is a little dimmer, so the envelope's own glow stands out
    hallLights.forEach((light, i) => {
      const dim = i === 2 ? 0.62 : 1;
      const lit = hallProgress >= 0 && hallProgress >= Math.max(0, -light.position.z - 8);
      hallLightLevels[i] += ((lit ? 1 : 0.12) - hallLightLevels[i]) * Math.min(1, dt * 1.4);
      chandBulbMaterials[i].color.copy(chandBulbColor).multiplyScalar(hallLightLevels[i]);
      light.intensity = (22 + Math.sin(t * 2.1 + i * 1.7) * 0.9 + Math.sin(t * 5.3 + i) * 0.4) * dim * hallLightLevels[i];
    });

    updateHearts(dt);
  }

  function dispose() {
    gardenGrass.dispose();
    disposables.forEach((obj) => {
      if (obj.dispose) obj.dispose();
    });
    frames.forEach((frame) => {
      frame.photo.material.map?.dispose();
      frame.photo.material.dispose();
    });
    annex?.dispose();
  }

  // Fewer draw calls, the same picture (see src/perf.js and merge-static.js). Nothing added after this
  // point -- the couple, the cats, the decor, the envelope -- is welded: all of it is animated. `?perf=0`
  // builds the scene the old way, one mesh at a time, so the two can be compared.
  let mergedCalls = 0;
  if (perf.merge) mergedCalls = mergeStaticMeshes(scene);

  return {
    frames,
    get mergedDrawCalls() { return mergedCalls; },
    bedrooms,
    photos: {
      get videoStarted() { return annex?.videoStarted ?? false; },
    },
    castle,
    setDedication,
    burstHearts,
    update,
    setDawn,
    dispose,
    hallLights,
    heartWindow,
    rugGlint,
    stoneGlint,
    updateDoors(dt, px, pz) {
      doors.forEach((d) => d.update(dt, px, pz));
    },
    // The room's video screen, for the interact prompt and the big player. The big panel plays the clip
    // in its own <video> element (index.html), which is already downloading, so tapping the screen does
    // not start a download and the wall screen does not have to be decoded twice.
    video: !annex ? null : {
      screen: annex.screen,
      // Where the couple has to be for the prompt to appear
      get centre() { return annex.videoWorld; },
      isNear(x, z, radius) {
        return Math.hypot(x - annex.videoWorld.x, z - annex.videoWorld.z) <= radius;
      },
    },
    get frontDoorOpen() { return frontDoor.isOpen; },
    // The flower shop at the end of the hall, and the roses she has bought so far
    flowers: {
      shop: flowerShop,
      centre: { x: flowerShop.buyAt.x, z: flowerShop.buyAt.z },
      radius: flowerShop.radius,
      isNear(x, z) {
        return Math.hypot(x - flowerShop.buyAt.x, z - flowerShop.buyAt.z) <= flowerShop.radius;
      },
    },
    // The walk to town ends here: the gate's doorstep, and what the town's clock says
    town: {
      gate: GATE_TRIGGER,
      greeting: (now = new Date()) => edition.townGreeting?.(now) ?? gateGreeting(now),
    },
  };
}
