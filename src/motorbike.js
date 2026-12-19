// The default motorbike is the lime Benelli 180S; the nocturnal birthday edition selects a distinct classic
// Ninja-inspired build with full green-and-black fairings, twin LEDs, a tall smoked screen, dark wheels and gothic
// silver sigils. Both share the existing 1:1 compact-bike chassis until a specific Ninja year is chosen.
//
// Space: metres, +z forward, +x the bike's LEFT (the rider faces +z, so his right hand is at -x), y up. The
// origin is on the ground under the rider's hips, which is also where the ride physics keeps its position.
//
//   group  (placed in the world: position, heading, lean)
//   └ model
//     ├ steerPivot (on the steering axis, tilted back by the rake)
//     │  └ steer (turns about the axis): fork, front wheel, fender, headlight, bars, mirrors
//     └ everything else
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { physMat } from './charmats.js';
import { BENELLI_180S } from './ride.js';

const TAU = Math.PI * 2;

// ---------------------------------------------------------------------------------------------------------
// small builders

// A profile drawn in the side view (points are [z, y]) extruded across the bike to `width`, centred on `x`.
function sideSolid(points, width, mat, { x = 0, bevel = 0.012, curve = 3 } = {}) {
  const shape = new THREE.Shape();
  points.forEach(([z, y], i) => (i ? shape.lineTo(z, y) : shape.moveTo(z, y)));
  shape.closePath();
  const depth = Math.max(0.002, width - 2 * bevel);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: curve, curveSegments: 6,
  });
  // the shape is in (x, y) and extruded along +z; turn it so the profile is in (z, y) and the extrusion is along x
  geo.rotateY(-Math.PI / 2);
  geo.translate(x + depth / 2, 0, 0);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

// A tube along a path of [x, y, z] points
function tube(points, radius, mat, { segments = 24, radial = 10, closed = false } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed, 'centripetal');
  return new THREE.Mesh(new THREE.TubeGeometry(curve, segments, radius, radial, closed), mat);
}

// A straight cylinder from a to b
const UP = new THREE.Vector3(0, 1, 0);
function rod(a, b, r0, mat, r1 = r0, radial = 14) {
  const A = new THREE.Vector3(...a);
  const B = new THREE.Vector3(...b);
  const len = A.distanceTo(B);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len, radial), mat);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(UP, B.clone().sub(A).normalize());
  return m;
}

// A box from a to b (its length along a->b), `w` across x and `h` the other way
function bar(a, b, w, h, mat) {
  const A = new THREE.Vector3(...a);
  const B = new THREE.Vector3(...b);
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, A.distanceTo(B), h), mat);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(UP, B.clone().sub(A).normalize());
  return m;
}

function canvasTex(w, h, draw) {
  // no DOM (the tests, under node): the decals are left blank, the geometry is all still there
  if (typeof document === 'undefined') return new THREE.Texture();
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// ---------------------------------------------------------------------------------------------------------
// wheels

// A 17-inch wheel: tyre, lime rim with its five split spokes, hub, and (on one side) the petal disc.
function buildWheel({ R, rimR, tyreW, rimW, mats, discSide, discR }) {
  const mount = new THREE.Group(); // stays put (the axle)
  const spin = new THREE.Group(); // turns with the road
  mount.add(spin);
  const h = R - rimR;
  // the tyre: an elliptical torus, flattened to its width
  const tyreGeo = new THREE.TorusGeometry(rimR + h / 2, h / 2, 18, 64);
  tyreGeo.scale(1, 1, tyreW / h);
  tyreGeo.rotateY(Math.PI / 2);
  spin.add(new THREE.Mesh(tyreGeo, mats.tyre));
  // tread: shallow grooves as darker rings on the crown, so the turning reads
  for (let k = 0; k < 18; k += 1) {
    const a = (k / 18) * TAU;
    const g = new THREE.Mesh(new THREE.BoxGeometry(tyreW * 0.5, 0.003, 0.03), mats.tread);
    g.position.set((k % 2 ? 1 : -1) * tyreW * 0.12, Math.sin(a) * (R - 0.0005), Math.cos(a) * (R - 0.0005));
    // its thin side along the radius, so it lies on the crown of the tyre
    g.rotation.set(Math.PI / 2 - a, 0, 0);
    spin.add(g);
  }
  // the rim: a band and two flanges
  const band = new THREE.Mesh(new THREE.CylinderGeometry(rimR, rimR, rimW, 56, 1, true), mats.wheel);
  band.geometry.rotateZ(Math.PI / 2);
  band.material = mats.wheelDouble;
  spin.add(band);
  [-1, 1].forEach((s) => {
    const fl = new THREE.Mesh(new THREE.TorusGeometry(rimR + 0.004, 0.005, 8, 56), mats.rimStripe);
    fl.rotation.y = Math.PI / 2;
    fl.position.x = (s * rimW) / 2;
    spin.add(fl);
  });
  // five split spokes: each a pair of arms from one root near the hub, opening out to the rim
  for (let k = 0; k < 5; k += 1) {
    const a = (k / 5) * TAU + 0.2;
    const root = [0, Math.sin(a) * 0.115, Math.cos(a) * 0.115];
    [-1, 1].forEach((s) => {
      const b = a + s * 0.15;
      const tip = [0, Math.sin(b) * (rimR - 0.004), Math.cos(b) * (rimR - 0.004)];
      spin.add(bar(root, tip, rimW * 0.45, 0.022, mats.wheel));
    });
    spin.add(bar([0, Math.sin(a) * 0.04, Math.cos(a) * 0.04], root, rimW * 0.5, 0.03, mats.wheel));
  }
  // hub
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, rimW * 1.05, 24), mats.wheel);
  hub.geometry.rotateZ(Math.PI / 2);
  spin.add(hub);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, rimW * 1.25, 16), mats.alu);
  cap.geometry.rotateZ(Math.PI / 2);
  spin.add(cap);
  // the petal disc: a wavy outline with a ring of holes, on bobbins to a lime carrier
  if (discSide) {
    const shape = new THREE.Shape();
    const N = 13;
    for (let i = 0; i <= N * 8; i += 1) {
      const t = (i / (N * 8)) * TAU;
      const r = discR - 0.006 + 0.006 * Math.cos(t * N);
      const p = [Math.cos(t) * r, Math.sin(t) * r];
      i ? shape.lineTo(...p) : shape.moveTo(...p);
    }
    const inner = new THREE.Path();
    inner.absarc(0, 0, discR - 0.032, 0, TAU, true);
    shape.holes.push(inner);
    for (let i = 0; i < 18; i += 1) {
      const t = (i / 18) * TAU;
      const hole = new THREE.Path();
      hole.absarc(Math.cos(t) * (discR - 0.019), Math.sin(t) * (discR - 0.019), 0.0035, 0, TAU, true);
      shape.holes.push(hole);
    }
    const discGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.005, bevelEnabled: false, curveSegments: 4 });
    discGeo.rotateY(Math.PI / 2);
    const disc = new THREE.Mesh(discGeo, mats.disc);
    disc.position.x = discSide * (rimW / 2 + 0.012);
    spin.add(disc);
    const carrier = new THREE.Mesh(new THREE.RingGeometry(0.05, discR - 0.03, 32), mats.rimStripe);
    carrier.rotation.y = Math.PI / 2;
    carrier.position.x = discSide * (rimW / 2 + 0.011);
    spin.add(carrier);
  }
  return { mount, spin };
}

