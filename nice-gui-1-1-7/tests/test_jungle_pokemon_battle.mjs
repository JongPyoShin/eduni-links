import test from 'node:test';
import assert from 'node:assert/strict';
import { BATTLE_TURN_LIMIT, BATTLE_TYPES, ownedBattlePartners, typeEffectiveness,
  normalizeBattle, startPokemonBattle, playPokemonBattleTurn, retreatPokemonBattle,
  finishPokemonBattle, pokemonBattleView } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_battle.js';
import { castFieldBall, settleBattleCapture, startFieldEncounter } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_encounters.js';

const saveFor = (wildId, caught = {}, options = {}) => ({
  caught, cooldowns: {}, balls: { 몬스터볼: 0, 슈퍼볼: 0, 하이퍼볼: 0, 넷볼: 0 },
  ...options,
  active: { fieldBallFlow: true, status: 'question', ball: '몬스터볼', questionIds: ['q'], choiceOrder: [['yes', 'no']], index: 0,
    target: { id: `camp:animal:${wildId}:day1`, mapId: 'camp', role: 'animal', speciesId: String(wildId), name: '야생 포켓몬' } },
});

const startWild = (balls = 2) => {
  const {active:{target}, ...save} = saveFor(4, { 7:{count:1} });
  save.balls.몬스터볼 = balls;
  save.rewardLedger = {day:0,count:0,targets:[],treasure:true};
  return startFieldEncounter(save, target, null, 1000, true);
};

test('ordinary wild battles reserve no ball before victory and settle exactly one post-win throw', () => {
  const ready = startWild();
  assert.equal(ready.active.status,'battle-ready');
  assert.deepEqual(ready.active.questionIds,[]);
  const battle = startPokemonBattle(ready, '7', 1000);
  assert.equal(settleBattleCapture(battle, 1000, assert.fail, '몬스터볼'),null);
  const victory = playPokemonBattleTurn(playPokemonBattleTurn(battle,'charged'),'charged');
  assert.equal(victory.active.status,'won');
  assert.equal(victory.balls.몬스터볼, 2);
  assert.equal(settleBattleCapture(victory,1000,assert.fail,'슈퍼볼'),null);
  for (const [roll, caught] of [[0,true],[.99,false]]) {
    const resumed = JSON.parse(JSON.stringify(victory));
    const result = settleBattleCapture(resumed,1000,() => roll,'몬스터볼');
    assert.equal(result.caught,caught);
    assert.equal(result.save.balls.몬스터볼,1);
    assert.equal(result.save.caught['4']?.count ?? 0,Number(caught));
    assert.equal(settleBattleCapture(JSON.parse(JSON.stringify(result.save)),1001,assert.fail,'몬스터볼'),null);
  }
});

test('an unpaid camp picker upgrades to battle; a paid camp quiz keeps its prepaid ball', () => {
  const { active: { target }, ...save } = saveFor(4, { 7: { count: 1 } });
  save.roles = { 'river-meadow': ['animal'] };
  save.balls.몬스터볼 = 2;
  const set = { questionIds: ['q', 'q2', 'q3'], choiceOrder: [['yes', 'no'], ['yes', 'no'], ['yes', 'no']], subjects: ['생각'] };
  const chooser = startFieldEncounter(save, target, set, 1000);
  assert.equal(chooser.active.status, 'choose');
  const upgraded = startFieldEncounter(chooser, target, null, 1001, true);
  assert.equal(upgraded.active.status, 'battle-ready');
  assert.deepEqual(upgraded.active.questionIds, []);
  assert.deepEqual(upgraded.balls, chooser.balls);

  const paid = castFieldBall(chooser, '몬스터볼');
  assert.equal(paid.balls.몬스터볼, 1);
  assert.equal(startFieldEncounter(paid, target, null, 1002, true), paid);
  const battle = startPokemonBattle(paid, '7', 1003);
  const victory = playPokemonBattleTurn(playPokemonBattleTurn(battle, 'charged'), 'charged');
  const result = settleBattleCapture(victory, 1004, () => 0);
  assert.equal(result.save.caught['4'].count, 1);
  assert.equal(result.save.balls.몬스터볼, 1);
  assert.equal(settleBattleCapture(result.save, 1005, assert.fail), null);
});

test('loss, retreat, partner selection cancellation and winning without balls register nothing', () => {
  const ready = startWild(0);
  const battle = startPokemonBattle(ready,'7',1000);
  let lost = battle;
  while (lost.active.status === 'battle') lost = playPokemonBattleTurn(lost,'defend');
  const won = playPokemonBattleTurn(playPokemonBattleTurn(battle,'charged'),'charged');
  assert.equal(won.active.status,'won');
  assert.equal(settleBattleCapture(won,1000,assert.fail,'몬스터볼'),null);
  for (const state of [ready,lost,retreatPokemonBattle(battle),won]) {
    const finished = finishPokemonBattle(state,1000);
    assert.equal(finished.active,null);
    assert.deepEqual(finished.caught,ready.caught);
    assert.deepEqual(finished.balls,ready.balls);
  }
});

