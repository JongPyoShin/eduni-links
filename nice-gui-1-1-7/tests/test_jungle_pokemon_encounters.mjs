import test from 'node:test';
import assert from 'node:assert/strict';
import { POKEMON_DEX_ENTRIES, POKEMON_DEX_FAMILIES } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_dex.js';
import { POKEMON_3D_MODEL_IDS } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_3d_models.js';
import { MAPS } from '../portal_app/jungle_static/explore-20261005/src/explore/region.js';
import { buildMixedQuestionSet, getBirdQuestion, getLearningBirds } from '../portal_app/jungle_static/explore-20261005/src/explore/bird_learning.js';
import {
  BALL_TYPES, HABITAT_POOLS, MAP_HABITAT, POKEMON_ENCOUNTER_KEY, answerPokemonAttempt, availableTarget, ballCatchChance, ballChance, ballEligibility, ballStock,
  battleCatchChance, caughtRole, continuePokemonAttempt, encounterTargets, loadPokemonEncounters, settleBattleCapture,
  startFieldEncounter, castFieldBall, resolveFieldAnswer, retryFieldQuestion, resetPokemonDex, savePokemonEncounters, startPokemonAttempt, throwPokemonBall, WILD_ENCOUNTER_POOLS,
} from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_encounters.js';
import { buyPokemonItem, SHOP_PRICES, supplyPoints } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_economy.js';

const map = { id: 'camp', region: { bird: { id: 'bluebird', x: 1, z: 2, radius: 2 },
  bonusEncounterAt: { id: 'bonus', x: 7, z: 8, radius: 1.8 } } };
const birds = [{ id: 'sparrow', x: 3, z: 4, radius: 2 }, { id: 'magpie', x: 5, z: 6, radius: 2 }];
const questions = [0, 1, 2].map(index => ({ id: `q${index}`, answerId: 'yes', choices: [{ id: 'yes' }, { id: 'no' }] }));
const set = { questionIds: questions.map(question => question.id), choiceOrder: questions.map(() => ['yes', 'no']) };
const eligibleBall = (active, save, preferred) => [preferred, '하이퍼볼', '슈퍼볼', '넷볼', '몬스터볼']
  .find(type => type && ballStock(save)[type] > 0 && ballEligibility(active, type).eligible);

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
    const habitatId = MAP_HABITAT[mapId] ?? mapId;
    const assigned = HABITAT_POOLS[habitatId].filter(id => POKEMON_3D_MODEL_IDS.has(id));
    assert.equal(pool.length, assigned.length, `${mapId} keeps every eligible species`);
    assert.deepEqual(new Set(pool), new Set(assigned), `${mapId} preserves its habitat assignment`);
    for (let day = 0; day < 4 * pool.length; day++) {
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
      assert.deepEqual(rest.slice(0, 2).map(target => target.sourceId), (area.region.wildSpots ?? birdsInMap).map(spot => spot.id));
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
  const ball = eligibleBall(save.active, save, '슈퍼볼');
  const threshold = ballCatchChance(save.active, ball);
  assert.equal(throwPokemonBall(save, () => threshold, 2000, ball).caught, false);
  assert.equal(throwPokemonBall(save, () => threshold - .001, 2000, ball).caught, true);
  const escaped = throwPokemonBall(save, () => .99, 2000, ball);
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
  const result = throwPokemonBall(save, () => .1, 2000, eligibleBall(save.active, save, '하이퍼볼'));
  assert.equal(result.caught, true);
  assert.equal(result.save.caught[target.speciesId].count, 1);
  assert.equal(result.save.caught[target.speciesId].firstMapId, 'camp');
  assert.equal(result.save.caught[target.speciesId].firstBall, '하이퍼볼');
  assert.equal(caughtRole(result.save, map.id, 'animal'), true);
  assert.equal(availableTarget(result.save, target, 2001), false);
  let repeat = startPokemonAttempt(result.save, target, set, 2000 + 86400000);
  for (const question of questions) repeat = continuePokemonAttempt(answerPokemonAttempt(repeat, 'yes', question));
  const twice = throwPokemonBall(repeat, () => .1, 2000 + 86400001, eligibleBall(repeat.active, repeat, '하이퍼볼'));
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
  const caught = throwPokemonBall(save, () => .1, 2000, eligibleBall(save.active, save, '하이퍼볼'));
  savePokemonEncounters(storage, caught.save);
  assert.equal(savePokemonEncounters(storage, staleAnswer, expected), false);
  assert.equal(loadPokemonEncounters(storage).active, null);
  assert.equal(loadPokemonEncounters(storage).caught[target.speciesId].count, 1);
});

