import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  SHOW, showEnd, aliveAt, darkAt, cameraBlend, lineAt, whisperAt, trackEntry, showPose, companionSlot, perch, shotAt, DOOR,
} from '../src/birds.js';
import { splitEmoji } from '../src/surprise.js';
import { edition } from '../src/nazi-content.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const b = edition.birds;
const her = { x: 0.3, z: -2.6, headY: 1.62, yaw: Math.PI, away: { x: -1, z: 0 }, aspect: 1.6 };

test('Joli is grey and Boomer is white (a lutino), both with yellow faces and orange cheeks', () => {
  assert.equal(b.joli.name, 'جولی');
  assert.equal(b.boomer.name, 'بومر');
  const grey = (hex) => { const n = parseInt(hex.slice(1), 16); const [r, g, bl] = [n >> 16, (n >> 8) & 255, n & 255]; return Math.max(r, g, bl) - Math.min(r, g, bl) < 20; };
  assert.ok(grey(b.joli.look.body) && parseInt(b.joli.look.body.slice(1, 3), 16) < 0xa0, 'Joli is grey');
  assert.ok(parseInt(b.boomer.look.body.slice(1, 3), 16) > 0xf0, 'Boomer is white');
  for (const k of ['joli', 'boomer']) {
    assert.match(b[k].look.face, /^#f[5-8]d/, `${k}: yellow face`);
    assert.match(b[k].look.cheek, /^#f[0-2]8/, `${k}: orange cheeks`);
  }
  assert.ok(b.lines.length >= 3 && b.chatter.length >= 6);
});

test('every word they say is theirs, and its emoji are pictures shipped with the edition', () => {
  const all = [...b.whispers, ...b.lines, ...b.chatter, ...Object.values(b.moments).flat()];
  const pictograph = /\p{Extended_Pictographic}/u;
  for (const line of all) {
    assert.ok(['joli', 'boomer'].includes(line.who), line.text);
    for (const part of splitEmoji(line.text)) {
      if (part.text !== undefined) assert.doesNotMatch(part.text, pictograph, `"${line.text}" has an emoji with no picture`);
      else assert.ok(existsSync(new URL(`../nazi-public/NAZI/emoji/${part.code}.svg`, import.meta.url)), part.code);
    }
  }
  // she is «نازنینم» when they speak to her by name with the mim, and no year is counted
  assert.ok(b.lines.some((l) => l.text.includes('نازنینم')));
  assert.ok(all.every((l) => !/\d|[۰-۹]/.test(l.text)), 'no numbers, no year');
});

test('the film fires when she walks in through the front door, not when she is anywhere inside', () => {
  let s = trackEntry(false, 0, -5);
  assert.equal(s.fire, false, 'inside without having come through the door: nothing');
  s = trackEntry(false, 0.4, 3); // out in front of the door
  assert.equal(s.armed, true);
  s = trackEntry(s.armed, 0.4, -0.5); // in the doorway
  assert.equal(s.fire, false);
  s = trackEntry(s.armed, 0.4, DOOR.inside - 0.1);
  assert.equal(s.fire, true);
  assert.equal(s.armed, false, 'once');
  // back out of the photo room (west of the hall): not the front door
  assert.equal(trackEntry(false, -6, -20).fire, false);
});

test('the film: spirits first, the flash, then alive, the title, the lines, and the camera handed back', () => {
  assert.equal(aliveAt(SHOW.revive - 0.01), 0);
  assert.equal(aliveAt(SHOW.revive + SHOW.aliveFor), 1);
  assert.ok(darkAt(3) > 0.95 && darkAt(SHOW.revive + 1) < 0.05, 'dark with the spirits, light again with the flash');
  assert.ok(SHOW.whispers.every((w) => w > SHOW.enter && w + SHOW.whisperFor < SHOW.revive));
  assert.equal(whisperAt(SHOW.whispers[1] + 0.5), 1);
  assert.ok(SHOW.titleIn > SHOW.revive && SHOW.talk >= SHOW.titleOut);
  const end = showEnd(b.lines.length);
  assert.equal(lineAt(SHOW.talk, b.lines.length), 0);
  assert.equal(lineAt(end - 0.01, b.lines.length), b.lines.length - 1);
  assert.equal(lineAt(end, b.lines.length), -1);
  assert.equal(cameraBlend(0, end), 0);
  assert.equal(cameraBlend(5, end), 1);
  assert.equal(cameraBlend(end + SHOW.out, end), 0);
  assert.ok(end + SHOW.out < 30, 'not too long; and it can be skipped');
});

test('they come up the hall towards her, circle her ever closer, and end up beside her head -- on her, not on Danial', () => {
  for (const i of [0, 1]) {
    const first = showPose(SHOW.enter, i, her);
    assert.ok(first.z < her.z - 10, 'from the far end of the hall');
    const radii = [3.5, 4.5, 5.2].map((t) => { const p = showPose(t, i, her); return Math.hypot(p.x - her.x, p.z - her.z); });
    assert.ok(radii[0] > radii[2] && radii[2] < 1.4, `closer and closer: ${radii}`);
    for (let t = 0; t < 30; t += 0.25) assert.ok(Math.abs(showPose(t, i, her).x) < 3.5, 'inside the hall');
    const top = showPose(SHOW.revive, i, her);
    assert.ok(top.y > her.headY + 1, 'over her head when they come back');
  }
  // Danial stands on the +x side (away points from him to her): neither bird is over him
  for (const i of [0, 1]) {
    const p = perch(i, her);
    assert.ok(p.x < her.x + 0.3, `bird ${i} at x ${p.x}`);
    assert.ok(p.y > her.headY);
  }
  const s0 = companionSlot(0, her, 0);
  const s1 = companionSlot(1, her, 0);
  assert.ok(Math.hypot(s0.x - s1.x, s0.z - s1.z) > 0.7, 'one either side');
});

test('the film camera stands in the hall facing her, and further back on an upright phone', () => {
  for (const t of [0, 4, 7, 9, 12, 20]) {
    const s = shotAt(t, her);
    assert.ok(s.pos.z < her.z - 1.5, 'on the hall side of her: it sees her face');
    assert.ok(Math.abs(s.pos.x) < 3.4, 'inside the hall');
  }
  const wide = shotAt(12, her);
  const tall = shotAt(12, { ...her, aspect: 0.59 });
  assert.ok(her.z - tall.pos.z > (her.z - wide.pos.z) * 1.4);
});

test('wired in: only in her own house, controls handed to the film and back, skippable, quiet under dialogs', () => {
  const main = read('src/main.js');
  assert.match(main, /if \(edition\.birds && !house\.person\) \{\s*birds = createBirds\(/);
  assert.match(main, /setFilmRunning\?\.\(true\);[\s\S]{0,80}dom\.prompt\.hidden = true;[\s\S]{0,80}onEnd\(\) \{\s*controls\?\.setFilmRunning\?\.\(false\);/);
  assert.match(main, /if \(birds\) placeBirds\(dt\);/);
  assert.match(main, /birds\?\.overlay\(camera\);/);
  assert.match(main, /birds\.skip\(\)/);
  for (const moment of ['forgiven', 'letter', 'room', 'ride', 'cats']) assert.match(main, new RegExp(`event\\('${moment}'\\)`));
  assert.match(read('src/style.css'), /\.bird-show\.is-film \.bird-bar \{ transform: none; \}/);
  const audio = read('src/audio.js');
  for (const fx of ['duck', 'spirits', 'whisper', 'revive', 'chirp']) assert.match(audio, new RegExp(`\\n    ${fx}\\(`));
});
