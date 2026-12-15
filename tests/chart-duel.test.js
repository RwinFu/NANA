import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  DUEL, DUEL_PLAYERS, createMarket, createTrader, openPosition, closePosition,
  checkLiquidation, pnlOf, equityOf, liquidationPrice, winnerOf, notionalOf, createRng, tradeExpired,
  reenter, tickLock, CHART, chartSlotCount, layoutChartCandles, chartPriceDomain, createChartMarket,
  drawCryptoChart,
} from '../src/chart-duel.js';

// «چارتِ شب» is the birthday page's opening game: two friends trade one seeded chart. The screen is canvas
// and DOM, but everything that decides the duel is pure, and these tests replay it under node -- the walk
// from its seed, a position's profit, and the price a wick has to reach to take somebody out.

const source = await readFile(new URL('../src/chart-duel.js', import.meta.url), 'utf8');

function recordingContext() {
  const strokeWidths = [];
  const state = { lineWidth: 1, lineDash: [] };
  const gradient = { addColorStop() {} };
  const ctx = new Proxy(state, {
    get(target, key) {
      if (key === 'createLinearGradient' || key === 'createRadialGradient') return () => gradient;
      if (key === 'measureText') return (text) => ({ width: String(text).length * 5 });
      if (key === 'setLineDash') return (dash) => { target.lineDash = dash; };
      if (key === 'stroke') return () => { strokeWidths.push(target.lineWidth); };
      if (key in target) return target[key];
      return () => {};
    },
    set(target, key, value) { target[key] = value; return true; },
  });
  return { ctx, strokeWidths };
}

test('the rules are one short shift, and leverage only ever goes up', () => {
  assert.equal(DUEL.seconds, 60);
  assert.equal(DUEL.startEquity, 1000);
  assert.deepEqual([...DUEL.leverages], [1, 2, 5, 10, 20]);
  for (let i = 1; i < DUEL.leverages.length; i += 1) {
    assert.ok(DUEL.leverages[i] > DUEL.leverages[i - 1], 'the leverage ladder is not ascending');
  }
  assert.equal(DUEL_PLAYERS.length, 2, 'the duel is not between the two of them');
});

test('both friends play at the same time, on their own keys and their own deck', () => {
  const keys = DUEL_PLAYERS.map((p) => p.keys);
  const all = keys.flatMap((k) => Object.values(k));
  assert.equal(new Set(all).size, all.length, 'the two players share a key');
  for (const k of keys) {
    for (const action of ['buy', 'sell', 'close', 'leverage']) {
      assert.ok(k[action], `a player has no key for ${action}`);
    }
  }
});

test('the seeded walk is the same market on every machine', () => {
  const run = (seed) => {
    const m = createMarket({ seed });
    for (let i = 0; i < 60 * 30; i += 1) m.step(1 / 30);
    return m;
  };
  const a = run(1234);
  const b = run(1234);
  assert.equal(a.price, b.price, 'the same seed drew two different markets');
  assert.deepEqual(a.candles.at(-1), b.candles.at(-1));
  assert.notEqual(run(1235).price, a.price, 'the seed does nothing');
  // sixty seconds of two-second candles: thirty of them, plus the one it opens on
  assert.equal(a.candles.length, 1 + Math.floor(DUEL.seconds / DUEL.candleSeconds));
  // the walk stays positive: a price below zero would break every piece of arithmetic downstream
  assert.ok(a.candles.every((c) => c.l > 0), 'the price went negative');
});

test('a chart keeps fixed-width slots and right-aligns early candles', () => {
  const width = 1400;
  const slots = chartSlotCount(width);
  const three = [
    { o: 100, h: 101, l: 99, c: 100.5 },
    { o: 100.5, h: 101.2, l: 100, c: 100.2 },
    { o: 100.2, h: 100.8, l: 99.8, c: 100.6 },
  ];
  const early = layoutChartCandles(three, 0, width, slots);
  assert.equal(early.length, 3);
  assert.ok(Math.abs((early[1].x - early[0].x) - width / slots) < 1e-9);
  assert.ok(early[0].x > width - (early.length * width) / slots, 'new candles were stretched across the whole plot');
  assert.equal(early.at(-1).index, 2);
  const full = layoutChartCandles(Array.from({ length: slots + 8 }, (_, i) => ({ c: i })), 0, width, slots);
  assert.equal(full.length, slots);
  assert.equal(full[0].index, 8, 'old candles did not scroll off the left edge');
});

