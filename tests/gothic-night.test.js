import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RAIN_LAYERS, DAWN_TIMING } from '../src/gothic-night.js';

test('the layered rain stays inside a modest particle budget', () => {
  const total = RAIN_LAYERS.far + RAIN_LAYERS.near;
  assert.ok(total <= 1000, `rain has ${total} streaks, over the 1000 budget`);
  assert.ok(RAIN_LAYERS.near < RAIN_LAYERS.far, 'the near rain remains the lighter layer');
});

test('the night transitions into dawn only after a quiet opening and over a gradual fade', () => {
  assert.equal(DAWN_TIMING.waitSeconds, 360);
  assert.equal(DAWN_TIMING.transitionSeconds, 180);
});

test('the gothic night is added only for the nocturnal edition', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /edition\.id === 'nocturnal-think' \? addGothicNight\(scene, world, audio\) : null/);
  assert.match(main, /if \(edition\.id === 'nocturnal-think'\) ringBells\(\)/);
});

test('the rain scene includes wet reflections, drifting fog, and a fading aurora', () => {
  const gothic = readFileSync(new URL('../src/gothic-night.js', import.meta.url), 'utf8');
  assert.match(gothic, /new THREE\.LineSegments/);
  assert.match(gothic, /MeshPhysicalMaterial/);
  assert.match(gothic, /fogBanks/);
  assert.match(gothic, /ripples/);
  assert.match(gothic, /uDawn/);
  assert.match(gothic, /world\?\.setDawn/);
});

test('rain ambience and distant thunder are available after the start gesture', () => {
  const audio = readFileSync(new URL('../src/audio.js', import.meta.url), 'utf8');
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(audio, /kind === 'rain'/);
  assert.match(audio, /createPanner/);
  assert.match(audio, /setListener\\(position/);
  assert.match(main, /audio\\.setListener\\(camera\\.position/);
  assert.match(audio, /thunder\(x = 0/);
  assert.match(main, /audio\.ambience\('rain'\)/);
  assert.match(main, /gothicNight\?\.update\(dt, t, started\)/);
});

test('gusts animate the friends hair and clothing, and fireflies fade into sunrise', () => {
  const characters = readFileSync(new URL('../src/characters.js', import.meta.url), 'utf8');
  const world = readFileSync(new URL('../src/world.js', import.meta.url), 'utf8');
  assert.match(characters, /const wind = edition\.id === 'nocturnal-think'/);
  assert.match(characters, /updateHair\(dt,[^;]*wind \* 2\.2/);
  assert.match(characters, /windBones:/);
  assert.match(world, /environment\.style === 'moonlit-gothic' \? 72 : 46/);
  assert.match(world, /fireflyMat\.opacity = THREE\.MathUtils\.lerp\(0\.86, 0\.1, p\)/);
});
