import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const cafe = readFileSync(new URL('../src/cafe.js', import.meta.url), 'utf8');
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

test('the café is created and updated only in the nocturnal birthday edition', () => {
  assert.match(main, /import \{ addCafe, cafeSolids \} from '\.\/cafe\.js';/);
  assert.match(main, /cafe = edition\.id === 'nocturnal-think' \? addCafe\(scene\) : null;/);
  assert.match(main, /if \(cafe\) cafeSolids\(\)\.forEach\(addSolidProp\);/);
  assert.match(main, /if \(cafe\) cafe\.update\(dt, t, camera\.position\);/);
});

test('the café loads no files, links or characters, so it cannot change Fatemeh or Mahshid', () => {
  assert.doesNotMatch(cafe, /https?:\/\//);
  assert.doesNotMatch(cafe, /\bfetch\(/);
  assert.doesNotMatch(cafe, /\.(jpe?g|png|gif|glb|gltf|mp3|wav)['"]/);
  assert.doesNotMatch(cafe, /from '\.\/(characters|nocturnal-guest|guest|likeness|mahshid-blocky)\.js'/);
  assert.doesNotMatch(cafe, /GUEST_LOOK|LIKENESS/);
});

test('the café sits in the garden clear of the fountain and its bench, and its props are solid', async () => {
  const { CAFE, cafeSolids } = await import('../src/cafe.js');
  const fountain = { x: -14, z: 8 };
  const bench = { x: -14, z: 11.4 };
  assert.ok(Math.abs(CAFE.x) < 20, 'inside the garden width');
  assert.ok(CAFE.z > 0 && CAFE.z < 24, 'inside the garden depth');
  const solids = cafeSolids();
  assert.equal(solids.length, 10, "stage, four tables, five plants");
  solids.forEach((s) => {
    assert.ok(Math.hypot(s.x - fountain.x, s.z - fountain.z) > 3.5, `solid at ${s.x.toFixed(1)},${s.z.toFixed(1)} clears the fountain`);
    assert.ok(Math.hypot(s.x - bench.x, s.z - bench.z) > 1.0, 'solid clears the bench');
    assert.ok(s.r > 0 && s.h > 0);
  });
});
