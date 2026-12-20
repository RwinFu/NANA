// «چارتِ شب»: the birthday page's opening game.
//
// Two friends, one seeded candlestick chart, and a short opening scene. They take turns reading the same
// market, then a fake Teams message interrupts the chart and sends them together toward the castle. The chart
// is not a contest: no score winner is declared, and the chart does not return after the story interruption.
//
// The arithmetic is kept pure and exported so the chart and its trade clocks can be tested under node. The
// market is synthetic rather than live: the page works offline and both players see the same signal.
// `createChartDuel` is the screen, and only runs in a browser.
import { edition } from './memories.js';
import { formatNumber } from './state.js';
import { signalScene } from './signal-scene.js';
import { sfx } from './sfx.js';
import { STORY_BRIDGE, drawStoryRoute } from './story-bridge.js';

export const DUEL = Object.freeze({
  seconds: 60, // the message interrupts this clock at 22 seconds; it is never scored to the end
  countdown: 3, // «۳ ۲ ۱» before the short chart introduction begins
  turnSeconds: 10, // the chart changes active player every ten seconds before the story takes over
  startEquity: 1000, // dollars, each
  leverages: [1, 2, 5, 10, 20], // a step up in leverage is a step down in the distance to liquidation
  candleSeconds: 2, // one candle per two seconds: 30 candles in a round
  tradeSeconds: 10, // hard cap; any position still open is settled at its owner's turn boundary
  // A wipeout should not remove either friend from the short shared-market introduction.
  reentry: 200,
  reentryAfter: 2.5,

  seed: 0x2f6e2b1, // the deterministic market seed, also used to keep tests reproducible
});

export const MINI_GAME_SKIP_CODE = 'mfa';
const MINI_GAME_SKIP_WINDOW_MS = 2500;
const MINI_GAME_SKIP_KEY_CODES = Object.freeze({ KeyM: 'm', KeyF: 'f', KeyA: 'a' });

export function advanceMiniGameSkipSequence(buffer, key) {
  const normalized = String(key ?? '').toLowerCase();
  if (!/^[a-z]$/.test(normalized)) return '';
  const candidate = `${buffer}${normalized}`.slice(-MINI_GAME_SKIP_CODE.length);
  if (MINI_GAME_SKIP_CODE.startsWith(candidate)) return candidate;
  return normalized === MINI_GAME_SKIP_CODE[0] ? normalized : '';
}

export const PHISHING_EVENT = Object.freeze({
  atSeconds: 22, // the story interrupts just into Fatemeh's second ten-second turn
  chartAnomalyAtSeconds: Object.freeze([17.7, 20.2]), // two tiny cues before the message arrives
  chartAnomalyDurationSeconds: 0.38,
  offerNudgeSeconds: 7, // the in-game lure stays up until they choose it; only the secret MFA code skips the mini-game
  chartGlitchSeconds: 0.26, // a brief chart-only tear comes before the full-screen colour shift
  glitchIntroSeconds: 0.86,
  terminalSceneSeconds: 10, // code-only visual reel; story text stays hidden until it ends
  messageRevealSeconds: Object.freeze([0, 0.8, 2.55, 4.8]), // irregular pauses start after the code reel
  typingWindows: Object.freeze([
    Object.freeze([0.5, 0.72]),
    Object.freeze([2.12, 2.38]),
  ]),
  terminalRevealSeconds: Object.freeze([0, 0.4, 1.2, 2.4, 3.5, 4.6, 5.7, 6.8, 8, 9.2]),
  puzzlePromptSeconds: 15.5, // after the final message, the code-pattern puzzle joins the chat
});

const PHISHING_MESSAGES = Object.freeze([
  'بچه‌ها، این واریزی از طرف من نبود! 😳',
  'چارت چرا این‌طوری شد؟ وایسا... منم داشتم روی دکمه می‌زدم 😵‍💫',
  'هیچ رمز یا اطلاعاتی وارد نکنید؛ فاطمه گزارشش کن، مهشید اتصال ساختگی رو قطع کن.',
  'خب، منم زنده‌ام 😅 کسی مقصر نیست؛ با هم از این نویز رد می‌شیم.',
]);

export function phishingIncidentStage(elapsedSeconds) {
  const value = Number(elapsedSeconds);
  const elapsed = Number.isFinite(value) ? Math.max(0, value) : 0;
  if (elapsed < PHISHING_EVENT.chartGlitchSeconds) return 'chart-glitch';
  if (elapsed < PHISHING_EVENT.chartGlitchSeconds + PHISHING_EVENT.glitchIntroSeconds) return 'fullscreen-glitch';
  return 'static';
}

export function phishingVisibleMessageCount(messageElapsedSeconds) {
  const value = Number(messageElapsedSeconds);
  if (!Number.isFinite(value)) return 0;
  return PHISHING_EVENT.messageRevealSeconds.reduce(
    (count, revealAt) => count + (value >= revealAt ? 1 : 0),
    0,
  );
}

export function phishingTypingVisible(messageElapsedSeconds, visibleCount = phishingVisibleMessageCount(messageElapsedSeconds)) {
  const value = Number(messageElapsedSeconds);
  return Number.isFinite(value)
    && visibleCount < PHISHING_MESSAGES.length
    && PHISHING_EVENT.typingWindows.some(([start, end]) => value >= start && value < end);
}

export function phishingTerminalVisibleCount(elapsedSeconds) {
  const value = Number(elapsedSeconds);
  if (!Number.isFinite(value)) return 0;
  return PHISHING_EVENT.terminalRevealSeconds.reduce(
    (count, revealAt) => count + (value >= revealAt ? 1 : 0),
    0,
  );
}

// The two players. Each keeps her own half of the screen and key set; only the active player's deck can act.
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

export function duelTurnState(elapsedSeconds) {
  const elapsed = Math.max(0, Math.min(DUEL.seconds, Number(elapsedSeconds) || 0));
  const totalTurns = Math.max(1, Math.ceil(DUEL.seconds / DUEL.turnSeconds));
  const index = Math.min(totalTurns - 1, Math.floor(elapsed / DUEL.turnSeconds));
  const start = index * DUEL.turnSeconds;
  const duration = Math.min(DUEL.turnSeconds, Math.max(0, DUEL.seconds - start));
  const withinTurn = Math.max(0, Math.min(duration, elapsed - start));
  const playerIndex = index % DUEL_PLAYERS.length;
  const seat = DUEL_PLAYERS[playerIndex];
  return {
    index,
    playerId: seat.id,
    playerName: seat.name,
    playerIndex,
    turnNumber: Math.floor(index / DUEL_PLAYERS.length) + 1,
    turnsPerPlayer: Math.ceil(totalTurns / DUEL_PLAYERS.length),
    secondsRemaining: Math.max(0, Math.ceil(duration - withinTurn)),
    progress: duration ? withinTurn / duration : 1,
  };
}

