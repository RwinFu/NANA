import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { createCouple } from '../src/characters.js';
import { kneeOf, placeLimb, buildHerOutfit, buildHisOutfit } from '../src/outfits.js';
import { edition } from '../src/nazi-content.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const places = edition.trips.places;

// The couple is built from canvases; a stub is enough, they only have to exist.
function stubCanvas() {
  const gradient = { addColorStop() {} };
  const ctx = new Proxy({}, {
    get: (target, key) => {
      if (key === 'createLinearGradient' || key === 'createRadialGradient') return () => gradient;
      if (key === 'createImageData') return (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
      if (key === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
      if (key === 'measureText') return () => ({ width: 10 });
      if (key in target) return target[key];
      return () => {};
    },
    set: (target, key, value) => { target[key] = value; return true; },
  });
  return { width: 1, height: 1, getContext: () => ctx, toDataURL: () => 'data:,' };
}
function withCanvas(fn) {
  const previous = globalThis.document;
  globalThis.document = { createElement: () => stubCanvas() };
  try {
    return fn();
  } finally {
    globalThis.document = previous;
  }
}

// every mesh of the couple, with what it looks like: shown or not, and in what
function look(root) {
  const out = [];
  root.traverse((o) => {
    let shown = o.visible;
    for (let p = o.parent; p && shown; p = p.parent) shown = p.visible;
    out.push({ o, shown, material: o.material ?? null });
  });
  return out;
}
const colourHex = /^#[0-9a-f]{6}$/i;

test('every walk-in photo says what the two of them wore in it', () => {
  Object.entries(places).forEach(([id, p]) => {
    assert.ok(p.outfit?.her && p.outfit?.him, `${id}: an outfit for both`);
    const { her, him } = p.outfit;
    [her.top, her.trousers, her.shoes, him.top, him.trousers, him.shoes].forEach((c) => assert.match(c, colourHex, `${id}: ${c}`));
  });
  // the photos themselves: his red down jacket and her long parka on the mountain, his blue T-shirt in the spring...
  assert.ok(places['mountain-hug'].outfit.him.quilt, 'a down jacket on the mountain');
  assert.ok(places['mountain-hug'].outfit.her.coat, 'her long coat on the mountain');
  assert.ok(places['mountain-hug'].outfit.her.collar.fur, 'with its fur hood');
  assert.ok(places.fog.outfit.him.gradient, 'his jacket fades to grey in the fog');
  assert.ok(places['spring-kiss'].outfit.him.short, 'short sleeves in the spring');
  assert.ok(places['moon-street'].outfit.her.scarf, 'her scarf in the street');
  assert.ok(places['moon-street'].outfit.him.open, 'his open shirt in the street');
});

test('a knee bends forward and keeps both bones their length', () => {
  const hip = new THREE.Vector3(0, 0.97, 0);
  const foot = new THREE.Vector3(0, 0.3, 0.5);
  const knee = kneeOf(hip, foot, 0.47, new THREE.Vector3());
  assert.ok(Math.abs(knee.distanceTo(hip) - 0.47) < 1e-6);
  assert.ok(Math.abs(knee.distanceTo(foot) - 0.47) < 1e-6);
  assert.ok(knee.z > 0.25, 'forward, over the foot (sitting)');
  // standing straight: further than the leg reaches, so the leg is straight
  const far = kneeOf(hip, new THREE.Vector3(0, 0, 0), 0.47, new THREE.Vector3());
  assert.ok(Math.abs(far.y - 0.485) < 1e-6 && Math.abs(far.z) < 1e-6);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1));
  placeLimb(m, hip, foot, 0.1);
  assert.ok(Math.abs(m.scale.y - hip.distanceTo(foot)) < 1e-6);
});

test('each outfit can be built (her pieces and his)', () => {
  withCanvas(() => {
    Object.values(places).forEach(({ outfit }) => {
      const her = buildHerOutfit(outfit.her);
      const him = buildHisOutfit(outfit.him);
      assert.equal(her.legs.length, 2);
      assert.ok(her.group.children.length >= 5);
      assert.ok(him.mats.top && him.mats.trousers);
      assert.equal(!!her.coatPivot, !!outfit.her.coat);
    });
  });
});

