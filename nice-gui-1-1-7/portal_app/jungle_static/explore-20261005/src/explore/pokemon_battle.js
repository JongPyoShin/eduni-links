import { POKEMON_DEX_ENTRIES } from './pokemon_dex.js?v=national-dex-1025';
import { ENCOUNTER_COOLDOWN_MS, encounterSlot } from './pokemon_encounters.js?v=battle-matchups-20261205';

import { POTION_HEAL } from './pokemon_economy.js?v=field-potion-20261205';
import { activeMega, megaForm } from './mega_progress.js';

export const BATTLE_TURN_LIMIT = 8;
export const BATTLE_FOCUS_MAX = 2;
const byId = new Map(POKEMON_DEX_ENTRIES.map(entry => [String(entry.id), entry]));
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const TYPE_ADVANTAGES = Object.freeze({
  노말: [], 불꽃: ['풀', '얼음', '벌레', '강철'], 물: ['불꽃', '땅', '바위'],
  전기: ['물', '비행'], 풀: ['물', '땅', '바위'], 얼음: ['풀', '땅', '비행', '드래곤'],
  격투: ['노말', '얼음', '바위', '악', '강철'], 독: ['풀', '페어리'], 땅: ['불꽃', '전기', '독', '바위', '강철'],
  비행: ['풀', '격투', '벌레'], 에스퍼: ['격투', '독'], 벌레: ['풀', '에스퍼', '악'],
  바위: ['불꽃', '얼음', '비행', '벌레'], 고스트: ['에스퍼', '고스트'], 드래곤: ['드래곤'],
  악: ['에스퍼', '고스트'], 강철: ['얼음', '바위', '페어리'], 페어리: ['격투', '드래곤', '악'],
});
const TYPE_RESISTS = Object.freeze({
  노말: ['바위', '강철'], 불꽃: ['불꽃', '물', '바위', '드래곤'], 물: ['물', '풀', '드래곤'],
  전기: ['전기', '풀', '드래곤'], 풀: ['불꽃', '풀', '독', '비행', '벌레', '드래곤', '강철'],
  얼음: ['불꽃', '물', '얼음', '강철'], 격투: ['독', '비행', '에스퍼', '벌레', '페어리'],
  독: ['독', '땅', '바위', '고스트'], 땅: ['풀', '벌레'], 비행: ['전기', '바위', '강철'],
  에스퍼: ['에스퍼', '강철'], 벌레: ['불꽃', '격투', '독', '비행', '고스트', '강철', '페어리'],
  바위: ['격투', '땅', '강철'], 고스트: ['악'], 드래곤: ['강철'], 악: ['격투', '악', '페어리'],
  강철: ['불꽃', '물', '전기', '강철'], 페어리: ['불꽃', '독', '강철'],
});
const TYPE_IMMUNITIES = Object.freeze({
  노말: ['고스트'], 전기: ['땅'], 격투: ['고스트'], 독: ['강철'], 땅: ['비행'],
  에스퍼: ['악'], 고스트: ['노말'], 드래곤: ['페어리'],
});
export const BATTLE_TYPES = Object.freeze([...new Set(Object.keys(TYPE_ADVANTAGES))]);

export function typeEffectiveness(attackType, defenderTypes = []) {
  if (!attackType || attackType === '무속성') return 1;
  let multiplier = 1;
  for (const type of defenderTypes) {
    if (TYPE_IMMUNITIES[attackType]?.includes(type)) return 0;
    if (TYPE_ADVANTAGES[attackType]?.includes(type)) multiplier *= 2;
    else if (TYPE_RESISTS[attackType]?.includes(type)) multiplier *= .5;
  }
  return multiplier;
}

const statBand = value => clamp(Math.ceil((Number(value) || 0) / 70), 1, 4);
const maxHpFor = entry => clamp(3 + Math.floor(entry.baseStats.hp / 60), 3, 7);
const attackPower = entry => clamp(1 + Math.floor(entry.baseStats.attack / 40), 1, 5);
const quickPower = entry => clamp(1 + Math.floor(entry.baseStats.speed / 90), 1, 3);
const wildMaxHpFor = entry => clamp(4 + Math.floor(entry.baseStatTotal / 140), 5, 10);
const species = id => byId.get(String(id));

