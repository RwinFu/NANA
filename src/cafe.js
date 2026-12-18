// A night café on the birthday garden's south-west side, built in code only (no model or image files).
// A larger brick house with four arched windows and a glowing sign, string lights, a striped awning over a
// terrace of four tables, potted plants, and a stage where a performer in a cream lace blouse, a beige skirt
// and black mary janes plays a blue electric guitar through a little amp. The loop plays once the player has
// touched the game once (browsers need that for sound), and only while the couple is near the stage.
//
// Nocturnal birthday edition only: src/main.js creates it there and nowhere else. It reads no guest look or
// face table, and no character file, so Fatemeh and Mahshid are unaffected.
import * as THREE from 'three';

// The café's spot in the garden. rotY turns its front (local +z) to face the fountain.
export const CAFE = Object.freeze({ x: -15.2, z: 21.2, rotY: 2.74 });
// Café-local layout: the house is W wide, H tall and D deep, its front at z = D/2.
const HOUSE = Object.freeze({ W: 10, H: 4.4, D: 7.4 });
const STAGE = Object.freeze({ x: -2.8, z: 6.2, w: 3.2, d: 2.0, h: 0.22 });
// The terrace's tables (x, z) and the plants at the corners.
const TABLES = Object.freeze([[-1.0, 5.2], [1.9, 5.2], [-1.0, 8.0], [1.9, 8.0]]);
const PLANTS = Object.freeze([[-4.6, 3.9], [4.6, 3.9], [-4.7, -3.2], [4.7, -3.2], [-4.7, 9.6]]);
const LISTEN_RADIUS = 9; // metres from the stage at which the loop starts

const BPM = 84;
const CHORDS = [
  [220.0, 261.63, 329.63, 440.0], // Am: A C E A
  [174.61, 220.0, 261.63, 349.23], // F: F A C F
  [261.63, 329.63, 392.0, 523.25], // C: C E G C
  [196.0, 246.94, 293.66, 392.0], // G: G B D G
];
const ARP = [0, 2, 1, 2, 3, 2, 1, 2];

function toWorld(lx, lz) {
  const c = Math.cos(CAFE.rotY);
  const s = Math.sin(CAFE.rotY);
  return { x: CAFE.x + lx * c + lz * s, z: CAFE.z - lx * s + lz * c };
}

// The props the couple walks round, in world coordinates (for addSolidProp in src/main.js).
export function cafeSolids() {
  const out = [];
  const st = toWorld(STAGE.x, STAGE.z);
  out.push({ x: st.x, z: st.z, r: 1.7, h: 1.2 });
  TABLES.forEach(([x, z]) => {
    const p = toWorld(x, z);
    out.push({ x: p.x, z: p.z, r: 0.55, h: 1.1 });
  });
  PLANTS.forEach(([x, z]) => {
    const p = toWorld(x, z);
    out.push({ x: p.x, z: p.z, r: 0.4, h: 1.2 });
  });
  return out;
}

function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function brickTexture() {
  return canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#4a2d27';
    ctx.fillRect(0, 0, w, h);
    const rows = 10;
    const bh = h / rows;
    for (let r = 0; r < rows; r++) {
      const off = r % 2 ? 32 : 0;
      for (let c = -1; c < 5; c++) {
        const shade = 0.82 + Math.random() * 0.22;
        ctx.fillStyle = `rgb(${Math.round(120 * shade)},${Math.round(62 * shade)},${Math.round(50 * shade)})`;
        ctx.fillRect(c * 64 + off + 2, r * bh + 2, 60, bh - 4);
      }
    }
  });
}

function windowTexture() {
  return canvasTexture(128, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#ffd9a0');
    g.addColorStop(1, '#e88a4e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#3a2016';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.moveTo(0, h * 0.42);
    ctx.lineTo(w, h * 0.42);
    ctx.stroke();
  });
}

function signTexture() {
  return canvasTexture(512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#1d1420';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#e7b96a';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = '#ffd08a';
    ctx.font = 'bold 60px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('کافه‌ی شب', w / 2, h / 2 + 4);
  });
}

