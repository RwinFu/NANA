import * as THREE from 'three';
import { markDynamic, mergeStaticMeshes } from './merge-static.js';

export function deskLocation(room) {
  return { x: room.side * 8.45, z: room.z1 - 1.07 };
}

// Each PC remembers its own puzzle during the visit, even after the player closes the screen.
export function createPuzzle(id) {
  const sky = id === 'fatemeh';
  const state = { stars: 0, dials: [3, 2, 1] };
  return {
    state,
    get solved() { return sky ? state.stars === 5 : state.dials.every(n => n === 0); },
    press(index) {
      if (this.solved || !Number.isInteger(index) || index < 0 || index >= (sky ? 5 : 3)) return false;
      if (sky) {
        if (state.stars !== index) return false;
        state.stars++;
      } else {
        state.dials[index] = (state.dials[index] + 1) % 4;
      }
      return true;
    },
  };
}

const stars = [[12, 65], [30, 28], [50, 56], [70, 18], [88, 52]];
const digits = '۱۲۳۴۵';

function wallpaper(canvas, sky, solved) {
  const c = canvas.getContext('2d');
  const g = c.createLinearGradient(0, 0, 0, 288);
  g.addColorStop(0, sky ? '#1b123f' : '#102d31');
  g.addColorStop(1, sky ? '#9463cb' : '#ab6839');
  c.fillStyle = g;
  c.fillRect(0, 0, 512, 288);
  c.fillStyle = '#ffeecc';
  for (let i = 0; i < 72; i++) c.fillRect((i * 839) % 512, i * i * 7 % 218, 1 + i % 3, 2);
  c.save();
  c.translate(256, 116);
  c.strokeStyle = '#ffd88b';
  if (sky) {
    c.beginPath();
    c.arc(0, 0, 68, 0, 2 * Math.PI);
    c.clip();
    c.arc(22, -16, 57, 0, 2 * Math.PI, true);
    c.fill('evenodd');
  } else {
    c.lineWidth = 5;
    for (const r of [12, 53, 67, 74]) {
      c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.stroke();
    }
    for (let i = 0; i < 12; i++) {
      c.fillRect(-3, -64, 6, 9); c.rotate(Math.PI / 6);
    }
    c.beginPath(); c.moveTo(-26, -21); c.lineTo(0, 0); c.lineTo(0, -44); c.stroke();
  }
  c.restore();
  c.font = 'bold 32px sans-serif';
  c.textAlign = 'center';
  c.fillText(solved ? (sky ? 'آسمان روشن شد' : 'ساعت راه افتاد') : (sky ? 'نقشه‌ی ستاره‌ها' : 'ساعت قلعه'), 256, 252);
}

