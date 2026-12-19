import { illuminateLetter } from './nocturnal-tracery.js';
import * as THREE from 'three';

function shape(points) {
  const s = new THREE.Shape();
  s.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) s.lineTo(x, y);
  s.closePath();
  return s;
}

const ENVELOPE_STYLES = Object.freeze({
  storybook: Object.freeze({
    body: '#f2e3db', left: '#ead7d4', right: '#f0dedb', front: '#f8ece6', flap: '#e6bcc6', seam: '#bf929c',
    seal: '#a8576d', waxBack: '#8d4257', trim: '#d2a58f', rough: '#9a4c60', crack: '#4a1f2c', emblem: 'heart',
  }),
  'moonlit-birthday': Object.freeze({
    // Pastel goth rather than pure black: moonlit plum paper, silver-lilac edges, and candle-gold accents.
    body: '#494254', left: '#40394e', right: '#51475e', front: '#5a4c65', flap: '#5e4a63', seam: '#bcb0cc',
    seal: '#8d4162', waxBack: '#642942', trim: '#d0cbe0', rough: '#59233e', crack: '#2b182d', emblem: 'crescent',
    birthdayStamp: true, stampPaper: '#b8a9ca', stampField: '#44394f', stampTrim: '#ded6e8',
    stampAccent: '#d7c6e8', candleA: '#bd779a', candleB: '#b4abc9', candleFlame: '#ffd09b', star: '#f2d4a4',
  }),
});

function roundedRect(width, height, radius) {
  const hw = width / 2;
  const hh = height / 2;
  const r = Math.min(radius, hw, hh);
  const s = new THREE.Shape();
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  s.closePath();
  return s;
}

function crescentShape(scale = 1) {
  const s = new THREE.Shape();
  s.moveTo(0.08 * scale, 0.16 * scale);
  s.bezierCurveTo(-0.1 * scale, 0.16 * scale, -0.17 * scale, 0.02 * scale, -0.11 * scale, -0.1 * scale);
  s.bezierCurveTo(-0.08 * scale, -0.16 * scale, 0.01 * scale, -0.19 * scale, 0.1 * scale, -0.14 * scale);
  s.bezierCurveTo(0.01 * scale, -0.12 * scale, -0.03 * scale, -0.06 * scale, -0.03 * scale, 0.01 * scale);
  s.bezierCurveTo(-0.03 * scale, 0.09 * scale, 0.01 * scale, 0.14 * scale, 0.08 * scale, 0.16 * scale);
  s.closePath();
  return s;
}

function sparkleShape(outer = 0.035, inner = 0.014) {
  const s = new THREE.Shape();
  for (let i = 0; i < 8; i += 1) {
    const angle = -Math.PI / 2 + i * Math.PI / 4;
    const radius = i % 2 === 0 ? outer : inner;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
  }
  s.closePath();
  return s;
}

function candleFlameShape(width, height) {
  const hw = width / 2;
  const hh = height / 2;
  const s = new THREE.Shape();
  s.moveTo(0, -hh);
  s.bezierCurveTo(-hw * 0.95, -hh * 0.1, -hw * 0.85, hh * 0.45, 0, hh);
  s.bezierCurveTo(hw * 0.85, hh * 0.45, hw * 0.95, -hh * 0.1, 0, -hh);
  s.closePath();
  return s;
}