function hazeTexture() {
  return canvasTexture(64, 128, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,210,150,0.0)');
    g.addColorStop(0.5, 'rgba(255,210,150,0.55)');
    g.addColorStop(1, 'rgba(255,210,150,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

function archShape(w, h) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(-w / 2, h - w / 2);
  s.absarc(0, h - w / 2, w / 2, Math.PI, 0, true);
  s.lineTo(w / 2, 0);
  s.closePath();
  return s;
}

function add(mesh, parent, x = 0, y = 0, z = 0) {
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function buildPerformer(parent, mats) {
  const body = new THREE.Group();
  body.name = 'cafe-performer';
  parent.add(body);
  const { skin, hair, cream, lace, beige, shoe, sock, ribbon } = mats;

  // shoes and socks, the lace hem and the skirt
  [-0.075, 0.075].forEach((x) => {
    add(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.2), shoe), body, x, 0.035, 0.03);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.14, 12), sock), body, x, 0.14, 0);
  });
  const skirt = add(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 0.6, 28, 1, true), beige), body, 0, 0.5, 0);
  skirt.material.side = THREE.DoubleSide;
  add(new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.014, 8, 40), lace), body, 0, 0.2, 0).rotation.x = Math.PI / 2;

  // blouse: a rounded bodice, a ruffled hem, a lace collar, and little beige bows down the front
  add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.2), cream), body, 0, 0.98, 0);
  add(new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.02, 8, 36), lace), body, 0, 0.82, 0.08).rotation.x = Math.PI / 2;
  add(new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.018, 8, 24), lace), body, 0, 1.2, 0.04).rotation.x = Math.PI / 2;
  [0.92, 1.05].forEach((y) => add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, 0.03), ribbon), body, 0, y, 0.11));

  // arms: a sleeve each side, a hand at the end. The right arm strums, the left one slides on the neck.
  const armR = new THREE.Group();
  add(armR, body, 0.22, 1.08, 0);
  add(new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.24, 6, 12), cream), armR, 0, -0.14, 0);
  const forearmR = new THREE.Group();
  forearmR.position.set(0, -0.28, 0);
  armR.add(forearmR);
  add(new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), skin), forearmR, 0, -0.04, 0.02);
  const armL = new THREE.Group();
  add(armL, body, -0.22, 1.08, 0);
  add(new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.24, 6, 12), cream), armL, 0, -0.14, 0);
  const forearmL = new THREE.Group();
  forearmL.position.set(0, -0.28, 0);
  armL.add(forearmL);
  add(new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), skin), forearmL, 0, -0.04, 0.02);

  // head: round, with a bangs cap, a long dark back, and a beige headband
  const head = new THREE.Group();
  head.position.set(0, 1.36, 0);
  body.add(head);
  add(new THREE.Mesh(new THREE.SphereGeometry(0.13, 32, 22), skin), head, 0, 0, 0);
  add(new THREE.Mesh(new THREE.SphereGeometry(0.14, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.55), hair), head, 0, 0.02, -0.01);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.05), hair), head, 0, 0.1, 0.1);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.06), hair), head, -0.1, -0.02, -0.04);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.06), hair), head, 0.1, -0.02, -0.04);
  add(new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.018, 8, 36), beige), head, 0, 0.07, 0).rotation.x = Math.PI / 2;
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#241a1a', roughness: 0.3 });
  [-0.05, 0.05].forEach((x) => add(new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), eyeMat), head, x, 0.0, 0.122));
  add(new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.005, 6, 14, Math.PI), new THREE.MeshStandardMaterial({ color: '#c8606e' })), head, 0, -0.05, 0.12).rotation.z = Math.PI;

  // the guitar: a blue body with a dark neck, a headstock, white dots down the fretboard, two pickups
  const guitar = new THREE.Group();
  guitar.name = 'cafe-guitar';
  guitar.position.set(0, 0.95, 0.19);
  guitar.rotation.set(0, 0, -0.55);
  body.add(guitar);
  const shape = new THREE.Shape();
  shape.moveTo(-0.16, -0.12);
  shape.quadraticCurveTo(-0.3, -0.34, 0, -0.36);
  shape.quadraticCurveTo(0.3, -0.34, 0.16, -0.12);
  shape.quadraticCurveTo(0.12, 0.0, 0.08, 0.02);
  shape.quadraticCurveTo(0.2, 0.12, 0.1, 0.14);
  shape.quadraticCurveTo(-0.1, 0.16, -0.12, 0.04);
  shape.quadraticCurveTo(-0.16, -0.02, -0.16, -0.12);
  const bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 16 });
  add(new THREE.Mesh(bodyGeo, mats.guitar), guitar, 0, 0, -0.02);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.62, 0.03), mats.fretboard), guitar, 0.0, 0.46, 0.0);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.14, 0.03), mats.guitar), guitar, 0.0, 0.84, 0.0);
  for (let i = 0; i < 6; i++) add(new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), mats.inlay), guitar, 0, 0.12 + i * 0.09, 0.02);
  [0.02, 0.1].forEach((y) => add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.02), mats.fretboard), guitar, 0, y - 0.08, 0.03));
  // her hands on the guitar
  add(new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), skin), guitar, 0.02, -0.08, 0.06);
  add(new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), skin), guitar, 0.0, 0.5, 0.05);
  return { body, head, armR, armL, forearmR, forearmL, guitar };
}

