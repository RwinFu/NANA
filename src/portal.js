// The way into a photo, as a portal (src/memory-trips.js).
//
// The photo in its frame wakes up -- gold rings run over it -- and then, from the middle out, it opens into the
// place itself, live: the place is drawn from the photo's own shot into a render target, and the frame shows that
// picture in screen space, so through the frame you see exactly what you would see standing at the shot. A wave of
// gold runs out in front of the opening and the view inside it ripples and turns a little, settling as it opens.
// The two of them turn into gold dust that streams into the frame, the camera goes in after them, and once the
// frame fills the screen the place is simply drawn on its own from that same shot: nothing jumps, because the frame
// was showing that very picture. In the place the dust streams out again and they are there.
//
// The way home is the same through the golden frame in the place, with the hall live inside it.
//
// Three pieces here, used by memory-trips.js: the window (a render target and the camera it is drawn from), the
// surface laid over a frame, and the dust. The arithmetic is kept pure so it can be tested (tests/portal.test.js).
import * as THREE from 'three';

export const clamp01 = (k) => Math.min(1, Math.max(0, k));
const smooth = (k) => {
  const x = clamp01(k);
  return x * x * (3 - 2 * x);
};

/** How far through a sub-span [a, b] of a phase `k` is (0 before it, 1 after). */
export function span(k, a, b) {
  return clamp01((k - a) / (b - a));
}

/** The couple's size while they turn to dust (k 0..1): whole, then gone, quickest at the end. */
export function dissolveScale(k) {
  const x = clamp01(k);
  return 1 - x * x * (3 - 2 * x);
}

/**
 * One mote of the dust on its way from `a` to `b` (THREE.Vector3s), `e` 0..1 along: a straight line bowed out
 * sideways by up to `swirl` metres, turning `theta` radians round the line as it goes. Writes `out`.
 */
export function streamPoint(out, a, b, e, theta, swirl) {
  const t = clamp01(e);
  out.lerpVectors(a, b, t);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  const len = Math.hypot(dx, dy, dz) || 1;
  const fx = dx / len;
  const fy = dy / len;
  const fz = dz / len;
  // two directions square to the line: one level, and up with the line's own part taken out of it
  let sx = -fz;
  let sz = fx;
  const sl = Math.hypot(sx, sz);
  if (sl < 1e-6) { sx = 1; sz = 0; } else { sx /= sl; sz /= sl; }
  let upX = -fy * fx;
  let upY = 1 - fy * fy;
  let upZ = -fy * fz;
  const ul = Math.hypot(upX, upY, upZ);
  if (ul < 1e-6) { upX = 0; upY = 0; upZ = 1; } else { upX /= ul; upY /= ul; upZ /= ul; }
  const bow = Math.sin(Math.PI * t) * swirl;
  const c = Math.cos(theta) * bow;
  const s = Math.sin(theta) * bow;
  out.x += sx * c + upX * s;
  out.y += upY * s;
  out.z += sz * c + upZ * s;
  return out;
}

/** Where a camera `stop` metres in front of a frame's centre stands (the end of the dive into it). */
export function divePoint(out, centre, normal, stop = 0.22) {
  return out.copy(centre).addScaledVector(normal, stop);
}

// ---------- the window: a place drawn from a given camera, into a texture the size of the screen ----------------

