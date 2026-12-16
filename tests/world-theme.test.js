import test from 'node:test';
import assert from 'node:assert/strict';
import {
  worldPaletteForEdition,
  luminance,
} from '../src/palette.js';
import {
  skyLight,
  skyLightForEdition,
  horizonColor,
  horizonColorForEdition,
} from '../src/night-light.js';
import { GARDEN_MIST_LAYOUT } from '../src/decor.js';

test('only the nocturnal birthday edition opts into the moonlit Gothic world', () => {
  const storybook = worldPaletteForEdition('original');
  for (const id of ['sale', 'nazi', 'unknown-edition']) {
    assert.deepEqual(worldPaletteForEdition(id), storybook, `${id} stays on the storybook palette`);
  }

  const gothic = worldPaletteForEdition('nocturnal-think');
  assert.equal(gothic.style, 'moonlit-gothic');
  assert.equal(storybook.style, 'storybook');
  assert.notDeepEqual(gothic.sky, storybook.sky);
  assert.notDeepEqual(gothic.town, storybook.town);
  assert.notDeepEqual(gothic.flowerShop, storybook.flowerShop);
});

test('the Gothic night stays readable: cool moonlight, warm windows and visible path edges', () => {
  const gothic = worldPaletteForEdition('nocturnal-think');
  const storybook = worldPaletteForEdition('original');

  assert.ok(luminance(gothic.sky.moon) > 0.7, 'the moon remains a bright focal point');
  assert.ok(luminance(gothic.ground.pathStone) < luminance(storybook.ground.pathStone), 'Gothic stepping stones are darker');
  assert.ok(gothic.ground.pathMetal, 'the path has an edition-specific inlaid edge');
  assert.ok(gothic.town.windowWarm.every((color) => luminance(color) > 0.55), 'town windows stay warm and bright');
  assert.ok(luminance(gothic.flowerShop.lantern) > 0.65, 'shop lanterns stay warm');
  assert.ok(luminance(gothic.hall.roomVelvet) > 0.02, 'the room velvet is purple, not black');
});

test('subtle garden mist and slow moonlit particles are opt-in and stay off the central route', () => {
  const gothic = worldPaletteForEdition('nocturnal-think');
  const storybook = worldPaletteForEdition('original');
  assert.ok(gothic.garden.mistOpacity > 0);
  assert.equal(storybook.garden.mistOpacity, 0);
  assert.notEqual(gothic.garden.firefly, storybook.garden.firefly);
  assert.ok(gothic.garden.butterflies.length > 0);

  for (const patch of GARDEN_MIST_LAYOUT) {
    const closestToPath = Math.abs(patch.x) - patch.width / 2;
    assert.ok(closestToPath > 1.55, 'edge mist stays clear of the stepping-stone corridor');
    assert.ok(patch.x > 0, 'edge mist stays on the east garden edge, away from the west town lane');
  }
});

test('the moonlight profile changes only for nocturnal-think', () => {
  const gothicLight = skyLightForEdition('nocturnal-think');
  assert.equal(gothicLight.keyColor, '#d1d9ff');
  assert.equal(gothicLight.fillColor, '#a69bd8');
  assert.deepEqual(skyLightForEdition('sale'), skyLight);
  assert.deepEqual(skyLightForEdition('nazi'), skyLight);
  assert.equal(horizonColorForEdition('nocturnal-think'), worldPaletteForEdition('nocturnal-think').sky.horizon);
  assert.equal(horizonColorForEdition('sale'), horizonColor);
});
