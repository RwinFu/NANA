// The apology surprise (edition.surprise): near the end of the hall, just before the letter, the house is "hacked".
// The picture hiccups, then tears apart (the colours split, bands of it slide sideways, blocks go pixelated),
// static floods in, a hacker's terminal types over it, "SYSTEM HACKED" flashes, the screen goes black for a
// moment, and then the boys' photo is there, full screen. She has to forgive them to carry on walking.
//
// What is here is pure, so it can be tested under node: where the trigger is, and what the glitch looks like at
// time t (seeded, so a test can replay it). The DOM side, `createGlitchFx`, only reads `glitchFrame`/`hackLines`.

export const GLITCH_SECONDS = 3.6;
// From here on the picture is black: "no signal", then the photo.
export const BLACKOUT_AT = 3.15;
// When the red "SYSTEM HACKED" starts flashing
export const ALERT_AT = 1.7;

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
// then it is all broken, then black.
export function glitchLevel(t) {
  if (t < 0) return 0;
  if (t < 0.6) {
    // two short hiccups, then quiet again
    const hic = (t > 0.12 && t < 0.2) || (t > 0.38 && t < 0.46);
    return hic ? 0.4 : 0.03;
  }
  if (t < 2.6) {
    const k = (t - 0.6) / 2.0;
    return Math.min(1, 0.3 + 0.7 * k * k);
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

const TINTS = ['#ff2a6d', '#05d9e8', '#39ff14', '#ffffff', '#ff00ff'];

// What the screen does at t. Sizes are fractions of the screen, so the DOM side can draw it at any resolution.
export function glitchFrame(t, rand = Math.random) {
  const level = glitchLevel(t);
  const black = t >= BLACKOUT_AT;
  // the worst of it comes in jolts, not a constant wobble
  const jolt = rand() < 0.15 + level * 0.5;
  const amp = level * (jolt ? 30 : 6);
  // bands of the picture torn off and slid sideways
  const bands = [];
  const bandCount = Math.round(level * (jolt ? 12 : 5));
  for (let i = 0; i < bandCount; i++) {
    bands.push({
      y: rand(),
      h: 0.008 + rand() * 0.09 * level,
      shift: (rand() - 0.5) * 0.3 * level,
      tint: rand() < 0.35 ? TINTS[Math.floor(rand() * TINTS.length)] : null,
    });
  }
  // blocks that drop to a handful of huge pixels, the way a broken video stream looks
  const blocks = [];
  const blockCount = level > 0.35 ? Math.round(level * (jolt ? 7 : 3)) : 0;
  for (let i = 0; i < blockCount; i++) {
    blocks.push({ x: rand(), y: rand(), w: 0.05 + rand() * 0.25, h: 0.04 + rand() * 0.18 });
  }
  return {
    level,
    black,
    // the colour channels pulled apart, in fractions of the width
    split: level * (jolt ? 0.02 : 0.006) + 0.002,
    shakeX: (rand() - 0.5) * amp,
    shakeY: (rand() - 0.5) * amp * 0.5,
    skew: jolt ? (rand() - 0.5) * 14 * level : 0,
    hue: jolt && rand() < 0.5 ? Math.round(rand() * 360) : 0,
    invert: jolt && rand() < 0.22 * level,
    noise: black ? 0 : Math.min(0.75, level * (jolt ? 0.8 : 0.4)),
    bands,
    blocks,
    // a black "frame drop" every so often, before the real blackout
    drop: !black && level > 0.5 && rand() < 0.07,
    // is the picture broken at all this frame? (between the hiccups it is the house as it was)
    broken: !black && level > 0.08,
  };
}

// The hacker's terminal that types over the picture: [time it starts, line]. One line is in Persian.
export const HACK_LINES = [
  [0.55, '> ssh root@nazanin-home'],
  [0.9, 'ACCESS GRANTED ✓'],
  [1.2, '> bypass firewall  ██████████ 100%'],
  [1.55, '> inject forgive_us.jpg'],
  [1.95, 'هشدار: ۱۲ تا دانیال وارد خونه شدن!'],
  [2.35, '> upload apology  ▓▓▓▓▓▓▓▓░░ 87%'],
  [2.75, '> override screen ...'],
];
const TYPE_RATE = 70; // characters a second

// The terminal's lines at t, each typed out as far as it has got.
export function hackLines(t) {
  const out = [];
  for (const [at, line] of HACK_LINES) {
    if (t < at) break;
    out.push(line.slice(0, Math.max(1, Math.floor((t - at) * TYPE_RATE))));
  }
  return out;
}

// The screen side.
//   target  the 3-D canvas (shaken and recoloured during the hiccups)
//   overlay the layer over it; `canvas` in it is where the torn copy of the picture is drawn after each render
//   term, alert, label  the terminal, the red "SYSTEM HACKED" and the "NO SIGNAL" line
export function createGlitchFx({ target, overlay, canvas, term, alert, label }) {
  const ctx = canvas.getContext('2d');
  const scratch = () => {
    const c = document.createElement('canvas');
    return { c, x: c.getContext('2d') };
  };
  const base = scratch(); // the picture as rendered, at the overlay's size
  const red = scratch();
  const cyan = scratch();
  const tiny = scratch(); // the picture at 1/14 size, for the pixelated blocks
  const noise = scratch();
  noise.c.width = 160;
  noise.c.height = 90;
  const noiseImg = noise.x?.createImageData?.(160, 90);
  let W = 0;
  let H = 0;
  let frame = null;
  let shownLines = '';

  function size() {
    // half the window's pixels: torn video does not need to be sharp, and it keeps the copy cheap on a phone
    W = Math.max(160, Math.round(window.innerWidth * 0.5));
    H = Math.max(90, Math.round(window.innerHeight * 0.5));
    for (const s of [{ c: canvas }, base, red, cyan]) { s.c.width = W; s.c.height = H; }
    tiny.c.width = Math.max(8, Math.round(W / 14));
    tiny.c.height = Math.max(6, Math.round(H / 14));
  }

  return {
    start() {
      size();
      shownLines = '';
      term.textContent = '';
      overlay.hidden = false;
      overlay.classList.add('is-on');
    },
    // before the render: the shake and the DOM layers
    update(t) {
      const f = (frame = glitchFrame(t));
      const shake = `translate(${f.shakeX.toFixed(1)}px, ${f.shakeY.toFixed(1)}px) skewX(${f.skew.toFixed(1)}deg)`;
      target.style.transform = shake;
      canvas.style.transform = shake;
      target.style.filter = f.black || f.drop ? 'brightness(0)' : `hue-rotate(${f.hue}deg) saturate(${(1 + f.level * 1.5).toFixed(2)})${f.invert ? ' invert(1)' : ''}`;
      canvas.style.filter = f.invert ? 'invert(1)' : f.hue ? `hue-rotate(${f.hue}deg)` : '';
      canvas.style.opacity = f.broken ? '1' : '0';
      overlay.classList.toggle('is-black', f.black);
      label.hidden = !f.black;
      alert.hidden = f.black || t < ALERT_AT;
      const lines = f.black ? [] : hackLines(t);
      const text = lines.join('\n');
      if (text !== shownLines) {
        shownLines = text;
        term.replaceChildren(...lines.map((l) => {
          const p = document.createElement('p');
          p.dir = 'auto';
          p.textContent = l;
          return p;
        }));
      }
    },
    // after the render: tear up a copy of the frame that was just drawn
    draw(source) {
      const f = frame;
      if (!f || !ctx || !f.broken) return;
      if (f.drop) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); return; }
      base.x.drawImage(source, 0, 0, W, H);
      // the colour channels, pulled apart: red one way, green and blue the other, added back together
      red.x.globalCompositeOperation = 'source-over';
      red.x.drawImage(base.c, 0, 0);
      red.x.globalCompositeOperation = 'multiply';
      red.x.fillStyle = '#ff0000';
      red.x.fillRect(0, 0, W, H);
      cyan.x.globalCompositeOperation = 'source-over';
      cyan.x.drawImage(base.c, 0, 0);
      cyan.x.globalCompositeOperation = 'multiply';
      cyan.x.fillStyle = '#00ffff';
      cyan.x.fillRect(0, 0, W, H);
      const s = f.split * W;
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(red.c, -s, 0);
      ctx.drawImage(cyan.c, s, s * 0.25);
      ctx.globalCompositeOperation = 'source-over';
      // torn bands, slid sideways (some with a colour wash over them)
      for (const b of f.bands) {
        const y = b.y * H;
        const h = Math.max(1, b.h * H);
        ctx.drawImage(base.c, 0, y, W, h, b.shift * W, y, W, h);
        if (b.tint) {
          ctx.globalAlpha = 0.35 + 0.35 * f.level;
          ctx.fillStyle = b.tint;
          ctx.fillRect(0, y, W, Math.max(1, h * 0.3));
          ctx.globalAlpha = 1;
        }
      }
      // pixelated blocks
      if (f.blocks.length) {
        tiny.x.drawImage(base.c, 0, 0, tiny.c.width, tiny.c.height);
        ctx.imageSmoothingEnabled = false;
        const kx = tiny.c.width / W;
        const ky = tiny.c.height / H;
        for (const b of f.blocks) {
          const x = b.x * W, y = b.y * H, w = b.w * W, h = b.h * H;
          ctx.drawImage(tiny.c, x * kx, y * ky, Math.max(1, w * kx), Math.max(1, h * ky), x, y, w, h);
        }
        ctx.imageSmoothingEnabled = true;
      }
      // static
      if (noiseImg && f.noise > 0) {
        const d = noiseImg.data;
        for (let i = 0; i < d.length; i += 4) {
          const v = (Math.random() * 255) | 0;
          d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = 255;
        }
        noise.x.putImageData(noiseImg, 0, 0);
        ctx.globalAlpha = f.noise;
        ctx.globalCompositeOperation = 'screen';
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(noise.c, 0, 0, W, H);
        ctx.imageSmoothingEnabled = true;
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
      }
    },
    stop() {
      frame = null;
      overlay.hidden = true;
      overlay.classList.remove('is-on', 'is-black');
      label.hidden = true;
      alert.hidden = true;
      term.textContent = '';
      target.style.transform = '';
      target.style.filter = '';
      canvas.style.transform = '';
      canvas.style.filter = '';
    },
  };
}