test('chosen balls are spent without routine pack rewards, and dex reset preserves economy', () => {
  const target = { ...encounterTargets(map, birds, 0)[0], speciesId: '7' };
  let save = startPokemonAttempt(loadPokemonEncounters(null), target, set, 1000);
  for (const question of questions) save = continuePokemonAttempt(answerPokemonAttempt(save, 'yes', question));
  const result = throwPokemonBall(save, () => .1, 2000, '몬스터볼');
  assert.equal(result.ball, '몬스터볼');
  assert.equal(result.chance, ballCatchChance(save.active, '몬스터볼'));
  assert.equal(result.rewards.points, 5);
  assert.equal(result.rewardPack, undefined);
  assert.deepEqual(ballStock(result.save), { 몬스터볼: 2 + Number(result.rewards.treasure), 슈퍼볼: 2, 하이퍼볼: 1, 넷볼: 1, 깃털볼: 0, 동굴볼: 0 });
  assert.equal(result.save.caught[target.speciesId].firstBall, '몬스터볼');
  const reset = resetPokemonDex({ ...result.save, items: { evolutionStone: 2 }, evolutionExam: { status: 'active' }, unrelated: { badge: true } });
  assert.deepEqual(reset.caught, {});
  assert.deepEqual(reset.seen, {});
  assert.deepEqual(reset.roles, result.save.roles);
  assert.deepEqual(reset.balls, result.save.balls);
  assert.deepEqual(reset.rewardedSpecies, result.save.rewardedSpecies);
  assert.equal(reset.active, null);
  assert.equal(reset.points, result.save.points);
  assert.deepEqual(reset.items, { evolutionStone: 2 });
  assert.equal(reset.evolutionExam, null);
  assert.deepEqual(reset.unrelated, { badge: true });
});

test('quiz does not grant free balls and old ball-phase saves stay unchanged', () => {
  const target = encounterTargets(map, birds, 0)[0];
  let save = startPokemonAttempt({ ...loadPokemonEncounters(null), balls: { 몬스터볼: 0, 슈퍼볼: 0, 하이퍼볼: 0, 넷볼: 0 } }, target, set, 1000);
  for (const question of questions) save = continuePokemonAttempt(answerPokemonAttempt(save, 'yes', question));
  assert.equal(save.active.earnedBall, undefined);
  assert.equal(ballStock(save)['하이퍼볼'], 0);
  assert.equal(continuePokemonAttempt(save), save);
  const records = new Map([[POKEMON_ENCOUNTER_KEY, JSON.stringify({ ...save, balls: { 몬스터볼: 0, 슈퍼볼: 0, 하이퍼볼: 0, 넷볼: 0 } })]]);
  const reloaded = loadPokemonEncounters({ getItem: key => records.get(key) });
  assert.equal(ballStock(reloaded)['하이퍼볼'], 0);
});

