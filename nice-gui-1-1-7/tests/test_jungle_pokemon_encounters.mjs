import test from 'node:test';
import assert from 'node:assert/strict';
import { POKEMON_DEX_ENTRIES } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_dex.js';
import { POKEMON_3D_MODEL_IDS } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_3d_models.js';
import { MAPS } from '../portal_app/jungle_static/explore-20261005/src/explore/region.js';
import { getLearningBirds } from '../portal_app/jungle_static/explore-20261005/src/explore/bird_learning.js';
import {
  HABITAT_POOLS, POKEMON_ENCOUNTER_KEY, answerPokemonAttempt, availableTarget, ballCatchChance, ballChance, ballStock,
  caughtRole, continuePokemonAttempt, encounterTargets, loadPokemonEncounters,
  startFieldEncounter, castFieldBall, resolveFieldAnswer, resetPokemonDex, savePokemonEncounters, startPokemonAttempt, throwPokemonBall, WILD_ENCOUNTER_POOLS,
} from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_encounters.js';

const map = { id: 'camp', region: { bird: { id: 'bluebird', x: 1, z: 2, radius: 2 },
  bonusEncounterAt: { id: 'bonus', x: 7, z: 8, radius: 1.8 } } };
const birds = [{ id: 'sparrow', x: 3, z: 4, radius: 2 }, { id: 'magpie', x: 5, z: 6, radius: 2 }];
const questions = [0, 1, 2].map(index => ({ id: `q${index}`, answerId: 'yes', choices: [{ id: 'yes' }, { id: 'no' }] }));
const set = { questionIds: questions.map(question => question.id), choiceOrder: questions.map(() => ['yes', 'no']) };

test('habitats assign and rotate through the full local Dex roster', () => {
  const pools = Object.values(HABITAT_POOLS).flat();
  const speciesIds = POKEMON_DEX_ENTRIES.map(species => String(species.id));
  const familyBySpecies = new Map(POKEMON_DEX_ENTRIES.map(species => [String(species.id), Math.min(...species.evolutionIds.map(Number))]));
  assert.equal(new Set(pools).size, pools.length);
  assert.deepEqual(new Set(pools), new Set(speciesIds));
  const seenSpecies = new Set();
  for (const [mapId, pool] of Object.entries(HABITAT_POOLS)) {
    assert.ok(pool.length >= 3, `${mapId} has three local encounter slots`);
    for (let day = 0; day < pool.length; day++) {
      const area = { ...map, id: mapId };
      const targets = encounterTargets(area, birds, day * 86400000);
      targets.forEach(target => seenSpecies.add(String(target.speciesId)));
      assert.equal(new Set(targets.slice(0, 3).map(target => familyBySpecies.get(String(target.speciesId)))).size, 3,
        `${mapId} avoids same-family lineups on day ${day}`);
    }
  }
  assert.deepEqual(seenSpecies, POKEMON_3D_MODEL_IDS);
  const bonusDay = encounterTargets(map, birds, 0);
  assert.equal(bonusDay.length, 4);
  assert.equal(bonusDay[3].role, 'bonus');
  assert.equal(bonusDay[3].sourceId, 'bonus');
  assert.equal(POKEMON_DEX_ENTRIES.find(species => species.id === bonusDay[3].speciesId).rarity, 'common');
  assert.equal(new Set(bonusDay.map(target => target.speciesId)).size, 4);
  for (let day = 1; day < 3; day++) {
    const targets = encounterTargets(map, birds, day * 86400000);
    assert.equal(new Set(targets.map(target => target.speciesId)).size, 3);
    assert.equal(targets.length, 3);
    assert.deepEqual(targets.map(target => target.sourceId), ['bluebird', 'sparrow', 'magpie']);
  }
});

test('wild encounter rotations use only matching local 3D models and keep stable IDs', () => {
  const seen = new Set();
  for (const [mapId, pool] of Object.entries(WILD_ENCOUNTER_POOLS)) {
    const assigned = HABITAT_POOLS[mapId].filter(id => POKEMON_3D_MODEL_IDS.has(id));
    assert.equal(pool.length, assigned.length, `${mapId} keeps every eligible species`);
    assert.deepEqual(new Set(pool), new Set(assigned), `${mapId} preserves its habitat assignment`);
    for (let day = 0; day < pool.length; day++) {
      const at = day * 86400000;
      const first = encounterTargets({ ...map, id: mapId }, birds, at);
      const repeated = encounterTargets({ ...map, id: mapId }, birds, at);
      assert.deepEqual(first.map(target => target.id), repeated.map(target => target.id));
      const lineup = first.slice(0, 3);
      assert.equal(lineup.length, 3);
      assert.ok(lineup.every(target => POKEMON_3D_MODEL_IDS.has(String(target.speciesId))));
      const familyKeys = lineup.map(target => Math.min(...POKEMON_DEX_ENTRIES.find(species =>
        String(species.id) === String(target.speciesId)).evolutionIds.map(Number)));
      assert.equal(new Set(familyKeys).size, 3, `${mapId} keeps daily roles on separate families`);
      lineup.forEach(target => seen.add(String(target.speciesId)));
    }
  }
  assert.deepEqual(seen, POKEMON_3D_MODEL_IDS);
});

