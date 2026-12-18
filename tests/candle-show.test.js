import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CANDLE_TIMING, WALL_CANDLE_COUNT, candleLitAt } from '../src/candle-show.js';

// «هزار شمع» is the birthday hall's show: the order of its beats is the whole idea, so it is held here.

test('the wall candles light in order, from the nearest to the farthest, one after another', () => {
  let prev = -Infinity;
  for (let i = 0; i < WALL_CANDLE_COUNT; i += 1) {
    const at = candleLitAt(i);
    assert.ok(at > prev, `candle ${i} lights at ${at}, not after ${prev}`);
    prev = at;
  }
});

test('the beats come in order: dark, candles, cake, words, veil, end', () => {
  const lastWall = candleLitAt(WALL_CANDLE_COUNT - 1);
  assert.ok(CANDLE_TIMING.darkEnd <= candleLitAt(0));
  assert.ok(lastWall < CANDLE_TIMING.cakeLit, 'the cake is lit after the wall candles');
  assert.ok(CANDLE_TIMING.cakeLit < CANDLE_TIMING.reveal, 'the words come after the cake is lit');
  assert.ok(CANDLE_TIMING.reveal < CANDLE_TIMING.veilOut, 'the veil lifts after the words appear');
  assert.ok(CANDLE_TIMING.starsEnd <= CANDLE_TIMING.end, 'the stars have settled before the camera is handed back');
  assert.ok(CANDLE_TIMING.veilOut <= CANDLE_TIMING.end);
});

test('the show is started only for the nocturnal edition, once the front door has opened', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /candleShow = edition\.id === 'nocturnal-think' \? createCandleShow\(scene\) : null/);
  assert.match(main, /candleShow\.start\(camera, t\)/);
  assert.match(main, /world\.frontDoorOpen\) candleShow\.start/);
});