test('Net Ball adds a type bonus for water Pokémon while species catch rate affects odds', () => {
  const target = { ...encounterTargets(map, birds, 0)[0], speciesId: '7' };
  let save = startPokemonAttempt(loadPokemonEncounters(null), target, set, 1000);
  for (const question of questions) save = continuePokemonAttempt(answerPokemonAttempt(save, 'yes', question));
  assert.ok(ballCatchChance(save.active, '넷볼') > ballCatchChance(save.active, '몬스터볼'));
  const middleWater = { target: { speciesId: '8' }, status: 'choose' };
  assert.equal(ballEligibility(middleWater, '넷볼').eligible, true);
  assert.equal(ballEligibility(middleWater, '몬스터볼').eligible, false);
  assert.equal(ballEligibility({ target: { speciesId: '47' } }, '넷볼').eligible, true,
    'Net Ball meets the middle form tier for a bug Pokémon');
  assert.equal(ballEligibility({ target: { speciesId: '7' } }, '몬스터볼').eligible, true,
    'base starter should not inherit its final form catch tier');
  assert.equal(ballEligibility({ target: { speciesId: '9' } }, '몬스터볼').eligible, false);
  assert.equal(ballEligibility({ target: { speciesId: '9' } }, '하이퍼볼').eligible, true);
  const result = throwPokemonBall(save, () => 0, 2000, '넷볼');
  assert.equal(result.ball, '넷볼');
  assert.equal(result.save.caught['7'].firstBall, '넷볼');
});

test('field encounter charges the selected ball once and a correct answer guarantees capture after reload', () => {
  const values = new Map();
  const store = {getItem:k => values.get(k), setItem:(k,v) => values.set(k,v)};
  const target = encounterTargets(map, birds, 0)[0];
  const initial = loadPokemonEncounters(store);
  const realSet = buildMixedQuestionSet('easy', {random:()=>.1});
  const original = getBirdQuestion(realSet.questionIds[0]);
  const ready = startFieldEncounter(initial, target, realSet, 1000);
  assert.equal(ready.active.status, 'choose');
  assert.deepEqual(ready.balls, initial.balls);
  assert.equal(resolveFieldAnswer(ready, 'yes', questions[0], 1010), null);
  const ball = eligibleBall(ready.active, ready, '슈퍼볼');
  const thrown = castFieldBall(ready, ball);
  assert.equal(thrown.balls[ball], initial.balls[ball] - 1);
  assert.equal(castFieldBall(thrown, ball), null);
  assert.equal(savePokemonEncounters(store, thrown), true);
  const wrong = resolveFieldAnswer(loadPokemonEncounters(store), original.choices[1].id, original, 1050);
  assert.equal(wrong.correct, false);
  assert.deepEqual(wrong.save.balls, thrown.balls);
  assert.equal(startFieldEncounter(wrong.save, target, realSet, 1060), wrong.save);
  assert.equal(resolveFieldAnswer(wrong.save, original.answerId, original, 1070),null);
  const retry = retryFieldQuestion(wrong.save,original,1080,()=>.2);
  assert.ok(savePokemonEncounters(store,retry.save));
  const resumed = loadPokemonEncounters(store);
  const alternate = getBirdQuestion(resumed.active.questionIds[0]);
  assert.notEqual(alternate.prompt,original.prompt);
  assert.deepEqual(resumed.balls,thrown.balls);
  const escaped = resolveFieldAnswer(resumed,alternate.choices[1].id,alternate,1100);
  assert.equal(escaped.caught,false);
  assert.equal(availableTarget(escaped.save,target,1101),true);
  assert.equal(escaped.save.caught[target.speciesId],undefined);
  assert.equal(startFieldEncounter(escaped.save,target,realSet,1101).active.target.id,target.id);
  const previousCooldown = {...escaped.save,cooldowns:{'camp:animal':86401100}};
  assert.equal(availableTarget(previousCooldown,target,1101,true),true);
  assert.equal(startFieldEncounter(previousCooldown,target,realSet,1101).active.target.id,target.id);
  assert.deepEqual(escaped.save.balls,thrown.balls);
  assert.equal(retryFieldQuestion(escaped.save,alternate,1102),null);
  const result = resolveFieldAnswer(resumed,alternate.answerId,alternate,1100);
  assert.equal(result.caught, true);
  assert.equal(result.save.caught[target.speciesId].firstBall, ball);
  assert.equal(result.save.caught[target.speciesId].count, 1);
  assert.equal(availableTarget(result.save, target, 1101), false);
  assert.equal(resolveFieldAnswer(result.save, 'yes', questions[0], 1102), null);
});

