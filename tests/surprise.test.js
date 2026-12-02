import test from 'node:test';
import assert from 'node:assert/strict';
import { inSurpriseZone, surpriseReady, glitchLevel, glitchFrame, seeded, GLITCH_SECONDS, BLACKOUT_AT } from '../src/surprise.js';
import { LAYOUT } from '../src/world.js';

test('the surprise waits for the end of the hall: not the garden, not the photo room, not the middle', () => {
  assert.equal(inSurpriseZone(0, 19), false); // spawn, in the garden
  assert.equal(inSurpriseZone(0, -20), false); // the middle of the hall
  assert.equal(inSurpriseZone(-6, -33), false); // west of the hall wall
  assert.equal(inSurpriseZone(0, -32), true);
  assert.equal(inSurpriseZone(3.5, -36), true);
  // it starts before the letter's own prompt, which begins 3.2 m in front of the envelope
  assert.ok(-31 > LAYOUT.envelope.z + 3.2);
  assert.ok(inSurpriseZone(0, LAYOUT.envelope.z + 3.3));
});

test('it is shown once, only while nothing else has the screen', () => {
  const base = { started: true, forgiven: false, running: false, inZone: true, busy: false };
  assert.equal(surpriseReady(base), true);
  assert.equal(surpriseReady({ ...base, forgiven: true }), false);
  assert.equal(surpriseReady({ ...base, running: true }), false);
  assert.equal(surpriseReady({ ...base, busy: true }), false);
  assert.equal(surpriseReady({ ...base, inZone: false }), false);
  assert.equal(surpriseReady({ ...base, started: false }), false);
});

test('the glitch hiccups, then gets worse, then the screen goes black before the photo', () => {
  assert.ok(glitchLevel(0.05) < 0.1);
  assert.ok(glitchLevel(0.15) > glitchLevel(0.3), 'a hiccup, then quiet');
  for (let t = 0.6; t < 2.1; t += 0.1) assert.ok(glitchLevel(t + 0.1) >= glitchLevel(t) - 1e-9, `worse at ${t}`);
  assert.equal(glitchLevel(2.2), 1);
  assert.ok(BLACKOUT_AT < GLITCH_SECONDS && GLITCH_SECONDS - BLACKOUT_AT >= 0.3, 'a moment of black');
  const r = seeded(7);
  assert.equal(glitchFrame(1.0, r).black, false);
  const black = glitchFrame(BLACKOUT_AT + 0.1, r);
  assert.equal(black.black, true);
  assert.equal(black.noise, 0);
  // the worst of it really is worse: more torn bands and more shake than the start
  const avg = (t, key) => { const rr = seeded(3); let n = 0; for (let i = 0; i < 200; i++) { const f = glitchFrame(t, rr); n += key === 'bands' ? f.bands.length : Math.abs(f.shakeX); } return n / 200; };
  assert.ok(avg(2.2, 'bands') > avg(0.7, 'bands') * 2);
  assert.ok(avg(2.2, 'shake') > avg(0.7, 'shake') * 2);
});