test('every authored region bonus anchor gets a distinct eligible encounter on bonus days', () => {
  for (const [mapId, area] of Object.entries(MAPS)) {
    assert.ok(area.region.storyCue, `${mapId} has a readable spawn cue`);
    assert.ok(area.region.bonusEncounterAt, `${mapId} has an authored bonus anchor`);
    const birdsInMap = getLearningBirds(area.region);
    for (const day of [0, 3, 6, 9]) {
      const targets = encounterTargets(area, birdsInMap, day * 86400000);
      assert.equal(targets.length, 4, `${mapId} day ${day} includes its bonus encounter`);
      const [animal, ...rest] = targets;
      const bonus = targets[3];
      assert.equal(bonus.role, 'bonus');
      assert.equal(bonus.sourceId, area.region.bonusEncounterAt.id);
      assert.ok(targets.every(target => POKEMON_3D_MODEL_IDS.has(String(target.speciesId))));
      const baseFamilies = new Set(targets.slice(0, 3).map(target => Math.min(...
        POKEMON_DEX_ENTRIES.find(species => String(species.id) === String(target.speciesId)).evolutionIds.map(Number))));
      const bonusFamily = Math.min(...POKEMON_DEX_ENTRIES.find(species =>
        String(species.id) === String(bonus.speciesId)).evolutionIds.map(Number));
      assert.ok(!baseFamilies.has(bonusFamily), `${mapId} bonus adds an evolution family`);
      assert.notEqual(bonus.speciesId, animal.speciesId);
      const occupiedIds = new Set(targets.slice(0, 3).map(target => String(target.speciesId)));
      const hasUnoccupiedCommon = WILD_ENCOUNTER_POOLS[mapId].some(id => {
        const species = POKEMON_DEX_ENTRIES.find(entry => String(entry.id) === id);
        const family = Math.min(...species.evolutionIds.map(Number));
        return species.rarity === 'common' && !occupiedIds.has(id) && !baseFamilies.has(family);
      });
      const bonusSpecies = POKEMON_DEX_ENTRIES.find(species => String(species.id) === String(bonus.speciesId));
      assert.equal(bonusSpecies.rarity === 'common', hasUnoccupiedCommon,
        `${mapId} prefers common bonus models and falls back only when none remain`);
      assert.deepEqual(rest.slice(0, 2).map(target => target.sourceId), birdsInMap.map(bird => bird.id));
    }
  }
});

test('legacy active encounters keep their saved role slot after roster filtering', () => {
  const legacyId = HABITAT_POOLS.camp.find(id => !POKEMON_3D_MODEL_IDS.has(id));
  assert.ok(legacyId, 'camp retains legacy Dex species outside the 3D encounter roster');
  const legacySpecies = POKEMON_DEX_ENTRIES.find(species => String(species.id) === legacyId);
  const target = { id: `camp:animal:${legacyId}:0`, mapId: 'camp', role: 'animal', speciesId: legacySpecies.id,
    name: legacySpecies.name, x: 1, z: 2, radius: 2, day: 0 };
  const records = new Map();
  const storage = { getItem: key => records.get(key), setItem: (key, value) => records.set(key, value) };
  const active = startPokemonAttempt(loadPokemonEncounters(storage), target, set, 1000);
  assert.equal(savePokemonEncounters(storage, active), true);
  const restored = loadPokemonEncounters(storage);
  assert.equal(restored.active.target.id, target.id);
  const nextTarget = encounterTargets(map, birds, 86400000)[0];
  assert.ok(POKEMON_3D_MODEL_IDS.has(String(nextTarget.speciesId)));
  assert.equal(startPokemonAttempt(restored, nextTarget, set, 2000), null,
    'different daily species cannot replace the existing active role slot');
  assert.equal(restored.active.target.id, target.id);
});

