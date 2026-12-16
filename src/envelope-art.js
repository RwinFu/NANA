import * as THREE from 'three';

function shape(points) {
  const s = new THREE.Shape();
  s.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) s.lineTo(x, y);
  s.closePath();
  return s;
}

// The shell is separate from the letter so its opening animation and hit targets
// remain unchanged. All front details are attached to the surface they decorate.
export function createEnvelopeShell(w, h, paperNormal, flapNormal, { gothic = false } = {}) {
  const root = new THREE.Group();
  root.name = 'envelope-shell';
  const geometries = [], materials = [];
  const geo = (g) => { geometries.push(g); return g; };
  const mat = (m) => { materials.push(m); return m; };
  const material = (color, normal = paperNormal) => mat(new THREE.MeshStandardMaterial({
    color, roughness: 0.88, side: THREE.DoubleSide,
    normalMap: normal, normalScale: new THREE.Vector2(0.28, 0.28),
  }));
  const bodyMat = material(gothic ? '#282631' : '#f2e3db');
  const leftMat = material(gothic ? '#332a39' : '#ead7d4');
  const rightMat = material(gothic ? '#302936' : '#f0dedb');
  const frontMat = material(gothic ? '#39313d' : '#f8ece6');
  const flapMat = material(gothic ? '#49303e' : '#e6bcc6', flapNormal);
  const seamMat = mat(new THREE.LineBasicMaterial({ color: gothic ? '#9d8798' : '#bf929c', transparent: true, opacity: 0.56 }));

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
  const sealMat = mat(new THREE.MeshStandardMaterial({ color: gothic ? '#382536' : '#a8576d', roughness: gothic ? 0.78 : 0.66, side: THREE.DoubleSide }));
  const waxBackMat = mat(new THREE.MeshStandardMaterial({ color: gothic ? '#241c2c' : '#8d4257', roughness: 0.8 }));
  const trimMat = mat(new THREE.MeshStandardMaterial({ color: gothic ? '#b9a9bd' : '#d2a58f', roughness: 0.62, metalness: gothic ? 0.24 : 0.2 }));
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
  if (gothic) {
    // A little bat in the wax keeps the gothic seal tied to the nocturnal castle.
    const bat = new THREE.Shape();
    bat.moveTo(-0.018, 0.045);
    bat.lineTo(-0.075, 0.105); bat.lineTo(-0.068, 0.038);
    bat.lineTo(-0.145, 0.064); bat.lineTo(-0.116, -0.006);
    bat.lineTo(-0.075, -0.055); bat.lineTo(-0.028, -0.025);
    bat.lineTo(0, -0.072); bat.lineTo(0.028, -0.025);
    bat.lineTo(0.075, -0.055); bat.lineTo(0.116, -0.006);
    bat.lineTo(0.145, 0.064); bat.lineTo(0.068, 0.038);
    bat.lineTo(0.075, 0.105); bat.lineTo(0.018, 0.045);
    bat.lineTo(0, 0.071); bat.closePath();
    const batStamp = new THREE.Mesh(geo(new THREE.ShapeGeometry(bat, 16)), trimMat);
    batStamp.name = 'wax-bat-emblem'; batStamp.position.z = 0.004; sealWhole.add(batStamp);

    const borderMat = mat(new THREE.LineBasicMaterial({ color: '#a18ba3', transparent: true, opacity: 0.48 }));
    const lineShape = (name, points, z = 0.061) => {
      const line = new THREE.Line(geo(new THREE.BufferGeometry().setFromPoints(points.map(([x, y]) => new THREE.Vector3(x, y, z)))), borderMat);
      line.name = name; root.add(line);
    };
    lineShape('gothic-envelope-border', [
      [-w * .42, h * .10], [-w * .42, h * .79], [-w * .32, h * .90],
      [0, h * .94], [w * .32, h * .90], [w * .42, h * .79], [w * .42, h * .10],
    ]);
    lineShape('gothic-envelope-bottom-border', [[-w * .42, h * .10], [0, h * .07], [w * .42, h * .10]]);

    // Wax-silver crescent, three star points, and miniature candle-and-flame embossing make it a birthday invite.
    const moon = new THREE.Shape();
    moon.absarc(0, 0, .105, -.9, 2.5, false);
    moon.absarc(.045, .015, .09, 2.1, -1.2, true);
    const crescent = new THREE.Mesh(geo(new THREE.ShapeGeometry(moon, 16)), trimMat);
    crescent.name = 'gothic-birthday-crescent'; crescent.position.set(0, h * .78, .066); root.add(crescent);
    const starShape = new THREE.Shape();
    for (let i = 0; i < 8; i += 1) {
      const a = -Math.PI / 2 + i * Math.PI / 4;
      const r = i % 2 ? .018 : .042;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) starShape.moveTo(px, py); else starShape.lineTo(px, py);
    }
    starShape.closePath();
    [-.24, .24].forEach((x, i) => {
      const star = new THREE.Mesh(geo(new THREE.ShapeGeometry(starShape)), trimMat);
      star.name = `birthday-star-${i + 1}`; star.position.set(x, h * .78, .066); root.add(star);
    });
    const candleMat = mat(new THREE.MeshStandardMaterial({ color: '#d8bd9b', roughness: .72, metalness: .08 }));
    const flameMat = mat(new THREE.MeshBasicMaterial({ color: '#f3cf8d', side: THREE.DoubleSide }));
    [-.22, 0, .22].forEach((x, i) => {
      const candle = new THREE.Mesh(geo(new THREE.BoxGeometry(.035, .13 + (i === 1 ? .025 : 0), .012)), candleMat);
      candle.name = `birthday-candle-${i + 1}`;
      candle.position.set(x, h * .59, .067); root.add(candle);
      const flameShape = new THREE.Shape();
      flameShape.moveTo(0, 0); flameShape.quadraticCurveTo(-.025, .04, 0, .075); flameShape.quadraticCurveTo(.025, .04, 0, 0);
      const flame = new THREE.Mesh(geo(new THREE.ShapeGeometry(flameShape, 8)), flameMat);
      flame.name = `birthday-flame-${i + 1}`; flame.position.set(x, h * .59 + .08 + (i === 1 ? .025 : 0), .075); root.add(flame);
    });
  } else {
    const heart = new THREE.Shape();
    heart.moveTo(0, -0.055);
    heart.bezierCurveTo(-0.11, 0.015, -0.055, 0.09, 0, 0.045);
    heart.bezierCurveTo(0.055, 0.09, 0.11, 0.015, 0, -0.055);
    const emblem = new THREE.Mesh(geo(new THREE.ShapeGeometry(heart, 20)), trimMat);
    emblem.position.z = 0.004; sealWhole.add(emblem);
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
  const roughMat = mat(new THREE.MeshStandardMaterial({ color: '#9a4c60', roughness: 0.9, side: THREE.DoubleSide }));
  const chips = [];
  [-0.11, -0.05, 0.02, 0.08, 0.13].forEach((cx, i) => {
    const chip = new THREE.Mesh(geo(new THREE.CircleGeometry(0.022 + (i % 2) * 0.01, 8)), roughMat);
    chip.position.set(cx, cx * 0.1, 0.002);
    sealBottom.add(chip);
    chips.push(chip);
  });

  // Cracks: fine dark lines across the wax, hidden until the seal starts to give. They are what the
  // eye reads as "this is about to break", a moment before the halves actually part.
  const crackMat = mat(new THREE.MeshBasicMaterial({ color: '#4a1f2c', transparent: true, opacity: 0, side: THREE.DoubleSide }));
  const cracks = [];
  [[-0.075, 0.03, 0.16], [0.02, -0.02, -0.3], [0.085, 0.045, 0.06]].forEach(([cx, cy, tilt]) => {
    const m = new THREE.Mesh(geo(new THREE.PlaneGeometry(0.1, 0.011)), crackMat);
    m.position.set(cx, cy, 0.006);
    m.rotation.z = tilt;
    sealWhole.add(m);
    cracks.push(m);
  });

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
