// «چارتِ شب»: the birthday page's opening game.
//
// Two friends, one candlestick chart, sixty seconds. Each starts with a thousand dollars, picks a side and a
// leverage, and trades the same market at the same time -- the one who walks out with more money walks in
// front of the house (main.js passes the winner on as the pair's lead character). The chart is drawn from a
// seeded walk rather than a live price: the page has to work offline, and both players must see exactly the
// same market for the duel to be fair.
//
// The arithmetic is kept pure and exported, so tests replay a whole round under node: the walk is
// deterministic from its seed, a position's profit is a function of the price, and a liquidation is a price,
// not an event in the render loop. `createChartDuel` is the screen, and only runs in a browser.
import { edition } from './memories.js';
import { formatNumber } from './state.js';
import { sfx } from './sfx.js';

export const DUEL = Object.freeze({
  seconds: 60, // one short shift: long enough to lose a lead twice
  countdown: 3, // «۳ ۲ ۱» before the clock starts, so both pairs of hands are ready
  startEquity: 1000, // dollars, each
  leverages: [1, 2, 5, 10, 20], // a step up in leverage is a step down in the distance to liquidation
  candleSeconds: 2, // one candle per two seconds: 30 candles in a round
  tradeSeconds: 12, // a position closes itself at market after this long: four decisions a round, not one hold
  // A wiped-out trader is not out of the round: they come back with a fifth of the money after a short lock.
  // Sitting out fifty seconds of a birthday would be worse than losing.
  reentry: 200,
  reentryAfter: 2.5,

  seed: 0x2f6e2b1, // the first round's walk; later rounds step the seed, so a rematch is a new market
});

// The two players. Each has its own half of the screen and its own keys, because both play at once: nothing
// here is turn-based.
export const DUEL_PLAYERS = Object.freeze([
  {
    id: 'her',
    name: 'فاطمه',
    colour: '#f393bd',
    side: 'right', // which half of the screen the deck sits on (RTL: right is the first half)
    keys: { buy: 'KeyA', sell: 'KeyS', close: 'KeyD', leverage: 'KeyQ' },
    hint: 'A خرید · S فروش · D بستن · Q لوریج',
  },
  {
    id: 'him',
    name: 'مهشید',
    colour: '#8d79d6',
    side: 'left',
    keys: { buy: 'ArrowLeft', sell: 'ArrowDown', close: 'ArrowRight', leverage: 'ArrowUp' },
    hint: '← خرید · ↓ فروش · → بستن · ↑ لوریج',
  },
]);

