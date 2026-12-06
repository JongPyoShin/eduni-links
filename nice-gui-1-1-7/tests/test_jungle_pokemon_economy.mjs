import test from 'node:test';
import assert from 'node:assert/strict';
import { POKEMON_DEX_ENTRIES } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_dex.js';
import { BALL_TYPES, ballEligibility, battleCatchChance, castFieldBall, loadPokemonEncounters } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_encounters.js';
import { awardEncounter, buyPokemonItem, claimTrailLoot, SHOP_PRICES, supplyPoints } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_economy.js';
import { pokemonShopPanel } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_shop.js';

const empty = () => ({ points: 0, balls: Object.fromEntries(BALL_TYPES.map(type => [type, 0])), items: {}, claimedLoot: {} });

test('strong species require an appropriate ball and failed eligibility never spends stock', () => {
  const strong = POKEMON_DEX_ENTRIES.find(species => ['legendary', 'mythical', 'very-rare'].includes(species.rarity));
  assert.ok(strong);
  const active = { target: { speciesId: strong.id }, fieldBallFlow: true, status: 'choose' };
  const weak = ballEligibility(active, '몬스터볼');
  assert.equal(weak.eligible, false);
  assert.match(weak.reason, /하이퍼볼/);
  const save = { ...empty(), balls: { ...empty().balls, 몬스터볼: 1 }, active };
  assert.equal(castFieldBall(save, '몬스터볼'), null);
  assert.equal(save.balls.몬스터볼, 1);
});

test('shop purchases persist points and inventory; insufficient funds do not change save', () => {
  const poor = empty();
  assert.equal(buyPokemonItem(poor, 'ball:몬스터볼').ok, false);
  const bought = buyPokemonItem({ ...poor, points: SHOP_PRICES['ball:몬스터볼'] + 40 }, 'ball:몬스터볼');
  assert.equal(bought.save.points, 40);
  assert.equal(bought.save.balls.몬스터볼, 1);
  const stone = buyPokemonItem(bought.save, 'evolutionStone');
  assert.equal(stone.save.items.evolutionStone, 1);
  const potion = buyPokemonItem({ ...stone.save, points:12 }, 'potion');
  assert.equal(potion.save.points,0);
  assert.equal(potion.save.items.potion,1);
  assert.ok(pokemonShopPanel(potion.save).cards.some(card => card.action.itemId === 'potion'));
});

test('specialty balls survive old saves and work only in the situation shown in the shop', () => {
  const legacy = { version: 1, points: 40, balls: { 몬스터볼: 7, 넷볼: 2 },
    caught: {}, seen: {}, roles: {}, cooldowns: {} };
  const flight = buyPokemonItem(legacy, 'ball:깃털볼');
  const cave = buyPokemonItem(flight.save, 'ball:동굴볼');
  assert.equal(cave.save.points, 0);
  assert.equal(cave.save.balls.몬스터볼, 7);
  assert.equal(cave.save.balls.넷볼, 2);
  const loaded = loadPokemonEncounters({ getItem: () => JSON.stringify(cave.save) });
  assert.equal(loaded.balls.깃털볼, 1);
  assert.equal(loaded.balls.동굴볼, 1);
  const active = (speciesId, mapId) => ({ target: { speciesId, mapId }, fieldBallFlow: true, status: 'choose' });
  assert.equal(ballEligibility(active('16', 'camp'), '깃털볼').eligible, true);
  assert.equal(castFieldBall({ ...loaded, active: active('7', 'camp') }, '깃털볼'), null);
  const caveCatch = active('150', 'cave');
  assert.equal(ballEligibility(caveCatch, '동굴볼').eligible, true);
  assert.ok(battleCatchChance(caveCatch, '동굴볼') > battleCatchChance(caveCatch, '하이퍼볼'));
  assert.equal(castFieldBall({ ...loaded, active: active('150', 'camp') }, '동굴볼'), null);
  assert.equal(castFieldBall({ ...loaded, active: caveCatch }, '동굴볼').balls.동굴볼, 0);
  const models = pokemonShopPanel(loaded).cards.filter(card => card.ballStyle);
  assert.equal(new Set(models.map(card => card.ballStyle)).size, 6);
  assert.equal(models.find(card => card.title === '동굴볼').status, '22점 · 1개 보유');
});

test('quiz errand points renew and field treasure is claimed once', () => {
  assert.equal(supplyPoints(empty()).points, 4);
  assert.equal(supplyPoints(supplyPoints(empty())).points, 8);
  const first = claimTrailLoot(empty(), 'camp', 'chest-1');
  assert.deepEqual(first.reward, { points: 15, ball: '몬스터볼' });
  assert.equal(first.save.balls.몬스터볼, 1);
  const duplicate = claimTrailLoot(first.save, 'camp', 'chest-1');
  assert.equal(duplicate.ok, false);
  assert.equal(duplicate.save.points, first.save.points);
  assert.equal(claimTrailLoot(empty(), 'trail', 0).ok, true, 'zero is a valid first treasure id');
});

test('encounter rewards cap daily points, ignore duplicate targets and allow one lucky find', () => {
  let save = empty();
  const at = 1000;
  for (let index = 0; index < 5; index++) {
    const result = awardEncounter(save, { id: `target-${index}` }, at, () => 0);
    save = result.save;
  }
  assert.equal(save.points, 15);
  assert.equal(save.balls.몬스터볼, 1);
  const repeat = awardEncounter(save, { id: 'target-0' }, at, () => 0);
  assert.equal(repeat.save.points, 15);
  assert.equal(repeat.save.balls.몬스터볼, 1);
});