export function addCafe(scene) {
  const root = new THREE.Group();
  root.name = 'cafe';
  root.position.set(CAFE.x, 0, CAFE.z);
  root.rotation.y = CAFE.rotY;
  scene.add(root);
  const disposables = [];
  const track = (o) => {
    disposables.push(o);
    return o;
  };
  const { W, H, D } = HOUSE;

  // ---- materials ------------------------------------------------------------------------------
  const brick = track(brickTexture());
  brick.wrapS = brick.wrapT = THREE.RepeatWrapping;
  brick.repeat.set(3, 2);
  const wallMat = new THREE.MeshStandardMaterial({ map: brick, roughness: 0.9, color: '#d7b9a6' });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#2a2c3a', roughness: 0.7 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#3a2a22', roughness: 0.6 });
  const glowTex = track(windowTexture());
  const windowMat = new THREE.MeshStandardMaterial({ color: '#2a1a14', emissive: '#ffb878', emissiveMap: glowTex, emissiveIntensity: 0.34, roughness: 0.4 });
  const signTex = track(signTexture());
  const signMat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffd08a', emissiveMap: signTex, emissiveIntensity: 0.6, map: signTex, roughness: 0.5 });
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffd38f' });
  const wireMat = new THREE.LineBasicMaterial({ color: '#1a1420' });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#4a3428', roughness: 0.7 });
  const tableMat = new THREE.MeshStandardMaterial({ color: '#f1e6da', roughness: 0.8 });
  const chairMat = new THREE.MeshStandardMaterial({ color: '#2b2230', roughness: 0.5 });
  const potMat = new THREE.MeshStandardMaterial({ color: '#8a4a33', roughness: 0.8 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#3e6b4a', roughness: 0.8 });
  const awningMat = new THREE.MeshStandardMaterial({ color: '#5a2237', roughness: 0.8 });
  const awningStripe = new THREE.MeshStandardMaterial({ color: '#e9dccb', roughness: 0.8 });
  const ampMat = new THREE.MeshStandardMaterial({ color: '#15151a', roughness: 0.6 });
  const ledMat = new THREE.MeshBasicMaterial({ color: '#7dff9a' });
  const hazeTex = track(hazeTexture());
  const hazeMat = new THREE.MeshBasicMaterial({ map: hazeTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.22 });

  // ---- house: walls, gable roof, trim, four arched windows, the door and the sign -----------------
  add(new THREE.Mesh(new THREE.BoxGeometry(W, H, D), wallMat), root, 0, H / 2, 0);
  const gable = new THREE.Shape();
  gable.moveTo(-W / 2 - 0.3, 0);
  gable.lineTo(W / 2 + 0.3, 0);
  gable.lineTo(0, 1.6);
  gable.closePath();
  const roofGeo = track(new THREE.ExtrudeGeometry(gable, { depth: D + 0.5, bevelEnabled: false }));
  roofGeo.translate(0, 0, -(D + 0.5) / 2);
  add(new THREE.Mesh(roofGeo, roofMat), root, 0, H, 0);
  add(new THREE.Mesh(new THREE.BoxGeometry(W + 0.6, 0.14, 0.24), trimMat), root, 0, H + 0.02, D / 2 + 0.08);
  const frontZ = D / 2 + 0.01;
  [-3.9, -1.9, 1.9, 3.9].forEach((x) => {
    add(new THREE.Mesh(new THREE.ShapeGeometry(archShape(1.5, 2.8)), trimMat), root, x, 0.9, frontZ);
    add(new THREE.Mesh(new THREE.ShapeGeometry(archShape(1.3, 2.6)), windowMat), root, x, 1.0, frontZ + 0.01);
  });
  // the door, a little taller, between the two middle windows
  add(new THREE.Mesh(new THREE.ShapeGeometry(archShape(1.3, 3.0)), trimMat), root, 0, 0.0, frontZ);
  add(new THREE.Mesh(new THREE.ShapeGeometry(archShape(1.1, 2.7)), windowMat), root, 0, 0.0, frontZ + 0.01);
  add(new THREE.Mesh(new THREE.PlaneGeometry(4.8, 0.82), signMat), root, 0, 3.55, frontZ + 0.03);
  // string lights: a long sag from one side post to the other, a bulb every other step
  const wireA = new THREE.Vector3(-W / 2 + 0.2, 3.9, frontZ + 0.2);
  const wireB = new THREE.Vector3(W / 2 - 0.2, 3.9, frontZ + 0.2);
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const p = wireA.clone().lerp(wireB, t);
    p.y -= 0.6 * Math.sin(Math.PI * t);
    pts.push(p);
  }
  add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireMat), root, 0, 0, 0);
  for (let i = 1; i < 40; i += 2) {
    const p = pts[i];
    add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), bulbMat), root, p.x, p.y, p.z);
  }

  // ---- the awning over the terrace: a striped canopy on two posts --------------------------------
  const awningZ = D / 2 + 3.0;
  const awning = add(new THREE.Mesh(new THREE.BoxGeometry(W - 1.2, 0.1, 3.4), awningMat), root, 0, 3.0, awningZ);
  awning.rotation.x = 0.12;
  for (let i = -4; i <= 4; i += 2) {
    const stripe = add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.11, 3.4), awningStripe), root, i * 0.5 + 0.25, 3.02, awningZ);
    stripe.rotation.x = 0.12;
  }
  [-(W / 2 - 0.6), W / 2 - 0.6].forEach((x) => add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.0, 8), trimMat), root, x, 1.5, D / 2 + 4.6));

  // ---- terrace: four tables with two chairs each ------------------------------------------------
  TABLES.forEach(([x, z]) => {
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 8), woodMat), root, x, 0.4, z);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 28), tableMat), root, x, 0.82, z);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.04, 16), woodMat), root, x, 0.02, z);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.08, 10), tableMat), root, x, 0.88, z);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), bulbMat), root, x, 0.96, z);
    [-1, 1].forEach((s) => {
      const cx = x + s * 0.7;
      add(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.42), chairMat), root, cx, 0.46, z);
      add(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.05), chairMat), root, cx, 0.74, z - s * 0.19);
      [-0.17, 0.17].forEach((dx) => [-0.17, 0.17].forEach((dz) => add(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.44, 6), chairMat), root, cx + dx, 0.22, z + dz)));
    });
  });

  // ---- potted plants ---------------------------------------------------------------------------
  PLANTS.forEach(([x, z]) => {
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.4, 14), potMat), root, x, 0.2, z);
    [[0, 0.5, 0], [0.16, 0.8, 0.05], [-0.14, 0.78, -0.05], [0.04, 1.0, -0.1], [-0.08, 0.92, 0.12]].forEach(([dx, y, dz]) => {
      add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 1), leafMat), root, x + dx, y, z + dz);
    });
  });

  // ---- the stage, the mic, the amp and the performer ------------------------------------------------
  const stage = add(new THREE.Mesh(new THREE.BoxGeometry(STAGE.w, STAGE.h, STAGE.d), woodMat), root, STAGE.x, STAGE.h / 2, STAGE.z);
  stage.name = 'cafe-stage';
  const mic = new THREE.Group();
  mic.position.set(STAGE.x + 0.6, STAGE.h, STAGE.z + 0.1);
  root.add(mic);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1.3, 6), trimMat), mic, 0, 0.65, 0);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.06, 10), trimMat), mic, 0, 1.3, 0);
  const amp = add(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.4, 0.3), ampMat), root, STAGE.x - 1.1, STAGE.h + 0.2, STAGE.z + 0.2);
  amp.name = 'cafe-amp';
  add(new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), ledMat), root, STAGE.x - 1.1, STAGE.h + 0.12, STAGE.z + 0.36);

  const performerMats = {
    skin: new THREE.MeshStandardMaterial({ color: '#f1c6ab', roughness: 0.6 }),
    hair: new THREE.MeshStandardMaterial({ color: '#3a2620', roughness: 0.45 }),
    cream: new THREE.MeshStandardMaterial({ color: '#f7efe4', roughness: 0.7 }),
    lace: new THREE.MeshStandardMaterial({ color: '#fff8f0', roughness: 0.8 }),
    beige: new THREE.MeshStandardMaterial({ color: '#c9a77b', roughness: 0.75 }),
    shoe: new THREE.MeshStandardMaterial({ color: '#15131a', roughness: 0.35 }),
    sock: new THREE.MeshStandardMaterial({ color: '#fbfbfb', roughness: 0.7 }),
    ribbon: new THREE.MeshStandardMaterial({ color: '#d9bc8c', roughness: 0.5 }),
    guitar: new THREE.MeshPhysicalMaterial({ color: '#3f6fb8', metalness: 0.35, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15 }),
    fretboard: new THREE.MeshStandardMaterial({ color: '#15151c', roughness: 0.5 }),
    inlay: new THREE.MeshStandardMaterial({ color: '#f4f4f4', roughness: 0.3 }),
  };
  const performer = buildPerformer(root, performerMats);
  performer.body.position.set(STAGE.x, STAGE.h, STAGE.z);
  Object.values(performerMats).forEach((m) => disposables.push(m));

  // a warm spot from above and in front, and a soft haze cone for the light
  const spot = new THREE.SpotLight('#ffcf8f', 0, 10, 0.5, 0.9, 1.6);
  spot.position.set(STAGE.x + 0.3, 4.0, STAGE.z + 2.0);
  spot.target.position.set(STAGE.x, 1.0, STAGE.z);
  root.add(spot);
  root.add(spot.target);
  const hazeGeo = track(new THREE.CylinderGeometry(0.25, 1.4, 3.2, 24, 1, true));
  const haze = add(new THREE.Mesh(hazeGeo, hazeMat), root, STAGE.x + 0.3, 2.0, STAGE.z + 2.0);
  haze.visible = false;

  // ---- sound: a soft synth loop. The browser only lets sound start after a click or key press, so the
  // context is opened on the player's first press; the loop then plays while the couple is near the stage.
  let ctx = null;
  let master = null;
  let nextTime = 0;
  let step = 0;
  let playing = false;
  let fade = 0; // 0 = silent, 1 = full
  let t0 = 0;
  const beat = 60 / BPM;
  function openSound() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
  }
  const unlock = () => {
    openSound();
    if (ctx && ctx.state === 'running') {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('touchstart', unlock);
    }
  };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
  window.addEventListener('touchstart', unlock);
  disposables.push({ dispose: () => {
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
    window.removeEventListener('touchstart', unlock);
  } });

  function note(freq, when, dur, gain) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(gain, when + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    o.connect(g).connect(master);
    o.start(when);
    o.stop(when + dur + 0.05);
  }
  function scheduleAhead() {
    while (nextTime < ctx.currentTime + 0.2) {
      const bar = Math.floor(step / ARP.length) % CHORDS.length;
      const chord = CHORDS[bar];
      const i = ARP[step % ARP.length];
      note(chord[i], nextTime, 0.9, 0.09);
      if (step % 4 === 0) note(chord[0] / 2, nextTime, 1.4, 0.07);
      nextTime += beat / 2;
      step += 1;
    }
  }

  // Each frame: camera position, time and dt. The light and the loop rise with nearness; the performer strums.
  function update(dt, t, camPos) {
    const st = toWorld(STAGE.x, STAGE.z);
    const near = camPos ? Math.hypot(camPos.x - st.x, camPos.z - st.z) < LISTEN_RADIUS : false;
    fade += ((near ? 1 : 0) - fade) * Math.min(1, dt * 2.2);
    spot.intensity = 6.5 * fade * (0.92 + 0.08 * Math.sin(t * 0.9));
    haze.visible = fade > 0.02;
    hazeMat.opacity = 0.22 * fade;
    windowMat.emissiveIntensity = 0.32 + 0.03 * Math.sin(t * 0.7) + 0.05 * fade;
    if (ctx && ctx.state === 'running') {
      if (near && !playing) {
        playing = true;
        nextTime = ctx.currentTime + 0.1;
        t0 = t;
      }
      if (!near && playing) playing = false;
      if (playing) {
        master.gain.setTargetAtTime(0.2 * fade, ctx.currentTime, 0.1);
        scheduleAhead();
      } else {
        master.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
      }
    }
    const beatPhase = ((t - t0) / beat) * Math.PI * 2;
    const live = playing ? fade : 0.25;
    performer.forearmR.rotation.x = -0.4 + Math.sin(beatPhase) * 0.22 * live;
    performer.forearmL.rotation.x = -0.3 + Math.sin(beatPhase / 4) * 0.12 * live;
    performer.armL.rotation.z = 0.25 + Math.sin(beatPhase / 4) * 0.05;
    performer.head.rotation.y = Math.sin(t * 0.7) * 0.06 * live;
    performer.body.rotation.z = Math.sin(beatPhase / 2) * 0.012 * live;
    performer.guitar.position.y = 0.95 + Math.sin(beatPhase) * 0.005 * live;
    ledMat.color.setRGB(0.5 + 0.3 * fade, 1.0, 0.6 + 0.2 * fade);
  }

  function dispose() {
    disposables.forEach((o) => {
      if (o.dispose) o.dispose();
    });
    if (ctx) ctx.close().catch(() => {});
    scene.remove(root);
  }

  return { root, update, dispose, get playing() { return playing; } };
}
