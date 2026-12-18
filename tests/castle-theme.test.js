import test from 'node:test';
import assert from 'node:assert/strict';
import { castleTheme, castleThemeForEdition, luminance } from '../src/palette.js';

const STORYBOOK_STONE = {
  wall: '#efe2d3',
  wallShade: '#dccabb',
  plinth: '#c4b3a6',
  trim: '#f7efe4',
  hallWall: '#e3d3c2',
};

test('the original and non-birthday editions keep the existing storybook castle palette', () => {
  const original = castleThemeForEdition('original');
  assert.equal(castleTheme.style, 'storybook');
  assert.deepEqual(original.stone, STORYBOOK_STONE);
  assert.equal(original.roof, '#e98fb1');
  assert.equal(original.door.leaf, '#fde8f1');
  assert.equal(original.doorMetal, '#e9b96a');
  assert.deepEqual(castleThemeForEdition('nazi'), original);
  assert.deepEqual(castleThemeForEdition('sale'), original);
});

test('the nocturnal birthday castle uses bright cool stone, silver, violet glass and warm window light', () => {
  const moonlit = castleThemeForEdition('nocturnal-think');
  assert.equal(moonlit.style, 'moonlit-gothic');
  assert.equal(moonlit.motif, 'crescent');
  assert.notDeepEqual(moonlit.stone, STORYBOOK_STONE);
  assert.ok(Object.entries(moonlit.stone).every(([name, color]) => luminance(color) > 0.45), 'moonlit stone stays readable at night');
  assert.equal(moonlit.metal, '#d6d4e2');
  assert.equal(moonlit.door.glass, '#8a78c2'); // the gothic door: violet lancet glass
  assert.equal(moonlit.door.glow, '#ffb866'); // and the candle light behind it
  assert.equal(moonlit.details.windowBright, '#ffd3a1');
});
