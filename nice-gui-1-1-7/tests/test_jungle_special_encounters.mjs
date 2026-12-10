import test from 'node:test';
import assert from 'node:assert/strict';
import { SPECIAL_ENCOUNTERS, MEW_SEED_IDS, mewSeeds, specialTarget, specialStatus } from '../portal_app/jungle_static/explore-20261005/src/explore/special_encounters.js';
import { WILD_ENCOUNTER_POOLS, castFieldBall, encounterSlot, resolveFieldAnswer, settleBattleCapture,
  startFieldEncounter } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_encounters.js';
import { finishPokemonBattle, playPokemonBattleTurn, retreatPokemonBattle, startPokemonBattle } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_battle.js';
import { MAPS } from '../portal_app/jungle_static/explore-20261005/src/explore/region.js';
import { createWorld } from '../portal_app/jungle_static/explore-20261005/src/explore/world.js';
import { canEnterMap, PRISM_CANYON_IDS, prismClueStep, prismRouteHint } from '../portal_app/jungle_static/explore-20261005/src/explore/map_passages.js';
import { discoveryConfig } from '../portal_app/jungle_static/explore-20261005/src/explore/discoveries.js';

test('special missions use distinct authored anchors and do not enter ordinary rotations', () => {
  assert.ok(Object.isFrozen(SPECIAL_ENCOUNTERS));
  assert.deepEqual(SPECIAL_ENCOUNTERS.map(m => m.speciesId), ['1024', '151']);
  for (const mission of SPECIAL_ENCOUNTERS) {
    assert.ok(Object.isFrozen(mission));
    assert.ok(!Object.values(WILD_ENCOUNTER_POOLS).flat().map(String).includes(mission.speciesId));
    const map = MAPS[mission.mapId], spot = map.region.specialRoute.destination;
    assert.deepEqual(specialTarget(mission, map), {
      id: 'special:' + mission.speciesId, role: 'special-' + mission.speciesId,
      sourceId: 'special-' + mission.speciesId, special: true, mapId: map.id, speciesId: mission.speciesId,
      name: mission.name, locomotion: mission.speciesId === '151' ? 'fly' : 'walk', x: spot.x, z: spot.z, radius: 1.8,
    });
    assert.equal(specialTarget(mission, MAPS.camp), null);
    assert.equal(specialTarget(mission, { id: map.id, region: {} }), null);
    assert.equal(specialTarget(mission, null), null);
  }
});

test('secret trails are walkable from each entrance and keep supply trails intact', () => {
  for (const mission of SPECIAL_ENCOUNTERS) {
    const { region } = MAPS[mission.mapId];
    const route = region.specialRoute;
    const world = createWorld(region);
    if (mission.speciesId === '151') {
      assert.equal(world.canStand(route.destination.x,route.destination.z,.25),false);
      world.setMewGrove(true);
    }
    assert.deepEqual(route.points[0], region.spawn);
    assert.ok(Math.hypot(region.spawn.x - route.destination.x, region.spawn.z - route.destination.z) > 35);
    assert.equal(region.trails.length, 3);
    for (let i = 1; i < route.points.length; i++) {
      const start = route.points[i - 1], end = route.points[i];
      const steps = Math.ceil(Math.hypot(end.x - start.x, end.z - start.z) / .25);
      for (let j = 0; j <= steps; j++) {
        const x = start.x + (end.x - start.x) * j / steps, z = start.z + (end.z - start.z) * j / steps;
        assert.ok(world.canStand(x, z, .25), `${region.id} secret path blocked at ${x}, ${z}`);
      }
    }
  }
});

