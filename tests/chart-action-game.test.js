import test from 'node:test';
import assert from 'node:assert/strict';
import { CHART_GAME_RULES } from '../src/chart-action-game.js';
import { readFile } from 'node:fs/promises';

test('night-shift goal is to clear a finite ticket queue within the shift', () => {
  assert.deepEqual(CHART_GAME_RULES, { ticketsToClear: 10, lives: 3, seconds: 50 });
});

test('the birthday mini-game includes support tickets, golden replies, hazards, and the requested finish', async () => {
  const source = await readFile(new URL('../src/chart-action-game.js', import.meta.url), 'utf8');
  assert.match(source, /شیفتِ شب/);
  assert.match(source, /پاسخ‌های آماده‌ی طلایی/);
  assert.match(source, /لینک‌های مشکوک و رباتِ تیکت‌بارون/);
  assert.match(source, /صف صفر شد!/);
  assert.match(source, /شیفت تمومه—تولدت مبارک/);
  assert.match(source, /drawRunner\(pairCenter \+ 18/);
  assert.match(source, /ArrowLeft/);
});
