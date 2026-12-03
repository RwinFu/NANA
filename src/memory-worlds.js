// The four places behind the hall's magic frames (src/memory-trips.js): each one is the photo it hangs in,
// built around the two of them -- the snowy ridge they sat on, the road in the fog, the spring park, the street
// with the moon over it. Everything is made in code from a fixed seed, so a place is the same every visit.
//
// Coordinates are the place's own: the couple's spot is near (0, 0), the ground they walk on is flat at y = 0
// (the walk controls know no other ground), and everything else -- cliffs, hills, buildings -- rises or falls
// away beyond the walk area. The trip moves the place's group to TRIP_ORIGIN, far from the castle.
import * as THREE from 'three';

// ---------- small helpers -------------------------------------------------------------------------------------

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash2(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
export function vnoise(x, z) {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi);
  const b = hash2(xi + 1, zi);
  const c = hash2(xi, zi + 1);
  const d = hash2(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, z, octaves = 4) {
  let sum = 0;
  let amp = 0.5;
  let f = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i += 1) {
    sum += amp * vnoise(x * f + i * 17.3, z * f - i * 9.1);
    norm += amp;
    f *= 2.03;
    amp *= 0.5;
  }
  return sum / norm;
}
const smoothstep = (a, b, x) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

function canvasTexture(w, h, draw, { repeat = null, srgb = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  tex.anisotropy = 4;
  return tex;
}

// a soft round dot, for snow, pollen, sparkles and glows
function softDot(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  return canvasTexture(64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, inner);
    g.addColorStop(0.35, inner.replace(/[\d.]+\)$/, '0.55)'));
    g.addColorStop(1, outer);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

// a cloud: a handful of overlapping soft blobs
function cloudTexture(seed, tint = '255,255,255') {
  const r = rng(seed);
  return canvasTexture(256, 128, (ctx, w, h) => {
    for (let i = 0; i < 14; i += 1) {
      const x = w * (0.18 + r() * 0.64);
      const y = h * (0.42 + (r() - 0.5) * 0.3);
      const rad = h * (0.18 + r() * 0.26);
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, `rgba(${tint},0.55)`);
      g.addColorStop(1, `rgba(${tint},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
  });
}

/**
 * A sky dome that follows the camera: a gradient from the horizon up, a sun (or the glow of one behind clouds) and
 * whatever hangs in it (clouds, the moon) as children of `group`, so they stay at the horizon wherever she walks.
 */
function skyDome({ top, mid, horizon, below = horizon, sunDir = [0, 0.3, -1], sunColor = '#fff3d6', disc = 0, glow = 0.3 }) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color(top) },
      mid: { value: new THREE.Color(mid) },
      horizon: { value: new THREE.Color(horizon) },
      below: { value: new THREE.Color(below) },
      sunDir: { value: new THREE.Vector3(...sunDir).normalize() },
      sunColor: { value: new THREE.Color(sunColor) },
      disc: { value: disc },
      glow: { value: glow },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 top, mid, horizon, below, sunColor, sunDir;
      uniform float disc, glow;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 c = mix(horizon, mid, smoothstep(0.0, 0.28, h));
        c = mix(c, top, smoothstep(0.22, 0.95, h));
        c = mix(c, below, smoothstep(0.0, -0.25, h));
        float s = max(dot(d, sunDir), 0.0);
        c += sunColor * (pow(s, 900.0) * 3.0 * disc + pow(s, 12.0) * glow * 0.6 + pow(s, 3.0) * glow * 0.18);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const group = new THREE.Group();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(190, 40, 20), mat);
  dome.renderOrder = -20;
  dome.frustumCulled = false;
  group.add(dome);
  return group;
}

// A heightfield: `height(x, z)` and `color(x, y, z, out)` in the place's coordinates. Flat-shaded, so ridges and
// slopes read as facets in the soft light, the way the rest of the house is drawn.
function terrain({ w, d, segW, segD, cx = 0, cz = 0, height, color, flat = true }) {
  const geo = new THREE.PlaneGeometry(w, d, segW, segD);
  geo.rotateX(-Math.PI / 2);
  geo.translate(cx, 0, cz);
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = height(x, z);
    pos.setY(i, y);
    color(x, y, z, c);
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: flat }));
  return mesh;
}

// Many copies of one shape: `place(i, dummy, color)` sets each one; returns the mesh.
function scatter(geo, mat, count, place) {
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  let n = 0;
  for (let i = 0; i < count; i += 1) {
    dummy.position.set(0, 0, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    color.set('#ffffff');
    if (place(i, dummy, color) === false) continue;
    dummy.updateMatrix();
    mesh.setMatrixAt(n, dummy.matrix);
    mesh.setColorAt(n, color);
    n += 1;
  }
  mesh.count = n;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return mesh;
}

// Floating motes round the camera (snow, pollen, dust): they wrap inside a box that moves with her
function motes({ count, size, color, box = [26, 12, 26], fall = 0, sway = 0.3, opacity = 0.9, seed = 7, additive = false }) {
  const r = rng(seed);
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const base = [];
  for (let i = 0; i < count; i += 1) {
    base.push({ x: (r() - 0.5) * box[0], y: r() * box[1], z: (r() - 0.5) * box[2], p: r() * Math.PI * 2, s: 0.6 + r() * 0.8 });
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({
    size, map: softDot(), color, transparent: true, opacity, depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, sizeAttenuation: true,
  }));
  points.frustumCulled = false;
  const wrap = (v, half) => ((((v + half) % (2 * half)) + 2 * half) % (2 * half)) - half;
  return {
    points,
    update(dt, t, center) {
      for (let i = 0; i < count; i += 1) {
        const b = base[i];
        b.y -= fall * b.s * dt;
        if (b.y < 0) b.y += box[1];
        const x = center.x + wrap(b.x + Math.sin(t * 0.7 + b.p) * sway - center.x, box[0] / 2);
        const z = center.z + wrap(b.z + Math.cos(t * 0.6 + b.p) * sway - center.z, box[2] / 2);
        pos[i * 3] = x;
        pos[i * 3 + 1] = b.y + Math.sin(t * 1.3 + b.p) * 0.12;
        pos[i * 3 + 2] = z;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

// A deciduous tree: a tapered trunk and a crown of facetted blobs. Returned as plain data, so a place can put
// many of them into two instanced meshes (trunks, blobs) -- two draw calls for a whole wood.
function treeParts(r, x, z, { height = 5, crown = 1.6, lean = 0, young = false }) {
  const trunk = { x, z, h: height * (young ? 0.95 : 0.62), r: young ? 0.07 : 0.16 + r() * 0.08, lean };
  const blobs = [];
  const n = young ? 4 : 6;
  const cy = trunk.h + crown * (young ? 0.2 : 0.45);
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2 + r();
    const rr = crown * (young ? 0.45 : 0.62) * (0.5 + r() * 0.6);
    blobs.push({
      x: x + Math.cos(a) * rr + lean * trunk.h * 0.3,
      y: cy + (r() - 0.35) * crown * 0.8,
      z: z + Math.sin(a) * rr,
      s: crown * (young ? 0.38 : 0.55) * (0.65 + r() * 0.5),
    });
  }
  blobs.push({ x: x + lean * trunk.h * 0.3, y: cy + crown * 0.45, z, s: crown * (young ? 0.42 : 0.62) });
  return { trunk, blobs };
}
function buildTrees(trees, { bark, leaves, leafVar = 0.12, seed = 3 }) {
  const r = rng(seed);
  const group = new THREE.Group();
  const trunkGeo = new THREE.CylinderGeometry(0.6, 1, 1, 7, 1);
  trunkGeo.translate(0, 0.5, 0);
  const trunks = scatter(trunkGeo, new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true }), trees.length, (i, d, c) => {
    const t = trees[i].trunk;
    d.position.set(t.x, 0, t.z);
    d.scale.set(t.r, t.h, t.r);
    d.rotation.z = t.lean;
    c.set(bark).offsetHSL(0, 0, (r() - 0.5) * 0.08);
  });
  group.add(trunks);
  const blobs = trees.flatMap((t) => t.blobs);
  const leafColor = new THREE.Color(leaves);
  const crowns = scatter(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true }), blobs.length, (i, d, c) => {
    const b = blobs[i];
    d.position.set(b.x, b.y, b.z);
    d.scale.set(b.s, b.s * 0.85, b.s);
    d.rotation.set(r() * 3, r() * 3, r() * 3);
    c.copy(leafColor).offsetHSL((r() - 0.5) * 0.03, (r() - 0.5) * 0.1, (r() - 0.5) * leafVar + (b.y > 4 ? 0.04 : -0.02));
  });
  group.add(crowns);
  return group;
}

/**
 * The golden frame she leaves through: an empty gilt frame standing on the ground, the photo itself shimmering
 * inside it (the way back is into the picture), gold motes rising round it and a soft glow.
 */
export function buildGate(photoUrl, glowColor = '#ffd98a') {
  const group = new THREE.Group();
  const W = 1.36;
  const H = 2.3;
  const gold = new THREE.MeshStandardMaterial({ color: '#d9a441', metalness: 0.75, roughness: 0.32, emissive: '#5a3a08', emissiveIntensity: 0.35 });
  const bar = (w, h, x, y) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), gold);
    m.position.set(x, y, 0);
    group.add(m);
  };
  const y0 = 0.32;
  bar(W + 0.24, 0.14, 0, y0 - 0.05);
  bar(W + 0.24, 0.14, 0, y0 + H + 0.05);
  bar(0.14, H + 0.24, -W / 2 - 0.05, y0 + H / 2);
  bar(0.14, H + 0.24, W / 2 + 0.05, y0 + H / 2);
  // a crest on top and two little feet
  const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), gold);
  crest.position.set(0, y0 + H + 0.24, 0);
  crest.scale.set(1.3, 1, 0.6);
  group.add(crest);
  [-1, 1].forEach((s) => {
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.11, y0, 8), gold);
    foot.position.set(s * (W / 2 - 0.1), y0 / 2 - 0.05, 0);
    group.add(foot);
  });
  const photo = new THREE.TextureLoader().load(photoUrl);
  photo.colorSpace = THREE.SRGBColorSpace;
  const inner = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    uniforms: { uPhoto: { value: photo }, uTime: { value: 0 }, uGlow: { value: new THREE.Color(glowColor) }, uNear: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform sampler2D uPhoto;
      uniform float uTime, uNear;
      uniform vec3 uGlow;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv - 0.5;
        float r = length(p * vec2(1.0, 0.6));
        float a = atan(p.y, p.x);
        float swirl = sin(a * 3.0 + r * 18.0 - uTime * 2.0) * 0.5 + 0.5;
        vec2 wob = vec2(sin(vUv.y * 14.0 + uTime * 1.7), cos(vUv.x * 12.0 + uTime * 1.3)) * 0.006 * (1.0 - uNear * 0.6);
        vec3 photo = texture2D(uPhoto, vUv + wob).rgb;
        vec3 glow = mix(uGlow, vec3(1.0, 0.75, 0.85), swirl);
        float edge = smoothstep(0.15, 0.5, r);
        vec3 c = mix(photo, glow, 0.28 + 0.4 * edge - 0.18 * uNear);
        c += uGlow * (0.18 + 0.12 * sin(uTime * 2.4)) * (1.0 - edge);
        gl_FragColor = vec4(c, 0.92);
        #include <colorspace_fragment>
      }`,
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(W, H), inner);
  plane.position.set(0, y0 + H / 2, 0.01);
  group.add(plane);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ color: '#3a2a12', metalness: 0.4, roughness: 0.6 }));
  back.position.set(0, y0 + H / 2, -0.03);
  back.rotation.y = Math.PI;
  group.add(back);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot('rgba(255,220,150,0.9)'), color: glowColor, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  halo.scale.set(3.4, 4.2, 1);
  halo.position.set(0, y0 + H / 2, 0.05);
  group.add(halo);
  const light = new THREE.PointLight(glowColor, 2.4, 6, 2);
  light.position.set(0, 1.5, 0.8);
  group.add(light);
  // motes rising round it
  const count = 40;
  const r = rng(91);
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const seeds = Array.from({ length: count }, () => ({ a: r() * Math.PI * 2, y: r() * 3, s: 0.3 + r() * 0.6, rr: 0.5 + r() * 0.5 }));
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const sparks = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.07, map: softDot(), color: '#ffe7a8', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  sparks.frustumCulled = false;
  group.add(sparks);
  return {
    group,
    // the frame itself is in the way: she walks round it, not through its gilt
    halfWidth: W / 2 + 0.15,
    hitTargets: [plane],
    // the picture's middle and size in the frame's own space, and what glows in front of it (the portal home lays
    // its surface over the picture and puts the glow out while the camera goes through: src/memory-trips.js)
    picture: { y: y0 + H / 2, w: W, h: H },
    glow: [halo, sparks],
    update(dt, t, near = 0) {
      inner.uniforms.uTime.value = t;
      inner.uniforms.uNear.value += (near - inner.uniforms.uNear.value) * Math.min(1, dt * 3);
      halo.material.opacity = 0.45 + 0.12 * Math.sin(t * 2.1) + 0.25 * inner.uniforms.uNear.value;
      seeds.forEach((s, i) => {
        s.y += dt * s.s;
        if (s.y > 3) s.y = 0;
        const a = s.a + t * 0.4;
        pos[i * 3] = Math.cos(a) * s.rr * (W / 2 + 0.1);
        pos[i * 3 + 1] = y0 + s.y;
        pos[i * 3 + 2] = Math.sin(a) * 0.25;
      });
      geo.attributes.position.needsUpdate = true;
    },
  };
}