test('connected maps have walkable exits and prism needs canyon and cave clues', () => {
  for (const { id, region } of Object.values(MAPS).filter(map => map.region.passages?.length)) {
    const world = createWorld(region);
    if (region.waterfallBridge) {
      const exit = region.passages.find(passage => passage.to === 'cave');
      assert.equal(exit.requiresDiscovery, 'steppingStones');
      assert.equal(world.canStand(exit.x,exit.z,.25), false);
      world.setWaterfallBridge(true);
      assert.equal(world.sampleSurface(exit.x,exit.z).surface, 'bridge');
    }
    for (const passage of region.passages) {
      assert.ok(MAPS[passage.to].region.passages.some(other => other.to === id));
      if (passage.gate) {
        if (id === 'echo-canyon') assert.equal(passage.requiresPrism,true);
        else assert.equal(passage.requiresDiscovery, id === 'cave' ? 'glowTrail' : 'barkPattern');
        assert.equal(world.canStand(passage.x,passage.z,.25),false);
        world.setDiscoveryGate(true);
      }
      assert.ok(world.canStand(passage.x, passage.z, .25));
      assert.ok(world.canStand(passage.arrival.x, passage.arrival.z, .25));
    }
    for (const path of region.passageTrails) for (let i = 1; i < path.points.length; i++) {
      const a = path.points[i - 1], b = path.points[i];
      for (let step = 0; step <= 60; step++) {
        const t = step / 60, x = a.x + (b.x - a.x)*t, z = a.z + (b.z - a.z)*t;
        assert.ok(world.canStand(x,z,.25), `${id} exit path blocked at ${x}, ${z}`);
      }
    }
  }
  const canyon = discoveryConfig('echo-canyon');
  assert.equal(canEnterMap('echo-canyon', null), true);
  assert.equal(canEnterMap('prism-depths', null), false);
  for (const [ids, result] of [[[],false],[canyon.ids.slice(0,2),false],[canyon.ids,true],[['invalid', ...canyon.ids.slice(0,2)],false]]) {
    const save = { version:1, regionId:'echo-canyon', visitedIds:ids };
    assert.equal(canEnterMap('prism-depths', { getItem:key => key === canyon.key ? JSON.stringify(save)
      : key === discoveryConfig('cave').key ? JSON.stringify({version:1,regionId:'cave',visitedIds:['echoCrystal']}) : null }), result);
  }
  assert.equal(prismClueStep(PRISM_CANYON_IDS,[]),'cave');
  assert.match(prismRouteHint(PRISM_CANYON_IDS,[]),/수정 표면/);
  assert.equal(prismClueStep(PRISM_CANYON_IDS,[],true),'open');
});

test('seeds, stamps, legitimate partners and special-slot cooldown gate the missions independently', () => {
  const stamped = { maps: [...SPECIAL_ENCOUNTERS.map(m => ({ id: m.mapId, stamped: true, visitedIds:MEW_SEED_IDS })),
    {id:'echo-canyon',visitedIds:PRISM_CANYON_IDS},{id:'cave',visitedIds:['echoCrystal']}] };
  for (const mission of SPECIAL_ENCOUNTERS) {
    const target = specialTarget(mission, MAPS[mission.mapId]), slot = encounterSlot(target);
    const team = { caught: { 25: { count: 0, evolvedAt: 99 } }, cooldowns: {} };
    const otherMapStamp = { maps: stamped.maps.filter(m => m.id !== target.mapId && (target.speciesId !== '1024' || m.id !== 'cave')) };
    assert.equal(specialStatus(mission, team, otherMapStamp, 2), 'locked');
    assert.equal(specialStatus(mission, { caught: { 9999: { count: 1 }, 25: { count: 0 } } }, stamped, 2), 'team');
    team.cooldowns[target.mapId + ':bonus'] = 100;
    assert.equal(specialStatus(mission, team, stamped, 2), 'ready');
    team.cooldowns[slot] = 100;
    assert.equal(specialStatus(mission, team, stamped, 99), 'cooldown');
    assert.equal(specialStatus(mission, team, stamped, 100), 'ready');
    const other = SPECIAL_ENCOUNTERS.find(m => m !== mission);
    assert.equal(specialStatus(other, team, stamped, 99), 'ready');
    team.caught[target.speciesId] = { count: 1 };
    assert.equal(specialStatus(mission, team, otherMapStamp, 99), 'caught');
  }
});

