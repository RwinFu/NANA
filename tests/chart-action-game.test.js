import test from 'node:test';
import assert from 'node:assert/strict';
import { CHART_GAME_RULES } from '../src/chart-action-game.js';
import { readFile } from 'node:fs/promises';

// The night shift is the birthday page's opening game, and it is a gift's opening: it runs for half a
// minute, it cannot be lost, and the friend beside her really does take tickets off the queue. These are
// the rules the copy, the HUD and the ending all read; a change to any of them should be deliberate.

const source = await readFile(new URL('../src/chart-action-game.js', import.meta.url), 'utf8');

test('one short shift: a finite queue, three chances, thirty seconds', () => {
  assert.deepEqual(CHART_GAME_RULES, {
    ticketsToClear: 10,
    lives: 3,
    livesBackAfter: 6,
    seconds: 30,
    assistEvery: 4,
  });
  assert.ok(CHART_GAME_RULES.seconds <= 30, 'the opening game is longer than half a minute');
});

test('the shift cannot be lost', () => {
  // No losing card anywhere: the old «ربات‌ها خیلی تند بودن» screen is gone, and nothing calls the old
  // end(false). A hazard takes a chance, the run slows while she has none, and the chances come back.
  assert.doesNotMatch(source, /ربات‌ها خیلی تند بودن/, 'the birthday page can still show a regression screen');
  assert.doesNotMatch(source, /end\(false\)/, 'something still ends the shift as a failure');
  assert.doesNotMatch(source, /try<\/button>/, 'the losing card survived');
  assert.match(source, /end\('timeup'\)/, 'running out of time does not open a card of its own');
  assert.match(source, /lives = Math\.max\(0, lives - 1\)/, 'a hazard takes a chance');
  assert.match(source, /recoverTimer = CHART_GAME_RULES\.livesBackAfter/, 'a lost chance never comes back');
  assert.match(source, /const pace = lives === 0 \? 220 : 340/, 'out of chances the run does not slow');
});

test('both endings lead on to the house, and the winning one says so', () => {
  // The way on is the front button in both cards; retrying is the quiet one, and only on the clock card.
  assert.match(source, /صف صفر شد!/);
  assert.match(source, /شیفت تمومه—تولدت مبارک/);
  assert.match(source, /حالا بریم خونه/);
  assert.match(source, /بریم جشن تولد ✧/);
  assert.match(source, /بریم جشن تولد؟/);
  const from = source.indexOf('شیفت تموم شد');
  const timeup = source.slice(from, source.indexOf('sfx.play(won', from));
  assert.match(timeup, /data-action="continue"/, 'the clock card has no way on');
  // the way on is the primary button; retrying is the quiet one after it
  assert.match(timeup, /candle-primary[^>]*data-action="continue"/, 'the clock card leads with retrying');
  assert.match(timeup, /candle-secondary[^>]*data-action="retry"/, 'retrying is not the quiet button');
});

test('the friend beside her takes tickets herself', () => {
  assert.match(source, /function tryAssist\(/, 'the second runner only decorates the lane');
  assert.match(source, /assistTimer -= dt/, 'the friend never gets a turn');
  assert.match(source, /item\.lane !== lane/, 'the friend takes the ticket out of her own hands');
  assert.match(source, /otherName\(\)/, 'the toast does not say who helped');
  assert.match(source, /one of the two names|مهشید|فاطمه/, 'the pair is not in the copy');
  assert.match(source, /drawRunner\(pairCenter \+ 18/, 'the pair is no longer drawn together');
});

test('there is sound on what happens', () => {
  assert.match(source, /sfx\.play\('spark'\)/, 'a ticket makes no sound');
  assert.match(source, /sfx\.play\('hit'\)/, 'hitting a robot makes no sound');
  assert.match(source, /sfx\.play\(won \? 'chime' : 'jump2'\)/, 'the ending makes no sound');
});

test('the game still asks which of the two is playing, and still works with a finger or the keys', () => {
  assert.match(source, /onPersonSelect\(selected\)/, 'the choice of friend no longer reaches the house');
  assert.match(source, /ArrowLeft/);
  assert.match(source, /pointerdown/, 'the lanes cannot be tapped');
  assert.match(source, /data-player/, 'the two cards are gone');
});