// ---------------------------------------------------------------------------------------------------------

export function createMotorbike({ color = '#bfd62a', spec = BENELLI_180S, style = 'benelli' } = {}) {
  const ninja = style === 'ninja';
  // The birthday edition gets a classic Ninja-inspired shell and paint scheme; the existing Benelli remains the
  // default for every other edition. The motion uses the same compact-bike baseline until a specific Ninja year
  // is chosen, so the look and rider positions stay dependable rather than claiming an unselected model's spec.
  if (ninja && spec === BENELLI_180S) spec = { ...BENELLI_180S, name: 'Kawasaki Ninja' };
  const wheelMat = physMat({ color: ninja ? '#111316' : color, roughness: 0.28, metalness: ninja ? 0.72 : 0.15, clearcoat: 0.75, clearcoatRoughness: 0.08 });
  const rimStripeMat = physMat({ color, roughness: 0.25, metalness: 0.25, clearcoat: 0.9, clearcoatRoughness: 0.05, side: THREE.DoubleSide });
  const mats = {
    lime: physMat({ color, roughness: 0.26, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.06 }),
    limeDouble: physMat({ color, roughness: 0.3, metalness: 0.15, clearcoat: 0.8, clearcoatRoughness: 0.1, side: THREE.DoubleSide }),
    wheel: wheelMat,
    wheelDouble: physMat({ color: ninja ? '#111316' : color, roughness: 0.3, metalness: ninja ? 0.72 : 0.15, clearcoat: 0.7, side: THREE.DoubleSide }),
    rimStripe: rimStripeMat,
    gloss: physMat({ color: '#131416', roughness: 0.28, metalness: 0.2, clearcoat: 0.9, clearcoatRoughness: 0.08 }),
    matte: physMat({ color: '#1d1e21', roughness: 0.72, metalness: 0.1 }),
    grey: physMat({ color: ninja ? '#17191d' : '#45494f', roughness: 0.5, metalness: 0.35, clearcoat: 0.5 }),
    frame: physMat({ color: '#1f2023', roughness: 0.42, metalness: 0.45 }),
    alu: physMat({ color: '#c3c7cc', roughness: 0.28, metalness: 1 }),
    chrome: physMat({ color: '#eceef0', roughness: 0.1, metalness: 1 }),
    disc: physMat({ color: '#a9adb2', roughness: 0.32, metalness: 1 }),
    tyre: physMat({ color: '#19191b', roughness: 0.92 }),
    tread: physMat({ color: '#0c0c0d', roughness: 1 }),
    seat: physMat({ color: '#1c1c1e', roughness: 0.82, sheen: 0.4, sheenColor: new THREE.Color('#5a5a60') }),
    lens: physMat({ color: '#0d0f12', roughness: 0.05, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.02 }),
    led: physMat({ color: '#ffffff', emissive: '#e9f4ff', emissiveIntensity: 2.2, roughness: 0.2 }),
    tail: physMat({ color: '#5a0a0a', emissive: '#ff1a1a', emissiveIntensity: 1.6, roughness: 0.2 }),
    amber: physMat({ color: '#a85a00', emissive: '#ff9a1a', emissiveIntensity: 0.6, roughness: 0.25, clearcoat: 1 }),
    smoke: physMat({ color: '#2a2e33', roughness: 0.05, transparent: true, opacity: 0.75, clearcoat: 1 }),
    plate: physMat({ color: '#f2f2ee', roughness: 0.5 }),
    rubber: physMat({ color: '#141414', roughness: 0.95 }),
    spring: physMat({ color: ninja ? color : '#d8e62a', roughness: 0.35, metalness: 0.4 }),
    screen: physMat({ color: '#0a1218', emissive: '#4fd2ff', emissiveIntensity: 0.55, roughness: 0.15 }),
  };

  const group = new THREE.Group();
  group.name = 'motorbike';
  const model = new THREE.Group();
  model.name = ninja ? 'classic-kawasaki-ninja' : 'benelli-180s';
  group.add(model);
  const add = (m, parent = model) => {
    parent.add(m);
    return m;
  };

  const FZ = spec.frontAxleZ; // front axle, 0.71
  const RZ = FZ - spec.wheelbase; // rear axle, -0.635
  const FR = spec.frontTyreR;
  const RR = spec.rearTyreR;

  // ---- rear wheel -------------------------------------------------------------------------------------
  const rear = buildWheel({ R: RR, rimR: 0.2159, tyreW: ninja ? 0.15 : 0.13, rimW: ninja ? 0.1 : 0.09, mats, discSide: -1, discR: spec.discR * 0.85 });
  rear.mount.position.set(0, RR, RZ);
  add(rear.mount);

  // ---- swingarm, chain, rear brake --------------------------------------------------------------------
  const pivot = [0, 0.43, -0.12];
  [-1, 1].forEach((s) => {
    const arm = bar([s * 0.105, pivot[1], pivot[2]], [s * 0.1, RR, RZ], 0.03, 0.055, mats.frame);
    add(arm);
    // the axle adjuster block at the end
    add(new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.04, 0.07), mats.alu)).position.set(s * 0.1, RR, RZ);
  });
  add(rod([-0.12, pivot[1], pivot[2]], [0.12, pivot[1], pivot[2]], 0.022, mats.alu));
  // cross brace behind the tyre's front
  add(bar([-0.1, 0.41, -0.25], [0.1, 0.41, -0.25], 0.04, 0.04, mats.frame));
  // chain on the left: two runs between the sprockets, and the sprockets
  const front = [0.125, 0.33, 0.02];
  add(rod([0.125, front[1] + 0.045, front[2]], [0.125, RR + 0.085, RZ], 0.006, mats.matte));
  add(rod([0.125, front[1] - 0.045, front[2]], [0.125, RR - 0.085, RZ], 0.006, mats.matte));
  const sprocket = add(new THREE.Mesh(new THREE.CylinderGeometry(0.087, 0.087, 0.008, 36), mats.alu));
  sprocket.geometry.rotateZ(Math.PI / 2);
  sprocket.position.set(0.125, RR, RZ);
  // chain guard over the top run
  add(bar([0.13, 0.41, -0.18], [0.13, RR + 0.11, RZ + 0.1], 0.012, 0.04, mats.matte));
  // rear caliper under the swingarm on the right
  add(new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.05, 0.08, 2, 0.008), mats.gloss)).position.set(-0.075, RR - 0.1, RZ + 0.02);

  // rear hugger
  {
    const hug = new THREE.Mesh(new THREE.CylinderGeometry(RR + 0.03, RR + 0.03, 0.15, 24, 1, true, 0.2, 1.2), mats.gloss);
    hug.geometry.rotateZ(Math.PI / 2);
    hug.material = mats.matte;
    hug.position.set(0, RR, RZ);
    hug.rotation.x = 0;
    add(hug);
  }

  // ---- rear shock (a single shock under the seat, its spring in lime-yellow) -------------------------
  {
    const a = [0, 0.38, -0.33];
    const b = [0, 0.7, -0.2];
    add(rod(a, b, 0.016, mats.alu));
    const A = new THREE.Vector3(...a);
    const B = new THREE.Vector3(...b);
    const pts = [];
    for (let i = 0; i <= 120; i += 1) {
      const t = 0.12 + (i / 120) * 0.7;
      const p = A.clone().lerp(B, t);
      const ang = i * 0.55;
      pts.push(new THREE.Vector3(p.x + Math.cos(ang) * 0.032, p.y + Math.sin(ang) * 0.012, p.z + Math.sin(ang) * 0.032 * 0.9));
    }
    add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 240, 0.006, 6, false), mats.spring));
    add(rod(A.clone().lerp(B, 0.82).toArray(), b, 0.026, mats.matte));
  }

  // ---- frame: black tubes round the engine, from the steering head to the swingarm pivot, and the subframe
  const head = [0, 0.86, 0.42];
  [-1, 1].forEach((s) => {
    // main spar: from the steering head back and down to the pivot plate
    add(tube([[s * 0.04, head[1], head[2] - 0.03], [s * 0.115, 0.8, 0.26], [s * 0.13, 0.72, 0.02], [s * 0.125, 0.56, -0.1], [s * 0.12, 0.44, -0.13]], 0.019, mats.frame));
    // down tube in front of the engine
    add(tube([[s * 0.035, head[1] - 0.05, head[2] - 0.02], [s * 0.07, 0.62, 0.36], [s * 0.09, 0.36, 0.31], [s * 0.1, 0.2, 0.2]], 0.016, mats.frame));
    // pivot plate
    add(sideSolid([[-0.04, 0.6], [-0.2, 0.55], [-0.22, 0.36], [-0.06, 0.3], [0.04, 0.42]], 0.012, mats.frame, { x: s * 0.13, bevel: 0.003 }));
    // subframe under the seat to the tail
    add(tube([[s * 0.12, 0.72, -0.05], [s * 0.1, 0.76, -0.4], [s * 0.07, 0.8, -0.82]], 0.012, mats.frame));
    add(tube([[s * 0.12, 0.5, -0.17], [s * 0.1, 0.66, -0.45], [s * 0.08, 0.78, -0.7]], 0.011, mats.frame));
  });
  // steering head tube
  add(rod([0, 0.78, 0.455], [0, 0.95, 0.375], 0.03, mats.frame));

  // ---- engine: crankcase, forward-tilted cylinder, the silver clutch cover, radiator --------------------
  add(new THREE.Mesh(new RoundedBoxGeometry(0.25, 0.25, 0.4, 3, 0.05), mats.matte)).position.set(0, 0.33, 0.04);
  {
    const cyl = add(new THREE.Mesh(new RoundedBoxGeometry(0.17, 0.22, 0.17, 3, 0.03), mats.gloss));
    cyl.position.set(0, 0.53, 0.17);
    cyl.rotation.x = 0.3;
    const headCover = add(new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.07, 0.19, 3, 0.025), mats.grey));
    headCover.position.set(0, 0.65, 0.21);
    headCover.rotation.x = 0.3;
    // fins on the sides of the barrel, so it reads as an engine
    for (let i = 0; i < 4; i += 1) {
      const fin = add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.006, 0.18), mats.matte));
      fin.position.set(0, 0.46 + i * 0.04, 0.15 + i * 0.012);
      fin.rotation.x = 0.3;
    }
  }
  // the round silver clutch cover on the right, and the dark generator cover on the left
  {
    const cover = add(new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.085, 0.03, 40), mats.gloss));
    cover.geometry.rotateZ(Math.PI / 2);
    cover.position.set(-0.135, 0.34, 0.08);
    const capSilver = add(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.02, 40), mats.chrome));
    capSilver.geometry.rotateZ(Math.PI / 2);
    capSilver.position.set(-0.155, 0.34, 0.08);
    const gen = add(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.095, 0.03, 40), mats.matte));
    gen.geometry.rotateZ(Math.PI / 2);
    gen.position.set(0.135, 0.33, 0.1);
    add(new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.09, 0.12, 2, 0.01), mats.matte)).position.set(0.14, 0.33, -0.04);
  }
  // radiator behind the front wheel, its core a dark grid
  {
    const grid = canvasTex(64, 64, (c, w, h) => {
      c.fillStyle = '#111214';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = '#3a3d42';
      c.lineWidth = 2;
      for (let x = 2; x < w; x += 6) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
      c.strokeStyle = '#26282c';
      for (let y = 3; y < h; y += 5) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    });
    grid.wrapS = grid.wrapT = THREE.RepeatWrapping;
    grid.repeat.set(3, 2);
    const core = add(new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.22, 0.035), physMat({ map: grid, roughness: 0.6, metalness: 0.4 })));
    core.position.set(0, 0.52, 0.35);
    core.rotation.x = -0.25;
  }
  // The black lower cowl completes the Ninja's full-fairing silhouette; the other bike keeps its 180/tricolore decal.
  {
    const pan = add(sideSolid([[0.3, 0.27], [0.24, 0.15], [0.02, 0.15], [-0.12, 0.2], [-0.08, 0.26], [0.18, 0.24]], 0.27, mats.gloss, { bevel: 0.015 }));
    pan.name = ninja ? 'ninja-belly-cowl' : 'benelli-belly-pan';
    pan.position.y = 0;
    const deco = canvasTex(256, 96, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.font = ninja ? 'italic 800 42px Arial, sans-serif' : 'italic 900 64px Arial, sans-serif';
      c.lineWidth = 3;
      c.strokeStyle = '#c9cdd2';
      if (ninja) {
        c.fillStyle = '#d4d8d6'; c.fillText('Kawasaki', 18, 70);
        c.fillStyle = color; c.fillRect(184, 24, 52, 7);
        c.fillStyle = '#aab4af'; c.font = 'bold 16px Arial, sans-serif'; c.fillText('NINJA', 184, 58);
      } else {
        c.strokeText('180', 18, 74);
        c.fillStyle = '#1f9a47'; c.fillRect(170, 26, 18, 8);
        c.fillStyle = '#f2f2f2'; c.fillRect(190, 26, 18, 8);
        c.fillStyle = '#d23a2e'; c.fillRect(210, 26, 18, 8);
      }
    });
    [-1, 1].forEach((s) => {
      const d = add(new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.11), physMat({ map: deco, transparent: true, roughness: 0.4, depthWrite: false, side: THREE.DoubleSide })));
      d.position.set(s * 0.152, 0.2, 0.09);
      // a plane turned a quarter round reads left to right from its own side, on either side of the bike
      d.rotation.y = s * Math.PI / 2;
    });
  }

  // ---- exhaust: the header under the engine, then the muffler slung up along the right toward the axle ---
  add(tube([[-0.02, 0.6, 0.27], [-0.04, 0.38, 0.36], [-0.06, 0.13, 0.26], [-0.08, 0.12, 0.0], [-0.13, 0.2, -0.18]], 0.022, mats.grey));
  {
    const a = new THREE.Vector3(-0.15, 0.23, -0.2);
    const b = new THREE.Vector3(-0.165, 0.5, -0.76);
    const muff = new THREE.Group();
    muff.position.copy(a).lerp(b, 0.5);
    muff.lookAt(b.clone().add(new THREE.Vector3().subVectors(b, a)));
    add(muff);
    const len = a.distanceTo(b);
    // muff's local z runs along the exhaust
    const body = new THREE.Mesh(new RoundedBoxGeometry(0.095, 0.115, len, 3, 0.03), mats.gloss);
    muff.add(body);
    const shield = new THREE.Mesh(new RoundedBoxGeometry(0.015, 0.1, len * 0.62, 2, 0.006), mats.alu);
    shield.position.set(-0.054, 0.01, -len * 0.08);
    muff.add(shield);
    const endcap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.05, 20), mats.grey);
    endcap.geometry.rotateX(Math.PI / 2);
    endcap.position.set(0, -0.015, len / 2 + 0.02);
    muff.add(endcap);
  }

  // ---- tank, shrouds, knee panels ---------------------------------------------------------------------
  // tank: the Ninja version has the longer, sharper sports-bike ridge; the other build keeps the Benelli's rounded tank
  const tankProfile = ninja
    ? [[0.43, 0.92], [0.4, 1.015], [0.31, 1.045], [0.19, 1.02], [0.08, 0.96], [-0.01, 0.89], [-0.07, 0.82], [-0.04, 0.75], [0.2, 0.73], [0.38, 0.79]]
    : [[0.42, 0.9], [0.38, 0.965], [0.3, 0.995], [0.2, 0.99], [0.1, 0.955], [0.02, 0.9], [-0.03, 0.85], [-0.02, 0.76], [0.2, 0.74], [0.36, 0.78]];
  add(sideSolid(tankProfile, 0.28, mats.lime, { bevel: 0.06, curve: 6 }));
  // the black spine down the middle of the tank top
  add(sideSolid([[0.4, 0.96], [0.32, 1.035], [0.2, 1.035], [0.1, 1.0], [0.02, 0.945], [0.1, 0.97], [0.2, 1.0], [0.32, 1.0]], 0.07, mats.gloss, { bevel: 0.012 }));
  // fuel cap
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 24), mats.alu)).position.set(0, 1.04, 0.24);
  if (!ninja) {
    // Benelli lion badge on the top of the tank, in front of the cap
    const badge = canvasTex(128, 128, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.beginPath(); c.arc(64, 64, 58, 0, TAU); c.fillStyle = '#d8dadd'; c.fill();
      c.beginPath(); c.arc(64, 64, 48, 0, TAU); c.fillStyle = '#16171a'; c.fill();
      c.fillStyle = '#d8dadd'; c.font = 'bold 60px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('B', 64, 68);
    });
    const b = add(new THREE.Mesh(new THREE.CircleGeometry(0.028, 24), physMat({ map: badge, transparent: true, roughness: 0.3, metalness: 0.4 })));
    b.position.set(0, 1.04, 0.33);
    b.rotation.x = -Math.PI / 2 + 0.25;
  }
  if (ninja) {
    const tankMark = canvasTex(256, 64, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.font = 'bold 40px Arial, sans-serif';
      c.fillStyle = '#101316';
      c.fillText('Kawasaki', 10, 43);
      c.fillStyle = color;
      c.fillRect(14, 50, 176, 5);
    });
    [-1, 1].forEach((s) => {
      const mark = add(new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.042), physMat({ map: tankMark, transparent: true, roughness: 0.35, depthWrite: false, side: THREE.DoubleSide })));
      mark.name = `kawasaki-tank-mark-${s}`;
      mark.position.set(s * 0.144, 0.985, 0.285);
      mark.rotation.y = s * Math.PI / 2;
    });
  }
  if (ninja) {
    // Full side fairings and a tucked black lower pan change the silhouette into a compact classic supersport,
    // rather than leaving the old naked-bike body underneath a green repaint.
    const ninjaWordmark = canvasTex(512, 160, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      // Layered KRT-style slashes like the green graphic across the black fairing in the reference photo.
      c.fillStyle = color;
      c.beginPath(); c.moveTo(0, 124); c.lineTo(98, 35); c.lineTo(122, 35); c.lineTo(48, 132); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(35, 150); c.lineTo(138, 52); c.lineTo(161, 52); c.lineTo(89, 150); c.closePath(); c.fill();
      c.fillStyle = '#c9ef55';
      c.beginPath(); c.moveTo(24, 152); c.lineTo(103, 82); c.lineTo(116, 82); c.lineTo(62, 152); c.closePath(); c.fill();
      c.font = 'italic 900 104px "Brush Script MT", "URW Chancery L", "Segoe Script", cursive';
      c.lineJoin = 'round'; c.lineWidth = 5; c.strokeStyle = '#111316';
      c.strokeText('Ninja', 148, 119);
      c.fillStyle = '#f4f5f2';
      c.fillText('Ninja', 148, 119);
      c.font = 'bold 22px Arial, sans-serif';
      c.fillStyle = '#c1c5c2';
      c.fillText('Kawasaki', 360, 151);
    });
    const gothicSigil = canvasTex(128, 128, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.strokeStyle = '#d8d6dc'; c.lineWidth = 5; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(22, 108); c.lineTo(22, 58); c.quadraticCurveTo(25, 28, 64, 12); c.quadraticCurveTo(103, 28, 106, 58); c.lineTo(106, 108); c.stroke();
      c.beginPath(); c.moveTo(64, 28); c.lineTo(64, 101); c.moveTo(47, 70); c.lineTo(64, 53); c.lineTo(81, 70); c.stroke();
      c.strokeStyle = color; c.lineWidth = 4;
      c.beginPath(); c.arc(64, 76, 18, -1.2, 1.2); c.stroke();
    });
    [-1, 1].forEach((s) => {
      // Broad glossy-black mid-fairing first: this is the defining side silhouette in the reference, not a green naked bike.
      const fairing = add(sideSolid([[0.99, 0.75], [0.94, 0.63], [0.84, 0.54], [0.72, 0.46], [0.56, 0.4], [0.32, 0.38], [-0.16, 0.37], [-0.42, 0.48], [-0.55, 0.66], [-0.49, 0.79], [-0.31, 0.89], [-0.08, 0.95], [0.28, 0.95], [0.58, 0.95], [0.78, 0.9], [0.92, 0.82]], 0.08, mats.gloss, { x: s * 0.17, bevel: 0.014, curve: 5 }));
      fairing.name = `ninja-fairing-${s < 0 ? 'right' : 'left'}`;
      const shoulder = add(sideSolid([[0.64, 0.92], [0.57, 0.99], [0.46, 0.96], [0.35, 0.89], [0.28, 0.82], [0.39, 0.82], [0.51, 0.86], [0.6, 0.85]], 0.025, mats.lime, { x: s * 0.214, bevel: 0.007 }));
      shoulder.name = `ninja-green-shoulder-${s}`;
      add(sideSolid([[0.55, 0.77], [0.45, 0.76], [0.33, 0.69], [0.27, 0.58], [0.38, 0.61], [0.49, 0.68]], 0.022, mats.lime, { x: s * 0.214, bevel: 0.006 }));
      const frontFlank = add(sideSolid([[0.98, 0.76], [0.91, 0.87], [0.82, 0.94], [0.71, 0.96], [0.6, 0.92], [0.69, 0.89], [0.79, 0.85], [0.89, 0.79]], 0.028, mats.lime, { x: s * 0.218, bevel: 0.006 }));
      frontFlank.name = `ninja-green-front-flank-${s}`;
      const lowerFlank = add(sideSolid([[0.92, 0.56], [0.83, 0.58], [0.71, 0.54], [0.57, 0.47], [0.49, 0.47], [0.56, 0.55], [0.71, 0.61], [0.84, 0.62]], 0.024, mats.lime, { x: s * 0.218, bevel: 0.005 }));
      lowerFlank.name = `ninja-green-lower-flank-${s}`;
      const lampHousing = add(sideSolid([[0.99, 0.8], [0.96, 0.83], [0.92, 0.81], [0.92, 0.77], [0.98, 0.74]], 0.016, mats.gloss, { x: s * 0.242, bevel: 0.003 }));
      lampHousing.name = `ninja-side-light-housing-${s}`;
      const sideLamp = add(sideSolid([[0.985, 0.798], [0.96, 0.82], [0.936, 0.804], [0.936, 0.78], [0.979, 0.758]], 0.008, mats.led, { x: s * 0.253, bevel: 0.001 }));
      sideLamp.name = `ninja-side-led-${s}`;
      const lower = add(sideSolid([[0.32, 0.48], [0.17, 0.41], [-0.15, 0.35], [-0.4, 0.43], [-0.53, 0.62], [-0.34, 0.59], [-0.12, 0.53], [0.1, 0.55]], 0.024, mats.gloss, { x: s * 0.22, bevel: 0.006 }));
      lower.name = `ninja-black-lower-cowl-${s}`;
      const w = add(new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.112), physMat({ map: ninjaWordmark, transparent: true, roughness: 0.3, depthWrite: false, side: THREE.DoubleSide })));
      w.name = `ninja-wordmark-${s}`;
      w.position.set(s * 0.212, 0.67, 0.075);
      w.rotation.y = s * Math.PI / 2;
      const sigil = add(new THREE.Mesh(new THREE.PlaneGeometry(0.046, 0.046), physMat({ map: gothicSigil, transparent: true, roughness: 0.38, depthWrite: false, side: THREE.DoubleSide })));
      sigil.name = `gothic-fairing-sigil-${s}`;
      sigil.position.set(s * 0.214, 0.8, 0.38);
      sigil.rotation.y = s * Math.PI / 2;
      add(tube([[s * 0.214, 0.9, 0.54], [s * 0.216, 0.79, 0.4], [s * 0.216, 0.7, 0.29], [s * 0.216, 0.56, 0.2], [s * 0.213, 0.48, -0.04], [s * 0.211, 0.58, -0.32]], 0.0035, mats.rimStripe));
    });
  } else {
    // The Benelli's angular tank shrouds, grey inserts and original wordmark.
    const wordmark = canvasTex(256, 64, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.fillStyle = '#5f646b';
      c.beginPath(); c.moveTo(0, 46); c.lineTo(w, 10); c.lineTo(w, 26); c.lineTo(0, 62); c.closePath(); c.fill();
      c.font = 'italic bold 34px Georgia, serif';
      c.fillStyle = '#26282c';
      c.save(); c.translate(70, 40); c.rotate(-0.16); c.fillText('Benelli', 0, 0); c.restore();
    });
    [-1, 1].forEach((s) => {
      const x = s * 0.185;
      add(sideSolid([[0.42, 0.95], [0.5, 0.82], [0.54, 0.66], [0.46, 0.52], [0.36, 0.47], [0.24, 0.56], [0.12, 0.7], [0.06, 0.82], [0.2, 0.9]], 0.03, mats.lime, { x, bevel: 0.008 }));
      add(sideSolid([[0.52, 0.67], [0.46, 0.53], [0.36, 0.48], [0.25, 0.55], [0.15, 0.67], [0.27, 0.62], [0.4, 0.6]], 0.02, mats.grey, { x: x + s * 0.012, bevel: 0.004 }));
      add(sideSolid([[0.1, 0.79], [-0.04, 0.82], [-0.08, 0.7], [-0.02, 0.6], [0.1, 0.63]], 0.02, mats.gloss, { x: s * 0.15, bevel: 0.006 }));
      const w = add(new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.06), physMat({ map: wordmark, transparent: true, roughness: 0.3, depthWrite: false })));
      w.position.set(x + s * 0.022, 0.71, 0.27);
      w.rotation.y = s * Math.PI / 2;
    });
  }

  // ---- seats and tail ---------------------------------------------------------------------------------
  // rider's seat, low, then the pillion seat stepped up behind it
  add(sideSolid([[0.02, 0.85], [-0.12, 0.815], [-0.3, 0.805], [-0.37, 0.83], [-0.37, 0.75], [0.0, 0.76]], 0.27, mats.seat, { bevel: 0.035, curve: 5 }));
  add(sideSolid([[-0.38, 0.88], [-0.5, 0.895], [-0.66, 0.9], [-0.7, 0.86], [-0.66, 0.82], [-0.38, 0.8]], 0.22, mats.seat, { bevel: 0.03, curve: 5 }));
  if (ninja) {
    // The image's Ninja tail has a vivid green upper cowl, black inset and a sharp rising slash behind the pillion seat.
    const tailCowl = add(sideSolid([[-0.25, 0.83], [-0.42, 0.93], [-0.68, 0.96], [-0.87, 0.88], [-0.92, 0.82], [-0.73, 0.75], [-0.43, 0.72], [-0.25, 0.75]], 0.22, mats.lime, { bevel: 0.018, curve: 5 }));
    tailCowl.name = 'ninja-green-tail-cowl';
    const tailSlash = canvasTex(256, 96, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.fillStyle = color;
      c.beginPath(); c.moveTo(8, 80); c.lineTo(118, 14); c.lineTo(228, 14); c.lineTo(90, 34); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(60, 90); c.lineTo(173, 30); c.lineTo(245, 30); c.lineTo(126, 49); c.closePath(); c.fill();
      c.fillStyle = '#d8dfd7'; c.fillRect(14, 82, 102, 4);
    });
    [-1, 1].forEach((s) => {
      const inset = add(sideSolid([[-0.34, 0.81], [-0.62, 0.85], [-0.83, 0.84], [-0.74, 0.77], [-0.46, 0.75], [-0.3, 0.76]], 0.024, mats.gloss, { x: s * 0.12, bevel: 0.006 }));
      inset.name = `ninja-tail-black-inset-${s}`;
      const graphic = add(new THREE.Mesh(new THREE.PlaneGeometry(0.23, 0.08), physMat({ map: tailSlash, transparent: true, roughness: 0.3, depthWrite: false, side: THREE.DoubleSide })));
      graphic.name = `ninja-tail-graphic-${s}`;
      graphic.position.set(s * 0.134, 0.81, -0.58);
      graphic.rotation.y = s * Math.PI / 2;
      add(tube([[s * 0.132, 0.83, -0.35], [s * 0.134, 0.88, -0.57], [s * 0.122, 0.88, -0.78]], 0.0035, mats.rimStripe));
    });
  } else {
    // Benelli tail cowl: dark side panels that taper to a point under the pillion, a lime pinstripe on each.
    add(sideSolid([[-0.3, 0.8], [-0.7, 0.85], [-0.86, 0.86], [-0.9, 0.82], [-0.7, 0.74], [-0.4, 0.68], [-0.25, 0.7]], 0.2, mats.grey, { bevel: 0.02 }));
    [-1, 1].forEach((s) => {
      add(tube([[s * 0.105, 0.77, -0.32], [s * 0.095, 0.8, -0.6], [s * 0.07, 0.83, -0.86]], 0.004, mats.lime));
    });
  }
  // LED tail light
  add(new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.03, 0.04, 2, 0.01), mats.tail)).position.set(0, 0.83, -0.9);
  // tail tidy: an arm down and back carrying the plate and the indicators
  add(bar([0, 0.76, -0.82], [0, 0.55, -0.99], 0.05, 0.02, mats.gloss));
  {
    const plate = add(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.006), mats.plate));
    plate.position.set(0, 0.5, -1.0);
    plate.rotation.x = 0.25;
    const plateTex = canvasTex(180, 120, (c, w, h) => {
      c.fillStyle = '#f2f2ee'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#1a3a8a'; c.fillRect(0, 0, 26, h);
      c.fillStyle = '#111'; c.font = ninja ? 'bold 34px "Vazirmatn Variable", Vazirmatn, Arial, sans-serif' : 'bold 44px Arial'; c.textAlign = 'center'; c.direction = ninja ? 'rtl' : 'ltr'; c.fillText(ninja ? 'رفاقت' : 'N ❤ D', 104, 76);
    });
    const face = add(new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.11), physMat({ map: plateTex, roughness: 0.5 })));
    face.position.set(0, 0.5, -1.0035);
    face.rotation.set(0.25, Math.PI, 0);
  }
  [-1, 1].forEach((s) => {
    add(rod([s * 0.03, 0.6, -0.95], [s * 0.12, 0.61, -0.97], 0.006, mats.gloss));
    const ind = add(new THREE.Mesh(new RoundedBoxGeometry(0.035, 0.018, 0.03, 2, 0.006), mats.amber));
    ind.position.set(s * 0.13, 0.61, -0.97);
  });

  // ---- footpegs, levers, pillion hangers, side stand --------------------------------------------------
  const pegs = { rider: [], pillion: [] };
  [-1, 1].forEach((s) => {
    const rp = add(rod([s * 0.13, 0.33, -0.12], [s * (ninja ? 0.34 : 0.21), 0.33, -0.12], 0.012, mats.rubber));
    pegs.rider.push(rp);
    add(sideSolid([[-0.06, 0.42], [-0.16, 0.36], [-0.12, 0.3], [-0.02, 0.34]], 0.01, mats.frame, { x: s * 0.135, bevel: 0.002 }));
    // pillion hangers: black brackets down from the subframe, silver pegs
    add(sideSolid([[-0.32, 0.68], [-0.44, 0.44], [-0.5, 0.42], [-0.42, 0.64]], 0.012, mats.frame, { x: s * 0.13, bevel: 0.003 }));
    pegs.pillion.push(add(rod([s * 0.13, 0.43, -0.47], [s * (ninja ? 0.32 : 0.2), 0.43, -0.47], 0.01, mats.alu)));
  });
  add(rod([0.14, 0.33, -0.09], [0.16, 0.36, 0.08], 0.006, mats.alu)); // gear lever (left)
  add(rod([-0.14, 0.33, -0.09], [-0.16, 0.34, 0.08], 0.006, mats.alu)); // brake pedal (right)
  // side stand on the left: a group turned down when parked, up along the frame when riding
  const stand = new THREE.Group();
  stand.position.set(0.13, 0.3, -0.04);
  add(stand);
  stand.add(rod([0, 0, 0], [0, -0.33, 0], 0.011, mats.frame));
  const standFoot = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.01, 0.05), mats.frame);
  standFoot.position.set(0, -0.33, 0);
  stand.add(standFoot);

  // ---- the front: everything that turns with the bars ---------------------------------------------------
  // The steering axis is tilted back by the rake and passes 35 mm behind the fork legs (the fork offset).
  const rake = spec.rake;
  const dir = new THREE.Vector3(0, Math.cos(rake), -Math.sin(rake)); // up the fork
  const back = new THREE.Vector3(0, -Math.sin(rake), -Math.cos(rake)); // behind the fork, square to it
  const axle = new THREE.Vector3(0, FR, FZ);
  const along = (t, offset = 0, x = 0) => axle.clone().addScaledVector(dir, t).addScaledVector(back, offset).setX(x);
  const steerPivot = new THREE.Group();
  steerPivot.position.copy(along(0.62, 0.035));
  steerPivot.rotation.x = -rake;
  model.add(steerPivot);
  const steer = new THREE.Group();
  steerPivot.add(steer);
  // built in the bike's own space first, then handed to `steer` with their world placement kept
  const frontParts = [];
  const fadd = (m) => {
    model.add(m);
    frontParts.push(m);
    return m;
  };

  const frontWheel = buildWheel({ R: FR, rimR: 0.2159, tyreW: ninja ? 0.11 : 0.1, rimW: 0.075, mats, discSide: 1, discR: spec.discR });
  frontWheel.mount.position.copy(axle);
  fadd(frontWheel.mount);
  // fork: silver sliders below, silver stanchions above, black triple clamps
  [-1, 1].forEach((s) => {
    const x = s * 0.082;
    fadd(rod(along(-0.03, 0, x).toArray(), along(0.3, 0, x).toArray(), 0.028, mats.alu, 0.026));
    fadd(rod(along(0.28, 0, x).toArray(), along(0.72, 0, x).toArray(), 0.019, mats.chrome));
    // axle foot
    fadd(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.07), mats.alu)).position.copy(along(0.0, 0, x));
  });
  [0.58, 0.705].forEach((t) => {
    const clamp = fadd(new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.035, 0.09, 2, 0.012), t > 0.6 ? mats.gloss : mats.frame));
    clamp.position.copy(along(t, 0.02));
    clamp.rotation.x = -rake;
  });
  // the front caliper (left, behind the fork) and the fender
  {
    const cal = fadd(new THREE.Mesh(new RoundedBoxGeometry(0.035, 0.09, 0.05, 2, 0.01), mats.gloss));
    cal.position.copy(axle).add(new THREE.Vector3(0.075, 0.085, -0.075));
    cal.rotation.x = 0.8;
    const fender = fadd(new THREE.Mesh(new THREE.CylinderGeometry(FR + 0.03, FR + 0.03, 0.125, 32, 1, true, 0.6, 1.45), mats.limeDouble));
    fender.geometry.rotateZ(Math.PI / 2);
    fender.position.copy(axle);
    // its black inner skirt behind the fork
    const skirt = fadd(new THREE.Mesh(new THREE.CylinderGeometry(FR + 0.028, FR + 0.028, 0.06, 16, 1, true, 2.0, 0.45), physMat({ color: '#18191b', roughness: 0.6, side: THREE.DoubleSide })));
    skirt.geometry.rotateZ(Math.PI / 2);
    skirt.position.copy(axle);
  }
  // Front cowl: the Ninja gets a windscreen and twin slanted LEDs; the Benelli keeps its single angular lamp.
  {
    const c = ninja ? along(0.43, -0.36) : along(0.6, -0.1);
    const hl = new THREE.Group();
    hl.name = ninja ? 'ninja-dual-headlight' : 'benelli-headlight';
    hl.position.copy(c);
    fadd(hl);
    if (ninja) {
      const polygon = (points, depth, material, bevel = 0) => {
        const shape = new THREE.Shape();
        points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
        shape.closePath();
        return new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2 }), material);
      };
      const outer = polygon([[-0.19, 0.13], [-0.12, 0.18], [0.12, 0.18], [0.19, 0.13], [0.205, 0.035], [0.14, -0.08], [0.045, -0.15], [0, -0.17], [-0.045, -0.15], [-0.14, -0.08], [-0.205, 0.035]], 0.075, mats.lime, 0.009);
      outer.name = 'ninja-green-nose';
      outer.position.z = -0.085;
      hl.add(outer);
      const mask = polygon([[-0.15, 0.105], [-0.105, 0.125], [0.105, 0.125], [0.15, 0.105], [0.165, 0.025], [0.11, -0.065], [0.035, -0.115], [0, -0.125], [-0.035, -0.115], [-0.11, -0.065], [-0.165, 0.025]], 0.012, mats.gloss, 0.003);
      mask.name = 'ninja-black-light-mask';
      mask.position.z = -0.003;
      hl.add(mask);
      [-1, 1].forEach((s) => {
        const x = s * 0.078;
        const lamp = polygon([[-0.048, 0.025], [0.035, 0.036], [0.052, 0.015], [0.032, -0.026], [-0.042, -0.02]], 0.004, mats.lens);
        lamp.name = `ninja-led-lens-${s}`;
        lamp.position.set(x, -0.005, 0.011);
        lamp.rotation.z = s * 0.12;
        hl.add(lamp);
        const ledPoints = [[x - 0.045, 0.03, 0.017], [x - 0.015, 0.041, 0.017], [x + 0.025, 0.036, 0.017], [x + 0.045, 0.014, 0.017], [x + 0.025, -0.018, 0.017]]
          .map(([px, py, pz]) => new THREE.Vector3(px, py, pz));
        hl.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ledPoints), 24, 0.0045, 6, false), mats.led));
      });
      const brow = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.13, 0.13, 0.006), new THREE.Vector3(-0.07, 0.15, 0.008), new THREE.Vector3(0, 0.155, 0.009),
        new THREE.Vector3(0.07, 0.15, 0.008), new THREE.Vector3(0.13, 0.13, 0.006),
      ]), 24, 0.005, 6, false), mats.rimStripe);
      brow.name = 'ninja-green-brow-line';
      hl.add(brow);
      const screenMat = physMat({ color: '#53736a', roughness: 0.12, metalness: 0.18, transparent: true, opacity: 0.48, depthWrite: false, side: THREE.DoubleSide, clearcoat: 1 });
      const windscreen = polygon([[-0.16, 0.14], [-0.15, 0.24], [-0.13, 0.34], [-0.09, 0.42], [0, 0.46], [0.09, 0.42], [0.13, 0.34], [0.15, 0.24], [0.16, 0.14]], 0.006, screenMat);
      windscreen.name = 'ninja-smoked-windscreen';
      windscreen.position.z = -0.04;
      windscreen.rotation.x = -0.3;
      hl.add(windscreen);
      const trim = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.16, 0.14, -0.032), new THREE.Vector3(-0.15, 0.24, -0.032), new THREE.Vector3(-0.13, 0.34, -0.032),
        new THREE.Vector3(-0.09, 0.42, -0.032), new THREE.Vector3(0, 0.46, -0.032), new THREE.Vector3(0.09, 0.42, -0.032),
        new THREE.Vector3(0.13, 0.34, -0.032), new THREE.Vector3(0.15, 0.24, -0.032), new THREE.Vector3(0.16, 0.14, -0.032),
      ]), 48, 0.003, 6, false), mats.rimStripe);
      trim.name = 'ninja-windscreen-trim';
      trim.rotation.x = -0.3;
      hl.add(trim);
      [-1, 1].forEach((s) => {
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.07, 8), mats.gloss);
        stalk.rotation.z = Math.PI / 2;
        stalk.position.set(s * 0.17, -0.012, -0.045);
        hl.add(stalk);
        const indicator = new THREE.Mesh(new RoundedBoxGeometry(0.026, 0.016, 0.026, 2, 0.005), mats.amber);
        indicator.position.set(s * 0.198, -0.012, -0.045);
        hl.add(indicator);
      });
    } else {
      const housingShape = new THREE.Shape();
      [[-0.11, 0.07], [0.11, 0.07], [0.12, 0.0], [0.07, -0.09], [0.0, -0.11], [-0.07, -0.09], [-0.12, 0.0]].forEach(([x, y], i) => (i ? housingShape.lineTo(x, y) : housingShape.moveTo(x, y)));
      housingShape.closePath();
      const housing = new THREE.Mesh(new THREE.ExtrudeGeometry(housingShape, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 3 }), mats.gloss);
      housing.position.z = -0.08;
      hl.add(housing);
      const lensShape = new THREE.Shape();
      [[-0.085, 0.045], [0.085, 0.045], [0.093, 0.0], [0.055, -0.07], [0.0, -0.085], [-0.055, -0.07], [-0.093, 0.0]].forEach(([x, y], i) => (i ? lensShape.lineTo(x, y) : lensShape.moveTo(x, y)));
      lensShape.closePath();
      const lens = new THREE.Mesh(new THREE.ShapeGeometry(lensShape), mats.lens);
      lens.position.z = 0.0365;
      hl.add(lens);
      const ledPts = [[-0.1, 0.05], [-0.07, -0.06], [0.0, -0.085], [0.07, -0.06], [0.1, 0.05]].map(([x, y]) => new THREE.Vector3(x, y, 0.039));
      hl.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ledPts), 30, 0.0055, 6, false), mats.led));
      const proj = new THREE.Mesh(new THREE.CircleGeometry(0.026, 24), mats.led);
      proj.position.set(0, -0.015, 0.038);
      hl.add(proj);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.11, 0.006), mats.smoke);
      visor.position.set(0, 0.105, -0.005);
      visor.rotation.x = -0.55;
      hl.add(visor);
      const dash = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.08, 0.03, 2, 0.008), mats.gloss);
      dash.position.set(0, 0.12, -0.1);
      dash.rotation.x = 0.55;
      hl.add(dash);
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.055), mats.screen);
      screen.position.set(0, 0.11, -0.117);
      screen.rotation.set(0.55, Math.PI, 0);
      hl.add(screen);
      [-1, 1].forEach((s) => {
        const st = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.09, 8), mats.gloss);
        st.rotation.z = Math.PI / 2;
        st.position.set(s * 0.15, 0.0, -0.06);
        hl.add(st);
        const ind = new THREE.Mesh(new RoundedBoxGeometry(0.035, 0.018, 0.03, 2, 0.006), mats.amber);
        ind.position.set(s * 0.2, 0.0, -0.06);
        hl.add(ind);
      });
    }
  }
  // handlebar, grips, levers, switchgear, mirrors
  const grips = [];
  {
    const top = along(0.71, 0.02);
    // risers
    [-1, 1].forEach((s) => fadd(rod([s * 0.035, top.y, top.z], [s * 0.035, top.y + (ninja ? 0.035 : 0.05), top.z - 0.02], 0.014, mats.gloss)));
    const barY = top.y + (ninja ? 0.025 : 0.055);
    const barZ = top.z - 0.02;
    const barPts = [[-0.385, barY - 0.015, barZ - 0.06], [-0.26, barY - 0.005, barZ - 0.035], [-0.12, barY + 0.005, barZ - 0.005], [0, barY + 0.008, barZ], [0.12, barY + 0.005, barZ - 0.005], [0.26, barY - 0.005, barZ - 0.035], [0.385, barY - 0.015, barZ - 0.06]];
    fadd(tube(barPts, 0.011, mats.gloss, { segments: 40 }));
    [-1, 1].forEach((s) => {
      // grip, bar-end weight, switch block, lever
      const g0 = [s * 0.27, barY - 0.006, barZ - 0.04];
      const g1 = [s * 0.385, barY - 0.015, barZ - 0.06];
      fadd(rod(g0, g1, 0.017, mats.rubber));
      fadd(rod(g1, [s * 0.4, barY - 0.016, barZ - 0.063], 0.016, mats.alu));
      fadd(new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.04, 0.045, 2, 0.01), mats.gloss)).position.set(s * 0.245, barY, barZ - 0.03);
      fadd(tube([[s * 0.24, barY + 0.01, barZ + 0.0], [s * 0.3, barY + 0.012, barZ + 0.035], [s * 0.38, barY + 0.005, barZ + 0.03]], 0.0055, mats.alu));
      // Short, cowl-mounted mirrors on the Ninja; the Benelli keeps its taller stalks.
      const m0 = [s * 0.2, barY + 0.01, barZ - 0.01];
      const m1 = ninja ? [s * 0.3, barY + 0.105, barZ + 0.095] : [s * 0.27, spec.height - 0.06, barZ - 0.04];
      const mirrorY = ninja ? barY + 0.11 : spec.height - 0.032;
      const mirrorZ = ninja ? barZ + 0.09 : barZ - 0.05;
      fadd(tube([m0, [s * 0.25, barY + (ninja ? 0.055 : 0.06), barZ + (ninja ? 0.04 : -0.02)], m1], ninja ? 0.005 : 0.006, mats.gloss));
      const head = fadd(new THREE.Mesh(new THREE.SphereGeometry(ninja ? 0.038 : 0.05, 20, 12), mats.gloss));
      head.scale.set(ninja ? 1.45 : 1.35, 0.62, 0.32);
      head.position.set(s * (ninja ? 0.31 : 0.3), mirrorY, mirrorZ);
      head.rotation.z = s * 0.18;
      const glass = fadd(new THREE.Mesh(new THREE.CircleGeometry(ninja ? 0.034 : 0.045, 20), mats.chrome));
      glass.scale.set(1.3, 0.55, 1);
      glass.position.set(s * (ninja ? 0.31 : 0.3), mirrorY, mirrorZ - (ninja ? 0.018 : 0.018));
      glass.rotation.y = Math.PI;
      // the point the rider's hand closes on
      const grip = new THREE.Object3D();
      grip.position.set(s * 0.33, barY - 0.01, barZ - 0.05);
      fadd(grip);
      grips[s < 0 ? 0 : 1] = grip; // [right, left]
    });
  }

  // hand the front over to the steering group, keeping where each part is
  model.updateMatrixWorld(true);
  frontParts.forEach((m) => steer.attach(m));

  // ---- shadows ------------------------------------------------------------------------------------------
  group.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = false;
    }
  });

  // ---- pose -------------------------------------------------------------------------------------------
  let standOut = 1;
  function setStand(on) {
    standOut = on ? 1 : 0;
  }
  const PARK_LEAN = -0.13; // on its side stand it leans about 7 degrees to the left (+x)
  let standAmount = 1;

  /** Place it: { x, z, heading, lean, steer, frontSpin, rearSpin }; `dt` eases the stand. */
  function pose(p, dt = 0) {
    standAmount += (standOut - standAmount) * (dt ? Math.min(1, dt * 6) : 1);
    group.position.set(p.x, 0, p.z);
    group.rotation.set(0, p.heading, (p.lean ?? 0) + PARK_LEAN * standAmount);
    steer.rotation.y = -(p.steer ?? 0);
    frontWheel.spin.rotation.x = p.frontSpin ?? 0;
    rear.spin.rotation.x = p.rearSpin ?? 0;
    // the stand swings from tucked up along the frame (pointing back) to down and out to the ground
    stand.rotation.set(THREE.MathUtils.lerp(1.45, -0.22, standAmount), 0, THREE.MathUtils.lerp(0, -0.42, standAmount));
  }

  return {
    group,
    model,
    spec,
    pose,
    setStand,
    grips, // [right, left]: Object3Ds at the grips, turning with the bars
    pegs,
    // seat points in the bike's space, for the riders: where the rider's and the pillion's hips go
    seats: {
      rider: new THREE.Vector3(0, 0.83, -0.16),
      pillion: new THREE.Vector3(0, 0.9, -0.53),
    },
    parkLean: PARK_LEAN,
  };
}