test('three first answers set the ball odds; escape survives reload and blocks immediate retry', () => {
  const records = new Map();
  const storage = { getItem: key => records.get(key), setItem: (key, value) => records.set(key, value) };
  const target = encounterTargets(map, birds, 0)[0];
  let save = startPokemonAttempt(loadPokemonEncounters(storage), target, set, 1000);
  assert.equal(savePokemonEncounters(storage, save), true);
  assert.equal(startPokemonAttempt(loadPokemonEncounters(storage), target, set, 1001)?.active.target.id, target.id);
  for (const [index, first] of ['no', 'yes', 'yes'].entries()) {
    save = answerPokemonAttempt(save, first, questions[index]);
    assert.equal(save.active.status, 'feedback');
    save = continuePokemonAttempt(save);
    if (first === 'no') {
      save = answerPokemonAttempt(save, 'yes', questions[index]);
      save = continuePokemonAttempt(save);
    }
  }
  assert.equal(save.active.status, 'ball');
  assert.equal(ballChance(save.active), .65);
  const threshold = ballCatchChance(save.active, '슈퍼볼');
  assert.equal(throwPokemonBall(save, () => threshold, 2000).caught, false);
  assert.equal(throwPokemonBall(save, () => threshold - .001, 2000).caught, true);
  const escaped = throwPokemonBall(save, () => .99, 2000);
  assert.equal(savePokemonEncounters(storage, escaped.save), true);
  const reloaded = loadPokemonEncounters(storage);
  assert.equal(reloaded.active, null);
  assert.equal(availableTarget(reloaded, target, 2001), false);
  assert.equal(startPokemonAttempt(reloaded, target, set, 2001), null);
  assert.equal(availableTarget(reloaded, target, 2000 + 86400000), true);
  assert.ok(records.has(POKEMON_ENCOUNTER_KEY));
});

test('catch persists Pokémon dex and representative-animal map completion', () => {
  const target = encounterTargets(map, birds, 0)[0];
  let save = startPokemonAttempt(loadPokemonEncounters(null), target, set, 1000);
  for (const question of questions) {
    save = continuePokemonAttempt(answerPokemonAttempt(save, 'yes', question));
  }
  assert.equal(ballChance(save.active), .9);
  const result = throwPokemonBall(save, () => .1, 2000);
  assert.equal(result.caught, true);
  assert.equal(result.save.caught[target.speciesId].count, 1);
  assert.equal(result.save.caught[target.speciesId].firstMapId, 'camp');
  assert.equal(result.save.caught[target.speciesId].firstBall, '하이퍼볼');
  assert.equal(caughtRole(result.save, map.id, 'animal'), true);
  assert.equal(availableTarget(result.save, target, 2001), false);
  let repeat = startPokemonAttempt(result.save, target, set, 2000 + 86400000);
  for (const question of questions) repeat = continuePokemonAttempt(answerPokemonAttempt(repeat, 'yes', question));
  const twice = throwPokemonBall(repeat, () => .1, 2000 + 86400001);
  assert.equal(twice.save.caught[target.speciesId].count, 2);
  assert.equal(twice.save.caught[target.speciesId].firstAt, 2000);
  assert.equal(twice.save.caught[target.speciesId].firstBall, '하이퍼볼');
});

test('stale answer cannot overwrite a completed throw in storage', () => {
  const records = new Map();
  const storage = { getItem: key => records.get(key), setItem: (key, value) => records.set(key, value) };
  const target = encounterTargets(map, birds, 0)[0];
  let save = startPokemonAttempt(loadPokemonEncounters(storage), target, set, 1000);
  savePokemonEncounters(storage, save);
  const expected = JSON.stringify(save.active);
  const staleAnswer = answerPokemonAttempt(save, 'yes', questions[0]);
  for (const question of questions) save = continuePokemonAttempt(answerPokemonAttempt(save, 'yes', question));
  const caught = throwPokemonBall(save, () => .1, 2000);
  savePokemonEncounters(storage, caught.save);
  assert.equal(savePokemonEncounters(storage, staleAnswer, expected), false);
  assert.equal(loadPokemonEncounters(storage).active, null);
  assert.equal(loadPokemonEncounters(storage).caught[target.speciesId].count, 1);
});

test('chosen balls are spent, first catches award supplies, and dex reset is scoped', () => {
  const target = encounterTargets(map, birds, 0)[0];
  let save = startPokemonAttempt(loadPokemonEncounters(null), target, set, 1000);
  for (const question of questions) save = continuePokemonAttempt(answerPokemonAttempt(save, 'yes', question));
  const result = throwPokemonBall(save, () => .1, 2000, '몬스터볼');
  assert.equal(result.ball, '몬스터볼');
  assert.equal(result.chance, ballCatchChance(save.active, '몬스터볼'));
  assert.equal(result.rewardPack['슈퍼볼'], 1);
  assert.deepEqual(ballStock(result.save), { 몬스터볼: 4, 슈퍼볼: 3, 하이퍼볼: 3, 넷볼: 2 });
  assert.equal(result.save.caught[target.speciesId].firstBall, '몬스터볼');
  const reset = resetPokemonDex({ ...result.save, unrelated: { badge: true } });
  assert.deepEqual(reset.caught, {});
  assert.deepEqual(reset.seen, {});
  assert.deepEqual(reset.roles, result.save.roles);
  assert.deepEqual(reset.balls, result.save.balls);
  assert.deepEqual(reset.rewardedSpecies, result.save.rewardedSpecies);
  assert.equal(reset.active, null);
  assert.deepEqual(reset.unrelated, { badge: true });
});

