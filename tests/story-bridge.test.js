import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { STORY_BRIDGE, storyBridgeState, storyRoutePoint } from '../src/story-bridge.js';

const nocturnalPage = await readFile(new URL('../nocturnal-guest.html', import.meta.url), 'utf8');

test('the route starts exactly at the chart star and ends at the castle approach', () => {
  const origin = { x: 0.84, y: 0.47 };
  const width = 390;
  const height = 844;
  const start = storyRoutePoint(origin, 0, width, height);
  assert.ok(Math.abs(start.x - origin.x * width) < 1e-9);
  assert.ok(Math.abs(start.y - origin.y * height) < 1e-9);

  const handoff = storyRoutePoint(origin, STORY_BRIDGE.handoffProgress, width, height);
  assert.ok(Number.isFinite(handoff.x) && Number.isFinite(handoff.y));
  assert.ok(handoff.x !== start.x || handoff.y !== start.y, 'the pre-flight route did not move');

  const end = storyRoutePoint(origin, 1, width, height);
  assert.ok(Math.abs(end.x - width * 0.52) < 1e-9);
  assert.ok(Math.abs(end.y - height * 0.44) < 1e-9);
});

test('the visible chart prelude hands off partway through the same route', () => {
  assert.ok(STORY_BRIDGE.preludeMs >= 700 && STORY_BRIDGE.preludeMs <= 1400);
  assert.ok(STORY_BRIDGE.handoffProgress > 0 && STORY_BRIDGE.handoffProgress < 1);
  assert.ok(STORY_BRIDGE.flightSeconds >= 6);
});

test('the hand-off star travels from the chart route, blooms across the screen, then clears', () => {
  const start = storyBridgeState(0);
  assert.equal(start.routeProgress, STORY_BRIDGE.handoffProgress);
  assert.equal(start.routeOpacity, 1);
  assert.equal(start.bloomOpacity, 0);

  const inFlight = storyBridgeState(0.6);
  assert.ok(inFlight.routeProgress > start.routeProgress && inFlight.routeProgress < 1);
  assert.ok(inFlight.bloomOpacity > 0, 'the light did not start expanding before the trail disappeared');

  const fullBloom = storyBridgeState(STORY_BRIDGE.bloomStartSeconds + STORY_BRIDGE.bloomInSeconds);
  assert.equal(fullBloom.routeOpacity, 0, 'the old fixed beam remained under the screen bloom');
  assert.equal(fullBloom.bloomProgress, 1);
  assert.equal(fullBloom.bloomOpacity, STORY_BRIDGE.bloomOpacity);

  const cleared = storyBridgeState(
    STORY_BRIDGE.bloomStartSeconds
      + STORY_BRIDGE.bloomInSeconds
      + STORY_BRIDGE.bloomHoldSeconds
      + STORY_BRIDGE.bloomOutSeconds,
  );
  assert.equal(cleared.bloomOpacity, 0, 'the golden wash did not reveal the castle again');
  assert.equal(cleared.done, true, 'the overlay kept running after the reveal');
});

test('reduced-motion preference skips the full-screen flash', () => {
  const reduced = storyBridgeState(0.12, true);
  assert.equal(reduced.bloomOpacity, 0);
  assert.equal(reduced.routeProgress, STORY_BRIDGE.handoffProgress);
  assert.ok(reduced.routeOpacity < 1, 'the lingering route does not dissolve for reduced-motion users');
});

test('the existing start-screen sentence is still revealed at the castle arrival', () => {
  assert.match(nocturnalPage, /خاطره‌ها یه جایی زندگی می‌کنن؛ برای رفاقتِ شما دوتا یه خونه ساختم که توش بمونن\./);
});

test('route positions stay finite and bounded throughout a landscape flight', () => {
  const origin = { x: 0.82, y: 0.52 };
  for (let i = 0; i <= 20; i += 1) {
    const { x, y } = storyRoutePoint(origin, i / 20, 844, 390);
    assert.ok(Number.isFinite(x) && Number.isFinite(y));
    assert.ok(x >= 0 && x <= 844);
    assert.ok(y >= 0 && y <= 390);
  }
});