// ---------- emoji as pictures --------------------------------------------------------------------------------
// The surprise's emoji are drawn from Twemoji SVGs (nazi-public/NAZI/emoji, CC-BY 4.0), not the system font:
// an older phone or Windows has no 🫠 at all and shows an empty box. Only the ones the edition uses are shipped
// (the surprise, Joli and Boomer's lines in src/birds.js, and the wish lantern).
export const EMOJI = {
  '🫠': '1fae0',
  '🙏': '1f64f',
  '😤': '1f624',
  '📡': '1f4e1',
  '🥺': '1f97a',
  '😅': '1f605',
  '❤️': '2764',
  '❤': '2764',
  '👉': '1f449',
  '🚫': '1f6ab',
  // Joli and Boomer (src/birds.js)
  '🥹': '1f979',
  '💛': '1f49b',
  '🪶': '1fab6',
  '🌻': '1f33b',
  '🤫': '1f92b',
  '🎶': '1f3b6',
  '🧐': '1f9d0',
  '💅': '1f485',
  '😳': '1f633',
  '👀': '1f440',
  '😏': '1f60f',
  '😍': '1f60d',
  // the wish lantern on the long road (src/wish-lantern.js)
  '🏮': '1f3ee',
};
const EMOJI_RE = new RegExp(`(${Object.keys(EMOJI).sort((a, b) => b.length - a.length).join('|')})`, 'u');