export function createPortalView(renderer) {
  const size = new THREE.Vector2();
  const vcam = new THREE.PerspectiveCamera();
  let rt = null;
  const samples = renderer.getContext?.()?.getContextAttributes?.()?.antialias ? 4 : 0;
  function target() {
    renderer.getDrawingBufferSize(size);
    const w = Math.max(1, Math.round(size.x));
    const h = Math.max(1, Math.round(size.y));
    if (!rt) {
      // linear and half float, as three.js keeps a render target: the frame's surface tone maps it and turns it
      // into the screen's colours itself, the same steps every material takes on its way to the screen
      rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples });
    } else if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    return rt;
  }
  return {
    target,
    camera: vcam,
    get size() { return size; },
    /** Draw `scene` from `pos` looking at `look`, with the lens of `camera`. `before(vcam)` runs just before. */
    render(scene, camera, pos, look, before) {
      const t = target();
      vcam.fov = camera.fov;
      vcam.aspect = camera.aspect;
      vcam.near = camera.near;
      vcam.far = camera.far;
      vcam.updateProjectionMatrix();
      vcam.position.copy(pos);
      vcam.lookAt(look);
      vcam.updateMatrixWorld(true);
      before?.(vcam);
      const was = renderer.getRenderTarget();
      renderer.setRenderTarget(t);
      renderer.render(scene, vcam);
      renderer.setRenderTarget(was);
      return t.texture;
    },
    dispose() {
      rt?.dispose();
      rt = null;
    },
  };
}

