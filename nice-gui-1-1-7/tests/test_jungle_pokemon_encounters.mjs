import test from 'node:test';
import assert from 'node:assert/strict';
import { POKEMON_DEX_ENTRIES } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_dex.js';
import {
  HABITAT_POOLS, POKEMON_ENCOUNTER_KEY, answerPokemonAttempt, availableTarget, ballCatchChance, ballChance, ballStock,
  caughtRole, continuePokemonAttempt, encounterTargets, loadPokemonEncounters,
  resetPokemonDex, savePokemonEncounters, startPokemonAttempt, throwPokemonBall,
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
  assert.deepEqual(seenSpecies, new Set(speciesIds));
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