// ---------- the market -------------------------------------------------------
// A seeded LCG, so the same seed draws the same candles on every machine and in every test.
export function createRng(seed) {
  let s = (Number(seed) || 1) >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const MARKET_TICK_SECONDS = 1 / 30;

/**
 * The price walk uses a true 30 Hz accumulator, so frame rate cannot speed up the market or change its seed.
 * A gently correlated signal, lower volatility, and a soft pull toward the opening price keep the short demo
 * readable without the sharp, erratic jumps of a live crypto feed.
 */
export function createMarket({ seed = DUEL.seed, start = 100, candleSeconds = DUEL.candleSeconds, seconds = DUEL.seconds } = {}) {
  const rng = createRng(seed);
  // Volume is display-only and has its own stream, so adding chart texture can never change the market walk.
  const volumeRng = createRng((Number(seed) || 1) ^ 0xa5a55a5a);
  let price = start;
  let elapsed = 0;
  let sinceCandle = 0;
  let tickRemainder = 0;
  let momentum = 0;
  const candles = [{ o: start, h: start, l: start, c: start, v: 0 }];
  const advanceTick = () => {
    const h = MARKET_TICK_SECONDS;
    elapsed += h;
    sinceCandle += h;
    const k = Math.min(1, elapsed / seconds);
    const impulse = rng() + rng() + rng() - 1.5;
    momentum = momentum * 0.88 + impulse * 0.12;
    const sigma = 0.00042 + 0.00065 * k * k;
    const meanReversion = Math.log(start / price) * h * 0.012;
    price *= Math.exp(sigma * momentum * 1.25 + meanReversion);
    const candle = candles[candles.length - 1];
    candle.c = price;
    candle.h = Math.max(candle.h, price);
    candle.l = Math.min(candle.l, price);
    candle.v += (0.25 + volumeRng() ** 2 * 3.3 + Math.abs(impulse) * 1.8) * h;
    if (sinceCandle >= candleSeconds - 1e-9) {
      sinceCandle = Math.max(0, sinceCandle - candleSeconds);
      candles.push({ o: price, h: price, l: price, c: price, v: 0 });
      if (candles.length > 90) candles.shift();
    }
  };
  const step = (dt) => {
    tickRemainder += Math.max(0, Math.min(0.25, Number(dt) || 0));
    while (tickRemainder >= MARKET_TICK_SECONDS - 1e-12) {
      tickRemainder -= MARKET_TICK_SECONDS;
      if (tickRemainder < 1e-12) tickRemainder = 0;
      advanceTick();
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

/** All the money goes in, at `leverage`, in one direction. One open position per player. */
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

/** Lock in the final marked equity at a player's turn boundary; no live exposure remains afterwards. */
export function settleTurnPosition(trader, price) {
  return closePosition(trader, price);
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

/** Final failsafe for a stale position; normal play closes it at the owner's turn boundary. */
export function tradeExpired(position) {
  return !!position && position.age >= DUEL.tradeSeconds;
}

/** A wick that reaches liquidation closes the position. Returns true when it happened. */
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

// ---------- chart geometry --------------------------------------------------
// The round lasts sixty seconds, but a useful exchange chart needs context before the bell. This synthetic
// lead-in is display-only; the live walk starts at its close and all trading math remains percentage-based.
export const CHART = Object.freeze({
  historySeconds: 150,
  historyStart: 67_250,
  minSlots: 18,
  maxSlots: 72,
  slotPixels: 20,
  minRangeFraction: 0.01,
  rangePadding: 0.1,
  maPeriod: 7,
});

const PRICE_FORMAT = new Intl.NumberFormat('fa-IR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const priceText = (value) => PRICE_FORMAT.format(Number.isFinite(value) ? value : 0);

/** A fixed-width exchange grid: early bars occupy the right-hand slots instead of stretching to fill the plot. */
export function chartSlotCount(plotWidth) {
  return Math.max(CHART.minSlots, Math.min(CHART.maxSlots, Math.floor(Math.max(1, plotWidth) / CHART.slotPixels)));
}

/** Position the newest candle at the right edge, preserving the same slot width with one bar or sixty. */
export function layoutChartCandles(candles, left, right, slots) {
  const count = Math.max(1, Math.floor(slots));
  const source = Array.isArray(candles) ? candles : [];
  const start = Math.max(0, source.length - count);
  const visible = source.slice(start);
  const width = Math.max(1, right - left);
  const step = width / count;
  return visible.map((candle, i) => ({
    candle,
    index: start + i,
    x: right - (visible.length - i - 0.5) * step,
    step,
  }));
}

/** Price bounds include every visible wick and the live price, with a minimum scale so early noise stays readable. */
export function chartPriceDomain(candles, currentPrice) {
  const price = Number.isFinite(Number(currentPrice)) && Number(currentPrice) > 0
    ? Number(currentPrice)
    : CHART.historyStart;
  let high = price;
  let low = price;
  for (const candle of candles || []) {
    if (Number.isFinite(candle?.h)) high = Math.max(high, candle.h);
    if (Number.isFinite(candle?.l)) low = Math.min(low, candle.l);
  }
  const midpoint = (high + low) / 2;
  const span = Math.max(high - low, price * CHART.minRangeFraction);
  const pad = span * CHART.rangePadding;
  return { min: midpoint - span / 2 - pad, max: midpoint + span / 2 + pad };
}

/** Build a seeded 150-second prelude and start the live market exactly at its closing price. */
export function createChartMarket({ seed = DUEL.seed, start = CHART.historyStart } = {}) {
  const historyMarket = createMarket({
    seed: (Number(seed) || 1) ^ 0x6d2b79f5,
    start,
    seconds: DUEL.seconds * 10,
  });
  for (let i = 0; i < CHART.historySeconds * 30; i += 1) historyMarket.step(1 / 30);
  const historyCount = Math.ceil(CHART.historySeconds / DUEL.candleSeconds);
  const history = historyMarket.candles.slice(-historyCount).map((candle) => ({ ...candle }));
  const market = createMarket({ seed, start: historyMarket.price });
  return { market, history };
}

function roundedPath(ctx, x, y, w, h, radius) {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Draw the same chart geometry used by the game; exported so its grid can be regression-tested. */
export function drawCryptoChart(ctx, { frame, candles, currentPrice, positions = [], dim = false, anomaly = false } = {}) {
  if (!ctx || !frame) return null;
  const left = frame.left;
  const right = frame.right;
  const top = frame.top;
  const bottom = frame.bottom;
  const frameWidth = Math.max(1, right - left);
  const frameHeight = Math.max(1, bottom - top);
  const axisWidth = Math.max(54, Math.min(82, frameWidth * 0.2));
  const plotLeft = left + 11;
  const plotRight = Math.max(plotLeft + 45, right - axisWidth - 8);
  const plotTop = top + 29;
  const timeY = bottom - 9;
  const volumeBottom = bottom - 23;
  const volumeHeight = Math.max(18, Math.min(40, (volumeBottom - plotTop) * 0.18));
  const volumeTop = volumeBottom - volumeHeight;
  const priceBottom = Math.max(plotTop + 42, volumeTop - 7);
  const plotWidth = Math.max(1, plotRight - plotLeft);
  const slotCount = chartSlotCount(plotWidth);
  const data = Array.isArray(candles) ? candles : [];
  const slots = layoutChartCandles(data, plotLeft, plotRight, slotCount);
  const visible = slots.map((item) => item.candle);
  const domain = chartPriceDomain(visible, currentPrice);
  const span = Math.max(0.000001, domain.max - domain.min);
  const priceHeight = Math.max(1, priceBottom - plotTop);
  const yOf = (value) => priceBottom - ((value - domain.min) / span) * priceHeight;
  const latest = data.at(-1) || { o: currentPrice, h: currentPrice, l: currentPrice, c: currentPrice, v: 0 };
  const price = Number.isFinite(Number(currentPrice)) ? Number(currentPrice) : latest.c;
  const positive = latest.c >= latest.o;
  const priceColour = positive ? '#39c98a' : '#f0617a';
  const alpha = dim ? 0.55 : 1;
  const volumeMax = Math.max(0.0001, ...visible.map((candle) => Number(candle.v) || 0));
  const step = plotWidth / slotCount;
  const bodyWidth = Math.max(3, Math.min(14, step * 0.62));

  ctx.save();
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1;
  ctx.setLineDash([]);
  ctx.shadowBlur = 0;
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';

  const panelGradient = ctx.createLinearGradient(0, top, 0, bottom);
  panelGradient.addColorStop(0, '#0a1020');
  panelGradient.addColorStop(1, '#080d18');
  roundedPath(ctx, left, top, frameWidth, frameHeight, 10);
  ctx.fillStyle = panelGradient;
  ctx.fill();
  ctx.strokeStyle = 'rgba(155, 177, 211, 0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // The exchange header: simulated pair, interval, latest OHLC, and the moving-average key.
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = '700 10px "Vazirmatn Variable", Vazirmatn, sans-serif';
  ctx.fillStyle = '#e2eaf6';
  ctx.fillText('BTC/USDT', plotLeft + 1, top + 15);
  const pairWidth = ctx.measureText('BTC/USDT').width;
  roundedPath(ctx, plotLeft + pairWidth + 8, top + 7, 53, 16, 6);
  ctx.fillStyle = 'rgba(94, 119, 157, 0.18)';
  ctx.fill();
  ctx.fillStyle = '#91a3bd';
  ctx.font = '600 8px "Vazirmatn Variable", Vazirmatn, sans-serif';
  ctx.fillText('SIM · 2s', plotLeft + pairWidth + 15, top + 15);
  const ohlc = `O ${priceText(latest.o)}  H ${priceText(latest.h)}  L ${priceText(latest.l)}  C ${priceText(latest.c)}`;
  const compactOhlc = `O ${priceText(latest.o)}  C ${priceText(latest.c)}`;
  const ohlcMaxWidth = plotRight - (plotLeft + pairWidth + 69) - 8;
  ctx.textAlign = 'right';
  ctx.font = '500 8px "Vazirmatn Variable", Vazirmatn, sans-serif';
  ctx.fillStyle = '#8d9db6';
  const ohlcText = ctx.measureText(ohlc).width <= ohlcMaxWidth ? ohlc
    : ctx.measureText(compactOhlc).width <= ohlcMaxWidth ? compactOhlc
      : `C ${priceText(latest.c)}`;
  if (ohlcMaxWidth > 24) ctx.fillText(ohlcText, plotRight - 2, top + 15);
  ctx.strokeStyle = '#ffd989';
  ctx.globalAlpha = dim ? 0.42 : 0.82;
  ctx.beginPath(); ctx.moveTo(plotRight - 42, top + 21); ctx.lineTo(plotRight - 32, top + 21); ctx.stroke();
  ctx.fillStyle = '#cdbd91';
  ctx.font = '600 8px "Vazirmatn Variable", Vazirmatn, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('MA 7', plotRight - 7, top + 21);
  ctx.globalAlpha = alpha;

  // The plot is a real, quiet exchange grid; stars and the decorative night glow stay outside it.
  ctx.save();
  ctx.beginPath();
  ctx.rect(plotLeft, plotTop, plotWidth, Math.max(1, volumeBottom - plotTop));
  ctx.clip();
  ctx.strokeStyle = 'rgba(137, 157, 186, 0.13)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i += 1) {
    const y = plotTop + (priceHeight * i) / 4;
    ctx.beginPath(); ctx.moveTo(plotLeft, y); ctx.lineTo(plotRight, y); ctx.stroke();
  }
  for (let i = 1; i < 4; i += 1) {
    const x = plotLeft + (plotWidth * i) / 4;
    ctx.strokeStyle = 'rgba(137, 157, 186, 0.09)';
    ctx.beginPath(); ctx.moveTo(x, plotTop); ctx.lineTo(x, volumeBottom); ctx.stroke();
  }

  // Volume bars are derived from the seeded demo tape, independent of its price path.
  ctx.globalAlpha = dim ? 0.2 : 0.32;
  slots.forEach(({ candle, x }) => {
    const volume = Math.max(0, Number(candle.v) || 0);
    const barHeight = Math.max(1, (volume / volumeMax) * (volumeHeight * 0.82));
    ctx.fillStyle = candle.c >= candle.o ? '#39c98a' : '#f0617a';
    ctx.fillRect(x - bodyWidth / 2, volumeBottom - barHeight, bodyWidth, barHeight);
  });
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = 'rgba(137, 157, 186, 0.2)';
  ctx.beginPath(); ctx.moveTo(plotLeft, volumeBottom); ctx.lineTo(plotRight, volumeBottom); ctx.stroke();

  // Candles always occupy a fixed slot: even one new bar has a wick, a body, and breathing room.
  slots.forEach(({ candle, x, index }) => {
    const up = candle.c >= candle.o;
    const colour = anomaly && candle === latest ? '#be86ff' : up ? '#39c98a' : '#f0617a';
    const highY = yOf(candle.h);
    const lowY = yOf(candle.l);
    const openY = yOf(candle.o);
    const closeY = yOf(candle.c);
    const bodyTop = Math.min(openY, closeY);
    const bodyHeight = Math.max(1.6, Math.abs(closeY - openY));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = colour;
    ctx.fillStyle = colour;
    ctx.lineWidth = 1.15;
    ctx.beginPath(); ctx.moveTo(x, highY); ctx.lineTo(x, lowY); ctx.stroke();
    if (!dim && index === data.length - 1) {
      ctx.shadowColor = colour;
      ctx.shadowBlur = 4;
    }
    ctx.fillRect(x - bodyWidth / 2, bodyTop, bodyWidth, bodyHeight);
    ctx.restore();
  });

  // MA(7): a single fine line, plotted from seven closes rather than a decorative straight stroke.
  ctx.save();
  ctx.globalAlpha = dim ? 0.45 : 0.9;
  ctx.strokeStyle = '#ffd989';
  ctx.lineWidth = 1.35;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  let hasMa = false;
  slots.forEach(({ index, x }) => {
    if (index < CHART.maPeriod - 1) return;
    let total = 0;
    for (let j = index - CHART.maPeriod + 1; j <= index; j += 1) total += data[j].c;
    const y = yOf(total / CHART.maPeriod);
    if (!hasMa) { ctx.moveTo(x, y); hasMa = true; }
    else ctx.lineTo(x, y);
  });
  if (hasMa) ctx.stroke();
  ctx.restore();

  // Position overlays use thin levels and sit on the same price scale as the candles.
  positions.forEach((position) => {
    if (!Number.isFinite(position?.entry)) return;
    const entryY = yOf(position.entry);
    if (entryY >= plotTop && entryY <= priceBottom && Math.abs(entryY - yOf(price)) > 2.5) {
      ctx.save();
      ctx.globalAlpha = dim ? 0.25 : 0.72;
      ctx.strokeStyle = position.colour || '#f393bd';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 4]);
      ctx.beginPath(); ctx.moveTo(plotLeft, entryY); ctx.lineTo(plotRight, entryY); ctx.stroke();
      ctx.restore();
    }
    if (Number.isFinite(position.liquidation)) {
      const liqY = yOf(position.liquidation);
      if (liqY >= plotTop && liqY <= priceBottom) {
        ctx.save();
        ctx.globalAlpha = dim ? 0.24 : 0.7;
        ctx.strokeStyle = '#f0617a';
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 4]);
        ctx.beginPath(); ctx.moveTo(plotLeft, liqY); ctx.lineTo(plotRight, liqY); ctx.stroke();
        ctx.restore();
      }
    }
  });

  // Current price: one-pixel dashed line and a colored value in its own right-side scale.
  const currentY = Math.max(plotTop + 2, Math.min(priceBottom - 2, yOf(price)));
  ctx.save();
  ctx.globalAlpha = dim ? 0.4 : 0.9;
  ctx.strokeStyle = priceColour;
  ctx.lineWidth = 1;
  ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.moveTo(plotLeft, currentY); ctx.lineTo(plotRight, currentY); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = priceColour;
  ctx.beginPath(); ctx.arc(plotRight, currentY, 2.7, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.restore(); // plot clip

  // Price scale and horizontal levels, kept separate from the candle canvas.
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = 'rgba(137, 157, 186, 0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(plotRight + 5, plotTop); ctx.lineTo(plotRight + 5, volumeBottom); ctx.stroke();
  ctx.font = '500 9px "Vazirmatn Variable", Vazirmatn, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#8291a9';
  for (let i = 0; i <= 4; i += 1) {
    const y = plotTop + (priceHeight * i) / 4;
    if (Math.abs(y - currentY) < 14) continue;
    const value = domain.max - ((domain.max - domain.min) * i) / 4;
    ctx.fillText(priceText(value), plotRight + 10, y);
  }
  const labelWidth = Math.max(45, right - plotRight - 10);
  const labelHeight = 18;
  const labelY = Math.max(plotTop + 1, Math.min(priceBottom - labelHeight + 1, currentY - labelHeight / 2));
  roundedPath(ctx, plotRight + 8, labelY, labelWidth, labelHeight, 4);
  ctx.fillStyle = priceColour;
  ctx.fill();
  ctx.fillStyle = '#07110e';
  ctx.font = '700 9px "Vazirmatn Variable", Vazirmatn, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(priceText(price), plotRight + 8 + labelWidth / 2, labelY + labelHeight / 2 + 0.5);

  // A tiny volume key makes the lower histogram unambiguous without adding a second fake price axis.
  ctx.fillStyle = '#8190a9';
  ctx.font = '600 8px "Vazirmatn Variable", Vazirmatn, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('VOL', plotLeft + 3, volumeBottom - volumeHeight + 7);
  ctx.restore();

  // Time axis: the latest candle is always at the right; the scale follows the number of visible slots.
  const windowSeconds = slotCount * DUEL.candleSeconds;
  const shortTime = (seconds) => seconds >= 60
    ? `${formatNumber(Math.round(seconds / 60))}د`
    : `${formatNumber(Math.round(seconds))}ث`;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#8190a9';
  ctx.font = '500 9px "Vazirmatn Variable", Vazirmatn, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(`−${shortTime(windowSeconds)}`, plotLeft, timeY);
  ctx.textAlign = 'center';
  ctx.fillText(`−${shortTime(windowSeconds / 2)}`, (plotLeft + plotRight) / 2, timeY);
  ctx.textAlign = 'right';
  ctx.fillText('اکنون', plotRight, timeY);
  ctx.restore();
  ctx.restore();
  return { plotLeft, plotRight, plotTop, priceBottom, volumeBottom, slotCount, slots, domain, currentY };
}

// ---------- the screen -------------------------------------------------------

const fa = (n) => formatNumber(Math.round(n));
const pct = (equity) => {
  const change = ((equity - DUEL.startEquity) / DUEL.startEquity) * 100;
  const sign = change > 0 ? '+' : change < 0 ? '−' : '';
  return `${sign}${formatNumber(Math.abs(Math.round(change)))}٪`;
};

export function createChartDuel({ portraits = {}, onDone = () => {}, onDeparture = () => {}, seed = DUEL.seed } = {}) {
  const rezaAvatarMarkup = () => edition.rezaImage
    ? `<img class="duel-reza-avatar" src="${edition.rezaImage}" alt="" aria-hidden="true" decoding="async">`
    : '<span class="duel-reza-avatar" aria-hidden="true">ر</span>';
  const exchangeLogoMarkup = edition.exchangeLogo
    ? `<img class="duel-reference-logo" src="${edition.exchangeLogo}" alt="تبدیل" decoding="async">`
    : '<span class="duel-brand-mark" aria-hidden="true"><i></i><b></b><em></em></span>';
  const root = document.createElement('section');
  root.className = 'candle-game chart-duel';
  root.setAttribute('aria-label', 'چارت شب؛ معامله‌ی دونفره');
  root.innerHTML = `
    <canvas class="candle-sky" aria-label="چارت قیمت؛ کندل‌های سبز و قرمز"></canvas>
    <canvas class="duel-route" aria-hidden="true"></canvas>
    <div class="duel-ui">
      <header class="duel-top">
        <div class="duel-exchange-nav">
          <div class="duel-exchange-brand" aria-label="بازار شبیه‌سازی‌شده‌ی بازی">
            ${exchangeLogoMarkup}
            <span class="duel-brand-copy"><strong>شب‌چارت</strong><small>GAME MARKET</small></span>
          </div>
          <nav class="duel-exchange-links" aria-hidden="true"><span class="is-selected">بازار</span><span>ابزارها</span><span>آموزش</span></nav>
    <div class="duel-signal-monitor" id="duel-signal-monitor" hidden aria-hidden="true">
      <i></i><span id="duel-signal-label">جریان زنده</span>
    </div>
          <span class="duel-simulation-badge"><i aria-hidden="true"></i> شبیه‌سازی داخل بازی · آفلاین</span>
        </div>
        <div class="duel-market-strip">
          <div class="duel-market-pair"><span class="duel-pair-coin" aria-hidden="true">₿</span><span><strong>BTC / USDT</strong><small>جفت‌ارزِ خیالی</small></span></div>
          <div class="duel-market-quote duel-market-current"><small>قیمت نمایشی</small><strong><span id="duel-market-price">—</span><small>USDT</small></strong></div>
          <div class="duel-market-quote duel-market-change"><small>تغییر از شروع</small><strong id="duel-market-change">۰٫۰۰٪</strong></div>
          <div class="duel-market-quote duel-market-volume"><small>حجم ساختگی</small><strong id="duel-market-volume">۰ BTC</strong></div>
          <div class="duel-clock" id="duel-clock">
            <strong id="duel-clock-value">۶۰</strong><span>ثانیه</span>
            <i class="duel-clock-bar" id="duel-clock-bar" aria-hidden="true"></i>
          </div>
          <div class="duel-cards" id="duel-cards"></div>
        </div>
      </header>
      <div class="duel-turn" id="duel-turn" hidden>
        <span>نوبت</span>
        <strong id="duel-turn-name" aria-live="polite"></strong>
        <small id="duel-turn-count" aria-hidden="true"></small>
        <i class="duel-turn-track" aria-hidden="true"><b id="duel-turn-fill"></b></i>
      </div>
      <div class="duel-stage">
        <div class="duel-chart-toolbar" aria-hidden="true">
          <div><strong>BTC / USDT</strong><small>نمودار شبیه‌سازی‌شده</small></div>
          <div class="duel-chart-controls"><span>۱س</span><span>کندل</span><span>ƒx نشانگرها</span><span>···</span></div>
        </div>
        <div class="candle-panel duel-panel" id="duel-panel"></div>
      </div>
      <aside class="duel-orderbook" id="duel-orderbook" aria-label="دفتر سفارش ساختگی؛ فقط داده‌های بازی">
        <div class="duel-orderbook-head"><strong>دفتر سفارش</strong><small>SIMULATED</small></div>
        <div class="duel-book-columns"><span>قیمت (USDT)</span><span>مقدار (BTC)</span><span>جمع (USDT)</span></div>
        <ol class="duel-book-asks" id="duel-orderbook-asks" aria-hidden="true"></ol>
        <div class="duel-book-mid"><strong id="duel-book-current">—</strong><span>قیمت نمایشی</span><small>فاصله <b id="duel-book-spread">—</b></small></div>
        <ol class="duel-book-bids" id="duel-orderbook-bids" aria-hidden="true"></ol>
        <div class="depth-meter"><i></i></div>
        <div class="trade-tape" dir="ltr"></div>
        <small class="duel-orderbook-note">دفتر سفارش کاملاً ساختگی است · بدون اتصال بیرونی</small>
      </aside>
      <footer class="duel-decks" id="duel-decks" hidden></footer>
    </div>
    <div class="duel-toast" id="duel-toast" role="status" aria-live="polite"></div>
    <div class="duel-phish-shade" id="duel-phish-shade" hidden aria-hidden="true"></div>
    <section class="duel-phish-toast" id="duel-phish-toast" hidden role="dialog" aria-modal="true" aria-labelledby="duel-phish-sender">
      <header class="duel-teams-bar">
        <span class="duel-teams-mark" aria-hidden="true"><i></i><b></b></span>
        <strong>Microsoft Teams</strong>
        <span class="chat-online">آنلاین</span>
      </header>
      <div class="duel-phish-body">
        ${rezaAvatarMarkup()}
        <div class="duel-phish-copy">
          <strong id="duel-phish-sender">رضا <small dir="ltr">Reza Pirghomi</small> <time class="signal-time"></time></strong>
          <p>یک اعلان غیرمنتظره برای حساب نمایشی شما ثبت شده؛ برای دیدن جزئیات، انتخابش کنید.</p>
          <div class="duel-phish-actions">
            <button type="button" data-phish-action="claim"><span>مشاهده‌ی اعلان</span><small>باز کردن جزئیات</small></button>
          </div>
          <small class="duel-phish-footnote" id="duel-phish-hint" aria-live="polite">برای دیدن جزئیات، اعلان را انتخاب کنید.</small>
        </div>
      </div>
    </section>
    <section class="duel-incident" id="duel-incident" hidden role="dialog" aria-modal="true" aria-labelledby="duel-incident-title" aria-describedby="duel-incident-copy">
      <div class="duel-incident-terminal" aria-hidden="true">
        <div class="signal-head"><strong>◈ &nbsp; NIGHT / 01</strong><span class="signal-status"></span><small>شبیه‌سازی بازی</small></div>
        <div class="duel-terminal-code-pane duel-terminal-code-main"><b>01 &nbsp; NETWORK MAP</b><canvas class="signal-globe"></canvas><div class="trace-info">BTC · USDT &nbsp; / &nbsp; 110 NODES</div></div>
        <div class="duel-terminal-code-pane duel-terminal-code-side"><b>02 &nbsp; SYSTEM LOG</b><pre class="signal-events"></pre></div>
        <div class="duel-terminal-code-pane duel-terminal-code-lower"><b>03 &nbsp; MEMORY VIEWER</b><pre class="duel-terminal-code"></pre></div>
        <div class="duel-terminal-code-pane signal-scope"><b>04 &nbsp; SIGNAL</b><canvas class="signal-wave"></canvas></div>
        <div class="duel-terminal-code-pane signal-id"><b>05 &nbsp; IDENTITY SCAN</b><div class="signal-pair"></div><strong>14 MEMORIES &nbsp; / &nbsp; NOCTURNAL CASTLE</strong></div>
        <div class="duel-terminal-code-pattern" id="duel-terminal-code-pattern"><span>7A</span><span>1C</span><span>7A</span><b>??</b></div>
        <i class="duel-terminal-cursor" aria-hidden="true"></i>
      </div>
      <div class="duel-incident-static" aria-hidden="true"></div>
      <div class="duel-incident-scanlines" aria-hidden="true"></div>
      <div class="duel-incident-card" hidden>
        <header class="duel-incident-head">
          <span class="duel-incident-live"><i aria-hidden="true"></i> FEED LOST</span>
          <small>STORY SIMULATION</small>
        </header>
        <div class="duel-incident-signal" aria-hidden="true"><span>!</span></div>
        <p class="candle-kicker" id="duel-incident-kicker">سیگنال قطع شد</p>
        <h2 id="duel-incident-title" tabindex="-1">چارت از دسترس خارج شد</h2>
        <p class="duel-incident-copy" id="duel-incident-copy"></p>
        <div class="duel-incident-messages" id="duel-incident-messages" aria-live="polite">
          <div class="duel-incident-typing" id="duel-incident-typing" hidden role="status" aria-label="رضا در حال نوشتن">
            ${rezaAvatarMarkup()}
            <div class="duel-incident-typing-copy"><strong>Reza Pirghomi</strong><span class="duel-typing-dots" aria-hidden="true"><i></i><i></i><i></i></span></div>
          </div>
        </div>
        <div class="duel-incident-timeline" aria-label="گزارش نمایشی رخداد؛ فقط در بازی">
          <div class="duel-incident-timeline-head"><strong>ردّ رخداد</strong><small>فقط شبیه‌سازی محلی · بدون ارسال داده</small></div>
          <ol id="duel-incident-log"></ol>
        </div>
        <div class="duel-incident-puzzle" id="duel-incident-puzzle" hidden>
          <p class="candle-kicker">پازل کوتاه · همکاری دو نفره</p>
          <p class="duel-puzzle-copy">کدها یکی‌درمیان تکرار می‌شوند. دنباله‌ی نمایشیِ «7A، 1C، 7A، ؟» را کامل کنید؛ فاطمه انتخاب کند و مهشید تأیید کند.</p>
          <div class="duel-puzzle-sequence" aria-hidden="true"><span>7A</span><i>·</i><span>1C</span><i>·</i><span>7A</span><i>·</i><b>؟</b></div>
          <p class="duel-puzzle-prompt" id="duel-puzzle-prompt">فاطمه، کد بعدی را انتخاب کن.</p>
          <div class="duel-puzzle-actions">
            <button type="button" data-phish-action="puzzle-answer" data-puzzle-answer="1C">1C</button>
            <button type="button" data-phish-action="puzzle-answer" data-puzzle-answer="E4">E4</button>
          </div>
          <p class="duel-puzzle-status" id="duel-puzzle-status" aria-live="polite">یک انتخاب ساده؛ فقط داده‌های نمایشیِ بازی.</p>
        </div>
        <div class="duel-incident-resolution" id="duel-incident-resolution" hidden>
          <p>برای باز شدنِ درگاه نور، دو کار امنِ داستانی انجام بدید؛ نه رمز لازم داریم، نه چیزی بیرون از بازی.</p>
          <div class="duel-incident-actions">
            <button type="button" data-phish-action="report"><span>۱ · فاطمه: گزارش پیام</span><small>پیام جعلی را داخل بازی علامت بزن</small></button>
            <button type="button" data-phish-action="disconnect" disabled><span>۲ · مهشید: قطع اتصال ساختگی</span><small>نوبت دوم بعد از گزارش باز می‌شود</small></button>
          </div>
          <p class="duel-incident-status" id="duel-incident-status" aria-live="polite">فاطمه، تو شروع کن.</p>
        </div>
        <div class="duel-incident-route" id="duel-incident-route" hidden>
          <div class="duel-incident-star" aria-hidden="true">✦</div>
          <p class="candle-kicker">ردِ نور پیدا شد</p>
          <h3 id="duel-incident-route-title">این نور راهِ قلعه را نشان می‌دهد</h3>
          <p id="duel-incident-route-copy">این ماجرا برنده و بازنده نداره؛ مسیر با همکاری خودتون باز شد. یک لمس مشترک کنید تا مستقیم وارد قلعه بشید.</p>
          <button type="button" data-phish-action="enter-castle">با هم وارد قلعه شویم ✦</button>
        </div>
        <small class="duel-incident-note" id="duel-incident-note">این صحنه فقط در بازی شبیه‌سازی می‌شود؛ هیچ داده‌ای ارسال نمی‌شود و هیچ حساب یا دستگاه واقعی درگیر نیست.</small>
      </div>
    </section>`;
  document.body.appendChild(root);

  const canvas = root.querySelector('.candle-sky');
  const ctx = canvas.getContext('2d');
  const routeCanvas = root.querySelector('.duel-route');
  const routeCtx = routeCanvas.getContext('2d');
  const panel = root.querySelector('#duel-panel');
  const cardsEl = root.querySelector('#duel-cards');
  const decksEl = root.querySelector('#duel-decks');
  const chartStage = root.querySelector('.duel-stage');
  const chartToolbar = root.querySelector('.duel-chart-toolbar');
  const marketPriceValue = root.querySelector('#duel-market-price');
  const marketChangeValue = root.querySelector('#duel-market-change');
  const marketVolumeValue = root.querySelector('#duel-market-volume');
  const orderBookAsks = root.querySelector('#duel-orderbook-asks');
  const orderBookBids = root.querySelector('#duel-orderbook-bids');
  const orderBookCurrent = root.querySelector('#duel-book-current');
  const orderBookSpread = root.querySelector('#duel-book-spread');
  const clockEl = root.querySelector('#duel-clock');
  const clockValue = root.querySelector('#duel-clock-value');
  const turnEl = root.querySelector('#duel-turn');
  const turnName = root.querySelector('#duel-turn-name');
  const turnCount = root.querySelector('#duel-turn-count');
  const turnFill = root.querySelector('#duel-turn-fill');
  const toastEl = root.querySelector('#duel-toast');
  const signalMonitor = root.querySelector('#duel-signal-monitor');
  const signalLabel = root.querySelector('#duel-signal-label');
  const phishingShadeEl = root.querySelector('#duel-phish-shade');
  const phishingToastEl = root.querySelector('#duel-phish-toast');
  const phishingHint = root.querySelector('#duel-phish-hint');
  const incidentEl = root.querySelector('#duel-incident');
  const incidentCard = root.querySelector('.duel-incident-card');
  const incidentTitle = root.querySelector('#duel-incident-title');
  const incidentCopy = root.querySelector('#duel-incident-copy');
  const incidentTerminalCodePanes = [...root.querySelectorAll('.duel-terminal-code')];
  const incidentTerminalPattern = root.querySelector('#duel-terminal-code-pattern');
  const incidentMessages = root.querySelector('#duel-incident-messages');
  const incidentTyping = root.querySelector('#duel-incident-typing');
  const incidentLog = root.querySelector('#duel-incident-log');
  const incidentNote = root.querySelector('#duel-incident-note');
  const incidentPuzzle = root.querySelector('#duel-incident-puzzle');
  const incidentPuzzlePrompt = root.querySelector('#duel-puzzle-prompt');
  const incidentPuzzleStatus = root.querySelector('#duel-puzzle-status');
  const incidentResolution = root.querySelector('#duel-incident-resolution');
  const incidentStatus = root.querySelector('#duel-incident-status');
  const incidentReportButton = incidentResolution.querySelector('[data-phish-action="report"]');
  const incidentDisconnectButton = incidentResolution.querySelector('[data-phish-action="disconnect"]');
  const incidentRoute = root.querySelector('#duel-incident-route');
  const incidentRouteCopy = root.querySelector('#duel-incident-route-copy');
  const incidentStar = root.querySelector('.duel-incident-star');
  const incidentCastleButton = incidentRoute.querySelector('[data-phish-action="enter-castle"]');

  const seats = DUEL_PLAYERS;
  const terminalRng = createRng((Number(seed) || 1) ^ 0x6c8e9cf5);
  const terminalBytesPerLine = [12, 8, 10];
  const terminalCodeStreams = incidentTerminalCodePanes.map((_, paneIndex) => (
    Array.from({ length: 22 + PHISHING_EVENT.terminalRevealSeconds.length * 3 }, () => (
      Array.from({ length: terminalBytesPerLine[paneIndex] }, () => Math.floor(terminalRng() * 256)
        .toString(16).padStart(2, '0').toUpperCase()).join(' ')
    ))
  ));
  let phase = 'title'; // title → count → live → departure
  let seconds = DUEL.seconds;
  let countdown = DUEL.countdown;
  let sessionMarket = createChartMarket({ seed });
  let market = sessionMarket.market;
  let chartHistory = sessionMarket.history;
  let traders = seats.map((s) => createTrader(s.id));
  let activeTurnIndex = 0;
  let phishingState = 'waiting';
  let phishingPaused = false;
  let phishingElapsed = 0;
  let phishingMessageCount = -1;
  let phishingOfferNudged = false;
  let phishingSafeSteps = 0;
  let phishingPuzzleStep = 0;
  let signalAnomalyActive = false;
  let incidentTerminalTenths = -1;
  let incidentTerminalRevealedRows = -1;
  let frame = 0;
  let lastFrame = 0;
  let uiAt = 0;
  let toastUntil = 0;
  let departureStartedAt = null;
  let departureOrigin = null;
  let departureTimer = 0;
  let departureLocked = false;
  let stopped = false;
  let skipCodeBuffer = '';
  let skipCodeLastKeyAt = 0;
  let skipTriggered = false;

  const traderOf = (id) => traders.find((t) => t.id === id);
  const price = () => market.price;

  // A still sky, seeded once so it does not become a new constellation on every frame.
  const starRng = createRng(seed ^ 0x9e3779b9);
  const STARS = Array.from({ length: 64 }, () => ({
    x: starRng(), y: starRng() * 0.86, r: 0.5 + starRng() * 1.1, tw: starRng() * Math.PI * 2,
  }));
  // A finished, seeded chart behind the start card; the live walk begins at its own matching history close.
  const previewSession = createChartMarket({ seed: seed + 101 });
  for (let i = 0; i < DUEL.seconds * 30; i += 1) previewSession.market.step(1 / 30);
  const preview = {
    candles: [...previewSession.history, ...previewSession.market.candles],
    price: previewSession.market.price,
  };

  // ---------- the two player cards and the two decks ----------
  // Use isolated SVG images so the title, balance cards and selector never share gradient IDs.
  const faceOf = (id) => edition.gameFaces?.[id] || (portraits[id]
    ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(portraits[id])}`
     : edition.personImages?.[id] || '');
  const scan = signalScene(root, seats, faceOf);
  const messageTime = () => new Date().toLocaleTimeString('fa-IR',{hour:'2-digit',minute:'2-digit'});
  function faceMarkup(id, name) {
    const face = faceOf(id);
    return face
      ? `<img class="duel-face" src="${face}" alt="" loading="eager" decoding="async">`
      : `<span class="duel-face duel-face-fallback" aria-hidden="true">${name.slice(0, 1)}</span>`;
  }
  function buildCards() {
    cardsEl.innerHTML = seats.map((s) => `
      <div class="duel-card" data-card="${s.id}" style="--seat:${s.colour}">
        <div class="portrait-clock">${faceMarkup(s.id, s.name)}</div>
        <div class="duel-card-body">
          <div class="duel-card-head">
            <strong>${s.name}</strong>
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
      <p class="candle-kicker">پیدا کردن سیگنال</p>
      <div class="candle-emblem" aria-hidden="true">₿</div>
      <h1>چارتِ شب</h1>
      <p class="candle-copy">چارت فقط مقدمه‌ی کوتاهِ قصه است، نه مسابقه؛ این بخش برنده و بازنده ندارد. با هم قیمت را دنبال کنید: «خرید» یعنی پیش‌بینیِ بالا رفتن و «فروش» یعنی پایین‌آمدن.</p>
      <div class="duel-keys">
        ${seats.map((s) => `<div style="--seat:${s.colour}">${faceMarkup(s.id, s.name)}<strong>${s.name}</strong><span>${s.hint}</span></div>`).join('')}
      </div>
      <ul class="duel-rules">
        <li>هر نفر با ۱٬۰۰۰ دلار خیالی شروع می‌کند</li>
        <li>لوریج تا ×۲۰؛ سود و زیان را بزرگ‌تر می‌کند</li>
        <li>هر موقعیت با پایان نوبتِ صاحبش بسته می‌شود</li>
        <li>پس از لیکویید، ورود دوباره با ۲۰۰ دلار</li>
      </ul>
      <p class="duel-hint">بعد از شمارشِ ۳ثانیه‌ای، هر ۱۰ ثانیه نوبت عوض می‌شود؛ فقط بازیکن فعال معامله می‌کند.</p>
      <button type="button" class="candle-primary" data-act="start">شروع مقدمه‌ی چارت ✦</button>`;
    panel.querySelector('[data-act="start"]').addEventListener('click', start);
    syncCards();
  }

  function currentTurn() {
    return duelTurnState(DUEL.seconds - seconds);
  }

  function syncTurnUi() {
    const turn = currentTurn();
    turnName.textContent = turn.playerName;
    turnCount.textContent = `${fa(turn.turnNumber)} از ${fa(turn.turnsPerPlayer)} · ${fa(turn.secondsRemaining)}ث`;
    cardsEl.style.setProperty('--remaining', (1-turn.progress)*360+'deg');
    turnFill.style.setProperty('--turn-p', (1 - turn.progress).toFixed(3));
    turnEl.hidden = phase !== 'live';
    return turn;
  }

  function resetPhishing() {
    phishingState = 'waiting';
    phishingPaused = false;
    phishingElapsed = 0;
    phishingMessageCount = -1;
    phishingOfferNudged = false;
    phishingSafeSteps = 0;
    phishingPuzzleStep = 0;
    signalAnomalyActive = false;
    incidentTerminalTenths = -1;
    incidentTerminalRevealedRows = -1;
    incidentTerminalCodePanes.forEach((pane) => { pane.textContent = ''; });
    incidentTerminalPattern.classList.remove('is-visible');
    signalMonitor.hidden = true;
    signalMonitor.classList.remove('is-anomaly');
    signalLabel.textContent = 'جریان زنده';
    phishingShadeEl.hidden = true;
    phishingToastEl.hidden = true;
    phishingToastEl.classList.remove('is-nudge');
    phishingHint.textContent = 'برای دیدن جزئیات، اعلان را انتخاب کنید.';
    incidentEl.hidden = true;
    incidentEl.removeAttribute('aria-hidden');
    incidentCard.hidden = true;
    incidentPuzzle.hidden = true;
    incidentPuzzlePrompt.textContent = 'فاطمه، کد بعدی را انتخاب کن.';
    incidentPuzzleStatus.textContent = 'یک انتخاب ساده؛ فقط داده‌های نمایشیِ بازی.';
    incidentResolution.hidden = true;
    incidentRoute.hidden = true;
    incidentMessages.hidden = false;
    incidentMessages.replaceChildren(incidentTyping);
    incidentTyping.hidden = true;
    incidentLog.replaceChildren();
    incidentNote.textContent = 'این صحنه فقط در بازی شبیه‌سازی می‌شود؛ هیچ داده‌ای ارسال نمی‌شود و هیچ حساب یا دستگاه واقعی درگیر نیست.';
    incidentReportButton.disabled = false;
    incidentDisconnectButton.disabled = true;
    incidentReportButton.classList.remove('is-complete');
    incidentDisconnectButton.classList.remove('is-complete');
    incidentStatus.textContent = 'فاطمه، تو شروع کن. · ۰ از ۲';
    incidentEl.classList.remove('is-glitching', 'is-static', 'is-beacon');
    root.classList.remove('is-signal-anomaly', 'is-chart-glitch', 'is-phishing-offer', 'is-phishing-glitch', 'is-incident-paused');
  }

  function syncSignalMonitor(elapsedSeconds) {
    const visible = phase === 'live' && !phishingPaused;
    signalMonitor.hidden = !visible;
    if (!visible) {
      signalAnomalyActive = false;
      signalMonitor.classList.remove('is-anomaly');
      root.classList.remove('is-signal-anomaly');
      signalLabel.textContent = 'جریان زنده';
      return;
    }
    const anomaly = PHISHING_EVENT.chartAnomalyAtSeconds.some((at) => (
      elapsedSeconds >= at && elapsedSeconds < at + PHISHING_EVENT.chartAnomalyDurationSeconds
    ));
    if (anomaly === signalAnomalyActive) return;
    if(anomaly)sfx.play('interference');
    signalAnomalyActive = anomaly;
    signalMonitor.classList.toggle('is-anomaly', anomaly);
    root.classList.toggle('is-signal-anomaly', anomaly);
    signalLabel.textContent = anomaly ? 'بازبینی سیگنال…' : 'جریان زنده';
  }

  function showPhishingOffer() {
    if (phishingState !== 'waiting') return;
    // The chart never resumes after this story beat, so settle any last open position at the interruption price.
    traders.forEach((trader) => {
      if (!trader.position) return;
      const done = settleTurnPosition(trader, price());
      if (done) sfx.play(done.pnl >= 0 ? 'chime' : 'hit');
    });
    phishingState = 'offer';
    phishingPaused = true;
    phishingElapsed = 0;
    phishingOfferNudged = false;
    signalMonitor.hidden = true;
    signalAnomalyActive = false;
    signalMonitor.classList.remove('is-anomaly');
    root.classList.remove('is-signal-anomaly');
    phishingShadeEl.hidden = false;
    phishingToastEl.hidden = false;
    phishingToastEl.querySelector('time').textContent=messageTime();
    sfx.play('notice');
    incidentEl.hidden = true;
    root.classList.add('is-phishing-offer', 'is-incident-paused');
    syncCards();
    phishingToastEl.querySelector('[data-phish-action="claim"]').focus({ preventScroll: true });
  }

  function appendPhishingMessage(index) {
    const message = PHISHING_MESSAGES[index];
    if (!message) return;
    const article = document.createElement('article');
    article.className = 'duel-incident-message';
    article.innerHTML = `
      ${rezaAvatarMarkup()}
      <div><strong>Reza Pirghomi <small>${['همین الان', 'کمی بعد', 'بعد از مکث', 'هنوز اینجام'][index]} · ${messageTime()}</small></strong><p></p></div>`;
    sfx.play('notice');
    article.querySelector('p').textContent = message;
    incidentMessages.insertBefore(article, incidentTyping);
    incidentMessages.scrollTop = incidentMessages.scrollHeight;
  }

  function syncPhishingChat(messageElapsed) {
    const visibleCount = phishingVisibleMessageCount(messageElapsed);
    while (phishingMessageCount + 1 < visibleCount) {
      phishingMessageCount += 1;
      appendPhishingMessage(phishingMessageCount);
    }
    const typing = phishingTypingVisible(messageElapsed, visibleCount);
    if (typing && incidentMessages.lastElementChild !== incidentTyping) incidentMessages.append(incidentTyping);
    incidentTyping.hidden = !typing;
    if (typing) incidentMessages.scrollTop = incidentMessages.scrollHeight;
  }

  function appendIncidentLog(message, elapsedSeconds = phishingElapsed) {
    const item = document.createElement('li');
    const time = document.createElement('time');
    const copy = document.createElement('span');
    time.textContent = `+${formatNumber(Number(Math.max(0, elapsedSeconds).toFixed(1)))}ث`;
    copy.textContent = message;
    item.append(time, copy);
    incidentLog.append(item);
    incidentLog.scrollTop = incidentLog.scrollHeight;
  }

  function syncTerminalFeed() {
    const elapsed = Math.min(PHISHING_EVENT.terminalSceneSeconds, phishingElapsed);
    const visibleStages = phishingTerminalVisibleCount(elapsed);
    if (visibleStages === incidentTerminalRevealedRows) return;
    incidentTerminalRevealedRows = visibleStages;
    const visibleLines = 22 + visibleStages * 3;
    incidentTerminalCodePanes.forEach((pane, index) => {
      const stream = terminalCodeStreams[index];
      const firstVisible = Math.max(0, visibleLines - 26);
      pane.textContent = stream.slice(firstVisible, visibleLines).join('\n');
    });
    incidentTerminalPattern.classList.toggle('is-visible', visibleStages >= 8);
  }

  function beginPhishingIncident() {
    if (phishingState !== 'offer') return;
    phishingState = 'opened';
    phishingElapsed = 0;
    phishingMessageCount = -1;
    phishingSafeSteps = 0;
    phishingPuzzleStep = 0;
    incidentTerminalTenths = -1;
    incidentTerminalRevealedRows = -1;
    incidentTerminalCodePanes.forEach((pane) => { pane.textContent = ''; });
    incidentTerminalPattern.classList.remove('is-visible');
    incidentPuzzlePrompt.textContent = 'فاطمه، کد بعدی را انتخاب کن.';
    incidentPuzzleStatus.textContent = 'یک انتخاب ساده؛ فقط داده‌های نمایشیِ بازی.';
    signalMonitor.hidden = true;
    signalAnomalyActive = false;
    phishingShadeEl.hidden = true;
    phishingToastEl.hidden = true;
    incidentEl.setAttribute('aria-hidden', 'true');
    incidentEl.hidden = false;
    incidentCard.hidden = true;
    incidentPuzzle.hidden = true;
    incidentResolution.hidden = true;
    incidentRoute.hidden = true;
    incidentMessages.hidden = false;
    incidentMessages.replaceChildren(incidentTyping);
    incidentTyping.hidden = true;
    incidentLog.replaceChildren();
    incidentReportButton.disabled = false;
    incidentDisconnectButton.disabled = true;
    incidentReportButton.classList.remove('is-complete');
    incidentDisconnectButton.classList.remove('is-complete');
    incidentStatus.textContent = 'فاطمه، تو شروع کن. · ۰ از ۲';
    incidentTitle.textContent = 'چارت از دسترس خارج شد';
    incidentCopy.textContent = 'برای یک لحظه، فقط خودِ چارت به‌هم می‌ریزد…';
    incidentNote.textContent = 'این صحنه فقط در بازی شبیه‌سازی می‌شود؛ هیچ داده‌ای ارسال نمی‌شود و هیچ حساب یا دستگاه واقعی درگیر نیست.';
    incidentEl.classList.remove('is-glitching', 'is-static', 'is-beacon');
    incidentEl.classList.add('is-glitching');
    root.classList.remove('is-phishing-offer', 'is-signal-anomaly');
    root.classList.add('is-incident-paused', 'is-phishing-glitch', 'is-chart-glitch');
    syncTerminalFeed();
    syncCards();
  }

  function showIncidentBeacon() {
    if (phishingState !== 'opened' || phishingSafeSteps !== 2) return;
    const recoveredAt = phishingElapsed;
    phishingState = 'recovered';
    phishingElapsed = 0;
    incidentPuzzle.hidden = true;
    incidentResolution.hidden = true;
    incidentMessages.hidden = true;
    incidentRoute.hidden = false;
    incidentEl.classList.remove('is-glitching', 'is-static');
    incidentEl.classList.add('is-beacon');
    root.classList.remove('is-phishing-glitch');
    incidentTitle.textContent = 'از دلِ نویز، درگاهِ قلعه پیدا شد';
    incidentCopy.textContent = 'فاطمه پیام را گزارش کرد و مهشید اتصال ساختگی را قطع کرد؛ با هم از این مرحله گذشتید.';
    incidentRouteCopy.textContent = 'این ماجرا برنده و بازنده ندارد؛ مسیر با همکاری خودتان باز شد. با یک لمس مشترک مستقیم وارد قلعه شوید.';
    incidentNote.textContent = 'گزارش بالا فقط رویدادهای داستانی را نشان می‌دهد؛ هیچ داده‌ای ارسال نشد و هیچ حساب یا دستگاه واقعی درگیر نبود.';
    appendIncidentLog('درگاه داستانی برای هر دو آماده شد', recoveredAt);
    incidentCastleButton.focus({ preventScroll: true });
  }

  function completeIncidentPuzzle(button) {
    if (phishingState !== 'opened' || incidentPuzzle.hidden || phishingElapsed < PHISHING_EVENT.puzzlePromptSeconds) return;
    if (button?.dataset.puzzleAnswer !== '1C') {
      incidentPuzzleStatus.textContent = phishingPuzzleStep === 0
        ? 'این کد الگو را کامل نمی‌کند؛ با هم دوباره نگاه کنید.'
        : 'تأیید نشد؛ مهشید می‌تواند دوباره انتخاب کند.';
      button?.classList.add('is-wrong');
      window.setTimeout(() => button?.classList.remove('is-wrong'), 280);
      return;
    }
    if (phishingPuzzleStep === 0) {
      phishingPuzzleStep = 1;
      incidentPuzzlePrompt.textContent = 'مهشید، حالا همان الگو را تو تأیید کن.';
      incidentPuzzleStatus.textContent = 'انتخاب فاطمه ثبت شد؛ نوبت مهشید است.';
      button.focus({ preventScroll: true });
      appendIncidentLog('فاطمه الگوی کدهای نمایشی را پیدا کرد');
      return;
    }
    if (phishingPuzzleStep === 1) {
      phishingPuzzleStep = 2;
      incidentPuzzle.hidden = true;
      incidentResolution.hidden = false;
      incidentCopy.textContent = 'الگو با همکاری هر دو پیدا شد؛ حالا دو کار امنِ داستانی را انجام دهید. هیچ اطلاعات واقعی لازم نیست.';
      appendIncidentLog('مهشید الگو را تأیید کرد؛ کارهای امن باز شدند');
      incidentReportButton.focus({ preventScroll: true });
    }
  }

  function completeIncidentStep(action) {
    if (phishingState !== 'opened' || incidentResolution.hidden) return;
    if (action === 'report' && phishingSafeSteps === 0) {
      phishingSafeSteps = 1;
      incidentReportButton.disabled = true;
      incidentReportButton.classList.add('is-complete');
      incidentDisconnectButton.disabled = false;
      incidentStatus.textContent = 'گزارش داخل بازی ثبت شد؛ مهشید، نوبت توئه. · ۱ از ۲';
      appendIncidentLog('فاطمه گزارش را داخل بازی ثبت کرد');
      incidentDisconnectButton.focus({ preventScroll: true });
      return;
    }
    if (action === 'disconnect' && phishingSafeSteps === 1) {
      phishingSafeSteps = 2;
      incidentDisconnectButton.disabled = true;
      incidentDisconnectButton.classList.add('is-complete');
      incidentStatus.textContent = 'اتصال ساختگی قطع شد؛ ردِ نور هنوز پیداست. · ۲ از ۲';
      appendIncidentLog('مهشید اتصال ساختگی را قطع کرد');
      showIncidentBeacon();
    }
  }

  function advancePhishing(dt) {
    if (phishingState === 'offer') {
      phishingElapsed += dt;
      if (!phishingOfferNudged && phishingElapsed >= PHISHING_EVENT.offerNudgeSeconds) {
        phishingOfferNudged = true;
        phishingToastEl.classList.add('is-nudge');
        phishingHint.textContent = 'برای دیدن جزئیات، اعلان را انتخاب کنید.';
      }
      return;
    }
    if (phishingState !== 'opened') return;

    phishingElapsed += dt;
    if(incidentCard.hidden)scan(Math.min(10,phishingElapsed));
    const terminalTenths = Math.floor(Math.min(PHISHING_EVENT.terminalSceneSeconds, phishingElapsed) * 10);
    if (terminalTenths !== incidentTerminalTenths) {
      incidentTerminalTenths = terminalTenths;
      syncTerminalFeed();
    }

    const stage = phishingIncidentStage(phishingElapsed);
    if (stage === 'fullscreen-glitch') root.classList.remove('is-chart-glitch');
    if (stage === 'static' && incidentEl.classList.contains('is-glitching')) {
      incidentEl.classList.remove('is-glitching');
      incidentEl.classList.add('is-static');
    }

    if (phishingElapsed >= PHISHING_EVENT.terminalSceneSeconds && incidentCard.hidden) {
      incidentTitle.textContent = 'چارت از نویز بیرون آمد';
      incidentCopy.textContent = 'یک پیام تازه در گفت‌وگو ظاهر شد. جزئیات را بخوانید.';
      appendIncidentLog('یک پیام تازه در گفت‌وگو ظاهر شد', phishingElapsed);
      incidentEl.removeAttribute('aria-hidden');
      incidentCard.hidden = false;
      incidentTitle.focus({ preventScroll: true });
    }

    if (!incidentCard.hidden) {
      const messageElapsed = Math.max(0, phishingElapsed - PHISHING_EVENT.terminalSceneSeconds);
      syncPhishingChat(messageElapsed);
      if (
        incidentPuzzle.hidden
        && phishingMessageCount === PHISHING_MESSAGES.length - 1
        && phishingElapsed >= PHISHING_EVENT.puzzlePromptSeconds
      ) {
        incidentPuzzle.hidden = false;
        incidentCopy.textContent = 'ردی از نور در کدهای نمایشی مانده؛ فاطمه و مهشید با هم الگو را کامل کنند.';
        incidentPuzzlePrompt.textContent = 'فاطمه، کد بعدی را انتخاب کن.';
        incidentPuzzleStatus.textContent = 'یک انتخاب ساده؛ فقط داده‌های نمایشیِ بازی.';
        appendIncidentLog('پازل الگوی محلی آماده شد', phishingElapsed);
        incidentPuzzle.querySelector('[data-puzzle-answer="1C"]').focus({ preventScroll: true });
      }
    }
  }

  function onPhishingAction(event) {
    const action = event.target.closest('[data-phish-action]')?.dataset.phishAction;
    if (!action) return;
    event.preventDefault();
    if (action === 'claim') beginPhishingIncident();
    else if (action === 'puzzle-answer') completeIncidentPuzzle(event.target.closest('[data-puzzle-answer]'));
    else if (action === 'report' || action === 'disconnect') completeIncidentStep(action);
    else if (action === 'enter-castle') beginCastleEntry();
  }

  function start() {
    sfx.play('key');
    resetPhishing();
    traders = seats.map((s) => createTrader(s.id));
    sessionMarket = createChartMarket({ seed });
    market = sessionMarket.market;
    chartHistory = sessionMarket.history;
    seconds = DUEL.seconds;
    countdown = DUEL.countdown;
    activeTurnIndex = 0;
    turnEl.hidden = true;
    root.classList.remove('is-turn-live');
    departureStartedAt = null;
    departureOrigin = null;
    departureLocked = false;
    window.clearTimeout(departureTimer);
    departureTimer = 0;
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

  function skipToMainGame() {
    if (skipTriggered || stopped || phase === 'done' || phase === 'departure') return;
    skipTriggered = true;
    skipCodeBuffer = '';
    departureLocked = true;
    window.clearTimeout(departureTimer);
    departureTimer = 0;
    phase = 'departure';
    phishingState = 'departing';
    root.classList.add('is-departing', 'is-castle-entering');
    incidentRoute.classList.add('is-entering');
    incidentCastleButton.disabled = true;
    sfx.play('chime');
    onDeparture();
    onDone(true);
  }

  function beginCastleEntry() {
    if (departureLocked || phishingState !== 'recovered') return;
    departureLocked = true;
    phishingState = 'departing';
    phase = 'departure';
    departureStartedAt = performance.now();
    const beaconRect = incidentStar.getBoundingClientRect();
    departureOrigin = beaconRect.width && beaconRect.height
      ? { x: (beaconRect.left + beaconRect.width / 2) / Math.max(1, innerWidth), y: (beaconRect.top + beaconRect.height / 2) / Math.max(1, innerHeight) }
      : { x: 0.5, y: 0.5 };
    root.classList.add('is-departing', 'is-castle-entering');
    incidentCastleButton.disabled = true;
    incidentRoute.classList.add('is-entering');
    onDeparture();

    departureTimer = window.setTimeout(() => {
      departureTimer = 0;
      if (stopped) return;
      onDone(false, { origin: departureOrigin, progress: STORY_BRIDGE.handoffProgress });
    }, STORY_BRIDGE.preludeMs);
  }

  // ---------- the active player's turn ----------
  function act(id, what) {
    // Both can set leverage during the countdown; while live, only the highlighted player can act.
    if (phishingPaused || (phase !== 'live' && !(phase === 'count' && what === 'leverage'))) return;
    const t = traderOf(id);
    if (!t) return;
    if (phase === 'live' && id !== currentTurn().playerId) {
      say(`نوبت ${currentTurn().playerName} است`, 900);
      return;
    }
    if (t.liquidated) return;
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
      syncCards();
    } else if (what === 'close') {
      if (!t.position) { say(`${t.name} موقعیتی ندارد`); return; }
      const done = closePosition(t, price());
      if (!done) return;
      sfx.play(done.pnl >= 0 ? 'chime' : 'hit');
      say(`${t.name}: ${done.pnl >= 0 ? '+' : '−'}${fa(Math.abs(done.pnl))} دلار`);
      syncCards();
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
    if (event.repeat || skipTriggered || stopped || phase === 'done' || phase === 'departure') return;
    const target = event.target;
    const typing = target?.isContentEditable
      || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName)
      || target?.closest?.('[contenteditable="true"], [role="textbox"]');
    if (typing) {
      skipCodeBuffer = '';
      skipCodeLastKeyAt = 0;
    } else {
      const now = performance.now();
      if (now - skipCodeLastKeyAt > MINI_GAME_SKIP_WINDOW_MS) skipCodeBuffer = '';
      skipCodeLastKeyAt = now;
      const key = MINI_GAME_SKIP_KEY_CODES[event.code] ?? event.key;
      skipCodeBuffer = advanceMiniGameSkipSequence(skipCodeBuffer, key);
      if (skipCodeBuffer === MINI_GAME_SKIP_CODE) {
        event.preventDefault();
        skipToMainGame();
        return;
      }
    }

    // The secret sequence works on every mini-game screen; normal trading keys only work during the chart.
    if (phase !== 'live' && phase !== 'count') return;
    for (const s of seats) {
      const what = Object.keys(s.keys).find((k) => s.keys[k] === event.code);
      if (!what) continue;
      event.preventDefault();
      act(s.id, what);
      return;
    }
  }

  // ---------- the two balance cards and close rings ----------
  const formats = [1,2,3].map(digits=>new Intl.NumberFormat('fa-IR',{
    minimumFractionDigits:digits, maximumFractionDigits:digits,
  }));
  const format=(value,digits=2)=>formats[digits-1].format(value);
  const tape=root.querySelector('.trade-tape');
  const meter=root.querySelector('.depth-meter');
  const displayed=new Map();
  let tapePrice=0, tapeTime=0;
  function syncMarketUi() {
    if(signalAnomalyActive && !phishingPaused)return;
    const current = price();
    const candles = chartHistory.concat(market.candles);
    const first = market.candles[0]?.o || current;
    const change = first ? ((current - first) / first) * 100 : 0;
    const volume = candles.slice(-24).reduce((sum, candle) => sum + (Number(candle.v) || 0), 0);

    const priceLabel = format(current, 2);
    const changeLabel = `${change > 0 ? '+' : ''}${format(change, 2)}٪`;
    marketPriceValue.textContent = priceLabel;
    marketChangeValue.textContent = changeLabel;
    marketChangeValue.classList.toggle('is-up', change >= 0);
    marketChangeValue.classList.toggle('is-down', change < 0);
    marketVolumeValue.textContent = `${format(volume, 3)} BTC`;
    orderBookCurrent.textContent = priceLabel;

    const tick = Math.max(0.01, Math.round(current * 0.00001 * 100) / 100);
    const levels = 5;
    const asks = Array.from({ length: levels }, (_, index) => ({
      price: current + tick * (levels - index),
      amount: 0.015 + ((index * 7 + Math.round(current)) % 11) * 0.003,
    }));
    const bids = Array.from({ length: levels }, (_, index) => ({
      price: current - tick * (index + 1),
      amount: 0.018 + ((index * 5 + Math.round(current / 3)) % 13) * 0.002,
    }));
    const renderLevels = (rows, side) => {
      let cumulative = 0;
      const ordered = side === 'ask' ? [...rows].reverse() : rows;
      const levels = ordered.map((row) => {
        cumulative += row.amount;
        const total = cumulative;
        return `<li class="duel-book-row ${side}" style="--depth:${Math.min(1, total / 0.12).toFixed(3)}"><span>${format(row.price, 2)}</span><span>${format(row.amount, 3)}</span><span>${format(total * row.price, 1)}</span></li>`;
      });
      return (side === 'ask' ? levels.reverse() : levels).join('');
    };
    orderBookAsks.innerHTML = renderLevels(asks, 'ask');
    orderBookBids.innerHTML = renderLevels(bids, 'bid');
    orderBookSpread.textContent = format(asks.at(-1).price - bids[0].price, 2);
    const volumeOf=rows=>rows.reduce((sum,row)=>sum+row.amount,0);
    meter.style.setProperty('--ratio',100*volumeOf(bids)/(volumeOf(asks)+volumeOf(bids))+'%');
    const elapsed=DUEL.seconds-seconds;
    if(phase==='live' && !phishingPaused && elapsed-tapeTime>.44){
      const row=document.createElement('span');
      row.className=current>=tapePrice?'bid':'ask';
      row.textContent=messageTime()+'  ·  '+priceLabel+'   '+format(bids[0].amount,3);
      tape.prepend(row);
      if(tape.children.length>5)tape.lastChild.remove();
      tapePrice=current; tapeTime=elapsed;
    }
  }

  function syncCards() {
    const p = price();
    syncMarketUi();
    traders.forEach((t) => {
      const eq = equityOf(t, p);
      const isActiveTurn = phase === 'live' && !phishingPaused && t.id === seats[activeTurnIndex % seats.length].id;
      const card = cardsEl.querySelector(`[data-card="${t.id}"]`);
      if (card) {
        card.classList.toggle('is-active-turn', isActiveTurn);
        card.classList.toggle('is-out', t.liquidated);
        card.classList.toggle('is-up', eq > DUEL.startEquity);
        card.classList.toggle('is-down', eq < DUEL.startEquity);
      }
      const deck = decksEl.querySelector(`[data-player="${t.id}"]`);
      if (deck) {
        deck.classList.toggle('is-active-turn', isActiveTurn);
        deck.setAttribute('aria-current', String(isActiveTurn));
      }
      const money = cardsEl.querySelector(`[data-equity="${t.id}"]`);
      const shown=isActiveTurn ? (displayed.get(t.id)??eq)*.48+eq*.52 : eq;
      displayed.set(t.id,shown);
      if (money) money.textContent = fa(shown);
      const change = cardsEl.querySelector(`[data-pct="${t.id}"]`);
      if (change) {
        change.textContent = pct(shown);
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
      const left = t.position && phase === 'live'
        ? Math.max(0, Math.min(1, 1 - currentTurn().progress))
        : 0;
      const ring = decksEl.querySelector(`[data-ring="${t.id}"]`);
      if (ring) {
        ring.style.setProperty('--left', left.toFixed(3));
        ring.classList.toggle('is-on', !!t.position);
      }
      const label = decksEl.querySelector(`[data-label="${t.id}"]`);
      if (label) label.textContent = t.position
        ? `بستن ${fa(currentTurn().secondsRemaining)}`
        : 'بستن';
      decksEl.querySelectorAll(`[data-who="${t.id}"]`).forEach((btn) => {
        btn.classList.toggle('is-live', !!t.position && btn.dataset.act === 'close');
        const action = btn.dataset.act;
        const lock = action === 'buy' || action === 'sell' || action === 'close';
        const canUseLeverage = phase === 'count' || isActiveTurn;
        btn.disabled = t.liquidated || (action === 'leverage'
          ? !canUseLeverage
          : !isActiveTurn || (lock && (t.position ? action !== 'close' : action === 'close')));
      });
    });
  }

  // ---------- the screen, once per frame ----------
  function area() {
    const stage = chartStage.getBoundingClientRect();
    const toolbar = chartToolbar.getBoundingClientRect();
    const left = Math.max(8, stage.left + 10);
    const right = Math.max(left + 90, stage.right - 10);
    const top = Math.max(toolbar.bottom + 2, stage.top + 38);
    const bottom = Math.max(top + 120, stage.bottom - 7);
    return { left, right, top, bottom };
  }

  function draw(t) {
    const w = innerWidth;
    const h = innerHeight;
    routeCtx.clearRect(0, 0, w, h);

    // Keep the night outside the market; the chart renderer paints its own quiet exchange surface.
    ctx.fillStyle = '#080a18';
    ctx.fillRect(0, 0, w, h);
    const glow = ctx.createRadialGradient(w / 2, h * 0.42, 0, w / 2, h * 0.42, Math.max(w, h) * 0.72);
    glow.addColorStop(0, 'rgba(76, 57, 148, 0.34)');
    glow.addColorStop(0.5, 'rgba(38, 30, 86, 0.16)');
    glow.addColorStop(1, 'rgba(8, 10, 24, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    STARS.forEach((star) => {
      ctx.globalAlpha = 0.12 + 0.15 * (0.5 + 0.5 * Math.sin(t / 1100 + star.tw));
      ctx.fillStyle = '#dfe4ff';
      ctx.beginPath();
      ctx.arc(star.x * w, star.y * h, star.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    const a = area();
    const warmUp = phase === 'title' || phase === 'count';
    const view = phase === 'title'
      ? preview
      : { candles: [...chartHistory, ...market.candles], price: price() };
    const positions = warmUp ? [] : traders.flatMap((tr, i) => tr.position ? [{
      id: tr.id,
      name: tr.name,
      colour: seats[i].colour,
      side: tr.position.side,
      entry: tr.position.entry,
      leverage: tr.position.leverage,
      liquidation: liquidationPrice(tr.position),
    }] : []);
    drawCryptoChart(ctx, {
      frame: a,
      candles: view.candles,
      currentPrice: view.price,
      positions,
      dim: phase === 'title',
      anomaly: signalAnomalyActive,
    });

    // Four very light corner cuts carry the midnight/gold identity without turning the plot into a poster.
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 217, 137, 0.3)';
    ctx.lineWidth = 1.25;
    const tick = 12;
    [[a.left, a.top, 1, 1], [a.right, a.top, -1, 1], [a.left, a.bottom, 1, -1], [a.right, a.bottom, -1, -1]].forEach(([x, y, dx, dy]) => {
      ctx.beginPath();
      ctx.moveTo(x + dx * tick, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y + dy * tick);
      ctx.stroke();
    });
    ctx.restore();

    if (phase === 'count') {
      // The sweep says the market is about to move, and the number says how soon.
      const chartWidth = a.right - a.left;
      const chartHeight = a.bottom - a.top;
      const k = 1 - Math.max(0, Math.min(1, countdown / DUEL.countdown));
      const sweepX = a.left + chartWidth * k;
      const sweep = ctx.createLinearGradient(sweepX - 46, 0, sweepX, 0);
      sweep.addColorStop(0, 'rgba(255, 217, 137, 0)');
      sweep.addColorStop(1, 'rgba(255, 217, 137, 0.22)');
      ctx.fillStyle = sweep;
      ctx.fillRect(a.left, a.top, sweepX - a.left, chartHeight);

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

    if (phase === 'departure' && departureStartedAt !== null && departureOrigin) {
      const elapsed = Math.max(0, Math.min(1, (t - departureStartedAt) / STORY_BRIDGE.preludeMs));
      const eased = 1 - Math.pow(1 - elapsed, 3);
      drawStoryRoute(routeCtx, {
        origin: departureOrigin,
        width: w,
        height: h,
        progress: STORY_BRIDGE.handoffProgress * eased,
        time: t,
      });
    }
  }

  // ---------- the clock ----------
  function loop(nowMs) {
    if (stopped) return;
    const dt = lastFrame ? Math.min(phishingPaused ? .25 : .05, (nowMs - lastFrame) / 1000) : 0;
    lastFrame = nowMs;
    if (phase === 'count') {
      countdown -= dt;
      if (countdown <= 0) {
        phase = 'live';
        activeTurnIndex = currentTurn().index;
        root.classList.add('is-turn-live');
        syncTurnUi();
        syncCards();
        say(`نوبت ${currentTurn().playerName}؛ شروع کنید!`, 1100);
        sfx.play('jump2');
      }
    } else if (phase === 'live') {
      if (phishingPaused) {
        advancePhishing(dt);
      } else {
        market.step(dt);
        seconds -= dt;
        const nextTurn = currentTurn();
        const turnChanged = nextTurn.index !== activeTurnIndex;
        traders.forEach((t) => {
          if (t.position) t.position.age += dt;
        });
        // Check a final-price liquidation before settling the outgoing player's position.
        traders.forEach((t) => {
          tickLock(t, dt);
          if (!checkLiquidation(t, price())) return;
          reenter(t);
          sfx.play('roar');
          say(`${t.name} مارجین کال شد 💀 · ${fa(DUEL.reentry)} دلار واریز شد`, 2100);
        });
        let turnPositionClosed = false;
        if (turnChanged) {
          const endingPlayer = seats[activeTurnIndex % seats.length];
          const endingTrader = traderOf(endingPlayer.id);
          const done = endingTrader?.position ? settleTurnPosition(endingTrader, price()) : null;
          if (done) {
            turnPositionClosed = true;
            sfx.play(done.pnl >= 0 ? 'chime' : 'hit');
          }
          activeTurnIndex = nextTurn.index;
          syncCards();
          syncTurnUi();
          say(turnPositionClosed
            ? `${endingPlayer.name}: موقعیت در پایان نوبت بسته شد · نوبت ${nextTurn.playerName}`
            : `نوبت ${nextTurn.playerName}`, 1100);
        }
        // A final safety cap catches any stale position, while normal play settles it at the turn boundary.
        let fallbackPositionClosed = false;
        traders.forEach((t) => {
          if (!t.position || !tradeExpired(t.position)) return;
          const done = closePosition(t, price());
          if (!done) return;
          fallbackPositionClosed = true;
          sfx.play(done.pnl >= 0 ? 'chime' : 'hit');
        });
        if (phishingState === 'waiting' && DUEL.seconds - seconds >= PHISHING_EVENT.atSeconds) showPhishingOffer();
        syncSignalMonitor(DUEL.seconds - seconds);
        clockValue.textContent = fa(Math.max(0, Math.ceil(seconds)));
        clockEl.classList.toggle('is-low', seconds <= 10);
        clockEl.style.setProperty('--p', (Math.max(0, seconds) / DUEL.seconds).toFixed(3));
        if (fallbackPositionClosed && !turnChanged) syncCards();
        if (nowMs - uiAt > 80) { uiAt = nowMs; syncCards(); syncTurnUi(); }
        if (seconds <= 0) {
          seconds = 0;
          clockValue.textContent = '۰';
          if (phishingState === 'waiting') showPhishingOffer();
        }
      }
    }
    if (toastUntil && nowMs > toastUntil) {
      toastEl.classList.remove('is-on');
      toastUntil = 0;
    }
    const held = signalAnomalyActive && DUEL.seconds - seconds > 20;
    if (!held && !(phishingState === 'opened' && phishingElapsed > 1.2)) draw(nowMs);
    frame = requestAnimationFrame(loop);
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.floor(innerWidth * dpr));
    const height = Math.max(1, Math.floor(innerHeight * dpr));
    canvas.width = width;
    canvas.height = height;
    routeCanvas.width = width;
    routeCanvas.height = height;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    routeCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function reveal(quick = false) {
    phase = 'done';
    window.clearTimeout(departureTimer);
    departureTimer = 0;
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
  root.addEventListener('click', onPhishingAction);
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
      turn: currentTurn(),
      incident: { state: phishingState, paused: phishingPaused, safeSteps: phishingSafeSteps },
      price: price(),
      traders: traders.map((t) => ({
        id: t.id,
        equity: Math.round(equityOf(t, price())),
        leverage: t.leverage,
        position: t.position ? t.position.side : null,
        liquidated: t.liquidated,
        wipes: t.wipes,
      })),
    }),
  };
}
