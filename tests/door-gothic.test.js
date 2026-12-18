import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The moonlit gothic door is a pointed arch: the facade's cut-out and the door leaves must use the same arc,
// and the walk-through rectangle used for the see-through culling must reach its apex.

const world = readFileSync(new URL('../src/world.js', import.meta.url), 'utf8');
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

test('the gothic door leaves and the facade cut-out use the same pointed arc', () => {
  assert.match(world, /const archTop = theme\.style === 'moonlit-gothic'\n\s+\? \(s\) => spring \+ Math\.sqrt\(Math\.max\(0, 4 \* R \* R - \(2 \* R - s\) \* \(2 \* R - s\)\)\)/);
  assert.match(world, /if \(castleTheme\.style === 'moonlit-gothic'\) \{\n\s+for \(let i = 0; i <= 48; i \+= 1\)/);
});

test('the see-through rectangle reaches the pointed apex in the nocturnal edition', () => {
  assert.match(main, /edition\.id === 'nocturnal-think' \? Math\.sqrt\(3\) : 1\) \* LAYOUT\.doorHalfWidth/);
});

test('the pointed apex is √3 × half-width above the springline', () => {
  const dw = 1.5;
  const apex = Math.sqrt(4 * dw * dw - (2 * dw - dw) * (2 * dw - dw));
  assert.ok(Math.abs(apex - Math.sqrt(3) * dw) < 1e-9);
  assert.ok(4.9 + apex < 8, 'the apex stays under the 8 m facade');
});
