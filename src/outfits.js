// What they wear in a photo they have walked into (edition.trips, src/memory-trips.js). In the castle she is the
// princess in her gown and tiara and he is in his coat and bow tie; in the place a photo was taken they wear what
// they wore that day -- his red down jacket on the mountain, her long beige parka, his grey-green zip jacket in the
// fog, his blue T-shirt in the spring, his white linen shirt in the street, her scarf.
//
// An outfit is data (see `places[id].outfit` in src/nazi-content.js):
//
//   her: { top, sleeves?, hem?, coat?: { color, length }, trousers, shoes, collar?: { color, fur? }, zip?,
//          trim?, scarf?: { a, b } }
//   him: { top, gradient?: [topColour, bottomColour], sleeves?, short?, quilt?, leather?, collar?, hood?, zip?,
//          cuffs?, open?, trousers, shoes, print? }
//
// Colours are CSS strings. Everything here is pure building: the geometry and materials for one outfit, made once
// and kept. The couple (src/characters.js, setOutfit) hides the gown's and the coat's own parts, swaps the
// materials of what stays (the bodice, the sleeves, the torso, the trousers) and adds these.
import * as THREE from 'three';
import { physMat } from './charmats.js';

const hasDocument = () => typeof document !== 'undefined';

// a vertical gradient for a garment (his fog jacket: dark at the shoulders, washed grey at the hem)
function gradientTexture(top, bottom) {
  if (!hasDocument()) return null;
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, top);
  g.addColorStop(0.38, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// a black-and-white woven scarf (a keffiyeh-like check)
function checkTexture(a, b) {
  if (!hasDocument()) return null;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = b;
  ctx.fillRect(0, 0, 64, 64);
  ctx.strokeStyle = a;
  ctx.lineWidth = 3;
  for (let i = -64; i < 128; i += 10) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 64, 64); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i + 64, 0); ctx.lineTo(i, 64); ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 1);
  return t;
}

const cloth = (color, extra = {}) => physMat({ color, roughness: 0.78, sheen: 0.35, sheenColor: new THREE.Color('#ffffff'), sheenRoughness: 0.7, ...extra });
const puffer = (color) => physMat({ color, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.45, sheen: 0.5, sheenColor: new THREE.Color('#ffd2d2'), sheenRoughness: 0.4 });
const fur = (color) => physMat({ color, roughness: 0.95, sheen: 1, sheenColor: new THREE.Color('#ffffff'), sheenRoughness: 0.9 });
const denim = (color) => physMat({ color, roughness: 0.85, sheen: 0.25, sheenColor: new THREE.Color('#9fb4d6'), sheenRoughness: 0.8 });
const leather = (color) => physMat({ color, roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.3 });

