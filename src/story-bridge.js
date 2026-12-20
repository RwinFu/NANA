import { drawCastleSignal } from './castle-signal.js';
// The in-game signal becomes a star; its trail blooms across the screen and dissolves into the castle.
// Coordinates are normalized to the viewport so the same curve survives a resize at hand-off.
export const STORY_BRIDGE = Object.freeze({
  preludeMs: 950,
  handoffProgress: 0.34,
  flightSeconds: 8,
  trailSeconds: 0.72,
  trailFadeStartSeconds: 0.32,
  trailFadeSeconds: 0.46,
  bloomStartSeconds: 0.42,
  bloomInSeconds: 0.44,
  bloomHoldSeconds: 0.14,
  bloomOutSeconds: 0.82,
  bloomOpacity: 0.94,
});

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const mix = (a, b, t) => a + (b - a) * t;
const smoothstep = (value) => {
  const t = clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
};

function routeControls(origin, width, height) {
  const start = {
    x: clamp(Number(origin?.x) || 0.82, 0, 1) * width,
    y: clamp(Number(origin?.y) || 0.45, 0, 1) * height,
  };
  const end = { x: width * 0.52, y: height * 0.44 };
  return [
    start,
    {
      x: mix(start.x, end.x, 0.36),
      y: clamp(start.y - height * 0.28, height * 0.14, height * 0.76),
    },
    {
      x: mix(start.x, end.x, 0.78),
      y: clamp(end.y - height * 0.2, height * 0.12, height * 0.76),
    },
    end,
  ];
}

function bezier(controls, t) {
  const [p0, p1, p2, p3] = controls;
  const u = 1 - t;
  const uu = u * u;
  const tt = t * t;
  return {
    x: uu * u * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + tt * t * p3.x,
    y: uu * u * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + tt * t * p3.y,
  };
}

// Exported as a pure helper so the route's hand-off can be tested without a browser or WebGL.
export function storyRoutePoint(origin, progress, width, height) {
  return bezier(routeControls(origin, width, height), clamp(Number(progress) || 0, 0, 1));
}

/** Timing for the hand-off overlay, separated from drawing so its reveal can be tested without a browser. */
export function storyBridgeState(elapsedSeconds, reducedMotion = false, handoffProgress = STORY_BRIDGE.handoffProgress) {
  const value = Number(elapsedSeconds);
  const elapsed = clamp(Number.isFinite(value) ? value : 0, 0, STORY_BRIDGE.flightSeconds);
  const startProgress = clamp(Number(handoffProgress) || 0, 0, 1);
  const trailT = clamp(elapsed / STORY_BRIDGE.trailSeconds, 0, 1);
  const routeProgress = reducedMotion
    ? startProgress
    : mix(startProgress, 1, 1 - (1 - trailT) ** 3);

  if (reducedMotion) {
    const routeOpacity = 1 - smoothstep(elapsed / 0.18);
    return { routeProgress, routeOpacity, bloomProgress: 0, bloomOpacity: 0, done: elapsed >= 0.18 };
  }

  const routeFade = smoothstep(
    (elapsed - STORY_BRIDGE.trailFadeStartSeconds) / STORY_BRIDGE.trailFadeSeconds,
  );
  const bloomIn = smoothstep(
    (elapsed - STORY_BRIDGE.bloomStartSeconds) / STORY_BRIDGE.bloomInSeconds,
  );
  const bloomFadeStart = STORY_BRIDGE.bloomStartSeconds
    + STORY_BRIDGE.bloomInSeconds
    + STORY_BRIDGE.bloomHoldSeconds;
  const bloomOut = 1 - smoothstep((elapsed - bloomFadeStart) / STORY_BRIDGE.bloomOutSeconds);
  const bloomOpacity = STORY_BRIDGE.bloomOpacity * bloomIn * bloomOut;
  const done = elapsed >= bloomFadeStart + STORY_BRIDGE.bloomOutSeconds;

  return {
    routeProgress,
    routeOpacity: 1 - routeFade,
    bloomProgress: bloomIn,
    bloomOpacity,
    done,
  };
}

function trace(ctx, controls, progress, samples) {
  const count = Math.max(1, Math.ceil(samples * progress));
  ctx.beginPath();
  const first = bezier(controls, 0);
  ctx.moveTo(first.x, first.y);
  for (let i = 1; i <= count; i += 1) {
    const point = bezier(controls, (progress * i) / count);
    ctx.lineTo(point.x, point.y);
  }
  return bezier(controls, progress);
}

