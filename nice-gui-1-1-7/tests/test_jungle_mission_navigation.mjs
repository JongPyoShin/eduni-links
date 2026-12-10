import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from '../portal_app/jungle_static/explore-20261005/src/explore/world.js';
import { MAPS } from '../portal_app/jungle_static/explore-20261005/src/explore/region.js';
import { planMissionWalk } from '../portal_app/jungle_static/explore-20261005/src/explore/mission_navigation.js';

function assertRoute(world, start, goal, route) {
  assert.ok(route?.length);
  let previous = start;
  for (const point of route) {
    assert.ok(world.clearSegment(previous, point, 0.25));
    previous = point;
  }
  assert.ok(Math.hypot(previous.x - goal.x, previous.z - goal.z) <= goal.reach);
}

test('mission navigation routes around the blocked straight line to camp', () => {
  const region = MAPS['river-meadow'].region;
  const world = createWorld(region);
  const goal = { ...region.passages[0], reach: 0.65 };
  assert.equal(world.clearSegment(region.spawn, goal, 0.25), false);
  assertRoute(world, region.spawn, goal, planMissionWalk(world, region.spawn, goal));
  assert.deepEqual(planMissionWalk(world, goal, goal), []);
});

test('mission navigation cannot plan across a closed waterfall bridge', () => {
  const region = MAPS.waterfall.region;
  const world = createWorld(region);
  const goal = { ...region.passages[0], reach: 0.65 };
  assert.equal(planMissionWalk(world, region.spawn, goal), null);
  world.setWaterfallBridge(true);
  assertRoute(world, region.spawn, goal, planMissionWalk(world, region.spawn, goal));
});