// "a 🫠 b" -> [{ text: 'a ' }, { emoji: '🫠', code: '1fae0' }, { text: ' b' }]
export function splitEmoji(text) {
  return String(text).split(EMOJI_RE).filter((part) => part !== '').map((part) => (
    EMOJI[part] ? { emoji: part, code: EMOJI[part] } : { text: part }
  ));
}

// Fill an element with text whose emoji are <img>s (the emoji itself stays as the alt, so it reads and copies).
export function setEmojiText(el, text, base) {
  el.replaceChildren(...splitEmoji(text).map((part) => {
    if (part.text !== undefined) return document.createTextNode(part.text);
    const img = document.createElement('img');
    img.className = 'emoji';
    img.alt = part.emoji;
    img.draggable = false;
    img.src = `${base}${part.code}.svg`;
    return img;
  }));
}

// ---------- "نمی‌بخشم" -----------------------------------------------------------------------------------------
// Every go at the "I won't forgive" button is a bit more of a show, and the last one turns it into the other
// answer: its «ن» is struck off and falls away, which leaves «می‌بخشم», "I forgive".
//   glitch  it glitches out and reappears somewhere else, leaving a ghost
//   denied  a red ACCESS DENIED where it was, and the card shakes
//   tiny    it shrinks and spins away
//   crack   it is caught: it shakes, cracks and goes red, and stays put
//   turn    the «ن» falls off: now it forgives too
export const NO_STEPS = [
  { line: 'مطمئنی؟ 🥺', fx: 'glitch', move: true },
  { line: 'دوازده نفریم‌ها! 😅', fx: 'denied', move: true },
  { line: 'نمیشه که… 🚫', fx: 'tiny', move: true },
  { line: 'یه بار دیگه فکر کن 🙏', fx: 'crack', move: false },
  { line: 'می‌بخشم 🫠', fx: 'turn', move: false },
];

// Where to send the button next: somewhere in the card above the row of answers (never where a click meant for
// it could land on "yes"), as an offset from where it sits in the layout. Rects are {left, top, width, height}.
export function dodgeTarget(card, home, rand = Math.random) {
  const margin = 70;
  const x = card.left + margin + rand() * Math.max(0, card.width - margin * 2);
  const top = card.top + 50;
  const bottom = Math.max(top, home.top - 80); // at least 80 px above its row
  const y = top + rand() * (bottom - top);
  return { dx: x - (home.left + home.width / 2), dy: y - (home.top + home.height / 2) };
}
