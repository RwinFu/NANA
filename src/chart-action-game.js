import { edition } from './memories.js';

export const CHART_GAME_RULES = Object.freeze({ targetStars: 8, lives: 3, seconds: 45 });
const PLAYERS = [
  { id: 'her', name: 'فاطمه' },
  { id: 'him', name: 'مهشید' },
];

export function createChartActionGame({ onPersonSelect = () => {}, onDone = () => {} } = {}) {
  const root = document.createElement('section');
  root.className = 'candle-game chart-action-game';
  root.setAttribute('aria-label', 'مینی‌گیم چارت‌سوار');
  root.innerHTML = `
    <canvas class="candle-sky" aria-label="چارت کندلی خیالی؛ برای حرکت لمس کن یا بکش"></canvas>
    <div class="chart-action-overlay">
      <main class="chart-action-panel" id="chart-action-panel" aria-live="polite"></main>
      <div class="chart-action-hud" id="chart-action-hud" hidden>
        <div><strong>چارت‌سوار</strong><span id="chart-player-name"></span></div>
        <div class="chart-stats"><span id="chart-score">✦ ۰ / ۸</span><span id="chart-lives">♥ ♥ ♥</span><span id="chart-time">۴۵</span></div>
      </div>
      <div class="chart-dpad" id="chart-dpad" hidden aria-label="کنترل حرکت">
        <button type="button" data-dir="up" aria-label="بالا">↑</button>
        <div><button type="button" data-dir="left" aria-label="چپ">←</button><button type="button" data-dir="down" aria-label="پایین">↓</button><button type="button" data-dir="right" aria-label="راست">→</button></div>
      </div>
    </div>`;
  document.body.appendChild(root);

  const canvas = root.querySelector('.candle-sky');
  const ctx = canvas.getContext('2d');
  const panel = root.querySelector('#chart-action-panel');
  const hud = root.querySelector('#chart-action-hud');
  const dpad = root.querySelector('#chart-dpad');
  const playerName = root.querySelector('#chart-player-name');
  const scoreLabel = root.querySelector('#chart-score');
  const livesLabel = root.querySelector('#chart-lives');
  const timeLabel = root.querySelector('#chart-time');

  let selected = 'her';
  let stage = 'title';
  let frame = 0;
  let lastFrame = 0;
  let elapsed = 0;
  let seconds = CHART_GAME_RULES.seconds;
  let score = 0;
  let lives = CHART_GAME_RULES.lives;
  let spawnAfter = .6;
  let chartOffset = 0;
  let targetX = 0;
  let targetY = 0;
  let dragging = false;
  let hitCooldown = 0;
  let objects = [];
  let price = [];
  let seed = 0x739a44;
  let stopped = false;
  const keys = { up: false, down: false, left: false, right: false };

  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const playerTitle = () => selected === 'her' ? 'فاطمه' : 'مهشید';
  const formatFa = (value) => String(value).replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
    canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (stage === 'playing') {
      targetX = Math.min(window.innerWidth - 28, Math.max(28, targetX || window.innerWidth * .2));
      targetY = Math.min(window.innerHeight - 90, Math.max(90, targetY || window.innerHeight * .5));
    }
    seedChart();
  }

  function seedChart() {
    const count = Math.ceil(window.innerWidth / 28) + 8;
    let y = window.innerHeight * .58;
    price = Array.from({ length: count }, (_, i) => {
      const open = y;
      y = Math.max(window.innerHeight * .2, Math.min(window.innerHeight * .83, y + (random() - .49) * 66));
      return { x: i * 28, open, close: y, high: Math.min(open, y) - random() * 22, low: Math.max(open, y) + random() * 22 };
    });
  }

  function drawChart(t) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#0b1021');
    grad.addColorStop(.5, '#15182d');
    grad.addColorStop(1, '#23162f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const grid = 54;
    ctx.strokeStyle = 'rgba(213, 207, 235, .075)';
    ctx.lineWidth = 1;
    for (let x = (w % grid) / 2; x < w; x += grid) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = (h % grid) / 2; y < h; y += grid) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

    chartOffset = (chartOffset + (stage === 'playing' ? 105 : 24) * Math.min(.05, t / 1000 || .016)) % 28;
    const x0 = -chartOffset;
    ctx.beginPath();
    price.forEach((c, i) => {
      const x = x0 + c.x;
      const y = (c.open + c.close) / 2;
      if (i === 0) ctx.moveTo(x + 5, y); else ctx.lineTo(x + 5, y);
    });
    ctx.strokeStyle = 'rgba(202, 174, 255, .28)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    price.forEach((c) => {
      const x = x0 + c.x;
      if (x < -18 || x > w + 18) return;
      const rising = c.close < c.open;
      const color = rising ? 'rgba(94, 220, 177, .42)' : 'rgba(250, 119, 148, .42)';
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.moveTo(x + 5, c.high); ctx.lineTo(x + 5, c.low); ctx.stroke();
      ctx.fillRect(x, Math.min(c.open, c.close), 10, Math.max(3, Math.abs(c.close - c.open)));
    });

    // A few soft stars make this a birthday game, not a trading screen.
    for (let i = 0; i < 16; i += 1) {
      const x = (i * 131 + 42) % Math.max(1, w);
      const y = (i * 79 + 29) % Math.max(1, h);
      ctx.fillStyle = `rgba(255, 225, 162, ${.08 + .08 * (1 + Math.sin(t * .001 + i))})`;
      ctx.beginPath(); ctx.arc(x, y, i % 4 === 0 ? 1.8 : 1, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawObject(object) {
    if (object.kind === 'star') {
      const pulse = 1 + .13 * Math.sin(object.phase);
      ctx.save();
      ctx.translate(object.x, object.y);
      ctx.rotate(object.phase * .22);
      ctx.scale(pulse, pulse);
      ctx.shadowColor = '#ffd877';
      ctx.shadowBlur = 24;
      ctx.fillStyle = '#ffdf8d';
      ctx.beginPath();
      for (let i = 0; i < 10; i += 1) {
        const r = i % 2 ? 6 : 14;
        const a = -Math.PI / 2 + i * Math.PI / 5;
        const x = Math.cos(a) * r, y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath(); ctx.fill();
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.translate(object.x, object.y);
    ctx.rotate(Math.sin(object.phase) * .12);
    ctx.shadowColor = '#b68cff';
    ctx.shadowBlur = 15;
    ctx.fillStyle = 'rgba(174, 124, 231, .92)';
    ctx.beginPath(); ctx.roundRect(-13, -11, 26, 22, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.8)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-8, 2); ctx.lineTo(-2, -4); ctx.lineTo(2, 4); ctx.lineTo(8, -3); ctx.stroke();
    ctx.restore();
  }

  function drawPlayer(t) {
    if (hitCooldown > 0 && Math.floor(t / 90) % 2 === 0) return;
    const x = targetX, y = targetY;
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 36);
    glow.addColorStop(0, 'rgba(255, 224, 147, .55)');
    glow.addColorStop(1, 'rgba(255, 224, 147, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y, 36, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffe3a0'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y, 13, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff1cf'; ctx.shadowColor = '#ffd877'; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(x, y, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255, 244, 222, .8)';
    ctx.font = '12px Vazirmatn, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(playerTitle(), x, y + 31);
  }

  function draw(t) {
    if (stopped) return;
    const w = window.innerWidth, h = window.innerHeight;
    ctx.setTransform(Math.min(window.devicePixelRatio || 1, 2), 0, 0, Math.min(window.devicePixelRatio || 1, 2), 0, 0);
    drawChart(t);
    if (stage === 'playing') {
      objects.forEach(drawObject);
      drawPlayer(t);
    }
  }

  function cards() {
    return PLAYERS.map((person) => `<button type="button" class="candle-player ${selected === person.id ? 'is-selected' : ''}" data-player="${person.id}" aria-pressed="${selected === person.id}"><img src="${edition.personImages[person.id]}" alt=""/><span>${person.name}</span></button>`).join('');
  }

  function showTitle() {
    stage = 'title';
    hud.hidden = true;
    dpad.hidden = true;
    panel.hidden = false;
    panel.className = 'chart-action-panel';
    panel.innerHTML = `
      <p class="candle-kicker">یک بازی واکنشی روی چارتِ خیالی</p>
      <div class="candle-emblem" aria-hidden="true">✧</div>
      <h1>چارت‌سوار</h1>
      <p class="candle-copy">نشان‌های طلایی را بگیر، از نویزهای بنفش جاخالی بده و ۸ ستاره جمع کن. با کشیدن انگشت یا کلیدهای جهت‌دار حرکت کن.</p>
      <p class="candle-pick-label">کدوم دوستت رو کنترل می‌کنی؟</p>
      <div class="candle-players">${cards()}</div>
      <button class="candle-primary" data-action="start">شروع بازی <span aria-hidden="true">✦</span></button>
      <p class="candle-footnote">چارت و حرکت‌ها ساختگی‌اند؛ هیچ پیش‌بینی قیمت یا سیگنال معامله‌ای وجود ندارد.</p>`;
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

  function showEnd(won) {
    stage = won ? 'won' : 'lost';
    hud.hidden = true;
    dpad.hidden = true;
    panel.hidden = false;
    panel.className = 'chart-action-panel';
    panel.innerHTML = won
      ? `<p class="candle-kicker">${formatFa(score)} نشان جمع شد</p><div class="candle-heart" aria-hidden="true">♥</div><h2>چارتِ تولد روشن شد!</h2><p class="candle-copy">${playerTitle()} و دوستش ستاره‌ها را به هم رسوندن. آماده‌ای بریم توی خونه؟</p><button class="candle-primary" data-action="continue">بریم خونه ✧</button>`
      : `<p class="candle-kicker">چارت یه کم شلوغ شد!</p><div class="candle-emblem" aria-hidden="true">↻</div><h2>یه بار دیگه امتحان کنیم؟</h2><p class="candle-copy">${formatFa(score)} تا ستاره جمع شد. نویزها دوباره از راه می‌رسن!</p><button class="candle-primary" data-action="retry">دوباره بازی کنیم</button><button class="candle-secondary" data-action="continue">ادامه به خونه</button>`;
    panel.querySelector('[data-action="continue"]').addEventListener('click', () => onDone(!won));
    const retry = panel.querySelector('[data-action="retry"]');
    if (retry) retry.addEventListener('click', startGame);
  }

  function updateHud() {
    scoreLabel.textContent = `✦ ${formatFa(score)} / ${formatFa(CHART_GAME_RULES.targetStars)}`;
    livesLabel.textContent = `${'♥ '.repeat(lives).trim()}${lives < CHART_GAME_RULES.lives ? '♡ '.repeat(CHART_GAME_RULES.lives - lives).trim() : ''}`;
    timeLabel.textContent = formatFa(Math.max(0, Math.ceil(seconds)));
  }

  function collide(a, b, radius) {
    const dx = a.x - b.x, dy = a.y - b.y;
    return dx * dx + dy * dy < radius * radius;
  }

  function updateGame(dt) {
    elapsed += dt;
    seconds -= dt;
    spawnAfter -= dt;
    hitCooldown = Math.max(0, hitCooldown - dt);
    const speed = 175 + Math.min(95, score * 8);

    if (spawnAfter <= 0) {
      spawnAfter = .5 + random() * .42;
      const isNoise = random() < .34;
      objects.push({ kind: isNoise ? 'noise' : 'star', x: innerWidth + 28, y: 94 + random() * Math.max(60, innerHeight - 190), phase: random() * 10, speed: speed * (.85 + random() * .35) });
    }

    const movement = 310 * dt;
    if (keys.left) targetX -= movement;
    if (keys.right) targetX += movement;
    if (keys.up) targetY -= movement;
    if (keys.down) targetY += movement;
    targetX = Math.max(28, Math.min(innerWidth - 28, targetX));
    targetY = Math.max(84, Math.min(innerHeight - 78, targetY));

    for (const object of objects) {
      object.x -= object.speed * dt;
      object.phase += dt * (object.kind === 'star' ? 3.2 : 2.1);
      if (collide({ x: targetX, y: targetY }, object, object.kind === 'star' ? 27 : 30)) {
        if (object.kind === 'star') {
          score += 1;
          object.collected = true;
          if (score >= CHART_GAME_RULES.targetStars) {
            updateHud();
            showEnd(true);
            return;
          }
        } else if (hitCooldown <= 0) {
          lives -= 1;
          hitCooldown = 1.1;
          object.hit = true;
          if (lives <= 0) {
            updateHud();
            showEnd(false);
            return;
          }
        }
      }
    }
    objects = objects.filter((object) => object.x > -45 && !object.collected && !object.hit);
    updateHud();
    if (seconds <= 0) showEnd(false);
  }

  function loop(now) {
    if (stopped) return;
    const dt = lastFrame ? Math.min(.05, (now - lastFrame) / 1000) : 0;
    lastFrame = now;
    if (stage === 'playing') updateGame(dt);
    draw(now);
    frame = requestAnimationFrame(loop);
  }

  function startGame() {
    stage = 'playing';
    elapsed = 0;
    seconds = CHART_GAME_RULES.seconds;
    score = 0;
    lives = CHART_GAME_RULES.lives;
    spawnAfter = .35;
    objects = [];
    targetX = innerWidth * .22;
    targetY = innerHeight * .52;
    lastFrame = 0;
    panel.hidden = true;
    hud.hidden = false;
    dpad.hidden = false;
    playerName.textContent = `· ${playerTitle()}`;
    updateHud();
  }

  function setKey(dir, value) {
    if (Object.hasOwn(keys, dir)) keys[dir] = value;
  }
  const keyMap = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  const onKeyDown = (event) => {
    const dir = keyMap[event.code];
    if (stage === 'playing' && dir) { event.preventDefault(); setKey(dir, true); }
  };
  const onKeyUp = (event) => { const dir = keyMap[event.code]; if (dir) setKey(dir, false); };
  const onPointerDown = (event) => {
    if (stage !== 'playing') return;
    dragging = true;
    canvas.setPointerCapture?.(event.pointerId);
    moveToPointer(event);
  };
  const onPointerMove = (event) => { if (stage === 'playing' && dragging) moveToPointer(event); };
  const onPointerUp = () => { dragging = false; };
  function moveToPointer(event) {
    const rect = canvas.getBoundingClientRect();
    targetX = event.clientX - rect.left;
    targetY = event.clientY - rect.top;
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  dpad.querySelectorAll('[data-dir]').forEach((button) => {
    const dir = button.dataset.dir;
    button.addEventListener('pointerdown', (event) => { event.preventDefault(); setKey(dir, true); button.setPointerCapture?.(event.pointerId); });
    button.addEventListener('pointerup', () => setKey(dir, false));
    button.addEventListener('pointercancel', () => setKey(dir, false));
    button.addEventListener('pointerleave', () => setKey(dir, false));
  });

  function reveal(quick = false) {
    stage = 'done';
    window.clearTimeout(timer);
    root.classList.add('is-leaving');
    window.setTimeout(() => {
      stopped = true;
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      root.remove();
    }, quick ? 450 : 850);
  }

  function resizeAndSeed() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
    canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seedChart();
  }
  resizeAndSeed();
  window.addEventListener('resize', resizeAndSeed);
  panel.querySelectorAll('[data-player]');
  showTitle();
  frame = requestAnimationFrame(loop);

  return {
    reveal,
    state: () => ({ stage, score, lives, seconds: Math.ceil(seconds), selected }),
    choose: (person) => {
      if (PLAYERS.some((entry) => entry.id === person)) {
        selected = person;
        onPersonSelect(person);
        showTitle();
      }
    },
  };
}
