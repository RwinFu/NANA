import { edition } from './memories.js';

// Fully fictional patterns: this is a visual matching puzzle, never a market signal.
export const CANDLE_PATTERNS = [
  [{ direction: 'up', size: 'short' }, { direction: 'down', size: 'tall' }, { direction: 'up', size: 'tall' }],
  [{ direction: 'down', size: 'short' }, { direction: 'up', size: 'tall' }, { direction: 'down', size: 'tall' }],
  [{ direction: 'up', size: 'tall' }, { direction: 'up', size: 'short' }, { direction: 'down', size: 'short' }],
];

export function candleKey(candle) {
  return `${candle.direction}:${candle.size}`;
}

export function candleLabel(candle) {
  return `${candle.direction === 'up' ? 'سبز' : 'قرمز'} ${candle.size === 'short' ? 'کوتاه' : 'بلند'}`;
}

const PLAYERS = [
  { id: 'her', name: 'فاطمه' },
  { id: 'him', name: 'مهشید' },
];
const DECOYS = [
  { direction: 'up', size: 'short' }, { direction: 'up', size: 'tall' },
  { direction: 'down', size: 'short' }, { direction: 'down', size: 'tall' },
];

export function createCandlestickGame({ onPersonSelect = () => {}, onDone = () => {} } = {}) {
  const root = document.createElement('section');
  root.className = 'candle-game';
  root.setAttribute('aria-label', 'مینی‌گیم کندل‌چین');
  root.innerHTML = `
    <canvas class="candle-sky" aria-hidden="true"></canvas>
    <div class="candle-overlay"><main class="candle-panel" id="candle-panel" aria-live="polite"></main></div>`;
  document.body.appendChild(root);
  const canvas = root.querySelector('.candle-sky');
  const ctx = canvas.getContext('2d');
  const panel = root.querySelector('#candle-panel');
  let selected = 'her';
  let stage = 'title';
  let round = 0;
  let step = 0;
  let seconds = 45;
  let timer = 0;
  let doneTimer = 0;
  let frame = 0;
  let stopped = false;
  let seed = 0x1234abcd;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(innerWidth * dpr));
    canvas.height = Math.max(1, Math.floor(innerHeight * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function drawSky(t = 0) {
    if (stopped) return;
    const w = innerWidth;
    const h = innerHeight;
    ctx.clearRect(0, 0, w, h);
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#0b1023');
    grad.addColorStop(.55, '#17142e');
    grad.addColorStop(1, '#291638');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const stepX = 56;
    const stepY = 54;
    ctx.strokeStyle = 'rgba(203, 192, 233, .08)';
    ctx.lineWidth = 1;
    for (let x = (w % stepX) / 2; x < w; x += stepX) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = (h % stepY) / 2; y < h; y += stepY) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    // Dreamlike, randomly generated candles drift behind the puzzle board.
    const count = Math.ceil(w / 30) + 3;
    const drift = (t * .018) % 30;
    for (let i = 0; i < count; i += 1) {
      const x = i * 30 - drift;
      const base = h * (.63 + .11 * Math.sin(i * .62 + t * .00028)) + Math.cos(i * .31) * 18;
      const rise = 14 + (i % 4) * 8;
      const up = i % 3 !== 0;
      ctx.strokeStyle = up ? 'rgba(102, 224, 184, .28)' : 'rgba(247, 108, 138, .28)';
      ctx.fillStyle = up ? 'rgba(102, 224, 184, .25)' : 'rgba(247, 108, 138, .25)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(x + 5, base - rise - 12); ctx.lineTo(x + 5, base + 11); ctx.stroke();
      ctx.fillRect(x, up ? base - rise : base - 2, 10, rise);
    }

    // Soft star glints keep the backdrop celebratory rather than looking like a trading terminal.
    for (let i = 0; i < 18; i += 1) {
      const x = (i * 137 + 31) % Math.max(1, w);
      const y = (i * 83 + 17) % Math.max(1, h);
      const alpha = .12 + .1 * Math.sin(t * .001 + i);
      ctx.fillStyle = `rgba(255, 222, 161, ${Math.max(.03, alpha)})`;
      ctx.beginPath(); ctx.arc(x, y, i % 4 === 0 ? 1.8 : 1, 0, Math.PI * 2); ctx.fill();
    }
    frame = requestAnimationFrame(drawSky);
  }

  function avatarCards() {
    return PLAYERS.map((person) => `
      <button class="candle-player ${selected === person.id ? 'is-selected' : ''}" data-player="${person.id}" aria-pressed="${selected === person.id}">
        <img src="${edition.personImages[person.id]}" alt="" />
        <span>${person.name}</span>
      </button>`).join('');
  }

  function showTitle() {
    stage = 'title';
    panel.innerHTML = `
      <p class="candle-kicker">یک بازی کوچیک با چارت‌های خیالی</p>
      <div class="candle-emblem" aria-hidden="true">✦</div>
      <h1>کندل‌چین</h1>
      <p class="candle-copy">الگوی سه‌تایی را به ترتیب پیدا کن؛ کندل‌های درست را لمس کن تا چارت تولد کامل شود.</p>
      <p class="candle-pick-label">این بار با کدوم شخصیت بازی می‌کنی؟</p>
      <div class="candle-players">${avatarCards()}</div>
      <button class="candle-primary" data-action="start">شروع کندل‌چین <span aria-hidden="true">✧</span></button>
      <p class="candle-footnote">چارت‌ها ساختگی‌اند؛ این بازی پیش‌بینی قیمت یا توصیه‌ی معامله نیست.</p>`;
    panel.querySelectorAll('[data-player]').forEach((button) => button.addEventListener('click', () => {
      selected = button.dataset.player;
      onPersonSelect(selected);
      panel.querySelectorAll('[data-player]').forEach((card) => {
        const active = card === button;
        card.classList.toggle('is-selected', active);
        card.setAttribute('aria-pressed', String(active));
      });
    }));
    panel.querySelector('[data-action="start"]').addEventListener('click', startGame);
  }

  function makeBoard() {
    const pattern = CANDLE_PATTERNS[round];
    const choices = [...pattern, ...pattern.map((_, i) => DECOYS[(round + i) % DECOYS.length]), ...DECOYS.slice(0, 3)];
    for (let i = choices.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rand() * (i + 1));
      [choices[i], choices[j]] = [choices[j], choices[i]];
    }
    return choices.map((candle, index) => `
      <button class="candle-tile" data-candle="${candleKey(candle)}" data-index="${index}" aria-label="${candleLabel(candle)}">
        <span class="candle-wick"></span><span class="candle-body ${candle.direction} ${candle.size}"></span>
      </button>`).join('');
  }

  function targetCandles() {
    return CANDLE_PATTERNS[round].map((candle, index) => `
      <span class="candle-target ${index < step ? 'is-found' : ''}" aria-label="${index < step ? candleLabel(candle) : 'کندل هدف'}">
        <span class="candle-wick"></span><span class="candle-body ${candle.direction} ${candle.size}"></span>
      </span>`).join('');
  }

  function showGame(message = 'سه کندل هدف را به ترتیب لمس کن!') {
    stage = 'playing';
    panel.innerHTML = `
      <div class="candle-game-top">
        <div><p class="candle-kicker">مرحله ${round + 1} از ۳</p><h2>الگوی هدف</h2></div>
        <div class="candle-clock" aria-label="زمان باقی‌مانده">${String(seconds).padStart(2, '0')}<small>ثانیه</small></div>
      </div>
      <p class="candle-copy">${message}</p>
      <div class="candle-targets">${targetCandles()}</div>
      <div class="candle-progress"><span style="width:${((round * 3 + step) / 9) * 100}%"></span></div>
      <p class="candle-pick-label">از بین کندل‌های پایین، بعدی را پیدا کن</p>
      <div class="candle-grid">${makeBoard()}</div>
      <p class="candle-footnote">چارت خیالیه؛ فقط رنگ و قد کندل‌ها را جور کن ✨</p>`;
    panel.querySelectorAll('.candle-tile').forEach((button) => button.addEventListener('click', () => {
      if (stage !== 'playing') return;
      const wanted = CANDLE_PATTERNS[round][step];
      if (button.dataset.candle !== candleKey(wanted)) {
        button.classList.remove('is-wrong');
        void button.offsetWidth;
        button.classList.add('is-wrong');
        seconds = Math.max(0, seconds - 2);
        const copy = panel.querySelector('.candle-copy');
        if (copy) copy.textContent = 'این یکی نه، دوباره الگو رو نگاه کن! دو ثانیه کم شد.';
        syncClock();
        if (seconds === 0) showLost();
        return;
      }
      button.classList.add('is-found');
      button.disabled = true;
      step += 1;
      if (step === 3) {
        round += 1;
        step = 0;
        if (round === CANDLE_PATTERNS.length) showWin();
        else showGame('عالی بود! الگوی بعدی رو کامل کن.');
      } else {
        showGame('آفرین! کندل بعدی رو پیدا کن.');
      }
    }));
  }

  function syncClock() {
    const clock = panel.querySelector('.candle-clock');
    if (clock) clock.innerHTML = `${String(seconds).padStart(2, '0')}<small>ثانیه</small>`;
    const progress = panel.querySelector('.candle-progress span');
    if (progress) progress.style.width = `${((round * 3 + step) / 9) * 100}%`;
  }

  function showWin() {
    stage = 'won';
    clearInterval(timer);
    panel.innerHTML = `
      <p class="candle-kicker">هر ۹ کندل جور شد!</p>
      <div class="candle-heart" aria-hidden="true">♥</div>
      <h2>چارتِ تولد کامل شد!</h2>
      <p class="candle-copy">${selected === 'her' ? 'فاطمه' : 'مهشید'} و همراهش، یک قلب از کندل‌ها ساختن. حالا بریم سراغ خونه‌ی سه‌بعدی؟</p>
      <button class="candle-primary" data-action="continue">بریم خونه <span aria-hidden="true">✧</span></button>`;
    panel.querySelector('[data-action="continue"]').addEventListener('click', () => onDone(false));
    doneTimer = window.setTimeout(() => onDone(false), 9000);
  }

  function showLost() {
    stage = 'lost';
    clearInterval(timer);
    panel.innerHTML = `
      <p class="candle-kicker">چارت عجله‌ای بود!</p><div class="candle-emblem" aria-hidden="true">↻</div>
      <h2>یه بار دیگه امتحان می‌کنی؟</h2>
      <p class="candle-copy">کندل‌ها عوض می‌شن؛ این بار آروم‌تر الگو رو پیدا کن.</p>
      <button class="candle-primary" data-action="retry">دوباره بازی کنیم</button>
      <button class="candle-secondary" data-action="continue">رد کردن و رفتن به خونه</button>`;
    panel.querySelector('[data-action="retry"]').addEventListener('click', startGame);
    panel.querySelector('[data-action="continue"]').addEventListener('click', () => onDone(true));
  }

  function startGame() {
    clearInterval(timer);
    round = 0;
    step = 0;
    seconds = 45;
    seed = 0x1234abcd + Math.floor(Math.random() * 100000);
    showGame();
    timer = window.setInterval(() => {
      if (stage !== 'playing') return;
      seconds -= 1;
      syncClock();
      if (seconds <= 0) showLost();
    }, 1000);
  }

  function reveal(quick = false) {
    clearInterval(timer);
    window.clearTimeout(doneTimer);
    root.classList.add('is-leaving');
    window.setTimeout(() => {
      stopped = true;
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      root.remove();
    }, quick ? 600 : 1100);
  }

  resize();
  window.addEventListener('resize', resize);
  drawSky();
  showTitle();

  return {
    reveal,
    state: () => ({ stage, round, step, seconds, selected }),
    choose: (player) => {
      if (PLAYERS.some((person) => person.id === player)) {
        selected = player;
        onPersonSelect(player);
        showTitle();
      }
    },
  };
}