// ---------- the places --------------------------------------------------------------------------------------
//
// Each builder returns:
//   group               everything in the place's own coordinates (the trip moves it to TRIP_ORIGIN)
//   sky                 the dome group (follows the camera)
//   background, fog     for the place's scene
//   walk(x, z, m)       true where she may stand (place coordinates, m = her radius)
//   solids              [{ x, z, r } | { x0, x1, z0, z1 }] -- props she walks round; `tall` ones also stop the camera
//   update(dt, t, cam, her)  animate (cam and her in place coordinates)

// The ridge above the winding road: snow on the far peaks, brown earth and patches of snow round them, a flat
// rock at the edge where they sat with his arm round her.
export function buildMountain() {
  const r = rng(11);
  const group = new THREE.Group();
  const sky = skyDome({ top: '#7aa3d4', mid: '#b9cde2', horizon: '#e7ecef', sunDir: [-0.45, 0.42, -0.6], sunColor: '#fff4dc', disc: 0, glow: 0.35 });
  // clouds over the range
  [[-70, 46, -150, 90], [20, 58, -165, 120], [95, 40, -140, 80], [-130, 52, -95, 70], [150, 62, -60, 90], [-20, 70, 120, 110], [110, 50, 110, 80]].forEach(([x, y, z, s], i) => {
    const c = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTexture(30 + i), transparent: true, opacity: 0.9, depthWrite: false, fog: false }));
    c.position.set(x, y, z);
    c.scale.set(s, s * 0.32, 1);
    sky.add(c);
  });
  const edgeZ = (x) => -7.4 + 0.7 * Math.sin(x * 0.33 + 0.4) + 0.4 * Math.sin(x * 0.91 + 1.3);
  const height = (x, z) => {
    const e = edgeZ(x);
    const dist = Math.hypot(x, z + 1);
    let h = 0;
    if (z < e) {
      const d = e - z;
      h = -Math.min(58, d * d * 0.22 + d * 1.5);
      // the valley floor rolls, with low hills in it
      h += smoothstep(10, 40, d) * (fbm(x * 0.03, z * 0.03) - 0.4) * 22;
    } else {
      const out = Math.max(0, dist - 10.5);
      h = out * out * 0.05 + out * 0.3 + (fbm(x * 0.06, z * 0.06) - 0.5) * Math.min(7, out * 0.7);
    }
    // a little gravel roughness everywhere but under their feet
    h += (vnoise(x * 1.7, z * 1.7) - 0.5) * 0.08 * smoothstep(7.5, 9.5, dist);
    return h;
  };
  const rock = new THREE.Color('#7c6852');
  const rockDark = new THREE.Color('#5d4c3d');
  const gravel = new THREE.Color('#8f7d68');
  const snow = new THREE.Color('#eef1f4');
  const dry = new THREE.Color('#a08a63');
  const ground = terrain({
    w: 320, d: 200, segW: 150, segD: 100, cz: -55,
    height,
    color(x, y, z, c) {
      const n = fbm(x * 0.09, z * 0.09);
      const n2 = vnoise(x * 0.5, z * 0.5);
      c.copy(gravel).lerp(rockDark, smoothstep(0.45, 0.75, n) * 0.6).lerp(dry, smoothstep(0.55, 0.8, n2) * 0.35);
      if (y < -3) c.copy(rock).lerp(rockDark, n * 0.7).lerp(dry, smoothstep(0.6, 0.8, n2) * 0.3);
      // snow lies in streaks on the slopes and the valley, and in a few patches up here
      const streak = fbm(x * 0.05 + 3, z * 0.16);
      const lim = y < -3 ? 0.6 : 0.68;
      if (streak > lim && Math.hypot(x, z + 1) > 6) c.lerp(snow, smoothstep(lim, lim + 0.06, streak) * 0.92);
    },
  });
  group.add(ground);

  // the far range: snow above, bare rock below, sharp ridges
  const range = terrain({
    w: 560, d: 95, segW: 190, segD: 34, cz: -162,
    height(x, z) {
      const ridged = (px, pz) => 1 - Math.abs(2 * vnoise(px, pz) - 1);
      let h = 0;
      let amp = 1;
      let f = 1;
      for (let i = 0; i < 4; i += 1) {
        h += ridged(x * 0.014 * f + i * 5.1, z * 0.03 * f) * amp;
        amp *= 0.5;
        f *= 2.1;
      }
      const profile = Math.sin(Math.min(1, Math.max(0, (z + 210) / 95)) * Math.PI);
      return -46 + Math.pow(h / 1.6, 1.7) * 66 * profile;
    },
    color(x, y, z, c) {
      const line = -6 + (fbm(x * 0.04, z * 0.04) - 0.5) * 16;
      c.set('#6e6159').lerp(new THREE.Color('#857464'), vnoise(x * 0.1, z * 0.1) * 0.6);
      if (y > line) c.set('#f3f5f8').lerp(new THREE.Color('#d7dee8'), vnoise(x * 0.2, z * 0.2) * 0.5);
    },
  });
  group.add(range);

  // the road winding down in the valley, a few cars on it, and poles beside it
  const roadPts = [];
  for (let z = -16; z >= -128; z -= 2) {
    const x = 26 * Math.sin(z * 0.045 + 0.6) + 10 * Math.sin(z * 0.11) - 6;
    roadPts.push(new THREE.Vector3(x, 0, z));
  }
  const roadCurve = new THREE.CatmullRomCurve3(roadPts);
  const roadGeo = new THREE.BufferGeometry();
  const steps = 160;
  const rv = [];
  const ri = [];
  for (let i = 0; i <= steps; i += 1) {
    const p = roadCurve.getPointAt(i / steps);
    const tan = roadCurve.getTangentAt(i / steps);
    const nx = -tan.z;
    const nz = tan.x;
    [-1, 1].forEach((s) => {
      const x = p.x + nx * s * 2.2;
      const z = p.z + nz * s * 2.2;
      rv.push(x, height(x, z) + 0.25, z);
    });
    if (i < steps) ri.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(rv, 3));
  roadGeo.setIndex(ri);
  roadGeo.computeVertexNormals();
  group.add(new THREE.Mesh(roadGeo, new THREE.MeshLambertMaterial({ color: '#b8b3ab', side: THREE.DoubleSide })));
  const carColors = ['#f2f2f2', '#2b2f36', '#b8bcc4', '#8d1f22', '#f2f2f2', '#33465e'];
  const cars = carColors.map((color, i) => {
    const car = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.2, 3.6), new THREE.MeshLambertMaterial({ color }));
    group.add(car);
    return { car, u: i / carColors.length, v: (i % 2 ? -1 : 1) * (0.006 + r() * 0.004) };
  });
  const poleMat = new THREE.MeshLambertMaterial({ color: '#7a7066' });
  for (let i = 1; i < 9; i += 1) {
    const p = roadCurve.getPointAt(i / 9);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 9, 5), poleMat);
    pole.position.set(p.x + 5, height(p.x + 5, p.z) + 4.5, p.z);
    group.add(pole);
  }

  // stones and dry grass on the ridge, patches of old snow
  const stoneGeo = new THREE.DodecahedronGeometry(1, 0);
  group.add(scatter(stoneGeo, new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true }), 190, (i, d, c) => {
    const a = r() * Math.PI * 2;
    const rad = 1.5 + Math.sqrt(r()) * 13;
    const x = Math.cos(a) * rad;
    const z = Math.sin(a) * rad - 1;
    if (z < edgeZ(x) + 0.2) return false;
    if (Math.abs(x - 0.4) < 2 && Math.abs(z + 5.4) < 1.3) return false; // the seat
    const s = 0.04 + Math.pow(r(), 3) * 0.4;
    d.position.set(x, height(x, z) + s * 0.25, z);
    d.scale.set(s * (1 + r()), s * 0.6, s * (1 + r()));
    d.rotation.set(r(), r() * 6, r());
    c.set(r() < 0.5 ? '#8a7b6c' : '#6d5f52').offsetHSL(0, 0, (r() - 0.5) * 0.1);
    return true;
  }));
  const tuftGeo = new THREE.ConeGeometry(0.035, 0.38, 3);
  tuftGeo.translate(0, 0.19, 0);
  group.add(scatter(tuftGeo, new THREE.MeshLambertMaterial({ color: '#ffffff' }), 420, (i, d, c) => {
    const a = r() * Math.PI * 2;
    const rad = 3 + Math.sqrt(r()) * 14;
    const x = Math.cos(a) * rad + (r() - 0.5) * 0.3;
    const z = Math.sin(a) * rad - 1;
    if (z < edgeZ(x) - 0.5) return false;
    d.position.set(x, height(x, z), z);
    d.rotation.set((r() - 0.5) * 0.7, r() * 6, (r() - 0.5) * 0.7);
    d.scale.setScalar(0.6 + r() * 0.9);
    c.set('#b79c62').offsetHSL(0, -0.05, (r() - 0.5) * 0.12);
    return true;
  }));
  const patchMat = new THREE.MeshLambertMaterial({ color: '#f1f3f6' });
  for (let i = 0; i < 9; i += 1) {
    const geo = new THREE.CircleGeometry(1, 14);
    const p = geo.attributes.position;
    for (let k = 1; k < p.count; k += 1) {
      const j = 0.55 + r() * 0.6;
      p.setXY(k, p.getX(k) * j, p.getY(k) * j);
    }
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, patchMat);
    const a = r() * Math.PI * 2;
    const rad = 5.5 + r() * 7;
    const x = Math.cos(a) * rad;
    const z = Math.sin(a) * rad - 1;
    if (z < edgeZ(x) + 0.5) continue;
    m.position.set(x, height(x, z) + 0.012, z);
    m.scale.set(0.5 + r() * 1.2, 1, 0.3 + r() * 0.7);
    m.rotation.y = r() * 6;
    group.add(m);
  }

  // the flat rock at the edge: the seat
  const seatRock = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: '#7d7064', flatShading: true }));
  seatRock.scale.set(1.5, 0.56, 0.72);
  seatRock.position.set(0.43, 0, -5.4);
  group.add(seatRock);
  const seatTop = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.05, 0.08, 9), new THREE.MeshLambertMaterial({ color: '#86796c', flatShading: true }));
  seatTop.scale.set(1.25, 1, 0.5);
  seatTop.position.set(0.43, 0.5, -5.4);
  group.add(seatTop);

  const snowfall = motes({ count: 420, size: 0.07, color: '#ffffff', box: [30, 14, 30], fall: 0.55, sway: 0.5, opacity: 0.85, seed: 5 });
  group.add(snowfall.points);

  const lights = [
    new THREE.HemisphereLight('#e9f0fa', '#7f6a55', 1.45),
    (() => { const l = new THREE.DirectionalLight('#fff1da', 1.55); l.position.set(-30, 50, -25); return l; })(),
    (() => { const l = new THREE.DirectionalLight('#cddbff', 0.4); l.position.set(10, 12, 30); return l; })(),
  ];
  lights.forEach((l) => group.add(l));

  return {
    group, sky, height,
    background: new THREE.Color('#e3e8ec'),
    fog: new THREE.Fog('#e3e8ec', 38, 215),
    walk: (x, z, m) => Math.hypot(x, z + 1.2) < 8.8 - m && z > edgeZ(x) + 0.9 + m,
    solids: [{ x0: -0.85, x1: 1.71, z0: -5.85, z1: -4.95 }],
    update(dt, t, cam) {
      snowfall.update(dt, t, cam);
      cars.forEach((c) => {
        c.u = (c.u + c.v * dt + 1) % 1;
        const p = roadCurve.getPointAt(c.u);
        const tan = roadCurve.getTangentAt(c.u);
        const side = c.v > 0 ? 1 : -1;
        const x = p.x - tan.z * side * 1.1;
        const z = p.z + tan.x * side * 1.1;
        c.car.position.set(x, height(x, z) + 0.85, z);
        c.car.rotation.y = Math.atan2(tan.x, tan.z);
      });
    },
  };
}