test('a new Mew encounter saves the ball for victory and keeps already-paid Mew saves playable', () => {
  const { active, ...save } = saveFor(151, { 197: { count: 1 } });
  const target = { ...active.target, id: 'special:151', speciesId: '151', mapId: 'giant-tree',
    name: '뮤', role: 'special-151', special: true };
  save.balls.하이퍼볼 = 2;
  const ready = startFieldEncounter(save, target, null, 1000);
  assert.equal(ready.active.status, 'battle-ready');
  assert.equal(ready.active.battleFirst, true);
  assert.equal(castFieldBall(ready, '하이퍼볼'), null);
  const unpaid = { ...ready, active: { ...ready.active, battleFirst: false, status: 'choose' } };
  assert.deepEqual(startFieldEncounter(unpaid, target, null, 1000), ready);
  const battle = startPokemonBattle(ready, '197', 1000);
  let lost = battle;
  while (lost.active.status === 'battle') lost = playPokemonBattleTurn(lost, 'defend');
  for (const abandoned of [ready, lost, retreatPokemonBattle(battle)]) {
    const finished = finishPokemonBattle(abandoned, 2000);
    assert.deepEqual(finished.balls, save.balls);
    assert.deepEqual(finished.caught, save.caught);
  }
  let won = battle;
  while (won.active.status === 'battle') {
    won = playPokemonBattleTurn(won, won.active.battle.focus ? 'charged' : 'quick');
  }
  assert.equal(won.active.status, 'won');
  assert.deepEqual(won.balls, save.balls);
  assert.equal(settleBattleCapture(won, 3000, assert.fail, '슈퍼볼'), null);
  const captured = settleBattleCapture(JSON.parse(JSON.stringify(won)), 3000, () => 0, '하이퍼볼').save;
  assert.equal(captured.balls.하이퍼볼, 1);
  assert.equal(captured.caught['151'].count, 1);
  assert.equal(settleBattleCapture(captured, 3001, assert.fail, '하이퍼볼'), null);

  const legacy = { ...won, balls: captured.balls, active: { ...won.active, battleFirst: false, ball: '하이퍼볼' } };
  const resumed = startFieldEncounter(legacy, target, null, 1000);
  assert.deepEqual(resumed, legacy);
  const legacyCapture = settleBattleCapture(resumed, 3000, () => 0).save;
  assert.equal(legacyCapture.caught['151'].count, 1);
  assert.equal(legacyCapture.balls.하이퍼볼, 1);
});

test('all Dex partners require an owned record, including evolved forms with zero count', () => {
  const save = saveFor(1, { 1: { count: 0 }, 25: { count: 1 }, 26: { count: 0, evolvedAt: 12 } });
  assert.deepEqual(ownedBattlePartners(save).map(item => item.id), ['25', '26']);
  assert.equal(startPokemonBattle(save, '1'), null);
  assert.equal(startPokemonBattle(save, '9999'), null);
  assert.ok(ownedBattlePartners(save)[0].stats.attack > 0);
});

test('type chart handles weaknesses, resistances, dual types, and immunity', () => {
  assert.equal(BATTLE_TYPES.length, 18);
  assert.equal(typeEffectiveness('물', ['불꽃', '비행']), 2);
  assert.equal(typeEffectiveness('불꽃', ['물']), .5);
  assert.equal(typeEffectiveness('전기', ['물', '비행']), 4);
  assert.equal(typeEffectiveness('전기', ['땅']), 0);
  assert.equal(typeEffectiveness('노말', ['고스트']), 0);
  assert.equal(typeEffectiveness('무속성', ['고스트']), 1);
});

test('battle presents a telegraphed enemy move, stats, and type-aware move choices', () => {
  const battle = startPokemonBattle(saveFor(4, { 7: { count: 1 } }), '7');
  const view = pokemonBattleView(battle);
  const charged = view.actions.find(action => action.action === 'charged');
  assert.equal(charged.moveType, '물');
  assert.equal(charged.effectiveness, 2);
  assert.equal(view.playerHp, view.playerMaxHp);
  assert.ok(view.wildMaxHp > 0);
  assert.match(view.enemyNextMoveHint, /다음:/);
  assert.ok(battle.active.battle.battleId);
  assert.ok(['swift', 'charge', 'pause', 'feint'].includes(battle.active.battle.enemyMove.id));
});