test('a chart scale has readable minimum range and includes live price plus wicks', () => {
  const flat = [{ o: 67_250, h: 67_250, l: 67_250, c: 67_250 }];
  const compact = chartPriceDomain(flat, 67_250);
  assert.ok(compact.max - compact.min >= 67_250 * CHART.minRangeFraction * (1 + 2 * CHART.rangePadding));
  assert.ok(compact.min < 67_250 && compact.max > 67_250);

  const domain = chartPriceDomain([{ o: 100, h: 108, l: 96, c: 105 }], 110);
  assert.ok(domain.min < 96 && domain.max > 110, 'the chart clipped a wick or the current quote');
});

test('the demo exchange tape has seeded history, synthetic volume, and no gap at the open', () => {
  const a = createChartMarket({ seed: 481 });
  const b = createChartMarket({ seed: 481 });
  assert.equal(a.history.length, Math.ceil(CHART.historySeconds / DUEL.candleSeconds));
  assert.ok(a.history.length >= CHART.maxSlots, 'the exchange starts without a full chart window');
  assert.deepEqual(a.history, b.history);
  assert.ok(a.history.some((candle) => candle.v > 0), 'volume bars have no volume');
  assert.ok(a.history.every((candle) => [candle.o, candle.h, candle.l, candle.c, candle.v].every(Number.isFinite)));
  assert.equal(a.history.at(-1).c, a.market.candles[0].o, 'the live feed starts with a price gap');
  assert.equal(a.market.price, a.history.at(-1).c);
});

test('the renderer strokes exchange lines at chart scale, never candle-width scale', () => {
  const { ctx, strokeWidths } = recordingContext();
  const candles = Array.from({ length: 3 }, (_, i) => ({
    o: 100 + i * 0.2, h: 101 + i * 0.2, l: 99 + i * 0.2, c: 100.4 + i * 0.2, v: i + 1,
  }));
  const layout = drawCryptoChart(ctx, {
    frame: { left: 0, right: 1400, top: 0, bottom: 400 },
    candles,
    currentPrice: 100.8,
  });
  assert.equal(layout.slots.length, 3);
  assert.ok(strokeWidths.length > 0);
  assert.ok(strokeWidths.every((width) => width <= 2), `a chart stroke was ${Math.max(...strokeWidths)}px wide`);
});

test('the last seconds are the wild ones', () => {
  const m = createMarket({ seed: 99 });
  const prices = [];
  for (let i = 0; i < 60 * 30; i += 1) {
    m.step(1 / 30);
    prices.push(m.price);
  }
  const range = (from, to) => {
    const slice = prices.slice(from, to);
    return Math.max(...slice) - Math.min(...slice);
  };
  const opening = range(0, 300); // the first ten seconds
  const closing = range(prices.length - 300, prices.length); // the last ten
  assert.ok(closing > opening, 'the finish is not more volatile than the open');
});

test('the same three multiply: margin, leverage, and the move', () => {
  assert.equal(notionalOf(1000, 10), 10000);
  const position = { side: 1, entry: 100, leverage: 10, notional: 10000 };
  assert.equal(pnlOf(position, 110), 1000, 'a long ignores the move');
  assert.equal(pnlOf({ ...position, side: -1 }, 110), -1000, 'a short goes the wrong way');
  assert.equal(pnlOf(null, 110), 0);
});

test('the liquidation price is one over the leverage away, and it is where a wick finds you', () => {
  assert.equal(liquidationPrice({ side: 1, entry: 100, leverage: 10 }), 90);
  assert.equal(liquidationPrice({ side: -1, entry: 100, leverage: 10 }), 110);
  assert.equal(liquidationPrice({ side: 1, entry: 100, leverage: 1 }), 0);
  assert.equal(liquidationPrice(null), null);

  const trader = createTrader('her');
  assert.equal(trader.equity, DUEL.startEquity);
  openPosition(trader, 1, 100, 10);
  assert.equal(trader.equity, 0, 'the money is not in the trade');
  assert.equal(equityOf(trader, 90), 0);
  assert.equal(checkLiquidation(trader, 90.5), false, 'a position died above its liquidation price');
  assert.equal(checkLiquidation(trader, 89.9), true, 'a wick through the liquidation price did not take her out');
  assert.equal(trader.equity, 0);
  assert.equal(trader.liquidated, true);
  assert.equal(trader.position, null);
  assert.equal(openPosition(trader, 1, 100, 20), false, 'a liquidated trader can open again');
});