test('legacy interrupted quiz migrates at the same question without injecting free stock', () => {
  const target = encounterTargets(map, birds, 0)[0];
  const legacy = startPokemonAttempt(loadPokemonEncounters(null), target, set, 1000);
  legacy.active.index = 2;
  legacy.balls = {};
  const ready = startFieldEncounter(legacy, target, set, 1001);
  assert.equal(ready.active.questionIds[0], 'q2');
  assert.equal(ready.balls['몬스터볼'] || 0, 0);
  assert.equal(castFieldBall(ready, '넷볼'), null);
  assert.equal(castFieldBall(ready, '몬스터볼'), null);
  const funded = supplyPoints(supplyPoints(ready));
  const purchased = buyPokemonItem(funded, 'ball:몬스터볼');
  assert.equal(purchased.save.balls['몬스터볼'], 1);
  assert.equal(castFieldBall({ ...ready, ...purchased.save }, '몬스터볼').balls['몬스터볼'], 0);
});

test('battle capture previews ball and species effects, then persists one paid result', () => {
  const water = { id: 'water', speciesId: '7', mapId: 'camp', role: 'animal' };
  const bug = { speciesId: '10' };
  const other = { speciesId: '4' };
  const rare = { speciesId: '150' };
  const chance = (target, ball) => battleCatchChance({ target, ball });
  assert.ok(chance(water, '몬스터볼') < chance(water, '슈퍼볼'));
  assert.ok(chance(water, '슈퍼볼') < chance(water, '하이퍼볼'));
  assert.ok(chance(water, '넷볼') > chance(water, '몬스터볼'));
  assert.ok(chance(bug, '넷볼') > chance(bug, '몬스터볼'));
  assert.equal(chance(other, '넷볼'), chance(other, '몬스터볼'));
  assert.ok(chance(rare, '하이퍼볼') < chance(water, '하이퍼볼'));
  assert.equal(chance({ speciesId: '9' }, '몬스터볼'), 0);
  for (const species of POKEMON_DEX_ENTRIES) for (const ball of BALL_TYPES) {
    const active = { target: { speciesId: species.id } };
    const odds = battleCatchChance(active, ball);
    if (ballEligibility(active, ball).eligible) assert.ok(odds >= .15 && odds <= .90, `${species.id} ${ball}: ${odds}`);
    else assert.equal(odds, 0);
  }

  const values = new Map();
  const store = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
  const initial = { ...loadPokemonEncounters(store), rewardLedger: { day: 0, count: 0, targets: [], treasure: true } };
  const paid = castFieldBall(startFieldEncounter(initial, water, set, 1000), '넷볼');
  const won = { ...paid, active: { ...paid.active, status: 'won', battle: { battleId: 'battle-1', status: 'won' } } };
  assert.equal(settleBattleCapture(paid, 1010, assert.fail), null);
  savePokemonEncounters(store, won);
  const saved = loadPokemonEncounters(store);
  const expected = JSON.stringify(saved.active);
  const caught = settleBattleCapture(saved, 1010, () => 0);
  const miss = settleBattleCapture(saved, 1010, () => battleCatchChance(saved.active));
  assert.equal(caught.caught, true);
  assert.equal(caught.save.caught['7'].count, 1);
  assert.deepEqual(caught.rewards, { points: 5, treasure: false, megaEnergy: 1 });
  assert.equal(miss.caught, false);
  assert.deepEqual(miss.rewards, { points: 0, treasure: false, megaEnergy: 1 });
  for (const result of [caught, miss]) {
    assert.deepEqual(result.save.balls, paid.balls);
    assert.equal(result.save.active, null);
    assert.equal(availableTarget(result.save, water, 1011), false);
    assert.equal(result.save.lastBattleCapture.battleId, 'battle-1');
  }
  assert.deepEqual(miss.save.caught, paid.caught);
  assert.deepEqual(miss.save.roles, paid.roles);
  assert.equal(miss.save.points, paid.points);
  assert.ok(savePokemonEncounters(store, miss.save, expected));
  assert.equal(savePokemonEncounters(store, caught.save, expected), false);
  const reloaded = loadPokemonEncounters(store);
  assert.deepEqual(reloaded.lastBattleCapture, miss.save.lastBattleCapture);
  assert.equal(settleBattleCapture(reloaded, 1020, assert.fail), null);
  assert.equal(settleBattleCapture({ ...reloaded, active: won.active }, 90000000, assert.fail), null);
});


