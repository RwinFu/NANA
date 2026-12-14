import test from 'node:test';
import assert from 'node:assert/strict';
import { CANDLE_PATTERNS, candleKey, candleLabel } from '../src/candle-game.js';

test('the birthday candlestick puzzle has three finite visual patterns', () => {
  assert.equal(CANDLE_PATTERNS.length, 3);
  for (const pattern of CANDLE_PATTERNS) {
    assert.equal(pattern.length, 3);
    for (const candle of pattern) {
      assert.ok(['up', 'down'].includes(candle.direction));
      assert.ok(['short', 'tall'].includes(candle.size));
    }
  }
});

test('candle matching is based only on direction and relative height, not market advice', () => {
  assert.equal(candleKey({ direction: 'up', size: 'short' }), 'up:short');
  assert.equal(candleLabel({ direction: 'down', size: 'tall' }), 'قرمز بلند');
});
