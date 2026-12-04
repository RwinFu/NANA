// A black IKCO Dena, parked in the middle of the long road (the plain, src/memory-worlds.js): made in code like
// everything else in the places -- a side profile pushed out to the car's width with rounded edges, the nose and
// tail drawn in a little from above, the cabin leaning in, then the glass, the chrome grille with the lion on it,
// the swept headlights, the red tail lamps, an Iranian plate front and back, and the wheels on silver rims.
// Its own +z is its nose; about 4.5 m long, 1.72 m wide and 1.45 m high, standing on y 0.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

export const DENA = Object.freeze({ length: 4.56, width: 1.72, height: 1.45, wheelbase: 2.67, wheel: 0.31 });

const FRONT_AXLE = 1.36;
const REAR_AXLE = FRONT_AXLE - DENA.wheelbase;

/** The body's side profile, (z, y) in metres with the nose at +z, the wheel arches cut out of its foot. */
export function bodyProfile() {
  const s = new THREE.Shape();
  s.moveTo(2.12, 0.24);
  s.lineTo(1.82, 0.24);
  s.absarc(FRONT_AXLE, 0.33, 0.43, 0, Math.PI, false);
  s.lineTo(REAR_AXLE + 0.43, 0.24);
  s.absarc(REAR_AXLE, 0.33, 0.43, 0, Math.PI, false);
  s.lineTo(-2.18, 0.26);
  s.lineTo(-2.27, 0.45);
  s.lineTo(-2.26, 0.72);
  s.lineTo(-2.2, 0.9);
  s.lineTo(-2.08, 0.97);
  s.lineTo(-1.8, 0.99);
  s.lineTo(-1.45, 0.98);
  s.lineTo(-0.3, 0.955);
  s.lineTo(0.95, 0.93);
  s.lineTo(1.3, 0.905);
  s.lineTo(1.7, 0.87);
  s.lineTo(1.98, 0.82);
  s.lineTo(2.17, 0.76);
  s.lineTo(2.27, 0.62);
  s.lineTo(2.28, 0.42);
  s.lineTo(2.12, 0.24);
  return s;
}

// The glasshouse: windscreen, roof and the long back window, (z, y)
const CABIN = Object.freeze({ screenFoot: [1.02, 0.9], roofFront: [0.24, 1.39], roofBack: [-0.86, 1.41], rearFoot: [-1.62, 0.96] });

function cabinProfile() {
  const s = new THREE.Shape();
  s.moveTo(CABIN.screenFoot[0], 0.86);
  s.lineTo(...CABIN.screenFoot);
  s.lineTo(...CABIN.roofFront);
  s.lineTo(-0.25, 1.43);
  s.lineTo(...CABIN.roofBack);
  s.lineTo(...CABIN.rearFoot);
  s.lineTo(CABIN.rearFoot[0], 0.86);
  s.lineTo(CABIN.screenFoot[0], 0.86);
  return s;
}

/** A profile pushed out to `depth` either side of x 0 with rounded edges, turned so the profile's x is the car's z. */
function sideOn(shape, depth, bevel) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth, curveSegments: 14, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.75, bevelSegments: 3,
  });
  g.translate(0, 0, -depth / 2);
  g.rotateY(-Math.PI / 2); // the profile's x becomes z, its depth becomes x
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  return g;
}

/** How far the body is drawn in at `z` seen from above: the nose and the tail are narrower than the doors. */
export function plan(z) {
  if (z > 1.55) return 1 - 0.1 * Math.pow((z - 1.55) / 0.78, 2);
  if (z < -1.7) return 1 - 0.075 * Math.pow((-1.7 - z) / 0.63, 2);
  return 1;
}

function shape(g, fn) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const [x, y] = fn(p.getX(i), p.getY(i), p.getZ(i));
    p.setX(i, x);
    p.setY(i, y);
  }
  return toCreasedNormals(g, 0.62);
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

function shadowTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d');
  // an ellipse, fading out before every edge of the square it is drawn in
  ctx.scale(1, 2);
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, 'rgba(0,0,0,0.6)');
  g.addColorStop(0.6, 'rgba(0,0,0,0.38)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/** The car: a group standing on y 0, its nose at +z. */
export function buildDena({ paint = '#0c0d10' } = {}) {
  const car = new THREE.Group();
  car.name = 'dena';
  const body = new THREE.MeshPhongMaterial({ color: paint, specular: '#7d8691', shininess: 80 });
  // tinted, but a shade lighter than the paint, so the windows read on a black car
  const glass = new THREE.MeshPhongMaterial({ color: '#2a3442', specular: '#c9d8e6', shininess: 120 });
  const chrome = new THREE.MeshPhongMaterial({ color: '#c5cad1', specular: '#ffffff', shininess: 100 });
  const black = new THREE.MeshLambertMaterial({ color: '#0a0a0b' });
  const trim = new THREE.MeshPhongMaterial({ color: '#16171a', specular: '#2a2d33', shininess: 30 });
  const lamp = new THREE.MeshPhongMaterial({ color: '#e6edf5', specular: '#ffffff', shininess: 120, emissive: '#5a636e' });
  const red = new THREE.MeshPhongMaterial({ color: '#b3141b', specular: '#ff9a9a', shininess: 90, emissive: '#3a0406' });
  const amber = new THREE.MeshLambertMaterial({ color: '#e08a1e', emissive: '#3a2000' });
  const plateMat = new THREE.MeshLambertMaterial({ map: plateTexture() });

  // the body: the profile at full width (1.56 + the rounded edges), drawn in at the nose and the tail
  const shell = shape(sideOn(bodyProfile(), 1.56, 0.08), (x, y, z) => [x * plan(z), y]);
  car.add(new THREE.Mesh(shell, body));
  // the cabin, narrower than the shoulders and leaning in towards the roof
  const lean = (y) => 1 - Math.max(0, y - 0.95) * 0.32;
  const cabin = shape(sideOn(cabinProfile(), 1.24, 0.07), (x, y, z) => [x * lean(y) * plan(z), y]);
  car.add(new THREE.Mesh(cabin, body));

  // the glass: a pane laid on each slope of the cabin, and the side windows either side of the B pillar
  const pane = (a, b, width, inset) => {
    const dz = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dz, dy);
    const n = new THREE.Vector3(0, -dz, dy).normalize(); // out of the slope
    if (n.y < 0) n.negate();
    const m = new THREE.Mesh(new THREE.PlaneGeometry(width, len * inset), glass);
    const mid = new THREE.Vector3(0, (a[1] + b[1]) / 2, (a[0] + b[0]) / 2).addScaledVector(n, 0.06);
    m.position.copy(mid);
    m.lookAt(mid.clone().add(n)); // its width across the car, its height along the slope
    return m;
  };
  const screenTop = (y) => lean(y);
  car.add(pane(CABIN.screenFoot, CABIN.roofFront, 1.22 * screenTop(1.15), 0.9));
  car.add(pane(CABIN.roofBack, CABIN.rearFoot, 1.2 * screenTop(1.15), 0.86));
  const window = (pts, side) => {
    const s = new THREE.Shape();
    s.moveTo(pts[0][0], pts[0][1]);
    pts.slice(1).forEach(([z, y]) => s.lineTo(z, y));
    const g = new THREE.ShapeGeometry(s);
    g.rotateY(side > 0 ? Math.PI / 2 : -Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i += 1) {
      const y = p.getY(i);
      const z = p.getZ(i);
      p.setX(i, side * (0.69 * lean(y) * plan(z) + 0.012));
    }
    g.computeVertexNormals();
    return new THREE.Mesh(g, glass);
  };
  [1, -1].forEach((side) => {
    // the rotation by +-PI/2 about y maps the shape's x to -+z: give it the points with z mirrored to match
    const f = side > 0 ? -1 : 1;
    const front = [[0.8, 0.99], [0.22, 1.34], [-0.04, 1.355], [-0.04, 0.99]].map(([z, y]) => [z * f, y]);
    const rear = [[-0.16, 0.99], [-0.16, 1.36], [-0.74, 1.365], [-1.22, 1.0]].map(([z, y]) => [z * f, y]);
    car.add(window(front, side), window(rear, side));
  });

  // the nose: the chrome grille with the lion, the headlights swept back to the wings, the bumper's intake
  const nose = new THREE.Group();
  nose.position.set(0, 0.69, 2.27);
  nose.rotation.x = -0.6;
  car.add(nose);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.05), black);
  nose.add(grille);
  for (let i = 0; i < 3; i += 1) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.016, 0.06), chrome);
    bar.position.set(0, -0.045 + i * 0.045, 0.005);
    nose.add(bar);
  }
  const lion = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 18), chrome);
  lion.rotation.x = Math.PI / 2;
  lion.position.set(0, 0.0, 0.03);
  nose.add(lion);
  [1, -1].forEach((side) => {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.14, 0.08), lamp);
    head.position.set(side * 0.52, 0.005, -0.005);
    head.rotation.y = side * 0.14;
    nose.add(head);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.02, 0.085), chrome);
    brow.position.set(side * 0.52, 0.078, -0.005);
    brow.rotation.y = side * 0.14;
    nose.add(brow);
    const indicator = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.065), amber);
    indicator.position.set(side * 0.7, -0.02, -0.07);
    indicator.rotation.y = side * 0.5;
    nose.add(indicator);
  });
  // the bumper: a wide black intake with a chrome lip, fog lamps at its corners, the plate over it
  const intake = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.14, 0.06), black);
  intake.position.set(0, 0.35, 2.27);
  car.add(intake);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.018, 0.065), chrome);
  lip.position.set(0, 0.425, 2.315);
  car.add(lip);
  [1, -1].forEach((side) => {
    const fog = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 16), lamp);
    fog.rotation.x = Math.PI / 2;
    fog.position.set(side * 0.62, 0.36, 2.27);
    car.add(fog);
  });
  const plateFront = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.114), plateMat);
  plateFront.position.set(0, 0.5, 2.352);
  car.add(plateFront);

  // the tail: the red lamps at the corners, a chrome strip over the plate on the boot lid, the plate
  [1, -1].forEach((side) => {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.15, 0.06), red);
    tail.position.set(side * 0.55, 0.8, -2.3);
    tail.rotation.y = -side * 0.1;
    car.add(tail);
    const reverse = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.065), lamp);
    reverse.position.set(side * 0.4, 0.75, -2.315);
    car.add(reverse);
  });
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.03, 0.04), chrome);
  strip.position.set(0, 0.74, -2.315);
  car.add(strip);
  const plateBack = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.114), plateMat);
  plateBack.position.set(0, 0.6, -2.345);
  plateBack.rotation.y = Math.PI;
  car.add(plateBack);
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.05, 0.05), trim);
  rearBumper.position.set(0, 0.38, -2.3);
  car.add(rearBumper);

  // the mirrors, the door handles, a dark sill along each side
  [1, -1].forEach((side) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.07), body);
    arm.position.set(side * 0.76, 0.98, 0.7);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.17), body);
    mirror.position.set(side * 0.86, 1.0, 0.68);
    mirror.rotation.y = side * 0.18;
    car.add(arm, mirror);
    [0.18, -0.9].forEach((z) => {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.16), chrome);
      handle.position.set(side * 0.875, 0.82, z);
      car.add(handle);
    });
    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.07, 1.86), trim);
    sill.position.set(side * 0.85, 0.29, (FRONT_AXLE + REAR_AXLE) / 2);
    car.add(sill);
  });

  // the wheels: black tyres on five-spoke silver rims
  const tyreGeo = new THREE.CylinderGeometry(DENA.wheel, DENA.wheel, 0.21, 24);
  tyreGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.012, 20);
  rimGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.02, 12);
  hubGeo.rotateZ(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.014, 0.17, 0.05);
  spokeGeo.translate(0, 0.09, 0);
  const rimDark = new THREE.MeshLambertMaterial({ color: '#2b2e33' });
  const tyre = new THREE.MeshLambertMaterial({ color: '#141414' });
  [[FRONT_AXLE, 1], [FRONT_AXLE, -1], [REAR_AXLE, 1], [REAR_AXLE, -1]].forEach(([z, side]) => {
    const wheel = new THREE.Group();
    wheel.position.set(side * 0.755, DENA.wheel, z);
    wheel.add(new THREE.Mesh(tyreGeo, tyre));
    const face = new THREE.Group();
    face.position.x = side * 0.106;
    const disc = new THREE.Mesh(rimGeo, rimDark);
    face.add(disc);
    for (let k = 0; k < 5; k += 1) {
      const spoke = new THREE.Mesh(spokeGeo, chrome);
      spoke.position.x = side * 0.006;
      spoke.rotation.x = (k / 5) * Math.PI * 2;
      face.add(spoke);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.014, 6, 24), chrome);
    ring.rotation.y = Math.PI / 2;
    ring.position.x = side * 0.006;
    const hub = new THREE.Mesh(hubGeo, chrome);
    hub.position.x = side * 0.01;
    face.add(ring, hub);
    wheel.add(face);
    car.add(wheel);
  });

  // a soft shadow under it, so it stands on the road rather than floating over it
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 5.6),
    new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, color: '#000000' }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  shadow.renderOrder = -1;
  car.add(shadow);
  return car;
}