test('quiz grants a stronger ball once and an old ball phase with empty stock stays playable', () => {
  const target = encounterTargets(map, birds, 0)[0];
  let save = startPokemonAttempt({ ...loadPokemonEncounters(null), balls: { 몬스터볼: 0, 슈퍼볼: 0, 하이퍼볼: 0, 넷볼: 0 } }, target, set, 1000);
  for (const question of questions) save = continuePokemonAttempt(answerPokemonAttempt(save, 'yes', question));
  assert.equal(save.active.earnedBall, '하이퍼볼');
  assert.equal(ballStock(save)['하이퍼볼'], 1);
  assert.equal(continuePokemonAttempt(save), save);
  const records = new Map([[POKEMON_ENCOUNTER_KEY, JSON.stringify({ ...save, balls: { 몬스터볼: 0, 슈퍼볼: 0, 하이퍼볼: 0, 넷볼: 0 } })]]);
  const reloaded = loadPokemonEncounters({ getItem: key => records.get(key) });
  assert.equal(ballStock(reloaded)['하이퍼볼'], 1);
});

test('Net Ball adds a type bonus for water Pokémon while species catch rate affects odds', () => {
  const target = { ...encounterTargets(map, birds, 0)[0], speciesId: '7' };
  let save = startPokemonAttempt(loadPokemonEncounters(null), target, set, 1000);
  for (const question of questions) save = continuePokemonAttempt(answerPokemonAttempt(save, 'yes', question));
  assert.ok(ballCatchChance(save.active, '넷볼') > ballCatchChance(save.active, '몬스터볼'));
  const result = throwPokemonBall(save, () => 0, 2000, '넷볼');
  assert.equal(result.ball, '넷볼');
  assert.equal(result.save.caught['7'].firstBall, '넷볼');
});

test('field encounter charges the selected ball once and a correct answer guarantees capture after reload', () => {
  const values = new Map();
  const store = {getItem:k => values.get(k), setItem:(k,v) => values.set(k,v)};
  const target = encounterTargets(map, birds, 0)[0];
  const initial = loadPokemonEncounters(store);
  const ready = startFieldEncounter(initial, target, set, 1000);
  assert.equal(ready.active.status, 'choose');
  assert.deepEqual(ready.balls, initial.balls);
  assert.equal(resolveFieldAnswer(ready, 'yes', questions[0], 1010), null);
  const thrown = castFieldBall(ready, '슈퍼볼');
  assert.equal(thrown.balls['슈퍼볼'], initial.balls['슈퍼볼'] - 1);
  assert.equal(castFieldBall(thrown, '슈퍼볼'), null);
  assert.equal(savePokemonEncounters(store, thrown), true);
  const wrong = resolveFieldAnswer(loadPokemonEncounters(store), 'no', questions[0], 1050);
  assert.equal(wrong.correct, false);
  assert.deepEqual(wrong.save.balls, thrown.balls);
  assert.equal(startFieldEncounter(wrong.save, target, set, 1060), wrong.save);
  const result = resolveFieldAnswer(wrong.save, 'yes', questions[0], 1100);
  assert.equal(result.caught, true);
  assert.equal(result.save.caught[target.speciesId].firstBall, '슈퍼볼');
  assert.equal(result.save.caught[target.speciesId].count, 1);
  assert.equal(availableTarget(result.save, target, 1101), false);
  assert.equal(resolveFieldAnswer(result.save, 'yes', questions[0], 1102), null);
});

test('legacy interrupted quiz migrates at the same question and empty pack gets one usable ball', () => {
  const target = encounterTargets(map, birds, 0)[0];
  const legacy = startPokemonAttempt(loadPokemonEncounters(null), target, set, 1000);
  legacy.active.index = 2;
  legacy.balls = {};
  const ready = startFieldEncounter(legacy, target, set, 1001);
  assert.equal(ready.active.questionIds[0], 'q2');
  assert.equal(ready.balls['몬스터볼'], 1);
  assert.equal(castFieldBall(ready, '넷볼'), null);
  assert.equal(castFieldBall(ready, '몬스터볼').balls['몬스터볼'], 0);
});
