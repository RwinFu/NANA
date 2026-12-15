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
import { STORY_BRIDGE, drawStoryRoute } from './story-bridge.js';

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
  // Volume is display-only and has its own stream, so adding chart texture can never change the market walk.
  const volumeRng = createRng((Number(seed) || 1) ^ 0xa5a55a5a);
  let price = start;
  let elapsed = 0;
  let sinceCandle = 0;
  const candles = [{ o: start, h: start, l: start, c: start, v: 0 }];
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
      candle.v += (0.25 + volumeRng() ** 2 * 3.3 + Math.abs(shock) * 1.8) * h;
      if (sinceCandle >= candleSeconds) {
        sinceCandle -= candleSeconds;
        candles.push({ o: price, h: price, l: price, c: price, v: 0 });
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
export function drawCryptoChart(ctx, { frame, candles, currentPrice, positions = [], dim = false } = {}) {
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
    const colour = up ? '#39c98a' : '#f0617a';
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

export function createChartDuel({ onDone = () => {}, onDeparture = () => {}, onPersonSelect = () => {}, seed = DUEL.seed } = {}) {
  const root = document.createElement('section');
  root.className = 'candle-game chart-duel';
  root.setAttribute('aria-label', 'چارت شب؛ معامله‌ی دونفره');
  root.innerHTML = `
    <canvas class="candle-sky" aria-label="چارت قیمت؛ کندل‌های سبز و قرمز"></canvas>
    <canvas class="duel-route" aria-hidden="true"></canvas>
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

  const canvas = root.querySelector('.candle-sky');
  const ctx = canvas.getContext('2d');
  const routeCanvas = root.querySelector('.duel-route');
  const routeCtx = routeCanvas.getContext('2d');
  const panel = root.querySelector('#duel-panel');
  const cardsEl = root.querySelector('#duel-cards');
  const decksEl = root.querySelector('#duel-decks');
  const clockEl = root.querySelector('#duel-clock');
  const clockValue = root.querySelector('#duel-clock-value');
  const toastEl = root.querySelector('#duel-toast');

  const seats = DUEL_PLAYERS;
  let phase = 'title'; // title → count → live → over → departure
  let seconds = DUEL.seconds;
  let countdown = DUEL.countdown;
  let sessionMarket = createChartMarket({ seed });
  let market = sessionMarket.market;
  let chartHistory = sessionMarket.history;
  let traders = seats.map((s) => createTrader(s.id));
  let round = 1;
  let winner = null;
  let frame = 0;
  let lastFrame = 0;
  let uiAt = 0;
  let toastUntil = 0;
  let lastPricePoint = null;
  let departureStartedAt = null;
  let departureOrigin = null;
  let departureTimer = 0;
  let departureLocked = false;
  let stopped = false;

  const traderOf = (id) => traders.find((t) => t.id === id);
  const price = () => market.price;

  // A still sky, seeded with the round so it does not become a new constellation on every frame.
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
      <p class="candle-kicker">آزمونِ ورودی</p>
      <div class="candle-emblem" aria-hidden="true">📈</div>
      <h1>چارتِ شب</h1>
      <p class="candle-copy">راهِ خانه‌ی خاطره‌ها پشتِ یک سیگنالِ گمشده پنهان شده؛ مسیرش را در شصت ثانیه پیدا کنید. هر نفر با هزار دلار شروع می‌کند؛ لوریج تا ×۲۰ سود و خطر را بیشتر می‌کند.</p>
      <div class="duel-keys">
        ${seats.map((s) => `<div style="--seat:${s.colour}">${faceMarkup(s.id, s.name)}<strong>${s.name}</strong><span>${s.hint}</span></div>`).join('')}
      </div>
      <ul class="duel-rules">
        <li>حداکثر لوریج ×۲۰</li>
        <li>۱۲ ثانیه عمر هر معامله</li>
        <li>پس از لیکویید: ۲۰۰ دلار واریز</li>
        <li>برنده: سرمایه‌ی بیشتر</li>
      </ul>
      <p class="duel-hint">روی گوشی هر کس دکمه‌های سمت خودش را می‌زند؛ هر دو هم‌زمان بازی می‌کنید.</p>
      <button type="button" class="candle-primary" data-act="start">شروع معامله ✦</button>`;
    panel.querySelector('[data-act="start"]').addEventListener('click', start);
    syncCards();
  }

  function start() {
    traders = seats.map((s) => createTrader(s.id));
    sessionMarket = createChartMarket({ seed: seed + (round - 1) * 7919 });
    market = sessionMarket.market;
    chartHistory = sessionMarket.history;
    seconds = DUEL.seconds;
    countdown = DUEL.countdown;
    winner = null;
    lastPricePoint = null;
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

  function beginDeparture() {
    if (departureLocked || phase !== 'over') return;
    departureLocked = true;
    phase = 'departure';
    departureStartedAt = performance.now();
    departureOrigin = lastPricePoint
      ? { x: lastPricePoint.x / Math.max(1, innerWidth), y: lastPricePoint.y / Math.max(1, innerHeight) }
      : { x: 0.82, y: 0.45 };
    root.classList.add('is-departing');
    panel.querySelectorAll('button').forEach((button) => { button.disabled = true; });
    sfx.play('chime');
    onDeparture();

    departureTimer = window.setTimeout(() => {
      departureTimer = 0;
      if (stopped) return;
      onDone(false, { origin: departureOrigin, progress: STORY_BRIDGE.handoffProgress });
    }, STORY_BRIDGE.preludeMs);
  }

  function end() {
    phase = 'over';
    decksEl.hidden = true;
    clockEl.hidden = true;
    const p = price();
    winner = winnerOf(traders[0], traders[1], p);
    const values = traders.map((t) => equityOf(t, p));
    const lead = winner ? traderOf(winner) : null;
    const companion = lead ? traders.find((t) => t.id !== lead.id) : null;
    // The winner is tonight's wayfinder; both friends still enter the house together.
    onPersonSelect(winner || seats[0].id);
    panel.hidden = false;
    const both = traders.every((t) => t.liquidated);
    const wiped = traders.filter((t) => t.wipes > 0).map((t) => `${t.name} ${fa(t.wipes)} بار`).join(' و ');
    const wipeNote = wiped ? ` (${wiped} لیکویید شدند.)` : '';
    const line = both
      ? `هر دو مارجین کال شدید، اما هیچ‌کس از مسیر جا نمی‌ماند؛ با هم راهیِ خانه‌ی خاطره‌ها می‌شوید.${wipeNote}`
      : winner
        ? `${lead.name} نشانه‌ی راه را پیدا کرد؛ ${companion.name} هم کنارش می‌ماند. هر دو با هم راهیِ خانه‌ی خاطره‌ها می‌شوید.${wipeNote}`
        : `امتیازها برابر شد؛ ${traders[0].name} و ${traders[1].name} دو نشانه‌ی یک مسیر را با هم پیدا کردند.${wipeNote}`;
    const record = saveRecord(traders, p);
    const heroIndex = lead ? traders.indexOf(lead) : -1;
    const heroSeat = heroIndex >= 0 ? seats[heroIndex] : null;
    const crown = heroSeat
      ? `<div class="duel-victory" style="--seat:${heroSeat.colour}">
           <span class="duel-victory-frame">${faceMarkup(lead.id, lead.name)}<i class="duel-victory-crown" aria-hidden="true">♛</i></span>
           <div class="duel-victory-text">
             <small>مسیریابِ امشب</small>
             <strong>${lead.name}</strong>
             <span dir="ltr">${fa(values[heroIndex])} $</span>
           </div>
         </div>`
      : `<div class="duel-victory is-pair">
           ${traders.map((t, i) => `<span class="duel-victory-frame" style="--seat:${seats[i].colour}">${faceMarkup(t.id, t.name)}</span>`).join('')}
           <div class="duel-victory-text"><small>با هم راه می‌افتید</small><strong>${both ? 'هیچ‌کس جا نمی‌ماند' : 'دو نشانه، یک راه'}</strong><span dir="ltr">${fa(values[0])} $</span></div>
         </div>`;
    panel.innerHTML = `
      <p class="candle-kicker">نشانه‌ی راه پیدا شد</p>
      ${crown}
      <h2>${both ? 'با هم به خانه می‌روید' : winner ? `${lead.name}، مسیریابِ امشب` : 'دو نشانه، یک راه'}</h2>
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
      <button type="button" class="candle-primary" data-act="continue">ردِ نور را دنبال کنیم ✦</button>
      <button type="button" class="candle-secondary" data-act="again">یه بار دیگه</button>`;
    panel.querySelector('[data-act="continue"]').addEventListener('click', beginDeparture);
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

  // ---------- the two score cards and close rings ----------
  function syncCards() {
    const p = price();
    const values = traders.map((t) => equityOf(t, p));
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
      const left = t.position ? Math.max(0, Math.min(1, 1 - t.position.age / DUEL.tradeSeconds)) : 0;
      const ring = decksEl.querySelector(`[data-ring="${t.id}"]`);
      if (ring) {
        ring.style.setProperty('--left', left.toFixed(3));
        ring.classList.toggle('is-on', !!t.position);
      }
      const label = decksEl.querySelector(`[data-label="${t.id}"]`);
      if (label) label.textContent = t.position
        ? `بستن ${fa(Math.max(0, Math.ceil(DUEL.tradeSeconds - t.position.age)))}`
        : 'بستن';
      decksEl.querySelectorAll(`[data-who="${t.id}"]`).forEach((btn) => {
        btn.classList.toggle('is-live', !!t.position && btn.dataset.act === 'close');
        const lock = btn.dataset.act === 'buy' || btn.dataset.act === 'sell' || btn.dataset.act === 'close';
        btn.disabled = t.liquidated || (lock && (t.position ? btn.dataset.act !== 'close' : btn.dataset.act === 'close'));
      });
    });
  }

  // ---------- the screen, once per frame ----------
  function area() {
    const w = innerWidth;
    const h = innerHeight;
    const top = Math.max(84, h * 0.155);
    const bottom = Math.max(top + 150, h - Math.max(178, h * 0.27));
    return { left: 10, right: Math.max(90, w - 10), top, bottom };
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
    const chartLayout = drawCryptoChart(ctx, {
      frame: a,
      candles: view.candles,
      currentPrice: view.price,
      positions,
      dim: phase === 'title',
    });
    if (chartLayout) lastPricePoint = { x: chartLayout.plotRight, y: chartLayout.currentY };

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

    if (departureStartedAt !== null && departureOrigin) {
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