test('battle shows short action names and only useful matchup and focus details', () => {
  const battle = startPokemonBattle(saveFor(395, { 172: { count: 1 } }), '172');
  const view = pokemonBattleView(battle);
  const actions = Object.fromEntries(view.actions.map(action => [action.action, [action.label, action.detail]]));
  assert.deepEqual(actions.quick, ['빠른 공격', '불리']);
  assert.deepEqual(actions.charged, ['전기 강공격', '유리 · 집중 −1']);
  assert.deepEqual(actions.defend, ['방어하기', '']);
  assert.equal(view.enemyNextMoveHint, '상대 다음: 속임수 공격 · 방어를 뚫어요');

  battle.active.battle.focus = 0;
  const depleted = pokemonBattleView(battle).actions;
  assert.equal(depleted.find(action => action.action === 'charged').disabled, true);
  assert.equal(depleted.find(action => action.action === 'defend').detail, '집중 +1');
});

test('quick hits can interrupt a telegraphed charge, while type damage is visible', () => {
  const battle = startPokemonBattle(saveFor(5, { 7: { count: 1 } }), '7');
  assert.equal(battle.active.battle.enemyMove.id, 'charge');
  const result = playPokemonBattleTurn(battle, 'quick');
  assert.equal(result.active.battle.lastDamage.interrupted, true);
  assert.equal(result.active.battle.lastDamage.toPlayer, 0);
  assert.match(pokemonBattleView(result).body, /끊었어요/);
});

test('defense never heals, focus is limited, and an immune move has a typeless counter', () => {
  const save = saveFor(92, { 19: { count: 1 } });
  let battle = startPokemonBattle(save, '19');
  const initialHp = battle.active.battle.playerHp;
  const view = pokemonBattleView(battle);
  assert.equal(view.actions.find(action => action.action === 'quick').effectiveness, 0);
  assert.equal(view.actions.find(action => action.action === 'charged').effectiveness, 0);
  assert.equal(view.actions.find(action => action.action === 'trick').effectiveness, 1);
  battle = playPokemonBattleTurn(battle, 'defend');
  assert.equal(battle.active.battle.playerHp, initialHp);
  battle = playPokemonBattleTurn(battle, 'charged');
  battle = playPokemonBattleTurn(battle, 'charged');
  assert.equal(battle.active.battle.focus, 0);
  assert.equal(pokemonBattleView(battle).actions.find(action => action.action === 'charged').disabled, true);
  const trick = playPokemonBattleTurn(battle, 'trick');
  assert.equal(trick.active.battle.lastDamage.toWild, 1);
});

test('no progress cannot stall forever: the encounter ends at the turn limit', () => {
  let battle = startPokemonBattle(saveFor(92, { 19: { count: 1 } }), '19');
  for (let turn = 0; turn < BATTLE_TURN_LIMIT; turn += 1) battle = playPokemonBattleTurn(battle, 'defend');
  assert.equal(battle.active.status, 'lost');
  assert.equal(battle.active.battle.wildHp, battle.active.battle.wildMaxHp);
  assert.equal(finishPokemonBattle(battle, 1000).active, null);
});

test('strong type strategy can win and one-shot settlement uses the already charged ball', () => {
  let battle = startPokemonBattle(saveFor(4, { 7: { count: 1 } }), '7');
  battle = playPokemonBattleTurn(battle, 'charged');
  assert.ok(battle.active.battle.wildHp < battle.active.battle.wildMaxHp);
  battle = playPokemonBattleTurn(battle, 'charged');
  assert.equal(battle.active.status, 'won');
  assert.equal(battle.active.ball, '몬스터볼');
  assert.equal(battle.balls.몬스터볼, 0);
  const caught = settleBattleCapture(battle, 1000, () => 0);
  assert.equal(caught.caught, true);
  assert.equal(caught.save.lastBattleCapture.battleId, battle.active.battle.battleId);
  assert.equal(caught.save.balls.몬스터볼, Number(caught.rewards.treasure));
  assert.equal(settleBattleCapture(caught.save, 1001, assert.fail), null);
});

test('retreat cools down the encounter but never damages the owned partner record', () => {
  const save = saveFor(150, { 25: { count: 1 } });
  const battle = startPokemonBattle(save, '25');
  const retreated = retreatPokemonBattle(battle);
  const finished = finishPokemonBattle(retreated, 1000);
  assert.equal(retreated.active.status, 'retreated');
  assert.equal(finished.active, null);
  assert.equal(finished.cooldowns['camp:animal'], 86401000);
  assert.equal(finished.caught['25'].count, 1);
});

