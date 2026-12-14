import test from 'node:test';
import assert from 'node:assert/strict';
import { CHART_GAME_RULES } from '../src/chart-action-game.js';

test('the chart action game has a short, achievable birthday challenge', () => {
  assert.deepEqual(CHART_GAME_RULES, { targetStars: 8, lives: 3, seconds: 45 });
});

test('the action game is integrated without financial-market claims', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../src/chart-action-game.js', import.meta.url), 'utf8');
  assert.match(source, /catch candle targets|نشان‌های طلایی/);
  assert.match(source, /از نویزهای بنفش جاخالی بده/);
  assert.match(source, /ساختگی‌اند؛ هیچ پیش‌بینی قیمت یا سیگنال معامله‌ای/);
  assert.match(source, /pointerdown/);
  assert.match(source, /ArrowUp/);
});