// A battle keeps the form that was active at its start, including after reload.
export function battlePartnerEntry(battle) {
  const base = species(battle?.partnerId);
  if (!base) return null;
  const mega = megaForm(battle.partnerId, battle.megaFormId);
  return mega ? { ...base, name:mega.name, types:mega.types ?? base.types, moveType:base.types[0], mega } : base;
}
const enemyTactics = {
  swift: '방어로 피해를 줄여요',
  charge: '빠른 공격으로 끊거나 방어해요',
  pause: '지금 공격할 기회예요',
  feint: '방어를 뚫어요',
};

function nextEnemyMove(target, turn) {
  const entry = species(target.speciesId);
  const sequence = [
    { id: 'swift', label: '빠른 공격', power: clamp(Math.ceil(entry.baseStats.speed / 120), 1, 3) },
    { id: 'charge', label: '힘 모으기', power: clamp(2 + Math.floor(entry.baseStats.attack / 60), 2, 5) },
    { id: 'pause', label: '숨 고르기', power: 0 },
    { id: 'feint', label: '속임수 공격', power: clamp(1 + Math.floor(entry.baseStats.speed / 110), 1, 3) },
  ];
  const move = sequence[(Number(target.speciesId) + turn - 1) % sequence.length];
  return { ...move, hint: enemyTactics[move.id], type: entry?.types?.[0] || '노말' };
}

export function ownedBattlePartners(save, now = Date.now()) {
  const mega = activeMega(save, now);
  return Object.keys(save?.caught || {}).filter(id => ((save.caught[id]?.count || 0) > 0 || save.caught[id]?.evolvedAt) && species(id))
    .map(id => species(id)).sort((a, b) => a.number - b.number)
    .map(entry => ({ id: String(entry.id), name: entry.name, portrait: entry.portrait, types: [...entry.types],
      strength: statBand(entry.baseStats.attack), stats: { ...entry.baseStats },
      ...(mega?.partnerId === String(entry.id) && { mega }) }));
}

/** Upgrade old saved battle records without discarding their current HP or result. */
export function normalizeBattle(active) {
  const battle = active?.battle;
  if (!battle || battle.version >= 2) return active;
  const partner = species(battle.partnerId), wild = species(active.target?.speciesId);
  if (!partner || !wild) return active;
  const playerMaxHp = maxHpFor(partner), wildMaxHp = wildMaxHpFor(wild);
  const next = {
    version: 2,
    battleId: battle.battleId || `legacy:${active.target.id}`,
    partnerId: String(battle.partnerId), turn: Math.max(1, Number(battle.turn) || 1),
    playerMaxHp, playerHp: clamp(Number.isFinite(Number(battle.playerHp)) ? Number(battle.playerHp) : 1, 0, playerMaxHp),
    wildMaxHp, wildHp: clamp(Number.isFinite(Number(battle.wildHp)) ? Number(battle.wildHp) : 1, 0, wildMaxHp),
    focus: 1, guard: 0, status: battle.status || active.status || 'battle', lastMove: battle.lastMove || null,
    lastDamage: battle.lastDamage || null, enemyMove: battle.enemyMove || nextEnemyMove(active.target, Math.max(1, Number(battle.turn) || 1)),
  };
  return { ...active, battle: next, status: next.status };
}

export function startPokemonBattle(save, partnerId, now = Date.now()) {
  const active = save?.active, partner = ownedBattlePartners(save, now).find(item => item.id === String(partnerId));
  if (!active?.fieldBallFlow || active.status !== (active.target.special || active.battleFirst ? 'battle-ready' : 'question') || !partner) return null;
  const wild = species(active.target.speciesId);
  if (!wild) return null;
  const started = now.toString(36) + '-' + Math.random().toString(36).slice(2, 9);
  const playerMaxHp = maxHpFor(species(partner.id)) + Number(!!partner.mega);
  const battle = { version: 2, battleId: started, partnerId: partner.id, turn: 1,
    ...(partner.mega && { megaFormId: partner.mega.formId }),
    playerHp: playerMaxHp, playerMaxHp,
    wildHp: wildMaxHpFor(wild), wildMaxHp: wildMaxHpFor(wild), focus: BATTLE_FOCUS_MAX, guard: 0,
    status: 'battle', lastMove: null, lastDamage: null, enemyMove: nextEnemyMove(active.target, 1) };
  return { ...save, active: { ...active, status: 'battle', battle } };
}