test('two ordinary slots always offer a basic form; guests mix all evolution stages', () => {
  const paths = POKEMON_DEX_FAMILIES.flatMap(family => family.paths);
  for (const mapId of Object.keys(WILD_ENCOUNTER_POOLS)) {
    const counts = [0, 0, 0];
    for (let day = 0; day < 32; day++) {
      const normal = encounterTargets({ ...map, id: mapId }, birds, day * 86400000).slice(0, 3);
      normal.forEach(({ speciesId }, index) => {
        const path = paths.find(path => path.includes(speciesId));
        const stage = path[0] === speciesId ? 0 : path.at(-1) === speciesId ? 2 : 1;
        if (index < 2) assert.equal(stage, 0);
        counts[stage]++;
      });
    }
    assert.deepEqual(counts, [72, 16, 8], mapId);
  }
});

test('partner points stop at exam readiness and never register an evolution automatically', () => {
  let save = loadPokemonEncounters(null);
  let now = 86400000;
  function catchOne(id) {
    save = { ...save, balls: Object.fromEntries(BALL_TYPES.map(type => [type, 1])) };
    const target = { id: 'catch-' + now, speciesId: id, mapId: 'camp', role: 'animal' };
    let pending = startFieldEncounter(save, target, set, now);
    pending = castFieldBall(pending, eligibleBall(pending.active, pending, '몬스터볼'));
    assert.deepEqual(pending.partner, save.partner);
    const result = resolveFieldAnswer(pending, 'yes', questions[0], now);
    assert.equal(resolveFieldAnswer(result.save, 'yes', questions[0], now), null);
    save = loadPokemonEncounters({getItem: () => JSON.stringify(result.save)});
    now += 86400001;
    return result;
  }
  catchOne('7');
  assert.deepEqual(save.partner, { id: '7', points: 0, needed: 3 });
  catchOne('7'); catchOne('7'); catchOne('7');
  assert.deepEqual(save.partner, { id: '7', points: 3, needed: 3 });
  catchOne('7');
  assert.deepEqual(save.partner, { id: '7', points: 3, needed: 3 });
  assert.equal(save.caught['8'], undefined);
  assert.equal(save.caught['7'].trained, undefined);
  assert.equal(catchOne('9').evolved, '');
  assert.equal(save.caught['9'].count, 1);
  assert.equal(resetPokemonDex(save).partner, null);
});

test('a visible first Camp companion can retry after a failed battle without charging a ball', () => {
  const now = 90000, [target] = encounterTargets(map, birds, now);
  const save = { ...loadPokemonEncounters(null), balls: {'몬스터볼':3},
    caught:{'9':{count:1}}, roles:{'river-meadow':['animal']},
    cooldowns:{'camp:animal':now+60000} };
  assert.equal(availableTarget(save,target,now,true),true);
  const retry = startFieldEncounter(save,target,null,now,true);
  assert.equal(retry.active.status,'battle-ready');
  assert.deepEqual(retry.balls,save.balls);
  assert.deepEqual(retry.cooldowns,save.cooldowns);
  const alreadyMet = {...save, roles:{...save.roles,camp:['animal']}};
  assert.equal(startFieldEncounter(alreadyMet,target,null,now,true),null);
  const [other] = encounterTargets({...map,id:'river-meadow'},birds,now);
  const otherOnCooldown = {...save,cooldowns:{'river-meadow:animal':now+60000}};
  assert.equal(startFieldEncounter(otherOnCooldown,other,null,now,true),null);
});