function mesh(geo, mat, parent, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

/**
 * Her side of an outfit, in her body's own units (the body group is scaled: her waist is at 1.1, the bodice runs
 * 1.11 .. 1.66, the neck is at 1.72, the feet are at y 0.06, x +-0.14).
 */
export function buildHerOutfit(spec) {
  const group = new THREE.Group();
  group.name = 'her-outfit';
  const top = cloth(spec.top);
  const mats = {
    top,
    sleeves: spec.sleeves ? cloth(spec.sleeves) : top,
    trousers: denim(spec.trousers ?? '#2b3344'),
    shoes: leather(spec.shoes ?? '#1d1b1a'),
  };
  // the hips: a short block in the trousers, from under the bodice down to where the legs leave it
  const hips = mesh(new THREE.CylinderGeometry(0.3, 0.27, 0.3, 20), mats.trousers, group, 0, 0.98, 0);
  hips.scale.z = 0.82;
  // the legs: thigh and shin on each side, placed every frame from the hip to the foot (see poseHerLegs)
  const legGeo = new THREE.CylinderGeometry(1, 0.88, 1, 12);
  const legs = [-1, 1].map(() => ({
    thigh: mesh(legGeo, mats.trousers, group),
    shin: mesh(legGeo, mats.trousers, group),
  }));
  // a top that comes down over the hips (a hoodie, a vest), or a long coat to the knee that folds when she sits
  let coatPivot = null;
  if (spec.coat) {
    coatPivot = new THREE.Group();
    coatPivot.position.y = 1.12;
    group.add(coatPivot);
    const L = spec.coat.length ?? 0.62;
    const prof = [
      new THREE.Vector2(0.0, -L), new THREE.Vector2(0.4, -L), new THREE.Vector2(0.37, -L * 0.55),
      new THREE.Vector2(0.33, -0.08), new THREE.Vector2(0.315, 0.02), new THREE.Vector2(0.0, 0.02),
    ];
    const coatMat = cloth(spec.coat.color ?? spec.top, { side: THREE.DoubleSide });
    mats.coat = coatMat;
    const coat = mesh(new THREE.LatheGeometry(prof, 40), coatMat, coatPivot);
    coat.scale.z = 0.86;
    // the opening down the front, a darker line, and two pockets
    mesh(new THREE.BoxGeometry(0.025, L, 0.02), cloth(spec.zip ?? '#5b4c3c'), coatPivot, 0, -L / 2, 0.335);
    [-1, 1].forEach((s) => mesh(new THREE.BoxGeometry(0.13, 0.035, 0.02), cloth(spec.zip ?? '#5b4c3c'), coatPivot, s * 0.19, -L * 0.42, 0.315));
  } else if (spec.hem) {
    const hem = mesh(new THREE.CylinderGeometry(0.31, 0.325, 0.2, 22), mats.top, group, 0, 1.03, 0);
    hem.scale.z = 0.82;
  }
  // a zip down the front of the bodice
  if (spec.zip) mesh(new THREE.BoxGeometry(0.022, 0.54, 0.02), cloth(spec.zip), group, 0, 1.38, 0.252);
  // green trim down both sides of the front (her spring vest)
  if (spec.trim) [-1, 1].forEach((s) => mesh(new THREE.BoxGeometry(0.03, 0.5, 0.02), cloth(spec.trim), group, s * 0.12, 1.38, 0.243));
  // a collar: a soft fur hood round her neck (the parka), a fleece lining (the vest), or a hood (the hoodie)
  if (spec.collar) {
    const m = spec.collar.fur ? fur(spec.collar.color) : cloth(spec.collar.color);
    const collar = mesh(new THREE.TorusGeometry(0.17, spec.collar.fur ? 0.075 : 0.055, 10, 26), m, group, 0, 1.66, -0.01);
    collar.rotation.x = Math.PI / 2;
    collar.scale.set(1, 0.9, 1);
  }
  // her scarf: wound round the neck, the ends hanging down her front
  if (spec.scarf) {
    const map = checkTexture(spec.scarf.a, spec.scarf.b);
    const m = cloth('#ffffff', { map, side: THREE.DoubleSide });
    const wrap = mesh(new THREE.TorusGeometry(0.16, 0.07, 10, 26), m, group, 0, 1.66, 0);
    wrap.rotation.x = Math.PI / 2;
    const end = mesh(new THREE.BoxGeometry(0.14, 0.36, 0.04), m, group, 0.08, 1.46, 0.27);
    end.rotation.z = -0.12;
    const end2 = mesh(new THREE.BoxGeometry(0.12, 0.28, 0.04), m, group, -0.06, 1.5, 0.275);
    end2.rotation.z = 0.18;
  }
  return { group, mats, legs, coatPivot };
}

const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();
const tmpK = new THREE.Vector3();
const tmpD = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/** Lay a unit cylinder from `a` to `b` (in its parent's space), `r` thick. */
export function placeLimb(m, a, b, r) {
  tmpD.subVectors(b, a);
  const len = Math.max(1e-4, tmpD.length());
  m.position.addVectors(a, b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(UP, tmpD.divideScalar(len));
  m.scale.set(r, len, r);
}

/**
 * The knee of a leg of two equal bones `bone` long from `hip` to `foot`, bent forward (+z): the two-bone answer in
 * the leg's own plane. When the foot is further than the leg can reach, the leg is straight.
 */
export function kneeOf(hip, foot, bone, out) {
  tmpD.subVectors(foot, hip);
  const d = tmpD.length();
  out.addVectors(hip, foot).multiplyScalar(0.5);
  if (d >= bone * 2 || d < 1e-5) return out;
  const h = Math.sqrt(bone * bone - (d / 2) * (d / 2));
  // perpendicular to hip->foot in the y-z plane, pointing forward
  let py = -tmpD.z;
  let pz = tmpD.y;
  if (pz < 0) { py = -py; pz = -pz; }
  const pl = Math.hypot(py, pz) || 1;
  out.y += (py / pl) * h;
  out.z += (pz / pl) * h;
  return out;
}

const HER_HIP_X = 0.125;
const HER_BONE = 0.47;
/** Her legs, from her hips to her feet as the walk (or the seat) has put them this frame. */
export function poseHerLegs(outfit, feet, seated) {
  outfit.legs.forEach((leg, i) => {
    const f = feet[i].position;
    tmpA.set(i === 0 ? -HER_HIP_X : HER_HIP_X, THREE.MathUtils.lerp(0.97, 0.86, seated), THREE.MathUtils.lerp(0, 0.04, seated));
    tmpB.set(f.x, f.y + 0.02, f.z - 0.05);
    kneeOf(tmpA, tmpB, HER_BONE, tmpK);
    placeLimb(leg.thigh, tmpA, tmpK, 0.088);
    placeLimb(leg.shin, tmpK, tmpB, 0.072);
  });
  if (outfit.coatPivot) {
    // the coat folds over her lap when she sits, instead of standing through the seat
    outfit.coatPivot.scale.y = 1 - 0.52 * seated;
    outfit.coatPivot.scale.z = 1 + 0.55 * seated;
    outfit.coatPivot.position.z = 0.06 * seated;
  }
}

/**
 * His side of an outfit, in his body's units (the torso capsule is 0.27 round, centred at y 1.05, from 0.51 to 1.59;
 * the neck is at 1.6; the shoulders at +-0.34, 1.35).
 */
export function buildHisOutfit(spec) {
  const group = new THREE.Group();
  group.name = 'his-outfit';
  const gradient = spec.gradient ? gradientTexture(spec.gradient[0], spec.gradient[1]) : null;
  const topColor = gradient ? '#ffffff' : spec.top;
  const top = spec.quilt ? puffer(topColor) : spec.leather ? leather(topColor) : cloth(topColor, gradient ? { map: gradient } : {});
  const mats = {
    top,
    sleeves: spec.sleeves ? (spec.quilt ? puffer(spec.sleeves) : cloth(spec.sleeves)) : top,
    trousers: denim(spec.trousers ?? '#2b3344'),
    shoes: leather(spec.shoes ?? '#1d1b1a'),
  };
  // a down jacket: the quilted bands round the body, a little proud of it
  if (spec.quilt) {
    const q = puffer(spec.quilt);
    [0.62, 0.8, 0.98, 1.16, 1.34].forEach((y) => {
      const r = mesh(new THREE.TorusGeometry(0.272, 0.013, 6, 40), q, group, 0, y, 0);
      r.rotation.x = Math.PI / 2;
    });
  }
  // a stand-up collar (the jacket), or a hood's lining lying round the neck (the zip jacket)
  if (spec.collar || spec.hood) {
    const m = cloth(spec.hood ?? spec.collar);
    const collar = mesh(new THREE.TorusGeometry(0.15, spec.hood ? 0.06 : 0.05, 10, 26), m, group, 0, 1.52, -0.01);
    collar.rotation.x = Math.PI / 2;
    if (spec.hood) {
      // the hood itself, folded down at the back
      const hood = mesh(new THREE.SphereGeometry(0.17, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), cloth(spec.top ?? spec.gradient?.[0] ?? '#444'), group, 0, 1.44, -0.2);
      hood.scale.set(1.15, 0.7, 0.75);
      hood.rotation.x = Math.PI * 0.62;
    }
  }
  if (spec.zip) mesh(new THREE.BoxGeometry(0.022, 0.92, 0.02), cloth(spec.zip), group, 0, 1.04, 0.276);
  // a stripe of the zip's colour down each sleeve (his fog jacket has green piping)
  // a shirt open at the collar: two collar points and the skin of his throat in the V
  if (spec.open) {
    [-1, 1].forEach((s) => {
      const p = mesh(new THREE.BoxGeometry(0.1, 0.13, 0.018), cloth(spec.top), group, s * 0.09, 1.46, 0.215);
      p.rotation.z = s * -0.6;
      p.rotation.x = -0.35;
    });
    // a few buttons down the placket
    const btn = cloth('#e8e2d4');
    [1.3, 1.16, 1.02, 0.88].forEach((y) => mesh(new THREE.SphereGeometry(0.011, 8, 6), btn, group, 0, y, 0.276));
    mesh(new THREE.BoxGeometry(0.016, 0.82, 0.01), cloth(spec.top), group, 0, 1.0, 0.273);
  }
  // a small white print on a T-shirt
  if (spec.print) {
    const p = mesh(new THREE.CircleGeometry(0.06, 16), cloth(spec.print), group, 0.1, 1.2, 0.272);
    p.scale.set(1, 0.8, 1);
  }
  // ribbed cuffs at the wrists
  let cuffMat = null;
  if (spec.cuffs) cuffMat = cloth(spec.cuffs);
  return { group, mats, cuffMat, short: !!spec.short };
}