function addBirthdayStamp(root, width, height, theme, geo, mat) {
  const stamp = new THREE.Group();
  stamp.name = 'birthday-postage-stamp';
  stamp.position.set(-width * 0.29, height * 0.3, 0.062);
  root.add(stamp);

  const stampWidth = 0.62;
  const stampHeight = 0.68;
  const paperMat = mat(new THREE.MeshStandardMaterial({ color: theme.stampPaper, roughness: 0.78, side: THREE.DoubleSide }));
  const fieldMat = mat(new THREE.MeshStandardMaterial({ color: theme.stampField, roughness: 0.84, side: THREE.DoubleSide }));
  const accentMat = mat(new THREE.MeshStandardMaterial({ color: theme.stampAccent, roughness: 0.62, metalness: 0.14, side: THREE.DoubleSide }));
  const goldMat = mat(new THREE.MeshStandardMaterial({ color: theme.star, roughness: 0.48, metalness: 0.18, side: THREE.DoubleSide }));
  const borderMat = mat(new THREE.LineBasicMaterial({ color: theme.stampTrim, transparent: true, opacity: 0.9 }));

  const paper = new THREE.Mesh(geo(new THREE.ShapeGeometry(roundedRect(stampWidth, stampHeight, 0.045))), paperMat);
  paper.name = 'birthday-stamp-paper';
  stamp.add(paper);
  const field = new THREE.Mesh(geo(new THREE.ShapeGeometry(roundedRect(stampWidth - 0.075, stampHeight - 0.075, 0.035))), fieldMat);
  field.name = 'birthday-stamp-field';
  field.position.z = 0.002;
  stamp.add(field);
  const borderShape = roundedRect(stampWidth - 0.09, stampHeight - 0.09, 0.035);
  const border = new THREE.LineLoop(geo(new THREE.BufferGeometry().setFromPoints(
    borderShape.getPoints(40).map((point) => new THREE.Vector3(point.x, point.y, 0.004))
  )), borderMat);
  border.name = 'birthday-stamp-border';
  stamp.add(border);

  const moon = new THREE.Mesh(geo(new THREE.ShapeGeometry(crescentShape(0.48))), accentMat);
  moon.name = 'birthday-stamp-moon';
  moon.position.set(-0.015, 0.19, 0.008);
  stamp.add(moon);
  const star = new THREE.Mesh(geo(new THREE.ShapeGeometry(sparkleShape(0.038, 0.014))), goldMat);
  star.name = 'birthday-stamp-star';
  star.position.set(0.14, 0.2, 0.009);
  stamp.add(star);

  const candleSpecs = [
    { x: -0.09, height: 0.17, color: theme.candleA },
    { x: 0.09, height: 0.14, color: theme.candleB },
  ];
  candleSpecs.forEach(({ x, height: candleHeight, color }, index) => {
    const candleMat = mat(new THREE.MeshStandardMaterial({ color, roughness: 0.65, side: THREE.DoubleSide }));
    const candleBody = new THREE.Mesh(geo(new THREE.ShapeGeometry(roundedRect(0.055, candleHeight, 0.018))), candleMat);
    candleBody.name = `birthday-candle-${index + 1}`;
    const candleBottom = -0.22;
    const candleTop = candleBottom + candleHeight;
    candleBody.position.set(x, candleBottom + candleHeight / 2, 0.01);
    stamp.add(candleBody);

    const flameMat = mat(new THREE.MeshStandardMaterial({ color: theme.candleFlame, emissive: theme.candleFlame, emissiveIntensity: 0.22, roughness: 0.48, side: THREE.DoubleSide }));
    const flame = new THREE.Mesh(geo(new THREE.ShapeGeometry(candleFlameShape(0.045, 0.066))), flameMat);
    flame.name = `birthday-candle-flame-${index + 1}`;
    flame.position.set(x, candleTop + 0.038, 0.012);
    stamp.add(flame);
  });
}