// ---------- the surface laid over a frame ------------------------------------------------------------------------

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const FRAG = /* glsl */ `
  uniform sampler2D uLive;
  uniform vec2 uRes;
  uniform float uTime, uWake, uReveal, uAspect, uHasLive;
  uniform vec3 uGlow;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
    float r = length(p);
    float rn = r / (0.5 * length(vec2(uAspect, 1.0))); // 0 in the middle, 1 in the corners
    vec2 dir = r > 1e-4 ? p / r : vec2(0.0);
    // the opening: a circle from the middle out, with a soft edge
    float front = uReveal * 1.18;
    float inside = uHasLive * (1.0 - smoothstep(front - 0.07, front, rn));
    // the gold wave just in front of it (gone once it is open)
    float band = exp(-pow((rn - front) / 0.075, 2.0)) * step(0.001, uReveal) * (1.0 - smoothstep(0.82, 1.0, uReveal));
    // inside: the place ripples and turns a little round the middle, settling as it opens
    float settle = 1.0 - smoothstep(0.35, 1.0, uReveal);
    float ripple = sin(rn * 38.0 - uTime * 8.0) * 0.010 * settle;
    vec2 tangent = vec2(-dir.y, dir.x);
    float twist = 0.022 * settle * (1.0 - rn);
    vec2 offset = (dir * ripple + tangent * twist) * vec2(uRes.y / uRes.x, 1.0);
    vec3 live = texture2D(uLive, gl_FragCoord.xy / uRes + offset).rgb;
    // over the photo while it wakes: gold rings running out from the middle, and the edges lit
    // (thin bright rings, only added: the photo stays itself under them)
    float ring = pow(0.5 + 0.5 * sin(rn * 24.0 - uTime * 4.5), 6.0);
    float rings = ring * (1.0 - smoothstep(0.45, 1.0, rn)) * 0.32;
    vec2 q = abs(vUv - 0.5) * 2.0;
    float edge = smoothstep(0.86, 1.0, max(q.x, q.y));
    float wake = uWake * (1.0 - inside);
    vec3 gold = uGlow * (band * 1.5 + (rings + edge * 0.3) * wake + inside * band * 0.5);
    float a = clamp(inside + band * 0.7, 0.0, 1.0);
    // premultiplied: the live view replaces what is under it, the gold is laid over it like light
    gl_FragColor = vec4(live * inside + gold, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function createPortalSurface({ glow = '#ffd98a' } = {}) {
  const uniforms = {
    uLive: { value: null },
    uRes: { value: new THREE.Vector2(1, 1) },
    uTime: { value: 0 },
    uWake: { value: 0 },
    uReveal: { value: 0 },
    uAspect: { value: 1 },
    uHasLive: { value: 0 },
    uGlow: { value: new THREE.Color(glow) },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.name = 'portal';
  mesh.visible = false;
  const n = new THREE.Vector3();
  return {
    mesh,
    /** Lay it over a picture: its middle, the way the picture faces, and its size in metres. */
    place(centre, normal, w, h, lift = 0.006) {
      n.copy(normal).normalize();
      mesh.position.copy(centre).addScaledVector(n, lift);
      mesh.rotation.set(0, Math.atan2(n.x, n.z), 0);
      mesh.scale.set(w, h, 1);
      mesh.updateMatrixWorld(true);
      uniforms.uAspect.value = w / h;
    },
    /** wake: the gold over the photo (0..1); reveal: how far it has opened (0..1); live: the window's texture. */
    set({ wake, reveal, time, live, res }) {
      if (wake != null) uniforms.uWake.value = wake;
      if (reveal != null) uniforms.uReveal.value = reveal;
      if (time != null) uniforms.uTime.value = time;
      if (live !== undefined) {
        uniforms.uLive.value = live;
        uniforms.uHasLive.value = live ? 1 : 0;
      }
      if (res) uniforms.uRes.value.copy(res);
    },
    get uniforms() { return uniforms; },
  };
}

// ---------- the dust ------------------------------------------------------------------------------------------

function dotTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,248,225,1)');
  g.addColorStop(0.28, 'rgba(255,220,150,0.7)');
  g.addColorStop(1, 'rgba(255,200,120,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Gold dust between the two of them and a point (the frame's middle): `dir` 'in' streams from their bodies into
 * the point, 'out' from the point onto their bodies. `bodies`: where each of them stands (feet), `height` theirs.
 */
export function createStream({ count = 240, color = '#ffd98a', size = 0.06, seed = 7 } = {}) {
  let s = seed;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  const motes = Array.from({ length: count }, (_, i) => ({
    who: i % 2,
    ang: rand() * Math.PI * 2,
    rad: 0.06 + rand() * 0.16,
    h: Math.pow(rand(), 0.8),
    delay: rand() * 0.42,
    spin: (rand() - 0.5) * 7,
    bow: 0.15 + rand() * 0.45,
    tw: rand() * 10,
  }));
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({
    size, map: dotTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  }));
  points.name = 'portal-dust';
  points.frustumCulled = false;
  points.visible = false;
  const gold = new THREE.Color(color);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const p = new THREE.Vector3();
  let bodies = [new THREE.Vector3(), new THREE.Vector3()];
  let height = 1.6;
  const point = new THREE.Vector3();
  let dir = 'in';
  return {
    points,
    set(nextBodies, nextPoint, nextDir, nextHeight = 1.6) {
      bodies = nextBodies.map((v) => v.clone());
      point.copy(nextPoint);
      dir = nextDir;
      height = nextHeight;
    },
    /** k: 0..1 through the stream; t: the clock, for the twinkle. */
    update(k, t = 0) {
      motes.forEach((m, i) => {
        const feet = bodies[m.who] ?? bodies[0];
        a.set(feet.x + Math.cos(m.ang) * m.rad, feet.y + 0.08 + m.h * (height - 0.08), feet.z + Math.sin(m.ang) * m.rad);
        const e = smooth(span(k, m.delay, m.delay + 0.55));
        if (dir === 'in') streamPoint(p, a, point, e, m.ang + m.spin * e, m.bow);
        else streamPoint(p, point, a, e, m.ang + m.spin * e, m.bow);
        pos[i * 3] = p.x;
        pos[i * 3 + 1] = p.y;
        pos[i * 3 + 2] = p.z;
        // glitter on them before it lifts off (in) or after it lands (out), bright in the air, gone at the end
        let lum;
        if (e <= 0) lum = dir === 'in' ? 0.45 * smooth(k / 0.15) : 0;
        else if (e >= 1) lum = dir === 'in' ? 0 : 0.5 * (1 - smooth(span(k, 0.8, 1)));
        else lum = 1;
        lum *= 0.75 + 0.25 * Math.sin(t * 9 + m.tw);
        col[i * 3] = gold.r * lum;
        col[i * 3 + 1] = gold.g * lum;
        col[i * 3 + 2] = gold.b * lum;
      });
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
    },
  };
}
