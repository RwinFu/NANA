import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The moonlit gothic house must not carry the storybook sweetness on its outside. These checks hold the
// guards in src/castle.js, so a later storybook-only addition does not leak into the birthday castle.

const castle = readFileSync(new URL('../src/castle.js', import.meta.url), 'utf8');

test('the storybook decorations are switched off for the gothic castle', () => {
  assert.match(castle, /const gothic = castleTheme\.style === 'moonlit-gothic';/);
  assert.match(castle, /if \(!gothic\) roseSpots\.forEach/);
  assert.match(castle, /\/\/ A garland of foliage and roses round the door arch[^\n]*\n  if \(!gothic\) \{/);
  assert.match(castle, /\/\/ A wreath of blossom[^\n]*\n  if \(!gothic\) \{/);
  assert.match(castle, /if \(gothic\) return;\n    const mat = track\(new THREE\.MeshStandardMaterial\(\{ color, roughness: 0\.35/);
  assert.match(castle, /if \(castleTheme\.style === 'moonlit-gothic'\) return; \/\/ the pink pennants/);
  assert.match(castle, /if \(!gothic\) \{\n      const turns = 4\.5;/);
});

test('the keep\'s middle windows are the candle column in the gothic castle', () => {
  assert.match(castle, /gothic && i === 1 \? CANDLE_GLOW : null/);
});