export function buildComputer({ room, parent, p, box, cylinder, torus, orb, track, light, rotors }) {
  const sky = room.id === 'fatemeh';
  const { x, z } = deskLocation(room);
  const desk = new THREE.Group();
  desk.name = 'computer-' + room.id;
  desk.position.set(x, 0, z);
  desk.rotation.y = Math.PI;
  parent.add(desk);
  const slab = (m, ...args) => box(desk, m, ...args);
  const mat = (color) => track(new THREE.MeshBasicMaterial({ color, toneMapped: false }));
  const rim = mat(sky ? '#c29aff' : '#ffc885');
  const dark = track(new THREE.MeshStandardMaterial({ color: '#171620', roughness: 0.5 }));
  slab(p.wood, 0, 0.91, 0, 3.26, 0.14, 1.23);
  slab(p.metal, 0, 0.925, 0.62, 3.25, 0.035, 0.02);
  for (const a of [-1, 1]) {
    slab(p.panel, a * 1.28, 0.43, 0, 0.5, 0.82, 1.03);
    for (let i = 0; i < 3; i++) {
      slab(p.wood, a * 1.28, 0.18 + i * 0.25, 0.54, 0.46, 0.22, 0.06);
      slab(p.metal, a * 1.28, 0.19 + i * 0.25, 0.59, 0.17, 0.035, 0.04);
    }
  }
  // Monitor on a brass pedestal, a glass-sided tower and twin illuminated fans.
  slab(p.metal, 0, 1.01, -0.23, 0.66, 0.055, 0.31);
  slab(p.steel, 0, 1.25, -0.28, 0.12, 0.45, 0.1);
  slab(dark, 0, 1.73, -0.25, 1.8, 1.05, 0.105);
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 288;
  wallpaper(canvas, sky, false);
  const map = track(new THREE.CanvasTexture(canvas));
  map.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(track(new THREE.PlaneGeometry(1.7, 0.956)),
    track(new THREE.MeshBasicMaterial({ map, toneMapped: false })));
  screen.position.set(0, 1.74, -0.193); desk.add(markDynamic(screen));
  slab(rim, 0, 1.235, -0.193, 0.13, 0.008, 0.009);
  slab(dark, 1.25, 1.465, -0.12, 0.48, 0.96, 0.76);
  slab(p.glass, 1.005, 1.46, -0.12, 0.012, 0.8, 0.61);
  for (const y of [1.29, 1.67]) {
    torus(desk, rim, 1.25, y, 0.273, 0.145, 0.014, {});
    torus(desk, p.steel, 1.25, y, 0.275, 0.09, 0.017, {});
    orb(desk, p.metal, 1.25, y, 0.28, 0.044, 0.044, 0.02);
  }
  slab(rim, 1.25, 1.875, 0.272, 0.22, 0.012, 0.018);
  slab(dark, 0, 0.992, 0.31, 1.95, 0.02, 0.49);
  slab(p.steel, -0.12, 1.014, 0.31, 1.05, 0.032, 0.38);
  for (let row = 0; row < 4; row++) {
    for (let k = 0; k < 12; k++) slab((row + k) % 5 ? dark : rim, -0.57 + k * 0.082, 1.035, 0.18 + row * 0.083, 0.071, 0.02, 0.071);
  }
  orb(desk, p.glass, 0.67, 1.046, 0.32, 0.09, 0.06, 0.15);
  // A separate padded desk chair, with an open back so the monitor stays visible.
  cylinder(desk, p.metal, 0, 0.29, 1.15, 0.066, 0.53);
  cylinder(desk, dark, 0, 0.06, 1.15, 0.4, 0.08);
  slab(p.bed, 0, 0.56, 1.15, 0.8, 0.155, 0.72);
  for (const a of [-1, 1]) slab(p.metal, a * 0.33, 0.87, 1.47, 0.044, 0.64, 0.045);
  slab(p.bed, 0, 1.05, 1.47, 0.78, 0.29, 0.12);
  slab(p.copper, 0, 1.2, 1.47, 0.8, 0.017, 0.14);

  // Repeat the puzzle on the wall. The constellation grows as the player connects its stars.
  const puzzle = createPuzzle(room.id);
  const links = [];
  if (sky) {
    const points = stars.map(([u, v]) => new THREE.Vector3((u - 50) * 0.042, 4.65 - v * 0.021, -0.75));
    points.forEach((point, i) => {
      const { x, y, z } = point;
      orb(desk, rim, x, y, z, 0.05, 0.05, 0.05);
      for (const sign of [-1, 1]) slab(p.metal, x, y, z - 0.015, 0.032, 0.25, 0.03).rotation.z = sign * Math.PI / 4;
      if (!i) return;
      const prev = points[i - 1];
      const line = slab(rim, (x + prev.x) / 2, (y + prev.y) / 2, z, point.distanceTo(prev), 0.016, 0.016);
      line.rotation.z = Math.atan2(y - prev.y, x - prev.x);
      line.visible = false;
      links.push(markDynamic(line));
    });
  } else {
    // Suspended brass pendulums echo the three dials on Mahshid's computer.
    for (let i = -1; i <= 1; i++) {
      const x = i * 0.81, y = 3.7 + 0.4 * (i === 0);
      slab(p.metal, x, (y + 5.42) / 2, -0.74, 0.024, 5.42 - y, 0.024);
      torus(desk, p.metal, x, y, -0.74, 0.29, 0.027, {});
      torus(desk, p.copper, x, y, -0.74, 0.37, 0.014, {});
      orb(desk, rim, x, y, -0.73, 0.055, 0.055, 0.055);
      const pointer = new THREE.Group();
      pointer.position.set(x, y, -0.72);
      box(pointer, rim, 0, 0.12, 0, 0.025, 0.24, 0.025);
      desk.add(markDynamic(pointer));
      links.push(pointer);
    }
  }
  function syncWall() {
    links.forEach((o, i) => {
      if (sky) o.visible = puzzle.state.stars >= i + 2;
      else o.rotation.z = -puzzle.state.dials[i] * Math.PI / 2;
    });
  }
  syncWall();
  // Batch the individual keys and drawer hardware even on the conservative quality setting.
  mergeStaticMeshes(desk, { ignoreConflicts: true });
  const points = [];
  for (let i = 0; i < 92; i++) {
    points.push(Math.sin(i * 11) * 3.4, 3.2 + Math.sin(i * 17) * 1.46, Math.cos(i * 23) * 3.55);
  }
  const geo = track(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  const sparks = new THREE.Points(geo, track(new THREE.PointsMaterial({
    color: sky ? '#ead5ff' : '#ffcc72', size: 0.052, transparent: true, depthWrite: false,
  })));
  sparks.position.set((room.x0 + room.x1) / 2, 0, (room.z0 + room.z1) / 2);
  sparks.visible = false;
  parent.add(sparks);
  let activatedAt;
  const baseIntensity = light.intensity;
  let active = false;
  return {
    id: room.id, screen, puzzle, syncWall, label: sky ? 'کامپیوتر فاطمه' : 'کامپیوتر مهشید',
    near(pos) { return pos.z <= z && Math.hypot(pos.x - x, pos.z - z) < 3.35; },
    activate() {
      if (active || !puzzle.solved) return;
      active = true;
      wallpaper(canvas, sky, true);
      map.needsUpdate = true;
      rim.color.set(sky ? '#81f4ff' : '#ffec9e');
      light.color.set(sky ? '#bcb1ff' : '#ffc16e');
      sparks.visible = true;
    },
    update(t) {
      if (!active) return;
      light.intensity = baseIntensity * (2.1 + 0.18 * Math.sin(t * 1.7));
      sparks.position.y = Math.sin(t * 0.75) * 0.26;
      sparks.material.opacity = 0.65 + 0.3 * Math.sin(t * 2.2);
      activatedAt ??= t;
      for (const { object, speed } of rotors) object.rotation.z = (t - activatedAt) * speed;
    },
  };
}

export function openComputer(pc, dialog, show, chime) {
  const sky = pc.id === 'fatemeh';
  const puzzle = pc.puzzle;
  const board = dialog.querySelector('.pc-board');
  const status = dialog.querySelector('[role=status]');
  dialog.dataset.owner = pc.id;
  dialog.querySelector('h2').textContent = sky ? 'نقشه‌ی ستاره‌ها' : 'ساعت قلعه';
  dialog.querySelector('.pc-owner').textContent = pc.label;
  dialog.querySelector('.pc-hint').textContent = sky
    ? 'ستاره‌ها رو به ترتیب از ۱ تا ۵ وصل کن تا آسمون اتاق روشن بشه.'
    : 'روی هر چرخ‌دنده بزن تا هر سه عقربه رو به بالا باشن.';
  const buttons = [];
  board.replaceChildren();
  const line = sky ? document.createElementNS('http://www.w3.org/2000/svg', 'polyline') : null;
  if (sky) {
    const svg = document.createElementNS(line.namespaceURI, 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    svg.append(line); board.append(svg);
  }
  const refresh = () => {
    const { dials, stars: count } = puzzle.state;
    line?.setAttribute('points', stars.slice(0, count).map(p => p.join(',')).join(' '));
    buttons.forEach((b, i) => {
      const lit = sky ? i < count : dials[i] === 0;
      b.classList.toggle('lit', lit);
      b.disabled = puzzle.solved || (sky && lit);
      if (!sky) {
        b.style.setProperty('--angle', dials[i] * 90 + 'deg');
        b.setAttribute('aria-label', 'چرخ‌دنده‌ی ' + digits[i] + '، رو به ' + ['بالا', 'راست', 'پایین', 'چپ'][dials[i]]);
      }
    });
    status.textContent = puzzle.solved
      ? (sky ? 'ستاره‌ها روشن شدن! برگرد و آسمون اتاق رو ببین.' : 'ساعت راه افتاد! چرخ‌دنده‌های روی دیوار رو ببین.')
      : (sky ? 'حالا ستاره‌ی ' + digits[count] + ' رو بزن.' : '۰۱۲۳'[dials.filter(d => d === 0).length] + ' عقربه از ۳ عقربه تنظیم شد.');
  };
  for (let i = 0; i < (sky ? stars.length : 3); i++) {
    const b = document.createElement('button');
    b.type = 'button';
    if (sky) {
      b.textContent = digits[i];
      b.style.left = stars[i][0] + '%';
      b.style.top = stars[i][1] + '%';
      b.setAttribute('aria-label', 'ستاره‌ی ' + digits[i]);
    }
    b.addEventListener('click', () => {
      if (!puzzle.press(i)) { status.textContent = 'اول ستاره‌ی ' + digits[puzzle.state.stars] + ' رو بزن.'; return; }
      pc.syncWall();
      chime(puzzle.solved ? 880 : 330 + i * 82);
      refresh();
      if (puzzle.solved) {
        pc.activate();
        dialog.querySelector('.pc-exit').focus();
      } else if (sky) buttons[puzzle.state.stars].focus({ preventScroll: true });
    });
    buttons.push(b);
    board.append(b);
  }
  refresh();
  show(dialog);
}
