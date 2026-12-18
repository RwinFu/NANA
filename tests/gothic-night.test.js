import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SNOW_LAYERS } from '../src/gothic-night.js';

// The gothic night is the birthday house's own dressing. These tests hold its budget and its boundary:
// it must only be added to the nocturnal edition, and the snowfall must stay inside a sensible draw budget.

test('the snowfall stays within a modest particle budget', () => {
  const total = SNOW_LAYERS.far + SNOW_LAYERS.near + SNOW_LAYERS.glints;
  assert.ok(total <= 4000, `snowfall has ${total} points, over the 4000 budget`);
  assert.ok(SNOW_LAYERS.near < SNOW_LAYERS.far, 'the near flakes are fewer and bigger than the far ones');
});

test('the gothic night is added only for the nocturnal edition', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /edition\.id === 'nocturnal-think' \? addGothicNight\(scene\) : null/);
  assert.match(main, /if \(edition\.id === 'nocturnal-think'\) ringBells\(\)/);
});