test('Mew counts distinct discovery records and stays locked with two seeds even with a stamp', () => {
  const mission = SPECIAL_ENCOUNTERS.find(item => item.speciesId === '151');
  const save = { caught: {25:{count:1}},cooldowns:{} };
  const map = {id:mission.mapId,stamped:true,visitedIds:['seedTrail','barkPattern','barkPattern','unknown']};
  const progress = {maps:[map]};
  assert.equal(mewSeeds(progress),2);
  assert.equal(specialStatus(mission,save,progress,100),'locked');
  map.stamped = false;
  map.visitedIds.push('hollowEcho');
  assert.equal(mewSeeds(progress),3);
  assert.equal(specialStatus(mission,save,progress,100),'ready');
});

test('a special encounter can only be captured after winning a battle with a suitable ball', () => {
  for (const [mission, partner] of SPECIAL_ENCOUNTERS.map((item, index) => [item, ['68', '430'][index]])) {
    const target = specialTarget(mission, MAPS[mission.mapId]);
    const initial = { caught: { [partner]: { count: 1 } }, seen: {}, cooldowns: {}, roles: {},
      balls: { 몬스터볼: 3, 하이퍼볼: 2, 동굴볼: 2 }, items: {} };
    const ready = startFieldEncounter(initial, target, null, 100);
    assert.equal(castFieldBall(ready, '하이퍼볼'), null);
    const chosenBall = mission.speciesId === '1024' ? '동굴볼' : '하이퍼볼';
    const unpaid = { ...ready, active: { ...ready.active, status: 'choose', battleFirst: false } };
    assert.deepEqual(startFieldEncounter(unpaid, target, null, 100), ready);
    assert.equal(ready.active.status, 'battle-ready');
    assert.deepEqual(ready.active.questionIds, []);
    assert.equal(resolveFieldAnswer(ready, 'yes', {id:'q', answerId:'yes', choices:[{id:'yes'}]}, 110), null);
    assert.equal(settleBattleCapture(ready, 110, () => 0), null);
    const battle = startPokemonBattle(ready, partner);
    let lost = battle;
    while (lost.active.status === 'battle') lost = playPokemonBattleTurn(lost, 'defend');
    for (const stopped of [lost, retreatPokemonBattle(battle)]) {
      const finished = finishPokemonBattle(stopped, 120);
      assert.deepEqual(finished.balls, initial.balls);
      assert.deepEqual(finished.items, initial.items);
      assert.deepEqual(finished.caught, initial.caught);
    }
    const won = playPokemonBattleTurn(battle, 'charged');
    assert.equal(won.active.status, 'won');
    assert.deepEqual(won.balls, initial.balls);
    assert.equal(settleBattleCapture(won, 120, assert.fail, '몬스터볼'), null);
    const success = settleBattleCapture(JSON.parse(JSON.stringify(won)), 120, () => 0, chosenBall);
    assert.equal(success.save.caught[mission.speciesId].count, 1);
    assert.equal(success.save.balls[chosenBall], 1);
    assert.equal(settleBattleCapture(success.save, 121, assert.fail, chosenBall), null);
    const legacy = { ...won, balls: success.save.balls, active: { ...won.active, battleFirst: false, ball: chosenBall } };
    assert.deepEqual(startFieldEncounter(legacy, target, null, 120), legacy);
    const migrated = settleBattleCapture(legacy, 120, () => 0).save;
    assert.equal(migrated.caught[mission.speciesId].count, 1);
    assert.equal(migrated.balls[chosenBall], 1);
    assert.equal(startFieldEncounter(success.save, target, null, 24 * 60 * 60 * 1000 + 121), null);
    const escape = settleBattleCapture(won, 120, () => .999, chosenBall);
    assert.equal(escape.caught, false);
    assert.equal(startFieldEncounter(escape.save, target, null, 121), null);
    assert.ok(startFieldEncounter(escape.save, target, null, 24 * 60 * 60 * 1000 + 121));
  }
});