test('one position at a time, all of the money in it, and closing keeps what it made', () => {
  const trader = createTrader('him');
  assert.equal(openPosition(trader, 1, 100, 10), true);
  assert.equal(openPosition(trader, -1, 100, 1), false, 'a second position was allowed');
  assert.equal(equityOf(trader, 105), 1500);
  const done = closePosition(trader, 105);
  assert.deepEqual(done, { pnl: 500, equity: 1500 });
  assert.equal(trader.equity, 1500);
  assert.equal(trader.position, null);
  assert.equal(openPosition(trader, -1, 100, 1), true, 'she cannot trade again after closing');

  // and a close can never leave the trader in debt: the loss stops at the margin
  const losing = createTrader('her');
  openPosition(losing, 1, 100, 20);
  assert.equal(closePosition(losing, 94).equity, 0);
});

test('a trade lives twelve seconds and then closes itself', () => {
  // Without a clock on the position, the winning move is to open once at the top of the range, walk away
  // and let the rest of the minute happen -- one lottery ticket instead of four decisions.
  assert.equal(DUEL.tradeSeconds, 12);
  const trader = createTrader('her');
  openPosition(trader, 1, 100, 5);
  assert.equal(trader.position.age, 0);
  trader.position.age = 11.9;
  assert.equal(tradeExpired(trader.position), false, 'a trade expired early');
  trader.position.age = 12;
  assert.equal(tradeExpired(trader.position), true, 'a trade outlived its twelve seconds');
  assert.equal(tradeExpired(null), false);
  assert.match(source, /t\.position\.age \+= dt/, 'the position is never aged');
  assert.match(source, /closePosition\(t, price\(\)\)/, 'an expired trade is not closed at market');
});

test('a wipe-out is a deposit, not the end of the round', () => {
  // Fifty seconds of watching would be worse than losing: a wiped trader is back with a fifth of the money
  // (and a short lock, so the deck cannot be mashed back into the same wick).
  assert.equal(DUEL.reentry, 200);
  assert.ok(DUEL.reentry > 0 && DUEL.reentry < DUEL.startEquity, 'the deposit is not a real penalty');

  const trader = createTrader('her');
  openPosition(trader, 1, 100, 20);
  assert.equal(checkLiquidation(trader, 94), true);
  assert.equal(trader.liquidated, true);
  reenter(trader);
  assert.equal(trader.wipes, 1);
  assert.equal(trader.equity, DUEL.reentry);
  assert.equal(openPosition(trader, 1, 100, 2), false, 'a wiped trader traded through the lock');
  tickLock(trader, DUEL.reentryAfter - 0.5);
  assert.equal(trader.liquidated, true);
  tickLock(trader, 1);
  assert.equal(trader.liquidated, false, 'the lock never cleared');
  assert.equal(trader.lock, 0);
  assert.equal(openPosition(trader, 1, 100, 2), true, 'the deck did not come back');
  assert.equal(trader.margin, DUEL.reentry);
});

test('the round has a winner, and a tie has none', () => {
  const a = createTrader('her');
  const b = createTrader('him');
  assert.equal(winnerOf(a, b, 100), null, 'a tie picked a winner');
  a.equity = 1200;
  assert.equal(winnerOf(a, b, 100), 'her');
  b.equity = 1400;
  assert.equal(winnerOf(a, b, 100), 'him');
});

test('the winner guides both friends home along the final chart signal', () => {
  assert.match(source, /onPersonSelect\(winner \|\| seats\[0\]\.id\)/, 'the winner (or tie fallback) still selects the lead');
  assert.match(source, /مسیریابِ امشب/, 'the winner is not named as tonight\'s wayfinder');
  assert.match(source, /هم کنارش می‌ماند/, 'the other friend is not kept in the story');
  assert.match(source, /ردِ نور را دنبال کنیم/, 'the result card has no story-bridge action');
  assert.match(source, /STORY_BRIDGE\.handoffProgress/, 'the route does not hand off to the castle flight');
  assert.match(source, /یه بار دیگه/, 'the result card cannot be played again');
  assert.match(source, /ARIA|aria-label/, 'the game has no label');
  assert.match(source, /localStorage/, 'the night has no record');
  assert.doesNotMatch(source, /fetch\(|XMLHttpRequest|https?:\/\//, 'the chart reaches the network');
});

test('the random generator is seeded, not `Math.random`', () => {
  const a = createRng(7);
  const b = createRng(7);
  for (let i = 0; i < 20; i += 1) assert.equal(a(), b());
  assert.doesNotMatch(source.slice(0, source.indexOf('export function createChartDuel')), /Math\.random/, 'the walk is not seeded');
});