function movesFor(partner, wild, battle, potions) {
  const chargedType = partner.moveType || partner.types[0] || '노말';
  const quickEffect = typeEffectiveness('노말', wild.types);
  const chargedEffect = typeEffectiveness(chargedType, wild.types);
  return [
    { id: 'quick', label: '빠른 공격', type: '노말', power: quickPower(partner),
      effectiveness: quickEffect, focusCost: 0 },
    { id: 'charged', label: chargedType === '노말' ? '강공격' : chargedType + ' 강공격', type: chargedType, power: attackPower(partner) + Number(!!partner.mega),
      effectiveness: chargedEffect, focusCost: 1, disabled: battle.focus < 1 },
    { id: 'trick', label: '빈틈 찌르기', type: '무속성', power: 1, effectiveness: 1, focusCost: 0 },
    ...(potions > 0 ? [{ id:'potion', label:`회복약 ×${potions} · HP +${POTION_HEAL}`, type:null, power:0, effectiveness:1, focusCost:0, disabled:battle.playerHp >= battle.playerMaxHp }] : []),
    { id: 'defend', label: '방어하기', type: null, power: 0, effectiveness: 1, focusCost: 0 },
  ];
}

function effectLabel(multiplier) {
  return multiplier === 0 ? '안 통함' : multiplier > 1 ? '유리' : multiplier < 1 ? '불리' : '보통';
}

export function playPokemonBattleTurn(save, requestedMove) {
  const raw = save?.active, active = normalizeBattle(raw), battle = active?.battle;
  const moveId = requestedMove === 'attack' ? 'quick' : requestedMove;
  if (!active?.fieldBallFlow || active.status !== 'battle' || battle?.status !== 'battle') return null;
  const partner = battlePartnerEntry(battle), wild = species(active.target.speciesId);
  if (!partner || !wild) return null;
  const move = movesFor(partner, wild, battle, save.items?.potion).find(item => item.id === moveId);
  if (!move || move.disabled) return null;

  let focus = battle.focus, wildHp = battle.wildHp, playerHp = battle.playerHp;
  let incoming = battle.enemyMove.power, interrupted = false;
  const healed = move.id === 'potion' ? Math.min(POTION_HEAL, battle.playerMaxHp - playerHp) : 0;
  playerHp += healed;
  const dealt = move.power === 0 ? 0 : move.type === '무속성' ? move.power
    : move.effectiveness === 0 ? 0 : Math.max(1, Math.floor(move.power * move.effectiveness));
  wildHp = Math.max(0, wildHp - dealt);
  if (move.id === 'charged') focus -= move.focusCost;
  if (move.id === 'defend') {
    // Defend reduces one ordinary strike, never heals. A feint slips past it.
    if (battle.enemyMove.id === 'feint') incoming = battle.enemyMove.power;
    else incoming = Math.max(0, incoming - statBand(partner.baseStats.defense));
    focus = Math.min(BATTLE_FOCUS_MAX, focus + 1);
  } else if (move.id === 'quick' && dealt > 0 && battle.enemyMove.id === 'charge') {
    incoming = 0; interrupted = true;
  }
  const received = wildHp === 0 ? 0 : Math.max(0, Math.floor(incoming * typeEffectiveness(battle.enemyMove.type, partner.types)));
  playerHp = Math.max(0, playerHp - received);
  const turn = battle.turn + 1;
  let status = wildHp === 0 ? 'won' : playerHp === 0 || battle.turn >= BATTLE_TURN_LIMIT ? 'lost' : 'battle';
  const next = { ...battle, turn, playerHp, wildHp, focus, status, lastMove: move.id,
    lastDamage: { healed, toWild: dealt, toPlayer: received, effectiveness: move.effectiveness, moveType: move.type,
      enemyMove: battle.enemyMove.id, interrupted }, enemyMove: status === 'battle' ? nextEnemyMove(active.target, turn) : battle.enemyMove };
  return { ...save, ...(healed ? {items:{...save.items, potion:save.items.potion - 1}} : {}), active: { ...active, status, battle: next } };
}