// The road through the fog: a pale wet road along a green hill, the hill going up into the cloud behind them,
// a rail on the valley side, fog drifting across.
export function buildFog() {
  const r = rng(23);
  const group = new THREE.Group();
  const fogColor = '#ccd3cf';
  const sky = skyDome({ top: '#e3e7e4', mid: '#d6dcd8', horizon: fogColor, sunDir: [0.2, 0.6, -0.5], sunColor: '#ffffff', glow: 0.18 });
  const height = (x, z) => {
    if (z < -3.4) {
      const d = -3.4 - z;
      return Math.pow(d, 1.22) * 1.05 + (fbm(x * 0.07, z * 0.07) - 0.5) * Math.min(5, d * 0.5) + vnoise(x * 0.8, z * 0.8) * 0.15 * Math.min(1, d);
    }
    if (z > 5.6) {
      const d = z - 5.6;
      return -d * 0.62 - (fbm(x * 0.05, z * 0.05) - 0.4) * d * 0.3;
    }
    return 0;
  };
  const hill = new THREE.Color('#6f7e4b');
  const hillLight = new THREE.Color('#8d9860');
  const earth = new THREE.Color('#857559');
  const gravel = new THREE.Color('#a39d8f');
  group.add(terrain({
    w: 160, d: 100, segW: 140, segD: 90, cz: -10,
    height,
    color(x, y, z, c) {
      if (z > -3.4 && z < 5.6) { c.copy(gravel).offsetHSL(0, 0, (vnoise(x * 2, z * 2) - 0.5) * 0.06); return; }
      const n = fbm(x * 0.12, z * 0.12);
      c.copy(hill).lerp(hillLight, n * 0.8);
      // bare earth in streaks running down the slope
      const streak = fbm(x * 0.35, z * 0.06 + 4);
      c.lerp(earth, smoothstep(0.58, 0.72, streak) * 0.75);
    },
  }));
  // the road: pale concrete, damp, a worn line down the middle
  const roadTex = canvasTexture(512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#c4bfb5';
    ctx.fillRect(0, 0, w, h);
    const rr = rng(4);
    for (let i = 0; i < 2200; i += 1) {
      const v = 170 + rr() * 50;
      ctx.fillStyle = `rgba(${v},${v - 4},${v - 10},0.35)`;
      ctx.fillRect(rr() * w, rr() * h, 2, 2);
    }
    // damp patches
    for (let i = 0; i < 14; i += 1) {
      const x = rr() * w;
      const y = rr() * h;
      const g = ctx.createRadialGradient(x, y, 0, x, y, 30 + rr() * 50);
      g.addColorStop(0, 'rgba(120,118,112,0.35)');
      g.addColorStop(1, 'rgba(120,118,112,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.fillStyle = 'rgba(245,242,230,0.55)';
    for (let x = 0; x < w; x += 64) ctx.fillRect(x, h / 2 - 2, 34, 4);
  }, { repeat: [14, 1] });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(160, 4.2), new THREE.MeshLambertMaterial({ map: roadTex }));
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.012, 0.9);
  group.add(road);
  // the rail on the valley side
  const railMat = new THREE.MeshLambertMaterial({ color: '#a4abaf' });
  for (let x = -60; x <= 60; x += 2.4) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 0.1), railMat);
    post.position.set(x, 0.4, 5.0);
    group.add(post);
  }
  const rail = new THREE.Mesh(new THREE.BoxGeometry(120, 0.28, 0.06), railMat);
  rail.position.set(0, 0.62, 4.94);
  group.add(rail);
  // bushes and small pines on the hill, white flowers in the grass near the road
  group.add(scatter(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true }), 110, (i, d, c) => {
    const x = (r() - 0.5) * 90;
    const z = -4 - r() * 26;
    const s = 0.35 + r() * 0.9;
    d.position.set(x, height(x, z) + s * 0.4, z);
    d.scale.set(s * 1.3, s, s * 1.2);
    d.rotation.y = r() * 6;
    c.set(r() < 0.5 ? '#4d5f36' : '#5d6e3f').offsetHSL(0, 0, (r() - 0.5) * 0.06);
    return true;
  }));
  const pines = [];
  for (let i = 0; i < 46; i += 1) {
    const x = (r() - 0.5) * 120;
    const z = r() < 0.6 ? -10 - r() * 30 : 9 + r() * 26;
    pines.push({ x, z, s: 2.5 + r() * 3.5 });
  }
  const pineGeo = new THREE.ConeGeometry(1, 2.6, 7);
  pineGeo.translate(0, 1.3 + 0.5, 0);
  group.add(scatter(pineGeo, new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true }), pines.length, (i, d, c) => {
    const p = pines[i];
    d.position.set(p.x, height(p.x, p.z) - 0.3, p.z);
    d.scale.set(p.s * 0.42, p.s, p.s * 0.42);
    c.set('#3e5233').offsetHSL(0, 0, (r() - 0.5) * 0.05);
    return true;
  }));
  group.add(scatter(new THREE.OctahedronGeometry(0.045, 0), new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#555555' }), 420, (i, d, c) => {
    const x = (r() - 0.5) * 40;
    const z = -3.6 - r() * 6;
    d.position.set(x, height(x, z) + 0.06, z);
    c.set(r() < 0.85 ? '#f4f4ee' : '#f2d97a');
    return true;
  }));
  // fog banks drifting across
  const fogTex = cloudTexture(77, '240,243,241');
  const banks = [];
  for (let i = 0; i < 26; i += 1) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: fogTex, transparent: true, opacity: 0.32 + r() * 0.2, depthWrite: false }));
    const size = 10 + r() * 14;
    s.scale.set(size, size * 0.45, 1);
    const b = { s, x: (r() - 0.5) * 70, y: 0.6 + r() * 5, z: -14 + r() * 30, v: 0.25 + r() * 0.5 };
    s.position.set(b.x, b.y, b.z);
    group.add(s);
    banks.push(b);
  }
  const mist = motes({ count: 160, size: 0.05, color: '#ffffff', box: [24, 6, 24], fall: 0.02, sway: 0.8, opacity: 0.4, seed: 9 });
  group.add(mist.points);
  const lights = [
    new THREE.HemisphereLight('#f3f6f3', '#5e6a4b', 1.6),
    (() => { const l = new THREE.DirectionalLight('#ffffff', 0.6); l.position.set(8, 30, 14); return l; })(),
  ];
  lights.forEach((l) => group.add(l));
  return {
    group, sky, height,
    background: new THREE.Color(fogColor),
    fog: new THREE.FogExp2(fogColor, 0.052),
    walk: (x, z, m) => Math.abs(x) < 17 - m && z > -3.0 + m && z < 4.5 - m,
    solids: [],
    update(dt, t, cam) {
      mist.update(dt, t, cam);
      banks.forEach((b) => {
        b.x += b.v * dt;
        if (b.x > 36) b.x -= 72;
        b.s.position.set(cam.x + ((b.x - cam.x + 36 + 720) % 72) - 36, b.y, b.z);
      });
    },
  };
}

