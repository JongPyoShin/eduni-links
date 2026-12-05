import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from '../portal_app/jungle_static/explore-20261005/src/explore/world.js';
import { MAPS } from '../portal_app/jungle_static/explore-20261005/src/explore/region.js';
import { getLearningBirds } from '../portal_app/jungle_static/explore-20261005/src/explore/bird_learning.js';
import { encounterTargets } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_encounters.js';
import { captureRadius, createPokemonPatrol, livePokemonTarget, portraitMotion } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_roaming.js';

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

test('wild Pokémon patrol short walkable routes in every map and stay within interaction reach', () => {
  for (const map of Object.values(MAPS)) {
    const world = createWorld(map.region);
    const targets = encounterTargets(map, getLearningBirds(map.region), 0).slice(0, 3);
    for (const target of targets) {
      assert.equal(captureRadius(target), 7.5 * target.radius);
      const patrol = createPokemonPatrol(world, target);
      const start = patrol.snapshot();
      assert.ok(patrol.route.length > 1, `${map.id}:${target.role} has a patrol route`);
      assert.ok(start.distanceFromAnchor <= 1.6, `${map.id}:${target.role} stays near its authored anchor`);
      assert.ok(start.flying || world.canStand(start.x, start.z, .16), `${map.id}:${target.role} starts on walkable terrain`);
      if (!start.flying) {
        for (let index = 0; index < patrol.route.length; index += 1) {
          const from = patrol.route[index], to = patrol.route[(index + 1) % patrol.route.length];
          const steps = Math.ceil(distance(from, to) / .25);
          for (let step = 0; step <= steps; step += 1) {
            const t = step / steps;
            assert.ok(world.canStand(from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t, .16),
              `${map.id}:${target.role} route segment is traversable`);
          }
        }
      }

      const farPlayer = { x: target.x < 0 ? map.region.bounds.maxX - 3 : map.region.bounds.minX + 3,
        z: target.z < 0 ? map.region.bounds.maxZ - 3 : map.region.bounds.minZ + 3 };
      let moved = start;
      for (let frame = 0; frame < 90; frame += 1) moved = patrol.update(1 / 60, farPlayer);
      assert.ok(distance(start, moved) > .15, `${map.id}:${target.role} visibly patrols`);
      assert.ok(moved.distanceFromAnchor <= 1.6);
      if (!moved.walking) {
        const resting = moved;
        for (let frame = 0; frame < 180 && !moved.walking; frame++) moved = patrol.update(1 / 60, farPlayer);
        assert.ok(distance(resting, moved) > 0, 'rest or turn ends with a step');
      }
      assert.ok(moved.walking || moved.flying);
    }
  }
});

test('patrols pause at the live player and during throws, then resume from the same position', () => {
  const map = MAPS.camp, world = createWorld(map.region);
  const target = encounterTargets(map, getLearningBirds(map.region), 86400000)[0];
  const patrol = createPokemonPatrol(world, target);
  const far = { x: -28, z: -20 };
  for (let frame = 0; frame < 30; frame += 1) patrol.update(1 / 60, far);
  const near = patrol.snapshot();
  const held = patrol.update(.1, { x: near.x, z: near.z });
  assert.equal(held.paused, 'player');
  assert.deepEqual([held.x, held.z], [near.x, near.z]);
  const thrown = patrol.update(.1, far, true);
  assert.equal(thrown.paused, 'throw');
  assert.deepEqual([thrown.x, thrown.z], [held.x, held.z]);
  let resumed = patrol.update(1 / 60, far);
  for (let frame = 0; frame < 30 && distance(resumed, thrown) < .01; frame += 1) resumed = patrol.update(1 / 60, far);
  assert.ok(distance(resumed, thrown) > .01);
});

test('patrol route planning keeps its whole path out of blocked cells', () => {
  const map = MAPS.camp, world = createWorld(map.region);
  const target = encounterTargets(map, getLearningBirds(map.region), 0)[0];
  const initial = createPokemonPatrol(world, target);
  assert.ok(initial.route.length > 1);
  const from = initial.route[0], to = initial.route[1];
  const blocked = { x: (from.x + to.x) / 2, z: (from.z + to.z) / 2 };
  const canStand = world.canStand.bind(world);
  world.canStand = (x, z, radius) => canStand(x, z, radius) && Math.hypot(x - blocked.x, z - blocked.z) >= .24;

  const patrol = createPokemonPatrol(world, target);
  assert.ok(patrol.route.length > 1, 'planner finds a route around the blocked cell');
  for (let index = 0; index < patrol.route.length; index += 1) {
    const start = patrol.route[index], end = patrol.route[(index + 1) % patrol.route.length];
    const steps = Math.ceil(distance(start, end) / .1);
    for (let step = 0; step <= steps; step += 1) {
      const ratio = step / steps;
      const x = start.x + (end.x - start.x) * ratio;
      const z = start.z + (end.z - start.z) * ratio;
      assert.ok(Math.hypot(x - blocked.x, z - blocked.z) >= .24,
        `route avoids blocked cell at (${x.toFixed(2)}, ${z.toFixed(2)})`);
      assert.ok(canStand(x, z, .16), 'route stays on otherwise walkable ground');
    }
  }
});

test('flying targets move above the surface and portrait locomotion is clear and reduced-motion safe', () => {
  const map = MAPS['sky-ridge'], world = createWorld(map.region);
  const target = { ...encounterTargets(map, getLearningBirds(map.region), 0)[0], locomotion: 'fly' };
  const patrol = createPokemonPatrol(world, target);
  const state = patrol.snapshot();
  assert.equal(state.flying, true);
  assert.ok(state.flightHeight >= .6);
  const walkPose = portraitMotion(1.2, true, false);
  const flyPose = portraitMotion(1.2, true, true);
  assert.equal(walkPose.action, 'walk');
  assert.ok(walkPose.bob > .08 && Math.abs(walkPose.lean) > .1);
  assert.equal(flyPose.action, 'fly');
  assert.ok(flyPose.bob > .05 && Math.abs(flyPose.lean) > .04);
  assert.deepEqual(portraitMotion(1.2, true, true, true), { action: 'idle', bob: 0, lean: 0 });
});

test('interaction geometry resolves to the rendered live model position', () => {
  const anchor = { id: 'camp:animal:25:12', x: 4, z: 7, radius: 2, role: 'animal' };
  const position = { x: 4.7, z: 6.4, y: 1.3 };
  const live = livePokemonTarget(anchor, [{ target: anchor, position }]);
  assert.deepEqual([live.x, live.z], [position.x, position.z]);
  assert.deepEqual([anchor.x, anchor.z], [4, 7]);
  assert.equal(livePokemonTarget(anchor, []).x, anchor.x);
});
