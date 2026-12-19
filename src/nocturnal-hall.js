import * as THREE from 'three';

const TAU = 2 * Math.PI;

// A common eight-point rose for the threshold, carpet and cake dais.
function textile(track, circular) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const c = canvas.getContext('2d');
  c.translate(512, 512);
  const velvet = c.createRadialGradient(0, 0, 0, 0, 0, 650);
  velvet.addColorStop(0, '#9d355e');
  velvet.addColorStop(0.65, '#541532');
  velvet.addColorStop(1, '#201329');
  c.fillStyle = velvet;
  c.fillRect(-512, -512, 1024, 1024);
  c.strokeStyle = '#edbe74';
  function ring(r, w) {
    c.lineWidth = w;
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.stroke();
  }
  for (const r of [340, 352, 455, 482, 504]) ring(r, r === 482 ? 14 : 4);
  if (!circular) {
    for (const x of [-500, -478, 478, 500]) {
      c.fillStyle = '#d99b59';
      c.fillRect(x - 4, -512, 8, 1024);
    }
  }
  for (let i = 0; i < 16; i++) {
    c.rotate(TAU / 16);
    c.fillStyle = i % 2 ? '#351930' : '#87204b';
    c.beginPath();
    c.moveTo(0, 30);
    c.bezierCurveTo(-55, 190, -78, 233, 0, 330);
    c.bezierCurveTo(78, 233, 55, 190, 0, 30);
    c.fill();
    c.stroke();
    c.save();
    c.translate(0, 405);
    c.rotate(Math.PI / 4);
    c.strokeRect(-27, -27, 54, 54);
    c.fillStyle = '#ffe4aa';
    c.fillRect(-12, -12, 24, 24);
    c.restore();
  }
  ring(65, 8);
  const map = track(new THREE.CanvasTexture(canvas));
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function dressHall(scene, cake, track) {
  const group = new THREE.Group();
  scene.add(group);
  const gold = track(new THREE.MeshStandardMaterial({
    color: 0xffcd79, roughness: 0.32, metalness: 0.48, emissive: 0x59300c,
  }));
  const glow = track(new THREE.MeshBasicMaterial({ color: 0xffdf96 }));
  const velvet = track(new THREE.MeshStandardMaterial({ color: 0x861a46, roughness: 0.8 }));
  const map = textile(track, true);
  const dais = new THREE.Mesh(track(new THREE.CircleGeometry(2.85, 96)),
    track(new THREE.MeshStandardMaterial({ map, roughness: 0.68 })));
  dais.rotation.x = -Math.PI / 2;
  dais.position.set(0, 0.035, cake.position.z);
  group.add(dais);

  // Batch repeated cut brass and glass ornaments by material.
  const batches = new Map();
  function piece(material, x, y, z, w, h, d, tilt = 0) {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    o.scale.set(w, h, d);
    o.rotation.z = tilt;
    o.updateMatrix();
    if (!batches.has(material)) batches.set(material, []);
    batches.get(material).push(o.matrix);
  }
  const lines = [];
  function cord(a, b) { lines.push(...a, ...b); }
  // Twin scalloped strings suspended beneath the vault, clear of the picture frames.
  for (const z of [-4, -13, -23, -29, -36]) {
    for (const side of [-1, 1]) {
      let prev;
      for (let i = 0; i <= 24; i++) {
        const u = i / 24;
        const x = side * 3.78 * u;
        const y = 6.55 - 1.1 * u - 1.15 * Math.sin(Math.PI * u);
        const point = [x, y, z];
        if (prev) cord(prev, point);
        prev = point;
        if (i % 2 === 1) piece(glow, x, y, z, 0.045, 0.065, 0.045);
        if (i % 6 === 3) {
          cord(point, [x, y - 0.28, z]);
          piece(gold, x, y - 0.4, z, 0.095, 0.19, 0.095);
        }
      }
    }
  }
  // Trace the pointed portal with two rows of jewel-like studs.
  for (const sign of [-1, 1]) {
    for (let i = 0; i <= 42; i++) {
      const t = Math.max(0, i - 26) * Math.PI / 48;
      const x = sign * (3.64 * Math.cos(t) - 1.82);
      const y = 0.22 + 0.18 * Math.min(i, 26) + 3.1 * Math.sin(t);
      piece(i % 3 ? gold : glow, x, y, 0.53, 0.052, 0.082, 0.052, t * sign);
    }
    for (let i = 0; i < 14; i++) {
      const z = 0.8 + i * 0.89;
      piece(gold, sign * 1.28, 0.055, z, 0.09, 0.04, 0.24);
      piece(glow, sign * 1.28, 0.065, z, 0.04, 0.04, 0.12);
    }
  }
  const lineGeo = track(new THREE.BufferGeometry());
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  group.add(new THREE.LineSegments(lineGeo, track(new THREE.LineBasicMaterial({ color: 0xe7ab61 }))));

  // Gilded fluting, draped sugar pearls and ruby drops.
  const flutes = track(new THREE.InstancedMesh(track(new THREE.CylinderGeometry(0.014, 0.014, 0.87, 6)), gold, 24));
  cake.add(flutes);
  for (let i = 0; i < 24; i++) {
    const a = i * TAU / 24;
    const flute = new THREE.Object3D();
    flute.position.set(0.56 * Math.cos(a), 0.45, 0.56 * Math.sin(a));
    flute.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(0.28 * Math.cos(a), 0.9, 0.28 * Math.sin(a)).normalize());
    flute.updateMatrix();
    flutes.setMatrixAt(i, flute.matrix);
  }
  for (const [r, y, n] of [[0.606, 1.24, 12], [0.446, 1.55, 10], [0.286, 1.77, 8]]) {
    for (let i = 0; i < n * 10; i++) {
      const a = i * TAU / (n * 10);
      const drop = i % 10 === 0;
      const h = y - 0.103 * Math.sin(Math.PI * (i % 10) / 10);
      piece(drop ? velvet : gold, r * Math.cos(a), h, cake.position.z + r * Math.sin(a),
        drop ? 0.035 : 0.017, drop ? 0.048 : 0.017, drop ? 0.035 : 0.017);
    }
  }
  const crystal = track(new THREE.OctahedronGeometry(1));
  for (const [material, matrices] of batches) {
    const mesh = track(new THREE.InstancedMesh(crystal, material, matrices.length));
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    group.add(mesh);
  }
  return group;
}

