import { edition } from './memories.js';
import { sfx } from './sfx.js';

// The night shift: the little game the birthday page opens on, before the 3-D house.
//
// The rule that matters most is that it cannot be *lost*. A missed ticket or a run-in with a robot costs
// one of the three «فرصت»s and slows the run for a moment, and the chances come back on their own; when
// the clock runs out the card is a birthday card rather than a game over, with the way on as the front
// button and «یه دور دیگه» as the quiet one. A gift should never hand somebody a screen that says they
// failed.
//
// The friend beside her is not decoration: every `assistEvery` seconds she clears one ticket the player is
// not standing on, so the shift ends with the two of them finishing it together.
export const CHART_GAME_RULES = Object.freeze({
  ticketsToClear: 10, // the queue for one short shift
  lives: 3, // «فرصت»s, not lives: they come back
  livesBackAfter: 6, // seconds until a lost chance returns
  seconds: 30, // short enough to reach the house, long enough to feel like a shift
  assistEvery: 4, // the friend's own catch
});
const PLAYERS = [{ id: 'her', name: 'فاطمه' }, { id: 'him', name: 'مهشید' }];

export function createChartActionGame({ onPersonSelect = () => {}, onDone = () => {} } = {}) {
  const root = document.createElement('section');
  root.className = 'candle-game chart-action-game support-shift-game';
  root.setAttribute('aria-label', 'شیفت شب؛ عملیات صفرکردن صف تیکت‌ها');
  root.innerHTML = `
    <canvas class="candle-sky" aria-label="برای دویدن لمس کن یا از کلیدهای جهت‌دار استفاده کن"></canvas>
    <div class="chart-action-overlay">
      <main class="chart-action-panel" id="chart-action-panel" aria-live="polite"></main>
      <div class="chart-action-hud" id="chart-action-hud" hidden>
        <div><strong>شیفتِ شب</strong><span id="chart-player-name"></span></div>
        <div class="chart-stats"><span id="chart-score">تیکت: ۱۰</span><span id="chart-lives">♥ ♥ ♥</span><span id="chart-time">۵۰</span></div>
      </div>
      <div class="chart-dpad" id="chart-dpad" hidden aria-label="کنترل حرکت">
        <button type="button" data-dir="up" aria-label="پرش">↑</button>
        <div><button type="button" data-dir="left" aria-label="عقب">←</button><button type="button" data-dir="down" aria-label="پایین">↓</button><button type="button" data-dir="right" aria-label="جلو">→</button></div>
      </div>
      <div class="support-toast" id="support-toast" aria-live="polite"></div>
    </div>`;
  document.body.appendChild(root);
  const canvas = root.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const panel = root.querySelector('#chart-action-panel');
  const hud = root.querySelector('#chart-action-hud');
  const dpad = root.querySelector('#chart-dpad');
  const playerName = root.querySelector('#chart-player-name');
  const scoreLabel = root.querySelector('#chart-score');
  const livesLabel = root.querySelector('#chart-lives');
  const timeLabel = root.querySelector('#chart-time');
  const toast = root.querySelector('#support-toast');
  let selected = 'her', stage = 'title', frame = 0, lastFrame = 0, stopped = false;
  let seconds = CHART_GAME_RULES.seconds, tickets = CHART_GAME_RULES.ticketsToClear, lives = CHART_GAME_RULES.lives;
  let x = 0, lane = 1, speedBoost = 0, spawnTimer = .5, world = 0, items = [], toastUntil = 0;
  let assistTimer = CHART_GAME_RULES.assistEvery, recoverTimer = 0, assistFlash = null;
  let seed = 0x739a44;
  const keys = { left: false, right: false };
  const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const fa = (n) => String(n).replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
  const name = () => selected === 'her' ? 'فاطمه' : 'مهشید';
  const otherName = () => selected === 'her' ? 'مهشید' : 'فاطمه';

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(innerWidth * dpr));
    canvas.height = Math.max(1, Math.floor(innerHeight * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function drawBubble(px, py, kind, t) {
    ctx.save(); ctx.translate(px, py);
    const wobble = Math.sin(t / 170 + px) * 3;
    ctx.shadowBlur = kind === 'macro' ? 24 : 10;
    ctx.shadowColor = kind === 'macro' ? '#ffd36f' : kind === 'ticket' ? '#70d9e9' : '#ff7388';
    ctx.fillStyle = kind === 'macro' ? '#ffd36f' : kind === 'ticket' ? '#2d647c' : '#913c58';
    ctx.beginPath(); ctx.roundRect(-29, -22 + wobble, 58, 44, 16); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-10, 18 + wobble); ctx.lineTo(-18, 29 + wobble); ctx.lineTo(1, 20 + wobble); ctx.fill();
    ctx.shadowBlur = 0; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 17px Vazirmatn, sans-serif';
    ctx.fillText(kind === 'macro' ? '✓' : kind === 'ticket' ? '…' : kind === 'link' ? '↗' : '🤖', 0, wobble);
    if (kind === 'macro') { ctx.font = '10px Vazirmatn, sans-serif'; ctx.fillText('پاسخ طلایی', 0, 35); }
    ctx.restore();
  }
  function drawRunner(px, py, color, label, trailing = false) {
    ctx.save(); ctx.translate(px, py);
    const bounce = Math.sin(world * .018 + (trailing ? 1.1 : 0)) * 4;
    ctx.fillStyle = 'rgba(255,224,153,.16)'; ctx.beginPath(); ctx.ellipse(0, 24, 20, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.arc(0, bounce, 13, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = '#251c35'; ctx.beginPath(); ctx.arc(0, bounce - 2, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff0d2'; ctx.font = '11px Vazirmatn, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(label, 0, 42);
    ctx.restore();
  }
  function draw(t) {
    const w = innerWidth, h = innerHeight;
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#10162a'); bg.addColorStop(1, '#30233b');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    // Night office floor: three lanes and passing neon desk lights.
    ctx.strokeStyle = 'rgba(192,177,228,.11)'; ctx.lineWidth = 1;
    for (let i = 1; i < 3; i++) { const xx = w * i / 3; ctx.beginPath(); ctx.moveTo(xx, h * .18); ctx.lineTo(xx, h); ctx.stroke(); }
    for (let y = (world % 76); y < h; y += 76) {
      ctx.fillStyle = 'rgba(255,219,143,.1)';
      for (let i = 0; i < 3; i++) ctx.fillRect(w * (i + .5) / 3 - 2, y, 4, 14);
    }
    if (stage === 'playing') {
      const laneX = (i) => w * (i + .5) / 3;
      const playerY = h * .72;
      items.forEach((item) => drawBubble(laneX(item.lane), item.y, item.kind, t));
      // Both friends run together; the selected one leads and the other keeps pace beside her.
      const pairCenter = laneX(lane);
      drawRunner(pairCenter - 18, playerY, selected === 'her' ? '#f393bd' : '#8d79d6', selected === 'her' ? 'فاطمه' : 'مهشید');
      drawRunner(pairCenter + 18, playerY + 5, selected === 'her' ? '#8d79d6' : '#f393bd', selected === 'her' ? 'مهشید' : 'فاطمه', true);
      // the friend's catch, where it happened: a gold ring closing over the lane she took
      if (assistFlash && performance.now() < assistFlash.until) {
        const k = 1 - (assistFlash.until - performance.now()) / 600;
        ctx.save();
        ctx.globalAlpha = 1 - k;
        ctx.strokeStyle = '#ffe6a6'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(laneX(assistFlash.lane), assistFlash.y, 18 + 26 * k, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      if (performance.now() < toastUntil) {
        ctx.fillStyle = '#ffe1a0'; ctx.font = 'bold 18px Vazirmatn, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(toast.textContent, w / 2, h * .39);
      }
    } else {
      for (let i = 0; i < 8; i++) drawBubble(w * (.13 + i * .105), h * (.49 + Math.sin(i * 2) * .06), i % 3 ? 'ticket' : 'macro', t + i * 300);
    }
  }
  function cards() {
    return PLAYERS.map((p) => `<button type="button" class="candle-player ${selected === p.id ? 'is-selected' : ''}" data-player="${p.id}" aria-pressed="${selected === p.id}"><img src="${edition.personImages[p.id]}" alt=""/><span>${p.name}</span></button>`).join('');
  }
  function showTitle() {
    stage = 'title'; hud.hidden = true; dpad.hidden = true; panel.hidden = false;
    panel.innerHTML = `<p class="candle-kicker">ماموریتِ نیمه‌شب</p><div class="candle-emblem" aria-hidden="true">☾</div><h1>شیفتِ شب</h1><p class="candle-copy">حباب‌های تیکت رو جمع کن تا صف خالی بشه. پاسخ طلایی سرعت می‌دهد و از لینک مشکوک و رباتِ تیکت‌بارون جاخالی بده. دلواپس نباش: چیزی خراب نمی‌شود، فرصت‌ها برمی‌گردند و هم‌تیمی‌ات هم یکی‌یکی جواب می‌دهد.</p><p class="candle-pick-label">تو کدوم‌یکی رو کنترل می‌کنی؟ دوستش هم کنارت می‌دوه و کمک می‌کند.</p><div class="candle-players">${cards()}</div><p class="support-controls-hint">با ← و →، دکمه‌های روی صفحه، یا لمسِ هر مسیر جابه‌جا شو</p><button class="candle-primary" data-action="start">شروع شیفت ✦</button>`;
    panel.querySelectorAll('[data-player]').forEach((button) => button.addEventListener('click', () => {
      selected = button.dataset.player; onPersonSelect(selected);
      panel.querySelectorAll('[data-player]').forEach((card) => { const active = card === button; card.classList.toggle('is-selected', active); card.setAttribute('aria-pressed', String(active)); });
    }));
    panel.querySelector('[data-action="start"]').addEventListener('click', start);
  }
  function updateHud() {
    scoreLabel.textContent = `صف: ${fa(Math.max(0, tickets))} تیکت`;
    // hearts only, so the bar still fits a phone: the word «فرصت» is the element's label, not its text
    livesLabel.textContent = `${'♥'.repeat(Math.max(0, lives))}${'♡'.repeat(Math.max(0, CHART_GAME_RULES.lives - lives))}`;
    livesLabel.setAttribute('aria-label', `فرصت: ${lives} از ${CHART_GAME_RULES.lives}`);
    timeLabel.textContent = `${fa(Math.max(0, Math.ceil(seconds)))}ث`;
  }
  // Two endings, and neither of them is a loss. `won` is the queue emptied inside the shift; `timeup` is
  // the clock running out, which is a birthday card too: the front button goes on to the house.
  function end(kind) {
    const won = kind === 'won';
    stage = won ? 'won' : 'timeup';
    hud.hidden = true; dpad.hidden = true; panel.hidden = false;
    panel.innerHTML = won
      ? `<p class="candle-kicker">ماموریت کامل شد!</p><div class="candle-heart" aria-hidden="true">🎉</div><h2>صف صفر شد!</h2><p class="candle-copy">شیفت تمومه—تولدت مبارک! حالا بریم خونه؛ جشن منتظرتونه.</p><button class="candle-primary" data-action="continue">بریم جشن تولد ✧</button>`
      : `<p class="candle-kicker">شیفت تموم شد</p><div class="candle-emblem" aria-hidden="true">☾</div><h2>بریم جشن تولد؟</h2><p class="candle-copy">${fa(Math.max(0, tickets))} تیکت توی صف مونده؛ اشکالی نداره، صف فردا هم هست. امشب مهم‌تر از صف است.</p><button class="candle-primary" data-action="continue">بریم جشن تولد ✧</button><button class="candle-secondary" data-action="retry">یه دور دیگه</button>`;
    sfx.play(won ? 'chime' : 'jump2');
    panel.querySelector('[data-action="continue"]').addEventListener('click', () => onDone(!won));
    panel.querySelector('[data-action="retry"]')?.addEventListener('click', start);
  }
  function start() {
    stage = 'playing'; seconds = CHART_GAME_RULES.seconds; tickets = CHART_GAME_RULES.ticketsToClear; lives = CHART_GAME_RULES.lives;
    lane = 1; items = []; spawnTimer = .4; speedBoost = 0; world = 0; lastFrame = 0;
    assistTimer = CHART_GAME_RULES.assistEvery; recoverTimer = 0; assistFlash = null;
    panel.hidden = true; hud.hidden = false; dpad.hidden = false; playerName.textContent = `· ${name()}`; updateHud();
  }
  function spawn() {
    const roll = rand();
    const kind = roll < .52 ? 'ticket' : roll < .72 ? 'macro' : roll < .86 ? 'energy' : roll < .94 ? 'link' : 'bot';
    let itemLane = Math.floor(rand() * 3);
    if (itemLane === lane && rand() < .58) itemLane = (lane + 1 + Math.floor(rand() * 2)) % 3;
    items.push({ kind, lane: itemLane, y: -45, hit: false });
  }
  // The friend's own catch: she takes a ticket the player is not standing on, and it counts. On a timer
  // rather than behind a key, so nobody is ever left alone with the queue.
  function tryAssist() {
    const hitY = innerHeight * .72;
    const candidate = items.find((item) => item.kind === 'ticket' && !item.hit && item.lane !== lane && item.y > 0 && item.y < hitY);
    if (!candidate) return;
    candidate.hit = true;
    tickets -= 1;
    assistFlash = { lane: candidate.lane, y: candidate.y, until: performance.now() + 600 };
    toast.textContent = `${otherName()} یکی رو جواب داد ✓`;
    toastUntil = performance.now() + 1300;
    sfx.play('jump2');
  }
  function update(dt) {
    // Out of chances the run slows down instead of ending: a tired shift, not a failed one.
    const pace = lives === 0 ? 220 : 340;
    seconds -= dt; world += dt * (speedBoost > 0 ? 550 : pace); speedBoost = Math.max(0, speedBoost - dt);
    spawnTimer -= dt; if (spawnTimer <= 0) { spawn(); spawnTimer = speedBoost > 0 ? .48 : .68 + rand() * .22; }
    assistTimer -= dt;
    if (assistTimer <= 0) { assistTimer = CHART_GAME_RULES.assistEvery; tryAssist(); }
    if (lives < CHART_GAME_RULES.lives) {
      recoverTimer -= dt;
      if (recoverTimer <= 0) {
        lives += 1;
        recoverTimer = lives < CHART_GAME_RULES.lives ? CHART_GAME_RULES.livesBackAfter : 0;
        toast.textContent = 'یه فرصت برگشت ♥';
        toastUntil = performance.now() + 1100;
        updateHud();
      }
    }
    if (keys.left) { lane = Math.max(0, lane - 1); keys.left = false; }
    if (keys.right) { lane = Math.min(2, lane + 1); keys.right = false; }
    const hitY = innerHeight * .72;
    for (const item of items) {
      item.y += (speedBoost > 0 ? 550 : pace) * dt;
      if (!item.hit && item.y > hitY - 24 && item.y < hitY + 28 && item.lane === lane) {
        item.hit = true;
        if (item.kind === 'ticket') {
          tickets -= 1;
          sfx.play('spark');
          toast.textContent = ['تیکت جواب داده شد! ✓', 'یکی دیگه از صف کم شد!', 'دمت گرم، پاسخ درست!'][Math.floor(rand() * 3)];
        } else if (item.kind === 'macro' || item.kind === 'energy') {
          speedBoost = 4.5;
          sfx.play('clank');
          toast.textContent = item.kind === 'macro' ? 'پاسخ طلایی! سرعت بیشتر ✨' : 'انرژی گرفتی! بدو! ⭐';
        } else {
          lives = Math.max(0, lives - 1);
          speedBoost = 0;
          recoverTimer = CHART_GAME_RULES.livesBackAfter;
          sfx.play('hit');
          toast.textContent = lives > 0
            ? (item.kind === 'link' ? 'لینک مشکوک بود! یه فرصت رفت، جاخالی بده!' : 'رباتِ تیکت‌بارون! یه فرصت رفت، مواظب باش!')
            : 'فرصت‌ها ته کشید… چند لحظه نفس بگیر، خودشان برمی‌گردند.';
        }
        toastUntil = performance.now() + 1300;
        if (tickets <= 0) { updateHud(); end('won'); return; }
      }
    }
    items = items.filter((item) => item.y < innerHeight + 50 && !item.hit);
    updateHud();
    if (seconds <= 0) end('timeup');
  }
  function loop(now) {
    if (stopped) return;
    const dt = lastFrame ? Math.min(.05, (now - lastFrame) / 1000) : 0; lastFrame = now;
    if (stage === 'playing') update(dt);
    draw(now); frame = requestAnimationFrame(loop);
  }
  function keyDown(e) {
    if (stage !== 'playing') return;
    if (['ArrowLeft', 'KeyA'].includes(e.code)) { e.preventDefault(); keys.left = true; }
    if (['ArrowRight', 'KeyD'].includes(e.code)) { e.preventDefault(); keys.right = true; }
    if (['ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) { e.preventDefault(); lane = e.code === 'ArrowUp' ? Math.max(0, lane - 1) : Math.min(2, lane + 1); }
  }
  function onCanvasTap(e) {
    if (stage !== 'playing') return;
    const r = canvas.getBoundingClientRect(); const tapX = e.clientX - r.left;
    lane = Math.max(0, Math.min(2, Math.floor(tapX / (innerWidth / 3))));
  }
  canvas.addEventListener('pointerdown', onCanvasTap);
  window.addEventListener('keydown', keyDown);
  dpad.querySelectorAll('[data-dir]').forEach((b) => {
    const dir = b.dataset.dir;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (stage === 'playing') lane = Math.max(0, Math.min(2, lane + (dir === 'left' ? -1 : dir === 'right' ? 1 : dir === 'up' ? -1 : 1))); });
  });
  resize(); window.addEventListener('resize', resize); showTitle(); frame = requestAnimationFrame(loop);
  function reveal(quick = false) {
    stage = 'done'; root.classList.add('is-leaving');
    window.setTimeout(() => { stopped = true; cancelAnimationFrame(frame); window.removeEventListener('resize', resize); window.removeEventListener('keydown', keyDown); root.remove(); }, quick ? 450 : 850);
  }
  return { reveal, state: () => ({ stage, tickets, lives, seconds: Math.ceil(seconds), selected }), choose: (person) => { if (PLAYERS.some((p) => p.id === person)) { selected = person; onPersonSelect(person); showTitle(); } } };
}