// The spring park: low sun through fresh leaves, long grass, flowers, a fallen log to sit on, butterflies.
export function buildSpring() {
  const r = rng(37);
  const group = new THREE.Group();
  const sunDir = new THREE.Vector3(-0.55, 0.32, -0.7).normalize();
  const sky = skyDome({ top: '#4f9be6', mid: '#98cbf3', horizon: '#e2f1fa', sunDir: sunDir.toArray(), sunColor: '#fff2cf', disc: 1, glow: 0.9 });
  [[60, 45, -120, 70], [-90, 52, -100, 80], [120, 60, 40, 90], [-60, 58, 130, 80]].forEach(([x, y, z, s], i) => {
    const c = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTexture(60 + i), transparent: true, opacity: 0.85, depthWrite: false, fog: false }));
    c.position.set(x, y, z);
    c.scale.set(s, s * 0.3, 1);
    sky.add(c);
  });
  const height = (x, z) => {
    const d = Math.hypot(x, z - 1);
    const out = Math.max(0, d - 11);
    return (fbm(x * 0.04, z * 0.04) - 0.5) * 3.2 * smoothstep(0, 10, out) + out * 0.05;
  };
  const grass = new THREE.Color('#5c9638');
  const grassLight = new THREE.Color('#8fc554');
  const shade = new THREE.Color('#467329');
  const litter = new THREE.Color('#7b6646');
  group.add(terrain({
    w: 230, d: 230, segW: 110, segD: 110,
    height,
    color(x, y, z, c) {
      const n = fbm(x * 0.12, z * 0.12);
      c.copy(grass).lerp(grassLight, smoothstep(0.45, 0.7, n)).lerp(shade, smoothstep(0.5, 0.3, n) * 0.6);
      const l = fbm(x * 0.2 + 7, z * 0.2);
      c.lerp(litter, smoothstep(0.62, 0.74, l) * 0.7);
    },
    flat: false,
  }));
  // trees round the clearing: big ones and young thin ones, the way the park in the photo has them
  const trees = [];
  const spots = [];
  for (let i = 0; i < 20; i += 1) {
    const a = (i / 20) * Math.PI * 2 + r() * 0.3;
    const rad = 9.5 + r() * 18;
    spots.push([Math.cos(a) * rad, Math.sin(a) * rad + 1]);
  }
  spots.push([-6.5, -5.5], [5.8, -6.8], [-9.5, 4.5]);
  spots.forEach(([x, z], i) => {
    const young = i % 3 === 1;
    trees.push(treeParts(r, x, z, { height: young ? 5.5 + r() * 2 : 6 + r() * 3, crown: young ? 1.4 : 2.2 + r() * 1.2, lean: (r() - 0.5) * 0.12, young }));
  });
  group.add(buildTrees(trees, { bark: '#6a5444', leaves: '#7fbf4c', leafVar: 0.14, seed: 8 }));
  // long grass, flowers
  const tuft = new THREE.ConeGeometry(0.03, 0.3, 3);
  tuft.translate(0, 0.15, 0);
  group.add(scatter(tuft, new THREE.MeshLambertMaterial({ color: '#ffffff' }), 1700, (i, d, c) => {
    const a = r() * Math.PI * 2;
    const rad = 1.2 + Math.sqrt(r()) * 16;
    const x = Math.cos(a) * rad;
    const z = Math.sin(a) * rad + 1;
    if (Math.abs(x) < 1.6 && Math.abs(z) < 0.6) return false; // the log
    d.position.set(x, height(x, z), z);
    d.rotation.set((r() - 0.5) * 0.8, r() * 6, (r() - 0.5) * 0.8);
    d.scale.setScalar(0.6 + r() * 1.1);
    c.set(r() < 0.6 ? '#6aa53f' : '#88bf52').offsetHSL(0, 0, (r() - 0.5) * 0.1);
    return true;
  }));
  const petals = ['#ffd84a', '#ffffff', '#c7a3f2', '#ffb3c7'];
  group.add(scatter(new THREE.IcosahedronGeometry(0.05, 0), new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#333333' }), 320, (i, d, c) => {
    const a = r() * Math.PI * 2;
    const rad = 1.5 + Math.sqrt(r()) * 14;
    const x = Math.cos(a) * rad;
    const z = Math.sin(a) * rad + 1;
    d.position.set(x, height(x, z) + 0.12 + r() * 0.12, z);
    d.scale.set(1, 0.6, 1);
    c.set(petals[Math.floor(r() * petals.length)]);
    return true;
  }));
  // the fallen log they sit on (its top at seat height), a little moss, two mushrooms
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.3, 2.7, 12), new THREE.MeshLambertMaterial({ color: '#6b5242', flatShading: true }));
  log.rotation.z = Math.PI / 2;
  log.position.set(0, 0.27, 0);
  group.add(log);
  [-1, 1].forEach((s) => {
    const cap = new THREE.Mesh(new THREE.CircleGeometry(0.27, 12), new THREE.MeshLambertMaterial({ color: '#c9a77c' }));
    cap.rotation.y = s * Math.PI / 2;
    cap.position.set(s * 1.351, 0.27, 0);
    group.add(cap);
  });
  const moss = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 6, 0, Math.PI * 2, 0, 0.9), new THREE.MeshLambertMaterial({ color: '#6c9a3a' }));
  moss.scale.set(1.4, 0.4, 1);
  moss.position.set(-1.05, 0.5, 0.02);
  group.add(moss);
  [[1.6, 0.35], [1.75, 0.1]].forEach(([x, z], i) => {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.12, 6), new THREE.MeshLambertMaterial({ color: '#f3eadb' }));
    stem.position.set(x, 0.06, z);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.07 - i * 0.015, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#d44b3a' }));
    cap.position.set(x, 0.12, z);
    group.add(stem, cap);
  });
  // light through the leaves: a few soft shafts leaning away from the sun
  const shaftTex = canvasTexture(64, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,240,200,0)');
    g.addColorStop(0.35, 'rgba(255,240,200,0.55)');
    g.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    const s = ctx.createLinearGradient(0, 0, w, 0);
    s.addColorStop(0, 'rgba(0,0,0,1)');
    s.addColorStop(0.5, 'rgba(0,0,0,0)');
    s.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = s;
    ctx.fillRect(0, 0, w, h);
  });
  const shafts = [];
  for (let i = 0; i < 6; i += 1) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6 + r() * 1.4, 11), new THREE.MeshBasicMaterial({ map: shaftTex, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
    const x = (r() - 0.5) * 16;
    const z = -6 + (r() - 0.5) * 10;
    m.position.set(x, 4.2, z);
    m.rotation.set(0, Math.atan2(sunDir.x, sunDir.z) + Math.PI / 2, -0.55);
    group.add(m);
    shafts.push({ m, p: r() * 6 });
  }
  const pollen = motes({ count: 220, size: 0.05, color: '#ffe9a8', box: [22, 7, 22], fall: -0.04, sway: 0.6, opacity: 0.85, seed: 13, additive: true });
  group.add(pollen.points);
  // butterflies
  const wingTex = canvasTexture(64, 64, (ctx, w, h) => {
    ctx.fillStyle = '#ff9f2e';
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.42, w * 0.46, h * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a2410';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#3a2410';
    ctx.stroke();
    ctx.fillStyle = '#fff6e0';
    [[0.3, 0.3], [0.65, 0.5], [0.45, 0.62]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(w * x, h * y, 4, 0, Math.PI * 2); ctx.fill(); });
  });
  const wingMat = new THREE.MeshLambertMaterial({ map: wingTex, transparent: true, side: THREE.DoubleSide, alphaTest: 0.3 });
  const wingGeo = new THREE.PlaneGeometry(0.16, 0.13);
  wingGeo.translate(0.08, 0, 0);
  const flies = [0, 1, 2].map((i) => {
    const b = new THREE.Group();
    const wings = [-1, 1].map((s) => {
      const pivot = new THREE.Group();
      const wing = new THREE.Mesh(wingGeo, wingMat);
      wing.rotation.x = -Math.PI / 2;
      pivot.add(wing);
      pivot.scale.x = s;
      b.add(pivot);
      return pivot;
    });
    group.add(b);
    return { b, wings, p: i * 2.1, rad: 2.2 + i * 1.3, h: 0.7 + i * 0.4 };
  });
  const lights = [
    new THREE.HemisphereLight('#eaf6ff', '#587a36', 1.25),
    (() => { const l = new THREE.DirectionalLight('#fff0cf', 2.3); l.position.copy(sunDir).multiplyScalar(40); return l; })(),
    (() => { const l = new THREE.DirectionalLight('#d6ecff', 0.45); l.position.set(10, 8, 20); return l; })(),
  ];
  lights.forEach((l) => group.add(l));
  return {
    group, sky, height,
    background: new THREE.Color('#e2f1fa'),
    fog: new THREE.Fog('#e2f1fa', 30, 160),
    walk: (x, z, m) => Math.hypot(x, z - 1) < 10 - m,
    solids: [{ x0: -1.4, x1: 1.4, z0: -0.36, z1: 0.36 }, ...trees.map((t) => ({ x: t.trunk.x, z: t.trunk.z, r: t.trunk.r + 0.12, tall: true }))],
    update(dt, t, cam) {
      pollen.update(dt, t, cam);
      shafts.forEach((s) => { s.m.material.opacity = 0.11 + 0.06 * Math.sin(t * 0.6 + s.p); });
      flies.forEach((f) => {
        const a = t * 0.45 + f.p;
        f.b.position.set(Math.cos(a) * f.rad + Math.sin(a * 2.3) * 0.6, f.h + Math.sin(a * 3.1) * 0.35, 1 + Math.sin(a) * f.rad * 0.7);
        f.b.rotation.y = -a + Math.PI;
        const flap = Math.sin(t * 22 + f.p) * 0.9;
        f.wings[0].rotation.z = flap;
        f.wings[1].rotation.z = flap;
      });
    },
  };
}

