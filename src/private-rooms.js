import { bedAt } from './bed-bounds.js';
import * as THREE from 'three';
import { buildComputer } from './bedroom-pc.js';
import { markDynamic } from './merge-static.js';

// Bespoke, walk-in bedrooms for the two characters. Every prop is procedural and uses no external assets.
export function buildPrivateRoomInteriors(scene, track, rooms, { computers = false } = {}) {
  const stations = [];
  const unitBox = track(new THREE.BoxGeometry(1, 1, 1));
  const unitSphere = track(new THREE.SphereGeometry(1, 16, 12));
  const mat = (p) => track(new THREE.MeshStandardMaterial(p));
  const box = (g, m, x, y, z, w, h, d, name) => {
    const o = new THREE.Mesh(unitBox, m);
    o.position.set(x, y, z); o.scale.set(w, h, d);
    if (name) o.name = name;
    g.add(o); return o;
  };
  const orb = (g, m, x, y, z, sx, sy, sz) => {
    const o = new THREE.Mesh(unitSphere, m);
    o.position.set(x, y, z); o.scale.set(sx, sy, sz); g.add(o); return o;
  };
  const cylinder = (g, m, x, y, z, r, h, rt = r, n = 16) => {
    const o = new THREE.Mesh(track(new THREE.CylinderGeometry(rt, r, h, n)), m);
    o.position.set(x, y, z); g.add(o); return o;
  };
  const torus = (g, m, x, y, z, r, tube, rotation) => {
    const o = new THREE.Mesh(track(new THREE.TorusGeometry(r, tube, 8, 36)), m);
    o.position.set(x, y, z); o.rotation.set(rotation.x || 0, rotation.y || 0, rotation.z || 0); g.add(o); return o;
  };
  const gear = (g, m, x, y, z, r, teeth, facing, rotors) => {
    const shape = new THREE.Shape();
    const steps = teeth * 4;
    for (let i = 0; i < steps; i += 1) {
      const a = i * Math.PI * 2 / steps;
      const rr = r * (i % 4 < 2 ? 1 : 0.79);
      if (i === 0) shape.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else shape.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    shape.closePath();
    const o = new THREE.Mesh(track(new THREE.ExtrudeGeometry(shape, { depth: 0.075, bevelEnabled: false })), m);
    o.position.set(x, y, z); o.rotation.y = facing; g.add(o);
    if (computers) rotors.push({ object: markDynamic(o), speed: teeth === 10 ? -0.42 : 0.31 });
    const frontX = x + Math.sin(facing) * 0.08;
    torus(g, m, frontX, y, z, r * 0.35, 0.035, { y: facing });
    orb(g, m, frontX + Math.sin(facing) * 0.025, y, z, r * 0.14, r * 0.14, r * 0.07);
  };
  const crescent = (g, m, x, y, z, r, facing) => {
    const s = new THREE.Shape();
    s.moveTo(0, -r); s.quadraticCurveTo(r * 1.15, 0, 0, r); s.quadraticCurveTo(r * 0.28, 0, 0, -r);
    const o = new THREE.Mesh(track(new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: false, curveSegments: 24 })), m);
    o.position.set(x, y, z); o.rotation.y = facing; g.add(o);
  };
  const books = (g, palette, x, y, z, count = 4) => {
    for (let i = 0; i < count; i += 1) {
      const h = 0.13 + (i % 3) * 0.025;
      const b = box(g, palette.books[i % palette.books.length], x + (i % 2) * 0.04, y + h / 2, z + i * 0.075, 0.5, h, 0.3);
      b.rotation.y = i % 2 ? 0.1 : -0.08;
    }
  };
  const bottle = (g, glass, cap, x, y, z, h) => {
    cylinder(g, glass, x, y + h * 0.35, z, 0.065, h * 0.7, 0.07, 12);
    cylinder(g, cap, x, y + h * 0.82, z, 0.027, h * 0.25, 0.032, 10);
    orb(g, glass, x, y + h * 0.72, z, 0.06, 0.06, 0.06);
  };
  const pendant = (g, p, x, z) => {
    cylinder(g, p.metal, x, 5.59, z, 0.018, 0.68, 0.018, 8);
    torus(g, p.metal, x, 5.25, z, 0.72, 0.045, { x: Math.PI / 2 });
    for (let i = 0; i < 8; i += 1) {
      const a = i * Math.PI / 4;
      const bx = x + Math.cos(a) * 0.72, bz = z + Math.sin(a) * 0.72;
      if (i % 2 === 0) {
        const spoke = box(g, p.metal, (bx + x) / 2, 5.25, (bz + z) / 2, 0.72, 0.024, 0.032);
        spoke.rotation.y = -a;
      }
      cylinder(g, p.metal, bx, 5.25, bz, 0.018, 0.18, 0.018, 8);
      orb(g, p.glow, bx, 5.09, bz, 0.07, 0.07, 0.07);
    }
    orb(g, p.metal, x, 5.22, z, 0.14, 0.12, 0.14);
  };
  const palette = {
    mahshid: {
      wall: mat({ color: '#302c2b', roughness: 0.86 }), floor: mat({ color: '#292b2d', roughness: 0.82 }),
      ceiling: mat({ color: '#242529' }), panel: mat({ color: '#49372d' }), wood: mat({ color: '#3a2a23', roughness: 0.62 }),
      bed: mat({ color: '#3c302b', roughness: 0.48 }), quilt: mat({ color: '#45564c' }),
      metal: mat({ color: '#b88a51', metalness: 0.86, roughness: 0.27 }), copper: mat({ color: '#9b603e', metalness: 0.78, roughness: 0.34 }),
      steel: mat({ color: '#697579', metalness: 0.72, roughness: 0.34 }), glass: mat({ color: '#789184', emissive: '#233e34', emissiveIntensity: 0.45 }),
      glow: mat({ color: '#f0c27b', emissive: '#f0a94f', emissiveIntensity: 1.3 }),
      rug: mat({ color: '#303b35' }), books: [mat({ color: '#684537' }), mat({ color: '#47574c' }), mat({ color: '#796247' }), mat({ color: '#3d4850' })],
    },
    fatemeh: {
      wall: mat({ color: '#342b43', roughness: 0.88 }), floor: mat({ color: '#292437', roughness: 0.8 }),
      ceiling: mat({ color: '#211d2e' }), panel: mat({ color: '#4b3b5d' }), wood: mat({ color: '#30283a', roughness: 0.6 }),
      bed: mat({ color: '#59436f' }), quilt: mat({ color: '#65527e' }),
      metal: mat({ color: '#c4bfd8', metalness: 0.86, roughness: 0.25 }), copper: mat({ color: '#9278ba', metalness: 0.45, roughness: 0.3 }),
      steel: mat({ color: '#8b829f', metalness: 0.7, roughness: 0.3 }), glass: mat({ color: '#a18cc8', emissive: '#554178', emissiveIntensity: 0.48 }),
      glow: mat({ color: '#e8d7ff', emissive: '#a88be0', emissiveIntensity: 1.35 }),
      rug: mat({ color: '#3b304d' }), books: [mat({ color: '#51415f' }), mat({ color: '#725a8a' }), mat({ color: '#3b344b' }), mat({ color: '#806b9b' })],
    },
  };

  for (const room of rooms) {
    const rotors = [];
    const isFatemeh = room.id === 'fatemeh';
    const p = palette[room.id];
    const side = room.side, cx = (room.x0 + room.x1) / 2, cz = (room.z0 + room.z1) / 2;
    const width = room.x1 - room.x0, depth = room.z1 - room.z0;
    const outerFace = room.outerX - side * 0.18, facing = -side * Math.PI / 2;
    const g = new THREE.Group();
    g.name = 'private-room-' + room.id;
    scene.add(g);

    box(g, p.floor, cx, -0.078, cz, width, 0.18, depth, 'private-room-floor');
    box(g, p.floor, room.innerX - side * 0.15, -0.078, cz, 0.3, 0.18, room.door.z1 - room.door.z0);
    // A dropped coffered ceiling hides the castle roof's eave lip and gives the pendant a clean mount.
    box(g, p.ceiling, cx, room.height - 0.4, cz, width - 0.2, 0.16, depth - 0.2, 'private-room-ceiling');
    box(g, computers ? p.rug : p.metal, cx, 0.025, cz, 4.7, 0.035, 5.7, 'private-room-rug');
    box(g, p.metal, cx, 0.05, cz - 2.76, 4.45, 0.02, 0.035);
    box(g, p.metal, cx, 0.05, cz + 2.76, 4.45, 0.02, 0.035);
    box(g, p.wood, cx, 0.18, room.z0 + 0.12, width - 0.35, 0.14, 0.08);
    box(g, p.wood, cx, 0.18, room.z1 - 0.12, width - 0.35, 0.14, 0.08);

    // Inset wall panelling, skirting and ceiling cornice.
    box(g, p.panel, cx, 3.05, room.z0 + 0.18, width - 0.8, 4.8, 0.1);
    box(g, p.panel, cx, 3.05, room.z1 - 0.18, width - 0.8, 4.8, 0.1);
    box(g, p.panel, outerFace, 3.05, cz, 0.1, 4.7, depth - 0.8);
    box(g, p.metal, outerFace - side * 0.07, 5.42, cz, 0.05, 0.08, depth - 1.0);

    if (computers && isFatemeh) {
      const x=11.45,z=-6.75;
      cylinder(g,p.metal,x,.06,z,.27,.12,.19);
      cylinder(g,p.wood,x,.81,z,.05,1.46);
      for(const h of [.22,1.36,1.46])orb(g,p.metal,x,h,z,.083,.061,.083);
      cylinder(g,p.wood,x,1.54,z,.04,.65).rotation.x=Math.PI/2;
      for(const d of [-.32,.32])orb(g,p.glow,x,1.54,z+d,.047,.047,.047);
      torus(g,p.metal,x+.13,1.92,z,.47,.014,{y:Math.PI/2});
    }

    // Bed, padded headboard, pillows and a folded cover.
    const {x:bedX,z:bedZ} = bedAt(room);
    box(g, p.wood, bedX, 0.23, bedZ, 3.45, 0.42, 2.55);
    box(g, p.bed, bedX, 0.49, bedZ, 3.3, 0.18, 2.42);
    box(g, p.quilt, bedX, 0.62, bedZ - 0.06, 3.22, 0.12, 2.28);
    box(g, p.metal, bedX, 0.7, bedZ - 1.08, 3.05, 0.025, 0.035);
    box(g, p.wood, side * 11.18, 0.82, bedZ, 0.18, 1.55, 2.65);
    for (let i = 0; i < 2; i += 1) box(g, p.bed, side * 10.55, 0.76, bedZ + (i ? 0.58 : -0.58), 0.58, 0.16, 0.55);

    // Desk/workbench, chair and shelves; the doorway's approach remains clear.
    const deskX = side * (computers ? 5.61 : 6.35), deskZ = room.z1 - 1.15;
    box(g, p.wood, deskX, 0.93, deskZ, computers ? 1.98 : 2.65, 0.16, 1.12);
    for (const dx of (computers ? [-0.86, 0.86] : [-1.12, 1.12])) for (const dz of [-0.42, 0.42]) box(g, p.metal, deskX + dx, 0.47, deskZ + dz, 0.09, 0.92, 0.09);
    books(g, p, deskX - 0.7, 1.02, deskZ - 0.25, 3);
    box(g, p.wood, side * 6.5, 2.55, room.z0 + 0.16, 2.3, 0.12, 0.38);
    box(g, p.wood, side * 6.5, 3.35, room.z0 + 0.16, 2.3, 0.12, 0.38);
    books(g, p, side * 6.1, 2.62, room.z0 + 0.06, 4);
    books(g, p, side * 6.9, 3.42, room.z0 + 0.06, 3);

    if (isFatemeh) {
      // Fatemeh's moonlit gothic vanity, mirror, perfume bottles, candles and rose arrangement.
      const mx = deskX, mz = deskZ + (computers ? 0.28 : -0.48);
      torus(g, p.metal, mx, 2.0, mz, 0.52, 0.065, { y: computers ? 0 : facing });
      if (computers) {
        orb(g, p.glass, mx, 2.0, mz, 0.51, 0.51, 0.04);
        box(g, p.metal, mx, 1.25, mz, 0.1, 0.48, 0.1);
      } else box(g, p.glass, mx - side * 0.03, 2.0, mz, 0.05, 1.08, 0.78);
      bottle(g, p.glass, p.metal, deskX + 0.6, 1.03, deskZ - 0.2, 0.25);
      bottle(g, p.copper, p.metal, deskX + 0.88, 1.03, deskZ - 0.1, 0.2);
      bottle(g, p.glass, p.metal, deskX + 0.34, 1.03, deskZ - 0.06, 0.18);
      cylinder(g, p.metal, deskX, 0.37, deskZ + (computers ? -1.02 : 1.15), 0.48, 0.14, 0.48, 20);
      orb(g, p.bed, deskX, 0.47, deskZ + (computers ? -1.02 : 1.15), 0.5, 0.12, 0.5);
      crescent(g, p.metal, outerFace - side * 0.05, 4.35, cz - 0.15, 0.78, facing);
      for (const [y, z, s] of [[3.5, cz - 1.35, 0.13], [4.0, cz + 1.25, 0.11], [2.8, cz + 1.55, 0.1]]) {
        const star = new THREE.Mesh(track(new THREE.OctahedronGeometry(s, 0)), p.copper);
        star.position.set(outerFace - side * 0.06, y, z); g.add(star);
      }
      if (computers) cylinder(g, p.wood, side * 8, 0.44, room.z0 + 1.0, 0.24, 0.88, 0.31);
      cylinder(g, p.metal, side * 8.0, 1.05, room.z0 + 1.0, 0.16, 0.4, 0.2);
      for (let i = 0; i < 5; i += 1) {
        const a = i * Math.PI * 2 / 5;
        orb(g, p.copper, side * 8.0 + Math.cos(a) * 0.18, 1.38, room.z0 + 1.0 + Math.sin(a) * 0.18, 0.1, 0.12, 0.1);
      }
    } else {
      // Mahshid's steampunk atelier: exposed clockwork, brass dials, a mechanical clock and telescope.
      gear(g, p.metal, outerFace - side * 0.05, 4.05, cz - 1.15, 0.78, 12, facing, rotors);
      gear(g, p.copper, outerFace - side * 0.06, 3.5, cz + 0.42, 0.48, 10, facing, rotors);
      gear(g, p.steel, outerFace - side * 0.06, 4.6, cz + 1.2, 0.34, 9, facing, rotors);
      torus(g, p.metal, outerFace - side * 0.07, 2.45, cz - 0.4, 0.58, 0.045, { y: facing });
      if (computers) {
        const clock = new THREE.Group();
        clock.position.set(outerFace - side * 0.09, 2.45, cz - 0.4);
        clock.rotation.y = facing;
        g.add(clock);
        for (let i = 0; i < 12; i++) {
          const angle = Math.PI * i / 6;
          box(clock, i % 3 ? p.metal : p.glow, Math.sin(angle) * 0.48, Math.cos(angle) * 0.48,
            0, 0.028, i % 3 ? 0.055 : 0.105, 0.02).rotation.z = -angle;
        }
        orb(clock, p.glow, 0, 0, 0.05, 0.05, 0.05, 0.05);
        // One game minute lasts a second.
        for (const [size, speed] of [[0.27, -Math.PI / 360], [0.41, -Math.PI / 30]]) {
          const hand = new THREE.Group();
          box(hand, p.metal, 0, size / 2, 0.027, 0.034, size, 0.028);
          clock.add(markDynamic(hand));
          rotors.push({ object: hand, speed });
        }
      }
      const tx = side * 10.8, tz = room.z0 + 1.3;
      cylinder(g, p.metal, tx, 1.0, tz, 0.12, 0.08, 0.12);
      for (let i = 0; i < 3; i += 1) {
        const a = i * Math.PI * 2 / 3;
        const leg = box(g, p.steel, tx + Math.cos(a) * 0.28, 0.48, tz + Math.sin(a) * 0.28, 0.045, 0.95, 0.045);
        leg.rotation.z = Math.cos(a) * 0.22; leg.rotation.x = Math.sin(a) * 0.22;
      }
      const tube = cylinder(g, p.metal, tx, 1.6, tz, 0.11, 0.72, 0.15);
      tube.rotation.z = -0.55;
      orb(g, p.glass, tx + 0.2, 1.79, tz, 0.14, 0.14, 0.14);
    }

    // Character-specific lighting and a pendant above the centre of each room.
    const lampX = side * 11.35, lampZ = room.z1 - 1.25;
    if (computers) cylinder(g, p.wood, lampX, 0.48, lampZ, 0.31, 0.95, 0.38);
    cylinder(g, p.metal, lampX, 1.0, lampZ, 0.18, 0.1, 0.22);
    cylinder(g, p.metal, lampX, 1.28, lampZ, 0.035, 0.48, 0.035, 10);
    orb(g, p.glow, lampX, 1.57, lampZ, 0.19, 0.24, 0.19);
    pendant(g, p, cx, cz);
    const light = new THREE.PointLight(isFatemeh ? '#b79ae8' : '#f0bd7b', isFatemeh ? 3.8 : 3.5, 14, 2);
    if (computers) {
      light.intensity = 10;
      for (const material of [p.wood, p.metal, p.steel, p.copper, p.bed, p.quilt, p.rug, p.panel]) {
        material.emissive.copy(material.color);
        material.emissiveIntensity = material.metalness > 0.4 ? 0.32 : 0.22;
      }
    }
    light.position.set(cx, 4.9, cz); g.add(light);
    if (computers) stations.push(buildComputer({
      room, parent: g, p, box, cylinder, torus, orb, track, light, rotors,
    }));
  }
  return {
    groups: rooms.map(room => scene.getObjectByName('private-room-' + room.id)).filter(Boolean),
    stations,
    nearby(pos) { return stations.find(pc => pc.near(pos)); },
    update(t) { for (const pc of stations) pc.update(t); },
  };
}
