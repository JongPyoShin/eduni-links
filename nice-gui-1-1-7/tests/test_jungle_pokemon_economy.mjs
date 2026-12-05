import test from 'node:test';
import assert from 'node:assert/strict';
import { POKEMON_DEX_ENTRIES } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_dex.js';
import { BALL_TYPES, ballEligibility, castFieldBall } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_encounters.js';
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