export function weaveRunner(track) {
  return textile(track, false);
}

// A square slab with fine mineral veins and clipped brass corners.
export function paintSlate(c, w) {
  const gradient = c.createLinearGradient(0, 0, w, w);
  gradient.addColorStop(0, '#302941');
  gradient.addColorStop(0.52, '#514461');
  gradient.addColorStop(1, '#262439');
  c.fillStyle = gradient;
  c.fillRect(0, 0, w, w);
  c.save();
  c.beginPath();
  for (let i = 0; i < 50; i++) {
    const y = 128 + 125 * Math.sin(37 * i);
    c.moveTo(0, y);
    for (let x = 0; x <= w; x += 2) {
      c.lineTo(x, y - x * 0.3 + 9 * Math.sin(x / 19 + y) + 2 * Math.sin(x / 4 + i) + Math.cos(x * i));
    }
  }
  c.strokeStyle = 'rgba(217,208,239,.09)';
  c.stroke();
  c.strokeStyle = '#171422';
  c.lineWidth = 5;
  c.strokeRect(0, 0, w, w);
  c.translate(w / 2, w / 2);
  c.lineWidth = 1.5;
  c.strokeStyle = '#b1916e';
  for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI / 2);
    c.beginPath();
    c.moveTo(-92, -120);
    c.lineTo(92, -120);
    c.lineTo(120, -92);
    c.stroke();
    c.fillStyle = '#bd9466';
    c.fillRect(111, -119, 8, 8);
  }
  c.restore();
}