export function retreatPokemonBattle(save) {
  const active = normalizeBattle(save?.active);
  if (!active?.fieldBallFlow || active.status !== 'battle' || active.battle?.status !== 'battle') return null;
  return { ...save, active: { ...active, status: 'retreated', battle: { ...active.battle, status: 'retreated' } } };
}

export function finishPokemonBattle(save, now = Date.now()) {
  const active = normalizeBattle(save?.active);
  if (!active?.fieldBallFlow || !(['lost', 'retreated'].includes(active.status) ||
      (active.battleFirst && ['won', 'battle-ready'].includes(active.status)))) return null;
  return { ...save, active: null, cooldowns: { ...save.cooldowns, [encounterSlot(active.target)]: now + ENCOUNTER_COOLDOWN_MS } };
}

export function pokemonBattleView(save) {
  const active = normalizeBattle(save?.active), battle = active?.battle;
  if (!battle) return null;
  const partner = battlePartnerEntry(battle), wild = species(active.target.speciesId);
  if (battle.status === 'won') return { title: '함께 이겼어요!', body: active.battleFirst ? '볼을 골라 포획에 도전해요!' : `${partner.name}와 힘을 모아 ${active.target.name}을 이겼어요. 던진 ${active.ball}로 포획을 시도해요!`, outcome: 'won' };
  if (battle.status === 'lost') return { title: '다음에 다시 도전해요', body: `${partner.name}가 끝까지 함께했어요.${active.battleFirst ? '' : ' 던진 볼은 사용했지만 도감의 포켓몬은 안전해요.'}`, outcome: 'lost' };
  if (battle.status === 'retreated') return { title: '탐험을 이어가요', body: `${partner.name}와 배틀을 멈췄어요.${active.battleFirst ? '' : ' 던진 볼은 사용했고 도감의 포켓몬은 안전해요.'}`, outcome: 'retreated' };
  const actions = movesFor(partner, wild, battle, save.items?.potion).map(move => {
    const details = [];
    if (move.effectiveness !== 1) details.push(effectLabel(move.effectiveness));
    if (move.focusCost) details.push(move.disabled ? '집중력 필요' : `집중 −${move.focusCost}`);
    if (move.id === 'defend' && battle.focus < BATTLE_FOCUS_MAX) details.push('집중 +1');
    return { label: move.label, detail: details.join(' · '), action: move.id,
      moveType: move.type, effectiveness: move.effectiveness, damage: move.power, focusCost: move.focusCost, disabled: !!move.disabled };
  });
  actions.push({ label: '그만하기', action: 'retreat', moveType: null, effectiveness: 1, damage: 0, focusCost: 0 });
  const enemyNextMoveHint = `상대 다음: ${battle.enemyMove.label} · ${enemyTactics[battle.enemyMove.id] ?? battle.enemyMove.hint}`;
  const last = battle.lastDamage;
  const effect = last ? last.effectiveness === 0 ? '타입 방어로 막혔어요.' : last.effectiveness > 1 ? '타입 효과가 좋아 피해가 커졌어요.' : last.effectiveness < 1 ? '타입이 버텨 피해가 줄었어요.' : '' : '';
  const event = last?.healed ? `회복약으로 체력 +${last.healed} · 받은 피해 ${last.toPlayer}` : last ? `${last.moveType === '무속성' ? '재치 공격' : (last.moveType || '방어')} · 상대 ${last.toWild} · 내 포켓몬 ${last.toPlayer}${last.interrupted ? ' · 큰 공격을 끊었어요!' : ''}${effect ? ` · ${effect}` : ''}` : '';
  return { title: `${partner.name}와 함께 배틀!`,
    body: `${event}\n야생 기운 ${battle.wildHp} / ${battle.wildMaxHp} · 우리 기운 ${battle.playerHp} / ${battle.playerMaxHp} · 집중 ${battle.focus} · 차례 ${battle.turn} / ${BATTLE_TURN_LIMIT}`.trim(),
    enemyNextMoveHint, playerHp: battle.playerHp, playerMaxHp: battle.playerMaxHp,
    wildHp: battle.wildHp, wildMaxHp: battle.wildMaxHp, focus: battle.focus,
    playerTypeEffectiveness: effectLabel(typeEffectiveness(partner.moveType || partner.types[0], wild.types)),
    lastDamage: last, actions };
}
