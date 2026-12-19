import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { physMat } from './charmats.js';

const SHELL_R = 0.268;

function tube(points, radius, material, segments = 32) {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
  return new THREE.Mesh(new THREE.TubeGeometry(curve, segments, radius, 8, false), material);
}

function gothicArch(material) {
  const shape = new THREE.Shape();
  shape.moveTo(-0.029, -0.036);
  shape.lineTo(-0.029, 0.008);
  shape.quadraticCurveTo(-0.027, 0.035, 0, 0.053);
  shape.quadraticCurveTo(0.027, 0.035, 0.029, 0.008);
  shape.lineTo(0.029, -0.036);
  shape.lineTo(0.01, -0.023);
  shape.lineTo(0, -0.006);
  shape.lineTo(-0.01, -0.023);
  shape.closePath();
  return new THREE.Mesh(new THREE.ShapeGeometry(shape), material);
}

/** A black three-quarter/full-face hybrid helmet, made to sit over either head in characters.js. */
export function createRideHelmet({ accent = '#42e500', scale = 1 } = {}) {
  const helmet = new THREE.Group();
  helmet.name = 'ride-helmet';
  helmet.visible = false;
  helmet.scale.setScalar(scale);

  const shellMat = physMat({ color: '#111216', roughness: 0.22, metalness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06 });
  const innerMat = physMat({ color: '#08090b', roughness: 0.74, metalness: 0.05 });
  const accentMat = physMat({ color: accent, roughness: 0.24, metalness: 0.34, clearcoat: 0.9, clearcoatRoughness: 0.08 });
  const trimMat = physMat({ color: '#c4c5cb', roughness: 0.3, metalness: 0.84, clearcoat: 0.6 });
  const visorMat = physMat({
    color: '#b9d1cc', roughness: 0.08, metalness: 0.16, clearcoat: 1, clearcoatRoughness: 0.02,
    transparent: true, opacity: 0.23, depthWrite: false, side: THREE.DoubleSide,
  });

  // The crown and sides wrap around the temples, leaving the face opening clear for a curved flip-down visor.
  // Three.js spheres use phi=PI/2 for the front (+z); omitting that sector leaves a proper open face aperture.
  const shell = new THREE.Mesh(new THREE.SphereGeometry(SHELL_R, 48, 28, (5 * Math.PI) / 6, (4 * Math.PI) / 3, 0, 1.66), shellMat);
  shell.name = 'ride-helmet-shell';
  helmet.add(shell);
  // Fill the omitted sector above the visor, including the underside of the racing stripe.
  helmet.add(new THREE.Mesh(new THREE.SphereGeometry(SHELL_R, 24, 12, Math.PI / 6, 2 * Math.PI / 3, 0, 1.06), shellMat));

  // A thin green rim follows the lower opening around the back and sides, stopping at the visor hinges.
  const rimPoints = [];
  for (let i = 0; i <= 56; i += 1) {
    const phi = (5 * Math.PI) / 6 + ((4 * Math.PI) / 3) * (i / 56);
    const theta = 1.62;
    rimPoints.push([
      -SHELL_R * Math.cos(phi) * Math.sin(theta),
      SHELL_R * Math.cos(theta),
      SHELL_R * Math.sin(phi) * Math.sin(theta),
    ]);
  }
  const rim = tube(rimPoints, 0.0045, accentMat, 56);
  rim.name = 'ride-helmet-green-rim';
  helmet.add(rim);

  // One narrow racing stripe across the crown, with a matching green brow above the visor.
  const crownStripe = tube([
    [0, 0.17, 0.207], [0, 0.228, 0.142], [0, 0.263, 0.048], [0, 0.264, -0.055], [0, 0.23, -0.14], [0, 0.17, -0.207],
  ], 0.006, accentMat, 44);
  crownStripe.name = 'ride-helmet-crown-stripe';
  helmet.add(crownStripe);

  // Chin guard: leaves the mouth visible but closes the helmet under the jaw like a real road helmet.
  const chin = new THREE.Mesh(new RoundedBoxGeometry(0.29, 0.066, 0.085, 5, 0.022), shellMat);
  chin.name = 'ride-helmet-chin-guard';
  chin.position.set(0, -0.174, 0.143);
  chin.rotation.x = -0.08;
  helmet.add(chin);
  const chinAccent = tube([[-0.11, -0.177, 0.19], [-0.055, -0.18, 0.19], [0, -0.181, 0.19], [0.055, -0.18, 0.19], [0.11, -0.177, 0.19]], 0.003, accentMat, 20);
  chinAccent.name = 'ride-helmet-chin-accent';
  helmet.add(chinAccent);

  // The clear visor is a gently bowed surface, wide at the eyes and tapering toward the chin.
  const columns = 16;
  const rows = 12;
  const positions = [];
  const indices = [];
  function visorPoint(u, v) {
    const y = -0.12 + v * 0.252;
    const angle = (u - 0.5) * 2.035;
    const radius = 0.273 - 0.033 * (y / 0.132) ** 2;
    return [Math.sin(angle) * radius, y, Math.cos(angle) * radius];
  }
  for (let row = 0; row <= rows; row += 1) {
    for (let col = 0; col <= columns; col += 1) {
      positions.push(...visorPoint(col / columns, row / rows));
    }
  }
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < columns; col += 1) {
      const a = row * (columns + 1) + col;
      const b = a + 1;
      const c = a + columns + 1;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  const visorGeometry = new THREE.BufferGeometry();
  visorGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  visorGeometry.setIndex(indices);
  visorGeometry.computeVertexNormals();
  const visor = new THREE.Mesh(visorGeometry, visorMat);
  visor.name = 'ride-helmet-clear-visor';
  visor.renderOrder = 2;
  helmet.add(visor);
  const visorEdge = tube([
    visorPoint(0, 0), visorPoint(0, 0.5), visorPoint(0, 0.95),
    ...Array.from({ length: columns + 1 }, (_, i) => visorPoint(i / columns, 1)),
    visorPoint(1, 0.95), visorPoint(1, 0.5), visorPoint(1, 0),
  ], 0.0028, trimMat, 48);
  visorEdge.name = 'ride-helmet-visor-edge';
  helmet.add(visorEdge);

  [-1, 1].forEach((side) => {
    helmet.add(tube([
      [side * 0.218, -0.015, 0.145], [side * 0.201, -0.103, 0.135],
      [side * 0.17, -0.148, 0.145], [side * 0.119, -0.177, 0.16],
    ], 0.022, innerMat, 16));
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.018, 24), accentMat);
    hinge.name = `ride-helmet-visor-hinge-${side}`;
    hinge.rotation.z = Math.PI / 2;
    hinge.position.set(side * 0.218, -0.015, 0.145);
    helmet.add(hinge);
    const cap = new THREE.Mesh(new THREE.CircleGeometry(0.012, 20), trimMat);
    cap.name = `ride-helmet-hinge-cap-${side}`;
    cap.position.set(side * 0.229, -0.015, 0.145);
    cap.rotation.y = side * Math.PI / 2;
    helmet.add(cap);

    // A restrained pointed-arch sigil in brushed silver: gothic in detail, not a bulky costume helmet.
    const emblem = gothicArch(trimMat);
    emblem.name = `ride-helmet-gothic-sigil-${side}`;
    emblem.position.set(side * 0.245, 0.076, 0.082);
    emblem.rotation.y = side * Math.PI / 2;
    helmet.add(emblem);
    const sigilLine = tube([[0, 0.04, 0.001], [0, -0.018, 0.001]], 0.002, accentMat, 8);
    sigilLine.position.copy(emblem.position);
    sigilLine.rotation.copy(emblem.rotation);
    sigilLine.name = `ride-helmet-sigil-line-${side}`;
    helmet.add(sigilLine);
  });

  // The helmets change visibility while the couple eases into and out of the riding pose; keep every piece
  // out of static-mesh welding so hiding the group never bakes a helmet into a face.
  helmet.traverse((object) => { object.userData.noMerge = true; });
  return helmet;
}