// The street at blue hour: sand-coloured apartment fronts with balconies, wires across, a tree, the lamps coming
// on, the windows lighting one by one -- and the moon up between the roofs.
export function buildStreet() {
  const r = rng(53);
  const group = new THREE.Group();
  const sky = skyDome({ top: '#2f548f', mid: '#6f94c6', horizon: '#efc89f', below: '#3a3530', sunDir: [0.15, 0.02, -1], sunColor: '#ffb783', glow: 0.75 });
  // the moon, high up behind them, a little to the left as the photo has it
  const moonTex = canvasTexture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,250,235,0.5)');
    g.addColorStop(0.25, 'rgba(255,250,235,0.2)');
    g.addColorStop(1, 'rgba(255,250,235,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fffaf0';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(w / 2 + w * 0.07, h / 2 - w * 0.04, w * 0.15, 0, Math.PI * 2);
    ctx.fill();
  });
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, transparent: true, depthWrite: false, fog: false }));
  const moonDir = new THREE.Vector3(-0.22, 0.78, -0.58).normalize();
  moon.position.copy(moonDir).multiplyScalar(150);
  moon.scale.set(30, 30, 1);
  moon.renderOrder = -19;
  sky.add(moon);
  // a few early stars
  const starGeo = new THREE.BufferGeometry();
  const sp = [];
  for (let i = 0; i < 60; i += 1) {
    const a = r() * Math.PI * 2;
    const y = 0.55 + r() * 0.45;
    const rr = Math.sqrt(1 - y * y);
    sp.push(Math.cos(a) * rr * 160, y * 160, Math.sin(a) * rr * 160);
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ size: 1.1, map: softDot(), color: '#fff6e6', transparent: true, opacity: 0.7, depthWrite: false, fog: false, sizeAttenuation: true }));
  stars.renderOrder = -19;
  sky.add(stars);

  // the street: asphalt, kerbs, pavements
  const asphalt = canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#4a4a4f';
    ctx.fillRect(0, 0, w, h);
    const rr = rng(6);
    for (let i = 0; i < 3000; i += 1) {
      const v = 55 + rr() * 40;
      ctx.fillStyle = `rgba(${v},${v},${v + 4},0.5)`;
      ctx.fillRect(rr() * w, rr() * h, 1.5, 1.5);
    }
    ctx.fillStyle = 'rgba(235,230,215,0.8)';
    ctx.fillRect(w / 2 - 3, 0, 6, h * 0.55);
  }, { repeat: [1, 40] });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(8, 160), new THREE.MeshLambertMaterial({ map: asphalt }));
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.005, -50);
  group.add(road);
  const paving = canvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#c9b89c';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(120,100,80,0.45)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 4; i += 1) {
      ctx.beginPath(); ctx.moveTo(0, (i * h) / 4); ctx.lineTo(w, (i * h) / 4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo((i * w) / 4, 0); ctx.lineTo((i * w) / 4, h); ctx.stroke();
    }
  }, { repeat: [1, 70] });
  [-1, 1].forEach((s) => {
    const walkway = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 160), new THREE.MeshLambertMaterial({ map: paving }));
    walkway.rotation.x = -Math.PI / 2;
    walkway.position.set(s * 5.2, 0.01, -50);
    group.add(walkway);
    const kerb = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 160), new THREE.MeshLambertMaterial({ color: '#9a9590' }));
    kerb.position.set(s * 4.05, 0.03, -50);
    group.add(kerb);
  });

  // the buildings: a facade texture per style, tiled per floor; lit windows glow from an emissive copy
  const styles = ['#d8c3a0', '#cdb48c', '#e4d6bc', '#c2a57e', '#d9c9ad'];
  const facade = (base, seed) => {
    const rr = rng(seed);
    const lit = [];
    const map = canvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);
      // stone courses
      ctx.fillStyle = 'rgba(0,0,0,0.05)';
      for (let y = 0; y < h; y += 16) ctx.fillRect(0, y, w, 1.5);
      for (let i = 0; i < 2; i += 1) {
        const x = 26 + i * 128;
        const on = rr() < 0.42;
        lit.push(on);
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fillRect(x - 8, 40, 92, 168);
        ctx.fillStyle = on ? '#f3c27a' : '#2e3a4c';
        ctx.fillRect(x, 48, 76, 120);
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(x, 48, 76, 30);
        ctx.strokeStyle = '#6d5a44';
        ctx.lineWidth = 4;
        ctx.strokeRect(x, 48, 76, 120);
        ctx.beginPath(); ctx.moveTo(x + 38, 48); ctx.lineTo(x + 38, 168); ctx.stroke();
        // the balcony rail
        ctx.strokeStyle = '#3b3631';
        ctx.lineWidth = 3;
        ctx.strokeRect(x - 10, 170, 96, 36);
        for (let k = 0; k < 9; k += 1) { ctx.beginPath(); ctx.moveTo(x - 10 + k * 12, 170); ctx.lineTo(x - 10 + k * 12, 206); ctx.stroke(); }
      }
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(0, h - 10, w, 10);
    }, { repeat: [1, 1] });
    const glow = canvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, w, h);
      lit.forEach((on, i) => {
        if (!on) return;
        ctx.fillStyle = '#ffcf8a';
        ctx.fillRect(26 + i * 128, 48, 76, 120);
      });
    }, { repeat: [1, 1] });
    return { map, glow };
  };
  const facades = styles.map((c, i) => facade(c, 100 + i));
  const balconyMat = new THREE.MeshLambertMaterial({ color: '#e9dcc4' });
  const balconies = [];
  const buildings = [];
  [-1, 1].forEach((side) => {
    let z = 18;
    while (z > -120) {
      const w = 9 + Math.floor(r() * 3) * 2.5;
      const floors = 4 + Math.floor(r() * 4);
      const h = floors * 3.2 + 1.2;
      const style = Math.floor(r() * styles.length);
      const f = facades[style];
      const map = f.map.clone();
      map.needsUpdate = true;
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(w / 6.4, floors);
      const glow = f.glow.clone();
      glow.needsUpdate = true;
      glow.wrapS = glow.wrapT = THREE.RepeatWrapping;
      glow.repeat.set(w / 6.4, floors);
      const mat = new THREE.MeshLambertMaterial({ map, emissiveMap: glow, emissive: '#ffffff', emissiveIntensity: 0.85 });
      const side2 = new THREE.MeshLambertMaterial({ color: styles[style] });
      const box = new THREE.Mesh(new THREE.BoxGeometry(12, h, w), [side2, side2, side2, side2, side2, side2]);
      const front = new THREE.Mesh(new THREE.PlaneGeometry(w, h - 1.2), mat);
      const x = side * (6.4 + 6);
      box.position.set(x, h / 2, z - w / 2);
      front.position.set(side * 6.41, 1.2 + (h - 1.2) / 2, z - w / 2);
      front.rotation.y = -side * Math.PI / 2;
      group.add(box, front);
      // the shop floor: dark glass, warm light, an awning
      const shop = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.6, 1.0), new THREE.MeshLambertMaterial({ color: '#3b2f26', emissive: r() < 0.6 ? '#ffb46a' : '#222', emissiveIntensity: 0.5 }));
      shop.position.set(side * 6.415, 0.65, z - w / 2);
      shop.rotation.y = -side * Math.PI / 2;
      group.add(shop);
      // cornice
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, w), new THREE.MeshLambertMaterial({ color: '#efe4cf' }));
      cornice.position.set(side * 6.6, h - 0.2, z - w / 2);
      group.add(cornice);
      for (let fl = 1; fl < floors; fl += 1) {
        for (let k = 0; k < Math.floor(w / 3.2); k += 1) {
          if (r() < 0.45) continue;
          balconies.push({ x: side * 6.75, y: 1.2 + fl * 3.2 - 0.05 + 0.0, z: z - (k + 0.5) * 3.2 });
        }
      }
      buildings.push({ x0: side < 0 ? -40 : 6.3, x1: side < 0 ? -6.3 : 40, z0: z - w, z1: z });
      z -= w;
    }
  });
  group.add(scatter(new THREE.BoxGeometry(0.75, 0.12, 2.4), balconyMat, balconies.length, (i, d, c) => {
    const b = balconies[i];
    d.position.set(b.x, b.y, b.z);
    c.set('#efe4cf');
    return true;
  }));

  // wires across the street and along it
  const wire = [];
  const sag = (a, b, n = 10, drop = 0.8) => {
    for (let i = 0; i < n; i += 1) {
      const t0 = i / n;
      const t1 = (i + 1) / n;
      const p = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(Math.PI * t) * drop, a[2] + (b[2] - a[2]) * t];
      wire.push(...p(t0), ...p(t1));
    }
  };
  for (let i = 0; i < 9; i += 1) {
    const z = 8 - i * 7 - r() * 3;
    sag([-6.3, 8.5 + r() * 3, z], [6.3, 8.5 + r() * 3, z - 2 + r() * 4], 12, 0.6 + r() * 0.6);
  }
  [[-3.6, 9.4], [-3.4, 8.9], [3.7, 9.1]].forEach(([x, y]) => {
    for (let z = 14; z > -60; z -= 12) sag([x, y, z], [x, y, z - 12], 8, 0.35);
  });
  const wireGeo = new THREE.BufferGeometry();
  wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3));
  group.add(new THREE.LineSegments(wireGeo, new THREE.LineBasicMaterial({ color: '#262628' })));
  // poles for the wires along it
  for (let z = 14; z > -60; z -= 12) {
    [-3.9, 3.95].forEach((x) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 9.6, 6), new THREE.MeshLambertMaterial({ color: '#4a4643' }));
      pole.position.set(x * 1.12, 4.8, z);
      group.add(pole);
    });
  }
  // street lamps
  const lampMat = new THREE.MeshLambertMaterial({ color: '#34322f' });
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffd69a' });
  const glowMat = new THREE.SpriteMaterial({ map: softDot('rgba(255,210,150,0.9)'), color: '#ffc98a', transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending });
  const lamps = [[-4.6, 6], [4.6, -4], [-4.6, -16], [4.6, -28], [-4.6, -40], [4.6, -52]];
  lamps.forEach(([x, z], i) => {
    const s = Math.sign(x);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 5.2, 8), lampMat);
    pole.position.set(x, 2.6, z);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.06, 0.06), lampMat);
    arm.position.set(x - s * 0.45, 5.15, z);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.24), lampMat);
    head.position.set(x - s * 0.9, 5.08, z);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.18), bulbMat);
    bulb.position.set(x - s * 0.9, 4.99, z);
    const halo = new THREE.Sprite(glowMat);
    halo.position.set(x - s * 0.9, 4.95, z);
    halo.scale.set(2.2, 2.2, 1);
    group.add(pole, arm, head, bulb, halo);
    if (i < 3) {
      const l = new THREE.PointLight('#ffc78a', 9, 13, 1.6);
      l.position.set(x - s * 0.9, 4.7, z);
      group.add(l);
    }
  });
  // two street trees and a few parked cars
  const trees = [treeParts(r, 5.1, 9, { height: 7, crown: 2.3 }), treeParts(r, -5.1, -9, { height: 6.5, crown: 2.1 }), treeParts(r, 5.1, -22, { height: 7.5, crown: 2.4 })];
  group.add(buildTrees(trees, { bark: '#5a4a3e', leaves: '#5e8a45', seed: 14 }));
  const carSpots = [[-3.1, 13, '#e9e9e6'], [3.1, 4.5, '#2c2f35'], [-3.1, -6, '#9aa0a8'], [3.1, -14, '#7d1d22'], [-3.1, -25, '#e9e9e6'], [3.1, -33, '#43566e']];
  const cars = [];
  carSpots.forEach(([x, z, color]) => {
    const car = new THREE.Group();
    const paint = new THREE.MeshStandardMaterial({ color, metalness: 0.4, roughness: 0.45 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.62, 4.2), paint);
    body.position.y = 0.55;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.55, 2.2), paint);
    cab.position.set(0, 1.1, -0.2);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.57, 0.4, 2.0), new THREE.MeshStandardMaterial({ color: '#28323e', metalness: 0.6, roughness: 0.15 }));
    glass.position.set(0, 1.12, -0.2);
    car.add(body, cab, glass);
    [[-0.8, 1.3], [0.8, 1.3], [-0.8, -1.3], [0.8, -1.3]].forEach(([wx, wz]) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12), new THREE.MeshLambertMaterial({ color: '#1b1b1d' }));
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.32, wz);
      car.add(wheel);
    });
    car.position.set(x, 0, z);
    group.add(car);
    cars.push({ x0: x - 0.95, x1: x + 0.95, z0: z - 2.2, z1: z + 2.2, tall: true });
  });
  const dust = motes({ count: 90, size: 0.045, color: '#ffe2b0', box: [12, 6, 20], fall: 0.01, sway: 0.5, opacity: 0.55, seed: 21, additive: true });
  group.add(dust.points);
  const lights = [
    new THREE.HemisphereLight('#a8bde4', '#4b3e33', 1.15),
    (() => { const l = new THREE.DirectionalLight('#ffcf9d', 1.0); l.position.set(6, 14, -40); return l; })(),
    (() => { const l = new THREE.DirectionalLight('#9fb8ff', 0.35); l.position.set(-8, 20, 30); return l; })(),
  ];
  lights.forEach((l) => group.add(l));
  return {
    group, sky, height: () => 0,
    background: new THREE.Color('#d8b796'),
    fog: new THREE.Fog('#d9b99a', 34, 150),
    walk: (x, z, m) => Math.abs(x) < 6.1 - m && z > -46 + m && z < 15 - m,
    solids: [
      ...buildings.map((b) => ({ ...b, tall: true })),
      ...trees.map((t) => ({ x: t.trunk.x, z: t.trunk.z, r: t.trunk.r + 0.1, tall: true })),
      ...lamps.map(([x, z]) => ({ x, z, r: 0.18, tall: true })),
      ...cars,
    ],
    update(dt, t, cam) {
      dust.update(dt, t, cam);
    },
  };
}

export const WORLD_BUILDERS = { mountain: buildMountain, fog: buildFog, spring: buildSpring, street: buildStreet };
