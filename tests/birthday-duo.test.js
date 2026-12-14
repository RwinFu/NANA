import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const content = readFileSync(new URL('../src/nocturnal-content.js', import.meta.url), 'utf8');
const characters = readFileSync(new URL('../src/characters.js', import.meta.url), 'utf8');
const guest = readFileSync(new URL('../src/nocturnal-guest.js', import.meta.url), 'utf8');

test('the birthday edition keeps both selected friends in the same playthrough', () => {
  assert.match(content, /keepPair:\s*true/);
  assert.match(characters, /const KEEP_PAIR = edition\.keepPair === true/);
  assert.match(characters, /if \(KEEP_PAIR\) \{\s*boy\.visible = true;\s*body\.visible = true;/);
});

test('choosing Mahshid makes her the lead and keeps Fatemeh beside her as both walk', () => {
  assert.match(characters, /activeBoy = asHim/);
  assert.match(characters, /if \(KEEP_PAIR && activeBoy\)[\s\S]{0,500}?body\.position\.set\(FOLLOW_SIDE, 0, -0\.08\)/);
  assert.match(characters, /if \(KEEP_PAIR && activeBoy\)[\s\S]{0,500}?boy\.position\.set\(0, 0, 0\)/);
  assert.match(characters, /if \(!\(KEEP_PAIR && activeBoy\)\)[\s\S]{0,120}?body\.position\.x = 0/);
  assert.match(characters, /boyTarget\.copy\(rootPos\)\.add\(offsetLocal\)/);
});

test('Fatemeh keeps a curved sternum tattoo and Mahshid wears a black leather suit with trousers', () => {
  assert.match(characters, /function addFatemehTattoo\(/);
  assert.match(characters, /fatemeh-sternum-tattoo/);
  assert.match(characters, /const bodiceMat = birthdayTattoo \? skinMat : dressMat/);
  assert.match(characters, /leatherGuest \? 0\.24/);
  assert.match(guest, /leather:\s*true/);
  assert.match(guest, /suit:\s*'#101014'/);
});