test('version-one battles migrate and preserve explicit zero HP', () => {
  const old = { target: { id: 'legacy-wild', speciesId: '150', mapId: 'camp', role: 'animal' }, fieldBallFlow: true, ball: '몬스터볼',
    status: 'lost', battle: { partnerId: '25', turn: 4, playerHp: 0, wildHp: 2, status: 'lost' } };
  const migrated = normalizeBattle(old);
  assert.equal(migrated.status, 'lost');
  assert.equal(migrated.battle.version, 2);
  assert.equal(migrated.battle.battleId, 'legacy:legacy-wild');
  assert.equal(migrated.battle.playerHp, 0);
  assert.equal(migrated.battle.enemyMove.type, '에스퍼');
});

test('potions heal before the enemy acts, consume one turn and cap at max HP', () => {
  const start = startPokemonBattle(saveFor(7, {25:{count:1}}, {items:{potion:1, evolutionStone:2}}), '25');
  const potionAction = save => pokemonBattleView(save).actions.find(item => item.action === 'potion');
  assert.equal(potionAction(start).disabled, true);
  assert.equal(playPokemonBattleTurn(start, 'potion'), null);
  for (const [missing, restored] of [[1, 1], [2, 2]]) {
    const battle = {...start.active.battle, playerHp:start.active.battle.playerMaxHp - missing};
    const wounded = {...start, active:{...start.active, battle}};
    assert.equal(potionAction(wounded).disabled, false);
    const used = playPokemonBattleTurn(wounded, 'potion');
    const next = used.active.battle;
    assert.equal(next.lastDamage.healed, restored);
    assert.ok(next.lastDamage.toPlayer > 0);
    assert.equal(next.playerHp, battle.playerHp + restored - next.lastDamage.toPlayer);
    assert.equal(next.turn, battle.turn + 1);
    assert.equal(next.wildHp, battle.wildHp);
    assert.equal(next.focus, battle.focus);
    assert.deepEqual(used.items, {potion:0, evolutionStone:2});
    const resumed = JSON.parse(JSON.stringify(used));
    assert.equal(potionAction(resumed), undefined);
    assert.equal(playPokemonBattleTurn(resumed, 'potion'), null);
  }
});

test('partner choice is explicit for one or many and a loss retry starts with no selection', () => {
  const first = startWild();
  assert.equal(first.active.status,'battle-ready');
  assert.equal(first.active.battle,undefined);
  assert.equal(startPokemonBattle(first,undefined,1000),null);
  assert.equal(startPokemonBattle({...first,caught:{}},'7',1000),null);
  const available = {...first,caught:{...first.caught,25:{count:1}}};
  const chosen = startPokemonBattle(available,'7',1000);
  assert.equal(chosen.active.battle.partnerId,'7');
  assert.equal(startPokemonBattle(chosen,'25',1001),null);
  let lost = chosen;
  while (lost.active.status === 'battle') lost = playPokemonBattleTurn(lost,'defend');
  const ready = startFieldEncounter(finishPokemonBattle(lost,2000),lost.active.target,null,2000,true);
  assert.equal(ready.active.status,'battle-ready');
  assert.equal(ready.active.battle,undefined);
  assert.deepEqual(ready.balls, first.balls);
  assert.equal(startPokemonBattle(ready,'25',2001).active.battle.partnerId,'25');
});

test('first Camp companion can be settled once after a loss, without relaxing any other cooldown', () => {
  const first = startWild();
  let lost = startPokemonBattle(first,'7',1000);
  while (lost.active.status === 'battle') lost = playPokemonBattleTurn(lost,'defend');
  const cooled = finishPokemonBattle(lost,1001);
  const ready = startFieldEncounter(cooled,lost.active.target,null,1002,true);
  let won = startPokemonBattle(ready,'7',1003);
  while (won.active.status === 'battle') won = playPokemonBattleTurn(won,'charged');
  assert.equal(won.active.status,'won');
  assert.ok(won.cooldowns['camp:animal'] > 1004);
  assert.equal(settleBattleCapture({...won,roles:{camp:['animal']}},1004,assert.fail,'몬스터볼'),null);
  const away = {...won, cooldowns:{'river-meadow:animal':2000},
    active:{...won.active,target:{...won.active.target,mapId:'river-meadow'}}};
  assert.equal(settleBattleCapture(away,1004,assert.fail,'몬스터볼'),null);
  const result = settleBattleCapture(won,1004,()=>0,'몬스터볼');
  assert.equal(result.caught,true);
  assert.equal(result.save.balls.몬스터볼,won.balls.몬스터볼-1);
  assert.equal(result.save.caught['4'].count,1);
  assert.equal(settleBattleCapture(result.save,1005,assert.fail,'몬스터볼'),null);
});
