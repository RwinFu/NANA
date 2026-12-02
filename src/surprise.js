// The apology surprise (edition.surprise): near the end of the hall, just before the letter, the house "breaks".
// The picture tears, shakes and fills with static, the screen goes black for a moment, and then the boys' photo
// is there, full screen. She has to forgive them to carry on walking.
//
// What is here is pure, so it can be tested under node: where the trigger is, and what the glitch looks like at
// time t (seeded, so a test can replay it). The DOM side, `createGlitchFx`, only reads `glitchFrame`.

export const GLITCH_SECONDS = 2.9;
// From here on the picture is black: "no signal", then the photo.
export const BLACKOUT_AT = 2.45;

// In the hall (not the photo room off its west wall), within the last few metres before the letter. The envelope
// is at z -38.9 and its own prompt starts 3.2 m in front of it, so -31 is where she can see it ahead of her.
export function inSurpriseZone(x, z, { zoneZ = -31, halfWidth = 3.85, hallEnd = -40 } = {}) {
  return Math.abs(x) < halfWidth && z < zoneZ && z > hallEnd;
}

// May the surprise start on this frame?
export function surpriseReady({ started, forgiven, running, inZone, busy }) {
  return !!started && !forgiven && !running && !!inZone && !busy;
}

// How broken the picture is at t, 0..1: a couple of hiccups first (is something wrong?), then it gets worse fast,
// then it is all static, then black.
export function glitchLevel(t) {
  if (t < 0) return 0;
  if (t < 0.6) {
    // two short hiccups, then quiet again
    const hic = (t > 0.12 && t < 0.2) || (t > 0.38 && t < 0.44);
    return hic ? 0.35 : 0.04;
  }
  if (t < 2.1) {
    const k = (t - 0.6) / 1.5;
    return Math.min(1, 0.25 + 0.75 * k * k);
  }
  return 1;
}

// A tiny seeded generator, so a frame of glitch can be replayed exactly.
export function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

// What the screen does at t: how far it shakes and skews, its colour, the bands torn across it.
export function glitchFrame(t, rand = Math.random) {
  const level = glitchLevel(t);
  const black = t >= BLACKOUT_AT;
  // the worst of it comes in jolts, not a constant wobble
  const jolt = rand() < level * 0.55;
  const amp = level * (jolt ? 34 : 7);
  const bands = [];
  const count = Math.round(level * (jolt ? 9 : 4));
  for (let i = 0; i < count; i++) {
    bands.push({
      y: rand(), // top of the band, 0..1 of the screen
      h: 0.01 + rand() * 0.07 * level,
      shift: (rand() - 0.5) * 0.25 * level, // sideways, 0..1 of the screen
      tint: ['#ff2a6d', '#05d9e8', '#ffffff', '#d1f7ff', '#ff00ff'][Math.floor(rand() * 5)],
    });
  }
  return {
    level,
    black,
    shakeX: (rand() - 0.5) * amp,
    shakeY: (rand() - 0.5) * amp * 0.5,
    skew: jolt ? (rand() - 0.5) * 18 * level : 0,
    hue: jolt ? Math.round(rand() * 360) : 0,
    invert: jolt && rand() < 0.3 * level,
    // the static over the picture
    noise: black ? 0 : Math.min(0.92, level * (jolt ? 1 : 0.55)),
    bands,
    // a black "frame drop" every so often, before the real blackout
    drop: !black && level > 0.5 && rand() < 0.08,
  };
}

// The screen side. `target` is the 3-D canvas, `overlay` the layer over it with a <canvas> for the static and
// the "no signal" line.
export function createGlitchFx({ target, overlay, noise, label }) {
  const W = 192;
  const H = 108;
  noise.width = W;
  noise.height = H;
  const ctx = noise.getContext('2d');
  const img = ctx?.createImageData?.(W, H);
  return {
    start() {
      overlay.hidden = false;
      overlay.classList.add('is-on');
    },
    update(t) {
      const f = glitchFrame(t);
      const tf = `translate(${f.shakeX.toFixed(1)}px, ${f.shakeY.toFixed(1)}px) skewX(${f.skew.toFixed(1)}deg)`;
      target.style.transform = tf;
      target.style.filter = f.black || f.drop
        ? 'brightness(0)'
        : `hue-rotate(${f.hue}deg) saturate(${(1 + f.level * 2).toFixed(2)}) contrast(${(1 + f.level * 0.9).toFixed(2)})${f.invert ? ' invert(1)' : ''}`;
      overlay.classList.toggle('is-black', f.black);
      label.hidden = !f.black;
      if (!ctx || !img) return;
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const v = (Math.random() * 255) | 0;
        d[i] = v; d[i + 1] = v; d[i + 2] = v;
        d[i + 3] = (f.noise * 255) | 0;
      }
      ctx.putImageData(img, 0, 0);
      for (const b of f.bands) {
        ctx.globalAlpha = 0.55 + 0.4 * f.level;
        ctx.fillStyle = b.tint;
        ctx.fillRect(b.shift * W, b.y * H, W, Math.max(1, b.h * H));
      }
      ctx.globalAlpha = 1;
    },
    stop() {
      overlay.hidden = true;
      overlay.classList.remove('is-on', 'is-black');
      label.hidden = true;
      target.style.transform = '';
      target.style.filter = '';
    },
  };
}
