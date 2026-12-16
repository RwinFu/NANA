import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

test('the local game-development skills follow the Agent Skills directory and frontmatter contract', async () => {
  for (const name of ['nana-threejs-game-development', 'nana-threejs-character-authoring']) {
    const skill = await read(`.agents/skills/${name}/SKILL.md`);
    assert.match(skill, new RegExp(`^---\\nname: ${name}\\ndescription: .+\\nmetadata:\\n`, 'm'));
    assert.ok(skill.length < 30_000, `${name} should remain concise and progressively loadable`);
  }
});

test('the nocturnal dev server has a direct route to the isolated character viewer', async () => {
  const config = await read('vite.nocturnal.config.js');
  const html = await read('tools/nocturnal-media/characters.html');
  const js = await read('tools/nocturnal-media/characters.js');
  assert.ok(config.includes('nocturnal-think') && config.includes('characters.html'));
  assert.ok(config.includes('Keep the nocturnal URL in the browser'));
  assert.ok(html.includes('/tools/nocturnal-media/characters.js'));
  assert.ok(js.includes('new OrbitControls(camera, renderer.domElement)'));
  assert.ok(js.includes('controls.enableDamping = true'));
  assert.ok(js.includes('hero.settle();'));
  assert.ok(js.includes('hero.animate(0, previousTime / 1000, false);'));
  assert.ok(js.includes('data-character'));
  assert.ok(js.includes("toDataURL('image/png')"));
  assert.ok(js.includes('hero.animate(dt, time / 1000, false)'));
});