export function drawStoryRoute(ctx, { origin, width, height, progress, opacity = 1, time = 0 } = {}) {
  if (!ctx || !width || !height || opacity <= 0) return;
  const p = clamp(Number(progress) || 0, 0, 1);
  const controls = routeControls(origin, width, height);
  const pulse = 0.78 + 0.22 * Math.sin(time / 190);

  ctx.save();
  ctx.globalAlpha = clamp(opacity, 0, 1);
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (p > 0.001) {
    trace(ctx, controls, p, 72);
    ctx.strokeStyle = 'rgba(255, 193, 99, 0.4)';
    ctx.lineWidth = 9;
    ctx.shadowColor = '#ffd989';
    ctx.shadowBlur = 26;
    ctx.stroke();

    trace(ctx, controls, p, 72);
    ctx.strokeStyle = 'rgba(255, 245, 205, 0.94)';
    ctx.lineWidth = 2.2;
    ctx.shadowColor = '#fff0bb';
    ctx.shadowBlur = 12;
    ctx.stroke();
  }

  const star = bezier(controls, p);
  const halo = ctx.createRadialGradient(star.x, star.y, 0, star.x, star.y, 30 * pulse);
  halo.addColorStop(0, 'rgba(255, 249, 220, 0.98)');
  halo.addColorStop(0.18, 'rgba(255, 221, 145, 0.78)');
  halo.addColorStop(1, 'rgba(255, 203, 115, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(star.x, star.y, 30 * pulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowColor = '#fff0bb';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#fff9df';
  ctx.beginPath();
  ctx.arc(star.x, star.y, 3.2 + pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawStoryBloom(ctx, center, width, height, state) {
  if (state.bloomOpacity <= 0 || state.bloomProgress <= 0) return;
  const radius = Math.hypot(width, height) * (0.05 + 1.42 * state.bloomProgress);
  const light = ctx.createRadialGradient(center.x, center.y, 0, center.x, center.y, radius);
  light.addColorStop(0, 'rgba(255, 255, 248, 0.98)');
  light.addColorStop(0.26, 'rgba(255, 248, 226, 0.97)');
  light.addColorStop(0.62, 'rgba(255, 231, 187, 0.93)');
  light.addColorStop(1, 'rgba(255, 214, 145, 0.84)');

  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = state.bloomOpacity * .32;
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

function drawStoryParticles(ctx, center, width, height, state, time) {
  if (state.bloomOpacity <= 0 || state.bloomProgress <= 0) return;
  const spread = Math.min(width, height) * 0.62 * state.bloomProgress;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.shadowColor = '#fff0bf';
  ctx.shadowBlur = 8;
  for (let i = 0; i < 66; i += 1) {
    const angle = i * goldenAngle + Math.sin(time / 640 + i) * 0.08;
    const distance = spread * (0.18 + ((i * 7) % 11) / 11);
    const size = 0.8 + (i % 3) * 0.55;
    ctx.globalAlpha = state.bloomOpacity * (0.37 + (i % 4) * 0.11);
    ctx.fillStyle = i % 3 === 0 ? '#d5a5ff' : '#ffd98d';
    ctx.beginPath();
    ctx.arc(center.x + Math.cos(angle) * distance, center.y + Math.sin(angle) * distance, size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// The glitch scene draws the first third of the curve itself. This transparent canvas takes over at the
// exact same normalized point, carries its star into a brief full-screen bloom, then gets out of the flight.
export function createStoryBridge({ origin, progress = STORY_BRIDGE.handoffProgress } = {}) {
  if (!origin || typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.className = 'story-route-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '101',
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
  });
  document.body.appendChild(canvas);

  const ctx = canvas.getContext('2d');
  const reducedMotion = typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let disposed = false;
  let fallbackTimer = 0;

  function resize() {
    if (disposed || !ctx) return;
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    window.removeEventListener('resize', resize);
    window.clearTimeout(fallbackTimer);
    canvas.remove();
  }

  function update(flightProgress, time = performance.now()) {
    if (disposed || !ctx) return;
    const p = clamp(Number(flightProgress) || 0, 0, 1);
    const visual = storyBridgeState(p * STORY_BRIDGE.flightSeconds, reducedMotion, progress);
    const center = storyRoutePoint(origin, 1, width, height);
    ctx.clearRect(0, 0, width, height);
    if (!reducedMotion) drawCastleSignal(ctx,width,height,p * STORY_BRIDGE.flightSeconds);
    drawStoryRoute(ctx, {
      origin, width, height, progress: visual.routeProgress, opacity: visual.routeOpacity, time,
    });
    drawStoryBloom(ctx, center, width, height, visual);
    drawStoryParticles(ctx, center, width, height, visual, time);
    if (visual.done && (reducedMotion || p * STORY_BRIDGE.flightSeconds >= 3.45)) dispose();
  }

  resize();
  window.addEventListener('resize', resize, { passive: true });
  // Keep a failed renderer from leaving a decorative overlay on the page indefinitely.
  fallbackTimer = window.setTimeout(dispose, (STORY_BRIDGE.flightSeconds + 2) * 1000);

  return { update, dispose };
}