// The shell is separate from the letter so its opening animation and hit targets
// remain unchanged. All front details are attached to the surface they decorate.
export function createEnvelopeShell(w, h, paperNormal, flapNormal, style = 'storybook') {
  const theme = ENVELOPE_STYLES[style] ?? ENVELOPE_STYLES.storybook;
  const root = new THREE.Group();
  root.name = 'envelope-shell';
  const geometries = [], materials = [];
  const geo = (g) => { geometries.push(g); return g; };
  const mat = (m) => { materials.push(m); return m; };
  const material = (color, normal = paperNormal) => mat(new THREE.MeshStandardMaterial({
    color, roughness: 0.88, side: THREE.DoubleSide,
    normalMap: normal, normalScale: new THREE.Vector2(0.28, 0.28),
  }));
  const bodyMat = material(theme.body);
  const leftMat = material(theme.left);
  const rightMat = material(theme.right);
  const frontMat = material(theme.front);
  const flapMat = material(theme.flap, flapNormal);
  const seamMat = mat(new THREE.LineBasicMaterial({ color: theme.seam, transparent: true, opacity: 0.55 }));

  const body = new THREE.Mesh(geo(new THREE.BoxGeometry(w, h, 0.1)), bodyMat);
  body.name = 'envelope-body';
  body.position.y = h / 2;
  root.add(body);

  const panel = (name, points, panelMat, z) => {
    const mesh = new THREE.Mesh(geo(new THREE.ShapeGeometry(shape(points))), panelMat);
    mesh.name = name; mesh.position.z = z; root.add(mesh);
    return mesh;
  };
  panel('left-fold', [[-w / 2, 0], [-w / 2, h], [0, h * 0.43]], leftMat, 0.052);
  panel('right-fold', [[w / 2, 0], [w / 2, h], [0, h * 0.43]], rightMat, 0.053);
  panel('bottom-fold', [[-w / 2, 0], [w / 2, 0], [0, h * 0.5]], frontMat, 0.056);
  const seam = (points, z) => {
    const line = new THREE.Line(geo(new THREE.BufferGeometry().setFromPoints(
      points.map(([x, y]) => new THREE.Vector3(x, y, z))
    )), seamMat);
    root.add(line);
  };
  seam([[-w / 2 + 0.02, 0.025], [0, h * 0.5], [w / 2 - 0.02, 0.025]], 0.058);

  // Rounded flap corner, hinged at the top. Its wax seal follows the flap.
  const flapShape = new THREE.Shape();
  flapShape.moveTo(-w / 2, 0);
  flapShape.lineTo(w / 2, 0);
  flapShape.lineTo(0.12, -h * 0.59);
  flapShape.quadraticCurveTo(0, -h * 0.65, -0.12, -h * 0.59);
  flapShape.closePath();
  const flapPivot = new THREE.Group();
  flapPivot.name = 'flap-hinge';
  flapPivot.position.set(0, h, 0.063);
  root.add(flapPivot);
  const flap = new THREE.Mesh(geo(new THREE.ShapeGeometry(flapShape, 24)), flapMat);
  flap.name = 'envelope-flap';
  flapPivot.add(flap);
  const flapEdge = new THREE.Line(geo(new THREE.BufferGeometry().setFromPoints(
    flapShape.getPoints(32).map((p) => new THREE.Vector3(p.x, p.y, 0.002))
  )), seamMat);
  flapPivot.add(flapEdge);

  // ---- The wax seal -------------------------------------------------------
  // Wax over a flap of paper breaks along the line where the flap meets the envelope: the upper half
  // rides up with the flap, the lower half stays stuck to the body. That is why the seal is two halves
  // in two different parents — a single disc can only turn with the flap, which is all it used to do.
  //
  // The seal also sits *on* the flap's edge rather than 5 cm above it. It used to sit clear of the
  // edge, so it was decoration on the flap and sealed nothing; here the cut through its middle is the
  // flap's own edge, which is what makes the break read.
  const sealMat = mat(new THREE.MeshStandardMaterial({ color: theme.seal, roughness: 0.66, side: THREE.DoubleSide }));
  const waxBackMat = mat(new THREE.MeshStandardMaterial({ color: theme.waxBack, roughness: 0.8 }));
  const trimMat = mat(new THREE.MeshStandardMaterial({ color: theme.trim, roughness: 0.58, metalness: 0.2 }));
  const sealR = 0.155;
  const sealY = -h * 0.63; // the flap's point is at -h * 0.65: the cut through the seal is that edge
  // A semicircle in the XY plane facing +z, spanning y >= 0. Thickness is a millimetre or two at this
  // size; the material is double sided, so one face is enough.
  const halfGeo = geo(new THREE.CircleGeometry(sealR, 24, 0, Math.PI));
  const sealPlateGeo = geo(new THREE.CircleGeometry(sealR, 40, 0, Math.PI * 2));

  // the whole seal, shown until it breaks
  const sealWhole = new THREE.Group();
  sealWhole.name = 'wax-seal';
  sealWhole.position.set(0, sealY, 0.012);
  flapPivot.add(sealWhole);
  const plate = new THREE.Mesh(sealPlateGeo, sealMat);
  plate.position.y = 0;
  sealWhole.add(plate);
  let emblemShape;
  if (theme.emblem === 'crescent') {
    emblemShape = crescentShape(0.68);
  } else {
    emblemShape = new THREE.Shape();
    emblemShape.moveTo(0, -0.055);
    emblemShape.bezierCurveTo(-0.11, 0.015, -0.055, 0.09, 0, 0.045);
    emblemShape.bezierCurveTo(0.055, 0.09, 0.11, 0.015, 0, -0.055);
  }
  const emblem = new THREE.Mesh(geo(new THREE.ShapeGeometry(emblemShape, 20)), trimMat);
  emblem.name = theme.emblem === 'crescent' ? 'wax-moon-emblem' : 'wax-heart-emblem';
  emblem.position.z = 0.004;
  sealWhole.add(emblem);
  if (theme.emblem === 'crescent') {
    const starMat = mat(new THREE.MeshStandardMaterial({ color: theme.star, roughness: 0.48, metalness: 0.18 }));
    const sealStar = new THREE.Mesh(geo(new THREE.ShapeGeometry(sparkleShape(0.034, 0.013))), starMat);
    sealStar.name = 'wax-star-emblem';
    sealStar.position.set(0.075, 0.07, 0.006);
    sealWhole.add(sealStar);
  }
  const rim = new THREE.Mesh(geo(new THREE.TorusGeometry(0.127, 0.004, 6, 40)), trimMat);
  rim.position.z = 0.003; sealWhole.add(rim);

  // the two halves, hidden until the wax gives, each exactly half of the plate above
  const sealTop = new THREE.Group();
  sealTop.name = 'wax-seal-top';
  sealTop.position.set(0, sealY, 0.012);
  flapPivot.add(sealTop);
  sealTop.add(new THREE.Mesh(halfGeo, sealMat));

  const sealBottom = new THREE.Group();
  sealBottom.name = 'wax-seal-bottom';
  // the same plane in the world, but a child of the envelope, not of the flap
  sealBottom.position.set(0, h + sealY, 0.063 + 0.012);
  root.add(sealBottom);
  const bottomHalf = new THREE.Mesh(halfGeo, sealMat);
  bottomHalf.rotation.z = Math.PI; // the same semicircle turned over into y <= 0
  sealBottom.add(bottomHalf);
  // a ragged inner edge, so the break is wax and not a ruler line
  const roughMat = mat(new THREE.MeshStandardMaterial({ color: theme.rough, roughness: 0.9, side: THREE.DoubleSide }));
  const chips = [];
  [-0.11, -0.05, 0.02, 0.08, 0.13].forEach((cx, i) => {
    const chip = new THREE.Mesh(geo(new THREE.CircleGeometry(0.022 + (i % 2) * 0.01, 8)), roughMat);
    chip.position.set(cx, cx * 0.1, 0.002);
    sealBottom.add(chip);
    chips.push(chip);
  });

  // Cracks: fine dark lines across the wax, hidden until the seal starts to give. They are what the
  // eye reads as "this is about to break", a moment before the halves actually part.
  const crackMat = mat(new THREE.MeshBasicMaterial({ color: theme.crack, transparent: true, opacity: 0, side: THREE.DoubleSide }));
  const cracks = [];
  [[-0.075, 0.03, 0.16], [0.02, -0.02, -0.3], [0.085, 0.045, 0.06]].forEach(([cx, cy, tilt]) => {
    const m = new THREE.Mesh(geo(new THREE.PlaneGeometry(0.1, 0.011)), crackMat);
    m.position.set(cx, cy, 0.006);
    m.rotation.z = tilt;
    sealWhole.add(m);
    cracks.push(m);
  });

  if (theme.birthdayStamp) {
    illuminateLetter(root, flapPivot, w, h, geo, mat);
    addBirthdayStamp(root, w, h, theme, geo, mat);
  }

  return {
    group: root,
    body,
    flap,
    flapPivot,
    sealWhole,
    sealTop,
    sealBottom,
    cracks,
    // 0 is whole wax, 1 is a broken seal: the cracks open, then the pieces tilt and the upper half
    // pulls away with the flap. (`step` is driven from envelope.js, not from here.)
    // t: 0 is a whole seal, 0.3 is where it splits, 1 is fully apart. `gone` takes the wax off the
    // envelope altogether — the flap carries the upper half away, and once the paper has come out the
    // seal has done its job and should not still be hanging in the air.
    setBreak(t, gone = false) {
      const k = Math.min(1, Math.max(0, t));
      // the cracks show first, then the plate is swapped for the two halves, then they part
      const split = k >= 0.3;
      sealWhole.visible = !gone && !split;
      sealTop.visible = !gone && split;
      sealBottom.visible = !gone && split;
      cracks.forEach((c) => {
        c.visible = k > 0.02 && !split;
        c.scale.y = 0.4 + k * 2.4; // the crack widens
      });
      crackMat.opacity = k > 0.02 && !split ? 0.55 + k * 1.5 : 0;
      // once apart, the upper half rocks and lifts a little as the flap starts to carry it
      const open = Math.max(0, (k - 0.3) / 0.7);
      sealTop.rotation.z = -open * 0.12;
      sealTop.position.y = sealY + open * 0.01;
      chips.forEach((chip, i) => { chip.visible = !gone && split && (i + open * 3) % 1 < 0.8; });
    },
    dispose() { geometries.forEach((g) => g.dispose()); materials.forEach((m) => m.dispose()); },
  };
}