// ---------- the market -------------------------------------------------------
// A seeded LCG, so the same seed draws the same candles on every machine and in every test.
export function createRng(seed) {
  let s = (Number(seed) || 1) >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * The price walk. Stepped in fixed 1/30 s slices whatever the frame rate, so a slow phone and a fast laptop
 * see the same market, and volatility grows towards the end of the shift: the last ten seconds are the ones
 * that decide the duel.
 */
export function createMarket({ seed = DUEL.seed, start = 100, candleSeconds = DUEL.candleSeconds, seconds = DUEL.seconds } = {}) {
  const rng = createRng(seed);
  let price = start;
  let elapsed = 0;
  let sinceCandle = 0;
  const candles = [{ o: start, h: start, l: start, c: start }];
  const step = (dt) => {
    let left = Math.max(0, Math.min(0.25, Number(dt) || 0));
    while (left > 0) {
      const h = Math.min(left, 1 / 30);
      left -= h;
      elapsed += h;
      sinceCandle += h;
      const k = Math.min(1, elapsed / seconds);
      // the tick, the noise, and a slow tide that never quite becomes a trend
      const sigma = 0.0011 + 0.0034 * k * k;
      const shock = rng() + rng() + rng() - 1.5;
      price *= Math.exp(sigma * shock * 1.6);
      const candle = candles[candles.length - 1];
      candle.c = price;
      candle.h = Math.max(candle.h, price);
      candle.l = Math.min(candle.l, price);
      if (sinceCandle >= candleSeconds) {
        sinceCandle -= candleSeconds;
        candles.push({ o: price, h: price, l: price, c: price });
        if (candles.length > 90) candles.shift();
      }
    }
  };
  return {
    get price() { return price; },
    get candles() { return candles; },
    get elapsed() { return elapsed; },
    step,
  };
}

// ---------- the trading arithmetic -------------------------------------------

/** What a trader actually controls when all of their money is in: margin × leverage. */
export function notionalOf(margin, leverage) {
  return margin * leverage;
}

/** The profit of an open position at `price`, in dollars. Shorts move the other way. */
export function pnlOf(position, price) {
  if (!position) return 0;
  return position.side * ((price - position.entry) / position.entry) * position.notional;
}

/** What the trader is worth right now: the margin, plus or minus the open position's profit. */
export function equityOf(trader, price) {
  if (!trader.position) return trader.equity;
  return Math.max(0, trader.margin + pnlOf(trader.position, price));
}

/** The price at which this position's loss eats its whole margin. */
export function liquidationPrice(position) {
  if (!position) return null;
  // rounded to six places: 100 · (1 − −1/10) is 110.00000000000001 in binary, and this number is drawn on
  // the chart and compared against prices that a person reads to one decimal
  return Math.round(position.entry * (1 - position.side / position.leverage) * 1e6) / 1e6;
}

export function createTrader(id, equity = DUEL.startEquity) {
  const seat = DUEL_PLAYERS.find((p) => p.id === id);
  return {
    id,
    name: seat ? seat.name : id,
    equity,
    margin: 0,
    position: null,
    leverage: DUEL.leverages[0],
    liquidated: false,
    wipes: 0,
    lock: 0, // seconds left before a wiped-out trader can put money in again
    trades: 0,
    peak: equity,
  };
}

/** All the money goes in, at `leverage`, in one direction. One position at a time: this is a duel, not a desk. */
export function openPosition(trader, side, price, leverage = trader.leverage) {
  if (!trader || trader.position || trader.liquidated) return false;
  if (!(trader.equity > 0) || !(price > 0)) return false;
  if (side !== 1 && side !== -1) return false;
  const lev = DUEL.leverages.includes(leverage) ? leverage : DUEL.leverages[0];
  trader.margin = trader.equity;
  trader.equity = 0;
  trader.position = { side, entry: price, leverage: lev, notional: notionalOf(trader.margin, lev), age: 0 };
  trader.trades += 1;
  return true;
}

/** Out at `price`. Returns what happened, or null when there was nothing to close. */
export function closePosition(trader, price) {
  if (!trader || !trader.position) return null;
  const pnl = pnlOf(trader.position, price);
  trader.equity = Math.max(0, trader.margin + pnl);
  trader.margin = 0;
  trader.position = null;
  trader.peak = Math.max(trader.peak, trader.equity);
  return { pnl, equity: trader.equity };
}

/** Wiped out, not knocked out: the trader comes back with a fifth of the money after a short lock. */
export function reenter(trader, equity = DUEL.reentry, lock = DUEL.reentryAfter) {
  if (!trader) return trader;
  trader.wipes += 1;
  trader.equity = equity;
  trader.lock = lock;
  return trader;
}

/** The lock runs down on the clock; when it reaches zero the deck is theirs again. */
export function tickLock(trader, dt) {
  if (!trader || !(trader.lock > 0)) return trader;
  trader.lock = Math.max(0, trader.lock - Math.max(0, dt || 0));
  if (trader.lock === 0) trader.liquidated = false;
  return trader;
}

/** Has this position lived its whole life? The clock is the trader's, not the market's. */
export function tradeExpired(position) {
  return !!position && position.age >= DUEL.tradeSeconds;
}

/** A wick that reaches the liquidation price ends the trader's round. Returns true when it happened. */
export function checkLiquidation(trader, price) {
  if (!trader || !trader.position) return false;
  if (equityOf(trader, price) > 0) {
    trader.peak = Math.max(trader.peak, equityOf(trader, price));
    return false;
  }
  trader.equity = 0;
  trader.margin = 0;
  trader.position = null;
  trader.liquidated = true;
  return true;
}

/** More money is better; a tie is a tie (both get to walk in together). */
export function winnerOf(a, b, price) {
  const left = equityOf(a, price);
  const right = equityOf(b, price);
  if (Math.abs(left - right) < 0.5) return null;
  return left > right ? a.id : b.id;
}

// ---------- the screen -------------------------------------------------------

const fa = (n) => formatNumber(Math.round(n));
const pct = (equity) => {
  const change = ((equity - DUEL.startEquity) / DUEL.startEquity) * 100;
  const sign = change > 0 ? '+' : change < 0 ? '−' : '';
  return `${sign}${formatNumber(Math.abs(Math.round(change)))}٪`;
};

export function createChartDuel({ onDone = () => {}, onPersonSelect = () => {}, seed = DUEL.seed } = {}) {
  const root = document.createElement('section');
  root.className = 'candle-game chart-duel';
  root.setAttribute('aria-label', 'چارت شب؛ معامله‌ی دونفره');
  root.innerHTML = `
    <canvas class="candle-sky" aria-label="چارت قیمت؛ کندل‌های سبز و قرمز"></canvas>
    <div class="duel-ui">
      <header class="duel-top">
        <div class="duel-clock" id="duel-clock">
          <strong id="duel-clock-value">۶۰</strong><span>ثانیه</span>
          <i class="duel-clock-bar" id="duel-clock-bar" aria-hidden="true"></i>
        </div>
        <div class="duel-cards" id="duel-cards"></div>
      </header>
      <div class="duel-stage"><main class="candle-panel duel-panel" id="duel-panel"></main></div>
      <footer class="duel-decks" id="duel-decks" hidden></footer>
    </div>
    <div class="duel-toast" id="duel-toast" role="status" aria-live="polite"></div>`;
  document.body.appendChild(root);

  const canvas = root.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const panel = root.querySelector('#duel-panel');
  const cardsEl = root.querySelector('#duel-cards');
  const decksEl = root.querySelector('#duel-decks');
  const clockEl = root.querySelector('#duel-clock');
  const clockValue = root.querySelector('#duel-clock-value');
  const toastEl = root.querySelector('#duel-toast');

  const seats = DUEL_PLAYERS;
  let phase = 'title'; // title → count → live → over
  let seconds = DUEL.seconds;
  let countdown = DUEL.countdown;
  let market = createMarket({ seed });
  let traders = seats.map((s) => createTrader(s.id));
  let round = 1;
  let winner = null;
  let frame = 0;
  let lastFrame = 0;
  let uiAt = 0;
  let toastUntil = 0;
  let stopped = false;

  const traderOf = (id) => traders.find((t) => t.id === id);
  const price = () => market.price;

  // A still sky, seeded with the round so it does not become a new constellation on every frame.
  const starRng = createRng(seed ^ 0x9e3779b9);
  const STARS = Array.from({ length: 64 }, () => ({
    x: starRng(), y: starRng() * 0.86, r: 0.5 + starRng() * 1.1, tw: starRng() * Math.PI * 2,
  }));
  // A finished chart behind the start card, so the screen is already a market before the first trade.
  const preview = createMarket({ seed: seed + 101 });
  for (let i = 0; i < DUEL.seconds * 30; i += 1) preview.step(1 / 30);

  // ---------- the two score cards and the two decks ----------
  // Their own photographs are in the house everywhere else; a score board with two dots on it would be the
  // one screen where the two of them are missing. The card is a small framed portrait, the name, the money.
  const faceOf = (id) => edition.personImages?.[id] || '';
  function faceMarkup(id, name) {
    const face = faceOf(id);
    return face
      ? `<img class="duel-face" src="${face}" alt="" loading="eager" decoding="async">`
      : `<span class="duel-face duel-face-fallback" aria-hidden="true">${name.slice(0, 1)}</span>`;
  }
  function buildCards() {
    cardsEl.innerHTML = seats.map((s) => `
      <div class="duel-card" data-card="${s.id}" style="--seat:${s.colour}">
        ${faceMarkup(s.id, s.name)}
        <div class="duel-card-body">
          <div class="duel-card-head">
            <strong>${s.name}</strong>
            <span class="duel-crown" aria-hidden="true">♛</span>
            <span class="duel-lev" data-lev="${s.id}">×۱</span>
          </div>
          <div class="duel-money"><span data-equity="${s.id}">۱٬۰۰۰</span><small>دلار</small></div>
          <div class="duel-card-foot"><span data-pct="${s.id}">۰٪</span><span data-pos="${s.id}">بی‌موقعیت</span></div>
        </div>
      </div>`).join('');
  }
  function buildDecks() {
    decksEl.innerHTML = seats.map((s) => `
      <div class="duel-deck" data-player="${s.id}" style="--seat:${s.colour}">
        <div class="duel-deck-head"><strong>${s.name}</strong><span>${s.hint}</span></div>
        <div class="duel-buttons">
          <button type="button" class="duel-btn lev" data-act="leverage" data-who="${s.id}"><span>لوریج</span><strong data-levbtn="${s.id}">×۱</strong></button>
          <button type="button" class="duel-btn buy" data-act="buy" data-who="${s.id}">خرید</button>
          <button type="button" class="duel-btn sell" data-act="sell" data-who="${s.id}">فروش</button>
          <button type="button" class="duel-btn flat" data-act="close" data-who="${s.id}">
            <span class="duel-btn-label" data-label="${s.id}">بستن</span>
            <i class="duel-ring" data-ring="${s.id}" aria-hidden="true"></i>
          </button>
        </div>
      </div>`).join('');
  }

  function showTitle() {
    phase = 'title';
    decksEl.hidden = true;
    clockEl.hidden = true;
    panel.hidden = false;
    panel.innerHTML = `
      <p class="candle-kicker">بازیِ شب</p>
      <div class="candle-emblem" aria-hidden="true">📈</div>
      <h1>چارتِ شب</h1>
      <p class="candle-copy">شصت ثانیه، هر کس هزار دلار. با لوریج بالا سود بزرگ‌تر است و لیکویید نزدیک‌تر؛ هر معامله هم فقط دوازده ثانیه عمر می‌کند.</p>
      <div class="duel-keys">
        ${seats.map((s) => `<div style="--seat:${s.colour}">${faceMarkup(s.id, s.name)}<strong>${s.name}</strong><span>${s.hint}</span></div>`).join('')}
      </div>
      <ul class="duel-rules">
        <li>۱۲ ثانیه عمر هر معامله</li>
        <li>مارجین کال: ۲۰۰ دلار واریز</li>
        <li>برنده: سرمایه‌ی بیشتر</li>
      </ul>
      <p class="duel-hint">روی گوشی هر کس دکمه‌های سمت خودش را می‌زند؛ هر دو هم‌زمان بازی می‌کنید.</p>
      <button type="button" class="candle-primary" data-act="start">شروع معامله ✦</button>`;
    panel.querySelector('[data-act="start"]').addEventListener('click', start);
    syncCards();
  }

  function start() {
    traders = seats.map((s) => createTrader(s.id));
    market = createMarket({ seed: seed + (round - 1) * 7919 });
    seconds = DUEL.seconds;
    countdown = DUEL.countdown;
    winner = null;
    phase = 'count';
    panel.hidden = true;
    clockEl.hidden = false;
    decksEl.hidden = false;
    clockEl.classList.remove('is-low');
    clockEl.style.setProperty('--p', '1');
    buildDecks();
    bindDecks();
    syncCards();
  }

  function end() {
    phase = 'over';
    decksEl.hidden = true;
    clockEl.hidden = true;
    const p = price();
    winner = winnerOf(traders[0], traders[1], p);
    const values = traders.map((t) => equityOf(t, p));
    const lead = winner ? traderOf(winner) : null;
    // the pair's lead for the rest of the visit: the winner of the shift, or her when it is a tie
    onPersonSelect(winner || seats[0].id);
    panel.hidden = false;
    const both = traders.every((t) => t.liquidated);
    const wiped = traders.filter((t) => t.wipes > 0).map((t) => `${t.name} ${fa(t.wipes)} بار`).join(' و ');
    const line = both
      ? 'هر دو مارجین کال شدید؛ امشب بازار با هیچ‌کس شوخی نداشت. مهم نیست — با هم می‌رویم خانه.'
      : winner
        ? `${lead.name} با ${fa(values[traders.indexOf(lead)])} دلار برد و امشب جلو می‌افتد.${wiped ? ` (${wiped} لیکویید شد.)` : ''}`
        : `مساوی! هیچ‌کس نبرد، پس هر دو با هم جلو می‌رویم.${wiped ? ` (${wiped} لیکویید شد.)` : ''}`;
    const record = saveRecord(traders, p);
    const heroIndex = lead ? traders.indexOf(lead) : -1;
    const heroSeat = heroIndex >= 0 ? seats[heroIndex] : null;
    const crown = both
      ? `<div class="candle-emblem" aria-hidden="true">💀</div>`
      : heroSeat
        ? `<div class="duel-victory" style="--seat:${heroSeat.colour}">
             <span class="duel-victory-frame">${faceMarkup(lead.id, lead.name)}<i class="duel-victory-crown" aria-hidden="true">♛</i></span>
             <div class="duel-victory-text">
               <small>برنده‌ی این شیفت</small>
               <strong>${lead.name}</strong>
               <span dir="ltr">${fa(values[heroIndex])} $</span>
             </div>
           </div>`
        : `<div class="duel-victory is-pair">
             ${traders.map((t, i) => `<span class="duel-victory-frame" style="--seat:${seats[i].colour}">${faceMarkup(t.id, t.name)}</span>`).join('')}
             <div class="duel-victory-text"><small>دو نفره</small><strong>مساوی</strong><span dir="ltr">${fa(values[0])} $</span></div>
           </div>`;
    panel.innerHTML = `
      <p class="candle-kicker">پایان شیفت</p>
      ${crown}
      <h2>${both ? 'مارجین کال!' : winner ? `${lead.name} برد!` : 'مساوی!'}</h2>
      <div class="duel-result">
        ${traders.map((t, i) => `
          <div class="duel-result-row${winner === t.id ? ' is-winner' : ''}" style="--seat:${seats[i].colour}">
            ${faceMarkup(t.id, t.name)}
            <strong>${t.name}</strong>
            <span dir="ltr">${fa(values[i])} $</span>
            <small>${pct(values[i])}${t.wipes ? ` · ${fa(t.wipes)} لیکویید` : ''}</small>
          </div>`).join('')}
      </div>
      <p class="candle-copy">${line}</p>
      ${record ? `<p class="duel-record">رکورد امشب: ${record}</p>` : ''}
      <button type="button" class="candle-primary" data-act="continue">بریم خانه ✧</button>
      <button type="button" class="candle-secondary" data-act="again">یه بار دیگه</button>`;
    panel.querySelector('[data-act="continue"]').addEventListener('click', () => onDone(false));
    panel.querySelector('[data-act="again"]').addEventListener('click', () => {
      round += 1;
      start();
    });
    sfx.play(both ? 'roar' : 'chime');
  }

  // A tiny best-of-night per friend, kept on the phone like every other thing in this house.
  function saveRecord(list, p) {
    try {
      const key = `${edition.storageKey}:chart-record`;
      const saved = JSON.parse(window.localStorage.getItem(key) || '{}');
      let improved = false;
      list.forEach((t) => {
        const value = Math.round(equityOf(t, p));
        if (!(saved[t.id] >= value)) { saved[t.id] = value; improved = true; }
      });
      window.localStorage.setItem(key, JSON.stringify(saved));
      if (!improved) return '';
      return list.map((t) => `${t.name} ${fa(saved[t.id])}`).join(' · ');
    } catch {
      return '';
    }
  }

  // ---------- one turn of a player ----------
  function act(id, what) {
    // leverage can be set while the countdown is still on: that is the moment hands are already on the keys
    if (phase !== 'live' && !(phase === 'count' && what === 'leverage')) return;
    const t = traderOf(id);
    if (!t || t.liquidated) return;
    if (what === 'leverage') {
      const i = DUEL.leverages.indexOf(t.leverage);
      t.leverage = DUEL.leverages[(i + 1) % DUEL.leverages.length];
      sfx.play('clank');
      say(`${t.name}: لوریج ×${fa(t.leverage)}`);
      syncCards();
    } else if (what === 'buy' || what === 'sell') {
      if (t.position) { say(`${t.name} همین حالا موقعیت دارد`); return; }
      if (!openPosition(t, what === 'buy' ? 1 : -1, price())) return;
      sfx.play('spark');
      say(`${t.name}: ${what === 'buy' ? 'خرید' : 'فروش'} با لوریج ×${fa(t.leverage)}`);
    } else if (what === 'close') {
      if (!t.position) { say(`${t.name} موقعیتی ندارد`); return; }
      const done = closePosition(t, price());
      if (!done) return;
      sfx.play(done.pnl >= 0 ? 'chime' : 'hit');
      say(`${t.name}: ${done.pnl >= 0 ? '+' : '−'}${fa(Math.abs(done.pnl))} دلار`);
    }
  }

  function bindDecks() {
    decksEl.querySelectorAll('[data-act]').forEach((btn) => {
      btn.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        act(btn.dataset.who, btn.dataset.act);
      });
    });
  }

  function say(text, ms = 1300) {
    toastEl.textContent = text;
    toastEl.classList.add('is-on');
    toastUntil = performance.now() + ms;
  }

  function onKey(event) {
    // the countdown still takes the leverage key (the hands are already on the keys); nothing else
    if (event.repeat || (phase !== 'live' && phase !== 'count')) return;
    for (const s of seats) {
      const what = Object.keys(s.keys).find((k) => s.keys[k] === event.code);
      if (!what) continue;
      event.preventDefault();
      act(s.id, what);
      return;
    }
  }

  // ---------- the screen, once per frame ----------
  function syncCards() {
    const p = price();
    const values = traders.map((t) => equityOf(t, p));
    // who is in front: the crown is the whole scoreboard, so it is worked out here and nowhere else
    let leadIndex = -1;
    if (traders.length === 2 && Math.abs(values[0] - values[1]) >= 0.5) {
      leadIndex = values[0] > values[1] ? 0 : 1;
    }
    traders.forEach((t, i) => {
      const eq = values[i];
      const card = cardsEl.querySelector(`[data-card="${t.id}"]`);
      if (card) {
        card.classList.toggle('is-leading', i === leadIndex && !t.liquidated);
        card.classList.toggle('is-out', t.liquidated);
        card.classList.toggle('is-up', eq > DUEL.startEquity);
        card.classList.toggle('is-down', eq < DUEL.startEquity);
      }
      const money = cardsEl.querySelector(`[data-equity="${t.id}"]`);
      if (money) money.textContent = fa(eq);
      const change = cardsEl.querySelector(`[data-pct="${t.id}"]`);
      if (change) {
        change.textContent = pct(eq);
        change.classList.toggle('is-up', eq > DUEL.startEquity);
        change.classList.toggle('is-down', eq < DUEL.startEquity);
      }
      const lev = cardsEl.querySelector(`[data-lev="${t.id}"]`);
      if (lev) lev.textContent = `×${fa(t.leverage)}`;
      const levBtn = decksEl.querySelector(`[data-levbtn="${t.id}"]`);
      if (levBtn) levBtn.textContent = `×${fa(t.leverage)}`;
      const pos = cardsEl.querySelector(`[data-pos="${t.id}"]`);
      if (pos) {
        pos.textContent = t.liquidated
          ? `کال · ${fa(Math.max(0, Math.ceil(t.lock)))}ث`
          : t.position ? (t.position.side === 1 ? 'لانگ' : 'شورت') : 'بی‌موقعیت';
        pos.classList.toggle('is-long', !!t.position && t.position.side === 1);
        pos.classList.toggle('is-short', !!t.position && t.position.side === -1);
        pos.classList.toggle('is-wiped', t.liquidated);
      }
      // the close button counts the trade down, in its label and in the ring around it
      const left = t.position ? Math.max(0, Math.min(1, 1 - t.position.age / DUEL.tradeSeconds)) : 0;
      const ring = decksEl.querySelector(`[data-ring="${t.id}"]`);
      if (ring) {
        ring.style.setProperty('--left', left.toFixed(3));
        ring.classList.toggle('is-on', !!t.position);
      }
      const label = decksEl.querySelector(`[data-label="${t.id}"]`);
      if (label) {
        label.textContent = t.position ? `بستن ${fa(Math.max(0, Math.ceil(DUEL.tradeSeconds - t.position.age)))}` : 'بستن';
      }
      decksEl.querySelectorAll(`[data-who="${t.id}"]`).forEach((btn) => {
        btn.classList.toggle('is-live', !!t.position && btn.dataset.act === 'close');
        const lock = btn.dataset.act === 'buy' || btn.dataset.act === 'sell' || btn.dataset.act === 'close';
        btn.disabled = t.liquidated || (lock && (t.position ? btn.dataset.act !== 'close' : btn.dataset.act === 'close'));
      });
    });
  }

  // ---------- one turn of a player ----------
  function act(id, what) {
    // leverage can be set while the countdown is still on: that is the moment hands are already on the keys
    if (phase !== 'live' && !(phase === 'count' && what === 'leverage')) return;
    const t = traderOf(id);
    if (!t || t.liquidated) return;
    if (what === 'leverage') {
      const i = DUEL.leverages.indexOf(t.leverage);
      t.leverage = DUEL.leverages[(i + 1) % DUEL.leverages.length];
      sfx.play('clank');
      say(`${t.name}: لوریج ×${fa(t.leverage)}`);
      syncCards();
    } else if (what === 'buy' || what === 'sell') {
      if (t.position) { say(`${t.name} همین حالا موقعیت دارد`); return; }
      if (!openPosition(t, what === 'buy' ? 1 : -1, price())) return;
      sfx.play('spark');
      say(`${t.name}: ${what === 'buy' ? 'خرید' : 'فروش'} با لوریج ×${fa(t.leverage)}`);
    } else if (what === 'close') {
      if (!t.position) { say(`${t.name} موقعیتی ندارد`); return; }
      const done = closePosition(t, price());
      if (!done) return;
      sfx.play(done.pnl >= 0 ? 'chime' : 'hit');
      say(`${t.name}: ${done.pnl >= 0 ? '+' : '−'}${fa(Math.abs(done.pnl))} دلار`);
    }
  }

  function bindDecks() {
    decksEl.querySelectorAll('[data-act]').forEach((btn) => {
      btn.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        act(btn.dataset.who, btn.dataset.act);
      });
    });
  }

  function say(text, ms = 1300) {
    toastEl.textContent = text;
    toastEl.classList.add('is-on');
    toastUntil = performance.now() + ms;
  }

  function onKey(event) {
    // the countdown still takes the leverage key (the hands are already on the keys); nothing else
    if (event.repeat || (phase !== 'live' && phase !== 'count')) return;
    for (const s of seats) {
      const what = Object.keys(s.keys).find((k) => s.keys[k] === event.code);
      if (!what) continue;
      event.preventDefault();
      act(s.id, what);
      return;
    }
  }

  // ---------- the screen, once per frame ----------
  function area() {
    const w = innerWidth;
    const h = innerHeight;
    const top = Math.max(84, h * 0.155);
    const bottom = Math.max(top + 150, h - Math.max(178, h * 0.27));
    return { left: 18, right: Math.max(84, w - 62), top, bottom };
  }

  // a rounded rectangle, because ctx.roundRect is not everywhere yet
  function rounded(x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function draw(t) {
    const w = innerWidth;
    const h = innerHeight;

    // night: a cold base, one warm glow behind the chart, a few stars that breathe
    ctx.fillStyle = '#080a18';
    ctx.fillRect(0, 0, w, h);
    const glow = ctx.createRadialGradient(w / 2, h * 0.42, 0, w / 2, h * 0.42, Math.max(w, h) * 0.72);
    glow.addColorStop(0, 'rgba(76, 57, 148, 0.42)');
    glow.addColorStop(0.5, 'rgba(38, 30, 86, 0.2)');
    glow.addColorStop(1, 'rgba(8, 10, 24, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    STARS.forEach((star) => {
      ctx.globalAlpha = 0.16 + 0.2 * (0.5 + 0.5 * Math.sin(t / 1100 + star.tw));
      ctx.fillStyle = '#dfe4ff';
      ctx.beginPath();
      ctx.arc(star.x * w, star.y * h, star.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    const a = area();
    const width = a.right - a.left;
    const height = a.bottom - a.top;

    // the frame: a gold hairline, four corner ticks, and a name for the market
    ctx.strokeStyle = 'rgba(255, 217, 137, 0.14)';
    ctx.lineWidth = 1;
    rounded(a.left, a.top, width, height, 18);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 217, 137, 0.4)';
    ctx.lineWidth = 1.5;
    const tick = 14;
    [[a.left, a.top, 1, 1], [a.right, a.top, -1, 1], [a.left, a.bottom, 1, -1], [a.right, a.bottom, -1, -1]].forEach(([x, y, dx, dy]) => {
      ctx.beginPath();
      ctx.moveTo(x + dx * tick, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y + dy * tick);
      ctx.stroke();
    });
    ctx.fillStyle = 'rgba(255, 217, 137, 0.55)';
    ctx.font = '600 10px Vazirmatn, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('شب / دلار', a.left + 6, a.top - 7);

    // the grid: four price levels and three time marks, dashed so it never competes with the candles
    ctx.strokeStyle = 'rgba(160, 170, 220, 0.09)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 6]);
    for (let i = 1; i < 4; i += 1) {
      const y = a.top + (height * i) / 4;
      ctx.beginPath(); ctx.moveTo(a.left, y); ctx.lineTo(a.right, y); ctx.stroke();
    }
    for (let i = 1; i < 3; i += 1) {
      const x = a.left + (width * i) / 3;
      ctx.beginPath(); ctx.moveTo(x, a.top); ctx.lineTo(x, a.bottom); ctx.stroke();
    }
    ctx.setLineDash([]);

    // before the bell the frame holds a finished chart, dimmed: the market is already there
    const warmUp = phase === 'title' || phase === 'count';
    const candles = warmUp ? preview.candles : market.candles;
    const visible = candles.slice(-Math.max(14, Math.floor(width / 13)));
    let high = -Infinity;
    let low = Infinity;
    for (const c of visible) { high = Math.max(high, c.h); low = Math.min(low, c.l); }
    if (!warmUp) {
      traders.forEach((tr) => {
        if (!tr.position) return;
        high = Math.max(high, tr.position.entry);
        low = Math.min(low, tr.position.entry, liquidationPrice(tr.position));
      });
    }
    const pad = (high - low) * 0.12 || 1;
    high += pad;
    low -= pad;
    const yOf = (value) => a.bottom - ((value - low) / (high - low)) * (a.bottom - a.top);

    const step = width / Math.max(1, visible.length);
    const bodyW = Math.max(3, step * 0.56);
    ctx.globalAlpha = warmUp ? 0.34 : 1;
    visible.forEach((c, i) => {
      const x = a.left + i * step + step / 2;
      const up = c.c >= c.o;
      const colour = up ? '#57d6a5' : '#f2678b';
      ctx.strokeStyle = colour;
      ctx.fillStyle = colour;
      // the last few candles glow: they are the ones a hand can still act on
      if (!warmUp && i >= visible.length - 6) {
        ctx.shadowColor = colour;
        ctx.shadowBlur = 8;
      }
      ctx.globalAlpha = (warmUp ? 0.34 : 1) * 0.9;
      ctx.lineWidth = Math.max(1, step * 0.12);
      ctx.beginPath();
      ctx.moveTo(x, yOf(c.h));
      ctx.lineTo(x, yOf(c.l));
      ctx.stroke();
      const top = yOf(Math.max(c.o, c.c));
      const bottom = yOf(Math.min(c.o, c.c));
      ctx.fillRect(x - bodyW / 2, top, bodyW, Math.max(1.5, bottom - top));
      ctx.shadowBlur = 0;
    });
    ctx.globalAlpha = 1;

    if (!warmUp) {
      // the price now: a dashed line, a lit dot, and the number in a pill on the axis
      const now = yOf(price());
      ctx.strokeStyle = 'rgba(255, 227, 166, 0.5)';
      ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.moveTo(a.left, now); ctx.lineTo(a.right, now); ctx.stroke();
      ctx.setLineDash([]);
      ctx.save();
      ctx.shadowColor = 'rgba(255, 227, 166, 0.9)';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#ffe9b8';
      ctx.beginPath(); ctx.arc(a.right, now, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      const label = formatNumber(Number(price().toFixed(1)));
      ctx.font = '700 11px Vazirmatn, sans-serif';
      const textW = ctx.measureText(label).width;
      const pillW = textW + 14;
      const pillX = Math.min(innerWidth - pillW - 4, a.right + 5);
      ctx.fillStyle = 'rgba(255, 227, 166, 0.16)';
      rounded(pillX, now - 10, pillW, 20, 7);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 227, 166, 0.42)';
      ctx.lineWidth = 1;
      rounded(pillX, now - 10, pillW, 20, 7);
      ctx.stroke();
      ctx.fillStyle = '#ffe9b8';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, pillX + pillW / 2, now + 0.5);

      // each open trade: its entry in the player's colour, where it dies in red
      traders.forEach((tr, i) => {
        if (!tr.position) return;
        const colour = seats[i].colour;
        const entryY = yOf(tr.position.entry);
        ctx.strokeStyle = colour;
        ctx.globalAlpha = 0.85;
        ctx.setLineDash([2, 6]);
        ctx.beginPath(); ctx.moveTo(a.left + 2, entryY); ctx.lineTo(a.right - 2, entryY); ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
        const tag = `${tr.name} · ${tr.position.side === 1 ? 'لانگ' : 'شورت'} ×${fa(tr.position.leverage)}`;
        ctx.font = '700 10px Vazirmatn, sans-serif';
        const tagW = ctx.measureText(tag).width + 12;
        ctx.fillStyle = colour;
        rounded(a.right - tagW - 4, entryY - 18, tagW, 16, 6);
        ctx.fill();
        ctx.fillStyle = '#120f22';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tag, a.right - tagW / 2 - 4, entryY - 10);
        const liq = liquidationPrice(tr.position);
        if (liq > 0 && liq > low && liq < high) {
          const liqY = yOf(liq);
          ctx.strokeStyle = 'rgba(242, 103, 139, 0.6)';
          ctx.setLineDash([1, 5]);
          ctx.beginPath(); ctx.moveTo(a.left + 2, liqY); ctx.lineTo(a.right - 2, liqY); ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = 'rgba(242, 103, 139, 0.92)';
          ctx.textAlign = 'left';
          ctx.font = '600 9px Vazirmatn, sans-serif';
          ctx.fillText('لیکویید', a.left + 6, liqY - 6);
        }
      });
    }

    if (phase === 'count') {
      // the sweep says the market is about to move, and the number says how soon
      const k = 1 - Math.max(0, Math.min(1, countdown / DUEL.countdown));
      const sweepX = a.left + width * k;
      const sweep = ctx.createLinearGradient(sweepX - 46, 0, sweepX, 0);
      sweep.addColorStop(0, 'rgba(255, 217, 137, 0)');
      sweep.addColorStop(1, 'rgba(255, 217, 137, 0.22)');
      ctx.fillStyle = sweep;
      ctx.fillRect(a.left, a.top, sweepX - a.left, height);

      ctx.fillStyle = 'rgba(6, 8, 20, 0.42)';
      ctx.fillRect(0, 0, w, h);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.save();
      ctx.shadowColor = 'rgba(255, 217, 137, 0.5)';
      ctx.shadowBlur = 40;
      ctx.fillStyle = '#ffe9b8';
      ctx.font = `700 ${Math.min(150, w * 0.28)}px Lalezar, Vazirmatn, sans-serif`;
      ctx.fillText(formatNumber(Math.max(1, Math.ceil(countdown))), w / 2, h * 0.42);
      ctx.restore();
      ctx.fillStyle = '#cfc6e2';
      ctx.font = '600 13px Vazirmatn, sans-serif';
      ctx.fillText('آماده…', w / 2, h * 0.42 + Math.min(96, w * 0.16));
    }
  }

  // ---------- the clock ----------
  function loop(nowMs) {
    if (stopped) return;
    const dt = lastFrame ? Math.min(0.05, (nowMs - lastFrame) / 1000) : 0;
    lastFrame = nowMs;
    if (phase === 'count') {
      countdown -= dt;
      if (countdown <= 0) {
        phase = 'live';
        say('برو!', 900);
        sfx.play('jump2');
      }
    } else if (phase === 'live') {
      market.step(dt);
      seconds -= dt;
      clockValue.textContent = fa(Math.max(0, Math.ceil(seconds)));
      clockEl.classList.toggle('is-low', seconds <= 10);
      clockEl.style.setProperty('--p', (Math.max(0, seconds) / DUEL.seconds).toFixed(3));
      // a trade has a life of its own: it is closed at market when that runs out, so holding one lucky
      // position for the whole shift is not the way to win the duel
      traders.forEach((t) => {
        if (!t.position) return;
        t.position.age += dt;
        if (!tradeExpired(t.position)) return;
        const done = closePosition(t, price());
        if (!done) return;
        sfx.play(done.pnl >= 0 ? 'chime' : 'hit');
        say(`${t.name} معامله را بست: ${done.pnl >= 0 ? '+' : '−'}${fa(Math.abs(done.pnl))} دلار`, 1500);
      });
      traders.forEach((t) => {
        tickLock(t, dt);
        if (!checkLiquidation(t, price())) return;
        reenter(t);
        sfx.play('roar');
        say(`${t.name} مارجین کال شد 💀 · ${fa(DUEL.reentry)} دلار واریز شد`, 2100);
      });
      if (nowMs - uiAt > 80) { uiAt = nowMs; syncCards(); }
      if (seconds <= 0) { seconds = 0; clockValue.textContent = '۰'; end(); }
    }
    if (toastUntil && nowMs > toastUntil) {
      toastEl.classList.remove('is-on');
      toastUntil = 0;
    }
    draw(nowMs);
    frame = requestAnimationFrame(loop);
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(innerWidth * dpr));
    canvas.height = Math.max(1, Math.floor(innerHeight * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function reveal(quick = false) {
    phase = 'done';
    root.classList.add('is-leaving');
    window.setTimeout(() => {
      stopped = true;
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', onKey);
      root.remove();
    }, quick ? 480 : 900);
  }

  buildCards();
  buildDecks();
  bindDecks();
  showTitle();
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('keydown', onKey);
  frame = requestAnimationFrame(loop);

  return {
    reveal,
    state: () => ({
      phase,
      seconds: Math.max(0, Math.ceil(seconds)),
      price: price(),
      winner,
      traders: traders.map((t) => ({
        id: t.id,
        equity: Math.round(equityOf(t, price())),
        leverage: t.leverage,
        position: t.position ? t.position.side : null,
        liquidated: t.liquidated,
        wipes: t.wipes,
      })),
    }),
    choose: (id) => { onPersonSelect(id); },
  };
}
