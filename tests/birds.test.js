import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  FEED, feedHeaps, feedStand, throwSeeds, seedAt,
  SHOW, showEnd, aliveAt, darkAt, cameraBlend, lineAt, whisperAt, trackEntry, showPose, companionSlot, perch, shotAt, DOOR,
  SHOULDER, shoulderSpot, canPerch, DANCE, beatPulse, danceSlot, danceRoll,
  FAREWELL, farewellPose, farewellAlive, farewellFade, farewellLineAt, RETURN, returnPose,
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
  assert.ok(b.chatter.length >= 6);
});

test('the film says very little: their names and that they have come down from the sky to visit', () => {
  assert.equal(b.title, 'جولی و بومر');
  assert.match(b.subtitle, /از آسمون/);
  assert.match(b.subtitle, /سر بزنن/);
  assert.equal(b.whispers.length, 0, 'no whispers');
  assert.equal(b.lines.length, 0, 'no subtitles');
  assert.ok(showEnd(b.lines.length) + SHOW.out < 13, 'about twelve seconds, and it can be skipped');
});

test('every word they say is theirs, and its emoji are pictures shipped with the edition', () => {
  const all = [{ who: 'joli', text: b.subtitle }, ...b.whispers, ...b.lines, ...b.chatter, ...Object.values(b.moments).flat(), ...b.feed.thanks, ...b.farewell.lines, b.farewell.back];
  const pictograph = /\p{Extended_Pictographic}/u;
  for (const line of all) {
    assert.ok(['joli', 'boomer'].includes(line.who), line.text);
    for (const part of splitEmoji(line.text)) {
      if (part.text !== undefined) assert.doesNotMatch(part.text, pictograph, `"${line.text}" has an emoji with no picture`);
      else assert.ok(existsSync(new URL(`../nazi-public/NAZI/emoji/${part.code}.svg`, import.meta.url)), part.code);
    }
  }
  // she is «نازنینم» when they speak to her by name with the mim, and no year is counted
  assert.ok(all.some((l) => l.text.includes('نازنینم')));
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
  // (an edition could give them lines to say in the film; this one has none)
  const n = 3;
  const end = showEnd(n);
  assert.equal(lineAt(SHOW.talk, n), 0);
  assert.equal(lineAt(end - 0.01, n), n - 1);
  assert.equal(lineAt(end, n), -1);
  assert.equal(lineAt(SHOW.talk + 1, 0), -1);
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

test('on the bench she can feed them: seeds arc from her hand into two heaps, and each bird stands at its own facing her', () => {
  const spot = { x: -14, y: 0, z: 10.4 }; // the ground in front of the bench, which faces -z
  const hand = { x: -14, y: 0.65, z: 11.15 };
  let seed = 1;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const seeds = throwSeeds(hand, spot, rand);
  assert.equal(seeds.length, FEED.seeds * 2);
  const heaps = feedHeaps(spot);
  for (const s of seeds) {
    const start = seedAt(s, 0);
    assert.ok(Math.abs(start.y - hand.y) < 0.01 && !start.landed, 'from her hand');
    const mid = seedAt(s, s.delay + FEED.flight / 2);
    assert.ok(mid.y > hand.y, 'thrown up in an arc');
    const end = seedAt(s, 2);
    assert.ok(end.landed && end.y < 0.02, 'on the ground');
    assert.ok(Math.hypot(end.x - heaps[s.heap].x, end.z - heaps[s.heap].z) <= FEED.heap + 1e-9, 'round its heap');
  }
  for (const i of [0, 1]) {
    const st = feedStand(i, spot);
    assert.ok(st.z < heaps[i].z, 'beyond the heap, on the far side from the bench: it faces her while it eats');
    assert.ok(Math.abs(st.y - FEED.standY) < 1e-9, 'standing on the ground');
  }
  assert.ok(Math.abs(feedStand(0, spot).x - feedStand(1, spot).x) > 0.5, 'side by side, not on top of each other');
});

test('feeding is wired in: a button and F on the bench, seeds and pecks you can hear, a thank-you after', () => {
  const main = read('src/main.js');
  assert.match(main, /seated: benchSeated,/);
  assert.match(main, /feedSpot: benchSeated \? \{ x: GARDEN_BENCH\.x, y: 0, z: GARDEN_BENCH\.z - 1\.0 \} : null,/);
  assert.match(main, /event\.code === 'KeyF' && benchSeated && birds\?\.with[\s\S]{0,80}birds\.feed\(\)/);
  assert.match(main, /event\('bench'\)/);
  const birds = read('src/birds.js');
  assert.match(birds, /ui\.feed\.addEventListener\('click', \(\) => feedNow\(\)\)/);
  assert.match(birds, /const canFeed = company && !feeding && !!c\.seated/);
  assert.match(birds, /queue\.unshift\(data\.feed\.thanks/);
  const audio = read('src/audio.js');
  for (const fx of ['seeds', 'peck']) assert.match(audio, new RegExp(`\\n    ${fx}\\(`));
  assert.match(b.feed.button, /دون/);
});

test('on her shoulder: on the sleeve itself, smaller than in flight, and never on the bike, in a dance or at a run', () => {
  const c = { ...her, shoulders: [{ x: 0.56, y: 1.33, z: -2.6 }, { x: 0.04, y: 1.33, z: -2.6 }] };
  const s0 = shoulderSpot(0, c);
  assert.equal(s0.x, 0.56, 'Joli on the outer one');
  assert.ok(Math.abs(s0.y - (1.33 + SHOULDER.standY * SHOULDER.scale)) < 1e-9, 'its feet on the sleeve');
  assert.equal(shoulderSpot(1, c).x, 0.04, 'Boomer on the one by Danial');
  assert.equal(shoulderSpot(0, her), null, 'no shoulders, no perch');
  assert.ok(SHOULDER.scale < 0.8 && SHOULDER.scale > 0.6);
  assert.ok(canPerch(c, 1.5), 'walking: yes');
  assert.ok(!canPerch(c, 6), 'running (6 m/s) shakes them off');
  assert.ok(canPerch(c, 3.6), 'but not walking (3.6 m/s)');
  assert.ok(!canPerch({ ...c, riding: true }, 0) && !canPerch({ ...c, dancing: true }, 0));
  // the hero gives the tops of its sleeves, outer first, read off the sleeves themselves
  const chars = read('src/characters.js');
  assert.match(chars, /function perchPoints\(out\)/);
  assert.match(chars, /puffs\[1 - k\]\.matrixWorld/);
  const main = read('src/main.js');
  assert.match(main, /shoulders: birds\.with && hero\.perchPoints \? hero\.perchPoints\(birdShoulders\) : null/);
});

test('dancing with them: a ring round the pair, a lap every eight beats, a bounce on every beat, a roll each in turn', () => {
  const c = { ...her, away: { x: 1, z: 0 } };
  const a = danceSlot(0, c, 0);
  const b2 = danceSlot(1, c, 0);
  assert.ok(Math.abs(a.centre.x - (c.x - 0.5)) < 1e-9, 'centred between her and Danial');
  assert.ok(Math.hypot(a.x - b2.x, a.z - b2.z) > 2 * DANCE.r - 0.3, 'opposite each other');
  const lap = danceSlot(0, c, DANCE.lap);
  assert.ok(Math.hypot(lap.x - a.x, lap.z - a.z) < 1e-6, 'one lap in eight beats');
  assert.ok(danceSlot(0, c, 0.5).y - danceSlot(0, c, 0).y > DANCE.bounce * 0.99, 'up between the beats, down on them');
  assert.equal(beatPulse(3), 1);
  assert.equal(beatPulse(3.5), 0);
  assert.ok(Math.abs(danceRoll(0, 1 - 1e-9) - Math.PI * 2) < 1e-6 && danceRoll(0, 2) === 0, 'a full turn, whole');
  assert.ok(danceRoll(1, 4.5) > 0 && danceRoll(0, 4.5) === 0, 'Boomer half a bar after Joli');
  const main = read('src/main.js');
  assert.match(main, /dancing: !riding && !benchSeated && !!hero\.danceName\?\.\(\)/);
  assert.match(main, /beat: audio\.beat/);
  assert.match(read('src/audio.js'), /get beat\(\) \{/);
});

test('goodbye after the letter: twice round her, up into the vault as light, gone in gold -- and back next time', () => {
  assert.equal(b.farewell.lines.length, 2, 'two words, no more');
  assert.match(b.farewell.lines[1].text, /نازنینم/);
  assert.equal(b.moments.letter, undefined, 'the letter moment is the goodbye now');
  const c = { ...her };
  // circling her, close, at head height
  for (const t of [1.5, 3, 5]) {
    const p = farewellPose(t, 0, c);
    assert.ok(Math.abs(Math.hypot(p.x - c.x, p.z - c.z) - FAREWELL.r) < 1e-6);
    assert.ok(Math.abs(p.y - c.headY - 0.18) < 0.1);
  }
  const turns = (FAREWELL.spin * FAREWELL.rise) / (Math.PI * 2);
  assert.ok(turns > 1.8 && turns < 2.4, `about twice round (${turns.toFixed(2)})`);
  const top = farewellPose(FAREWELL.rise + FAREWELL.climb, 0, c);
  assert.ok(top.y > c.headY + 4 && top.y < 9, 'high up in the vault, under its 10 m crown');
  assert.equal(farewellAlive(FAREWELL.ghost[0]), 1);
  assert.equal(farewellAlive(FAREWELL.ghost[1]), 0, 'back into light');
  assert.equal(farewellFade(FAREWELL.fade[1]), 0, 'and gone');
  assert.ok(FAREWELL.fade[1] < FAREWELL.end && FAREWELL.end < 12);
  assert.equal(farewellLineAt(FAREWELL.lines[0] + 0.1), 0);
  assert.equal(farewellLineAt(FAREWELL.lines[1] + 0.1), 1);
  assert.equal(farewellLineAt(FAREWELL.rise + 2), -1, 'nothing said while they go');
  // coming back: from above, down to her
  assert.ok(returnPose(0, 0, c).y > c.headY + RETURN.from - 0.01);
  assert.ok(Math.abs(returnPose(RETURN.down, 0, c).y - c.headY - 0.3) < 1e-6);
  const src = read('src/birds.js');
  assert.match(src, /name === 'letter' && data\.farewell && company && !used\.has\('farewell'\)\) \{\s*used\.add\('farewell'\);\s*farewellDue = true;/);
  // not on the spot: read from the chip on the bike or the bench, it waits until she is free
  assert.match(src, /if \(farewellDue && company && !c\.busy && !c\.quiet\) \{ farewellDue = false; startFarewell\(c\); \}/);
  // either way of reading it counts: the envelope (when its camera has come back) and the bar's chip
  const main = read('src/main.js');
  assert.match(main, /if \(k >= 1\) \{ letterView = null; birds\?\.event\('letter'\); \}/);
  assert.match(main, /dom\.letter\.addEventListener\('close', \(\) => \{ if \(!letterView\) birds\?\.event\('letter'\); \}\);/);
  // the hack never starts over their film or their goodbye; and a phone can skip the goodbye too
  assert.match(main, /busy: riding \|\| benchSeated \|\| !!gift \|\| !!letterView \|\| anyDialogOpen\(\) \|\| !!birds\?\.showing,/);
  assert.match(src, /ui\.root\.classList\.add\('is-farewell'\);\s*ui\.skip\.hidden = false;/);
  assert.match(read('src/style.css'), /\.bird-show\.is-farewell \.bird-skip \{ opacity: 0\.85; \}|\.bird-show\.is-farewell \.bird-skip/);
  assert.match(src, /entry\.fire && !c\.busy\) \(gone \? comeBack\(\) : start\(\)\)/);
  assert.match(read('src/style.css'), /\.bird-show\.is-farewell \.bird-bar \{ transform: none; \}/);
  assert.match(read('src/audio.js'), /\n    farewell\(/);
});