test('in a photo they wear its clothes, and back in the hall exactly what they wore before', () => {
  withCanvas(() => {
    const hero = createCouple('#d98cb4');
    const scene = new THREE.Scene();
    scene.add(hero.root);
    hero.animate(1 / 30, 0, false, false);
    const before = look(hero.root);
    Object.entries(places).forEach(([id, p]) => {
      hero.setOutfit(p.outfit);
      assert.equal(hero.outfitOn(), true);
      for (let f = 0; f < 12; f += 1) hero.animate(1 / 30, f / 10, f % 2 === 0, false);
      const now = look(hero.root);
      const hidden = before.filter((b) => b.shown && !now.find((n) => n.o === b.o).shown);
      const swapped = before.filter((b) => b.material && now.find((n) => n.o === b.o)?.material !== b.material);
      assert.ok(hidden.length > 20, `${id}: the gown, the tiara and his tailoring are put away (${hidden.length})`);
      assert.ok(swapped.length >= 8, `${id}: the bodice, sleeves, torso, trousers and shoes change (${swapped.length})`);
      assert.ok(hero.root.getObjectByName('her-outfit') && hero.root.getObjectByName('his-outfit'), `${id}: the outfit is on`);
      // the outfit stays on while she sits (the mountain and the spring are sat in)
      hero.setSitting(true);
      for (let f = 0; f < 30; f += 1) hero.animate(1 / 30, f / 10, false, false);
      hero.setSitting(false);
      for (let f = 0; f < 30; f += 1) hero.animate(1 / 30, f / 10, false, false);
    });
    hero.setOutfit(null);
    assert.equal(hero.outfitOn(), false);
    assert.equal(hero.root.getObjectByName('her-outfit'), undefined);
    assert.equal(hero.root.getObjectByName('his-outfit'), undefined);
    const after = look(hero.root);
    assert.equal(after.length, before.length, 'nothing left over');
    before.forEach((b, i) => {
      assert.equal(after[i].o, b.o);
      assert.equal(after[i].shown, b.shown, `${b.o.type} ${i}: shown as before`);
      assert.equal(after[i].material, b.material, `${b.o.type} ${i}: in its own material`);
    });
    // twice in a row is fine too
    hero.setOutfit(places.fog.outfit);
    hero.setOutfit(places['spring-kiss'].outfit);
    hero.setOutfit(null);
    look(hero.root).forEach((a, i) => assert.equal(a.material, before[i].material));
  });
});

test('the trips put the outfit on as the place appears and take it off as the hall comes back', () => {
  const src = read('src/memory-trips.js');
  assert.match(src, /hero\.setOutfit\?\.\(place\.def\.outfit \?\? null\);/);
  assert.match(src, /function swapOut\(\) \{[\s\S]*?hero\.setOutfit\?\.\(null\);/);
});

test('a guest is never put in an outfit (her house has no walk-in photos either)', () => {
  const src = read('src/characters.js');
  assert.match(src, /if \(!spec \|\| guest \|\| !spec\.her \|\| !spec\.him\) return;/);
});

test('the birds\' bubbles are light enough to see through and still readable, with line-sized emoji', () => {
  const css = read('src/style.css');
  const bubble = css.match(/\.bird-bubble \{[\s\S]*?\}/)[0];
  const alpha = +bubble.match(/background: rgba\(\d+, \d+, \d+, ([\d.]+)\)/)[1];
  assert.ok(alpha >= 0.45 && alpha <= 0.75, `see-through but not bare (${alpha})`);
  assert.match(bubble, /text-shadow: 0 0 \d+px rgba\(255/, 'a light edge round the words');
  assert.doesNotMatch(bubble, /backdrop-filter/, 'no blur redrawn every frame');
  // they live in .bird-talk, outside .bird-show: its emoji rule does not reach them
  assert.match(css, /\.bird-talk \.emoji \{ height: 1\.15em;/);
});
