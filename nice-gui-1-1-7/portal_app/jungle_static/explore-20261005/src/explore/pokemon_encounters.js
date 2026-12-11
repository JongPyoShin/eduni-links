import { POKEMON_DEX_ENTRIES, POKEMON_DEX_FAMILIES } from './pokemon_dex.js?v=dex-wooper-1';
import { questionExplanation, questionRetry, retryChoiceOrder } from './question_retry.js?v=first-expedition-2';
import { HABITAT_POOLS } from './pokemon_habitats.js?v=jungle-habitat-roster-20261202';
import { POKEMON_3D_MODEL_IDS } from './pokemon_3d_models.js?v=jungle-roaming-patrol-20261203';
import { BALL_TYPES, POKEMON_BALLS, ballMatches, ballStock } from './pokemon_balls.js?v=linked-maps-1';
import { awardEncounter } from './pokemon_economy.js?v=mega-evolution-1';
import { MEGA_ENERGY_ITEM, megaEnergy } from './mega_progress.js';

export const POKEMON_ENCOUNTER_KEY = 'eduni.explore.pokemonEncounters.v1';
export const ENCOUNTER_COOLDOWN_MS = 24 * 60 * 60 * 1000;
export const BALL_ODDS = [0.35, 0.35, 0.65, 0.9];
export { BALL_TYPES, ballStock };
export const STARTER_BALLS = Object.freeze({ 몬스터볼: 3, 슈퍼볼: 2, 하이퍼볼: 1, 넷볼: 1, 깃털볼: 0, 동굴볼: 0 });

export { HABITAT_POOLS };

const speciesById = new Map(POKEMON_DEX_ENTRIES.map(species => [String(species.id), species]));
const hoveringSpecies = new Set(['92', '93', '129', '130', '149', '333', '334', '349', '350', '468']);
const encounterShuffleSeeds = Object.freeze({
  'river-meadow': 1, camp: 4, waterfall: 5, cave: 121, 'giant-tree': 345, 'sky-ridge': 144,
  'sun-grassland': 192, 'shell-coast': 321, 'mist-snowfield': 817,
});
const familyKey = species => {
  const relatives = species.evolutionIds?.map(Number).filter(Number.isFinite) || [];
  return relatives.length ? Math.min(...relatives) : Number(species.id);
};
function eligibleHabitatPool(mapId, sourcePool) {
  const pool = sourcePool.filter(id => POKEMON_3D_MODEL_IDS.has(String(id)));
  let state = encounterShuffleSeeds[mapId] ?? 1;
  const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 0x100000000);
  for (let index = pool.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [pool[index], pool[other]] = [pool[other], pool[index]];
  }
  return Object.freeze(pool);
}
export const MAP_HABITAT = Object.freeze({
  'echo-canyon':'sky-ridge', 'prism-depths':'cave', 'sun-grassland':'camp', 'shell-coast':'waterfall', 'mist-snowfield':'sky-ridge',
});
export const WILD_ENCOUNTER_POOLS = Object.freeze(Object.fromEntries([
  ...Object.entries(HABITAT_POOLS).map(([mapId,pool]) => [mapId, eligibleHabitatPool(mapId,pool)]),
  ...Object.entries(MAP_HABITAT).map(([mapId,habitat]) => [
    mapId, eligibleHabitatPool(['echo-canyon','prism-depths'].includes(mapId) ? habitat : mapId, HABITAT_POOLS[habitat]),
  ]),
]));
// Classify from the actual paths, not Dex numbers (Pichu evolves into Pikachu).
const stageById = new Map();
const nextForm = new Map();
for (const family of POKEMON_DEX_FAMILIES) {
  for (const path of family.paths) path.forEach((id, index) => {
    const next = path[index + 1];
    stageById.set(id, index === 0 ? 'base' : next ? 'middle' : 'final');
    if (next && !nextForm.has(id)) nextForm.set(id, next);
  });
}

function dailyLineup(pool, day) {
  const bases = pool.filter(id => stageById.get(id) === 'base');
  const guestStage = ['middle', 'final', 'base', 'middle'][day % 4];
  const guests = pool.filter(id => stageById.get(id) === guestStage);
  const cycle = Math.floor(day / 4);
  const guestIndex = guestStage === 'middle' ? 2 * cycle + Number(day % 4 === 3) : cycle;
  const guest = guests[guestIndex % guests.length] || bases[day % bases.length];
  const occupied = new Set([familyKey(speciesById.get(guest))]);
  const lineup = [];
  for (let i = 0; i < bases.length && lineup.length < 2; i++) {
    const id = bases[(day + i) % bases.length];
    const family = familyKey(speciesById.get(id));
    if (!occupied.has(family)) { occupied.add(family); lineup.push(id); }
  }
  return [...lineup, guest];
}

export function partnerProgress(save) {
  const partner = save.partner;
  if (!partner) return '';
  if (partner.points >= partner.needed) return speciesById.get(partner.id).name + ' 진화 시험 준비 완료!';
  return speciesById.get(partner.id).name + ' 키우는 중! ' +
    '친밀도를 ' + (partner.needed - partner.points) + ' 더 모으면 진화 시험에 도전할 수 있어요.';
}

function growPartner(save, caught) {
  let partner = save.partner;
  if (partner && caught[partner.id] && nextForm.has(partner.id)) {
    partner = { ...partner, points: Math.min(partner.needed, partner.points + 1) };
  } else partner = null;
  if (!partner) {
    const id = Object.keys(caught).find(id => !caught[id].trained && nextForm.has(id));
    if (id) partner = { id, points: 0, needed: stageById.get(id) === 'base' ? 3 : 5 };
  }
  return { partner, evolved: '' };
}

const empty = () => ({ version: 1, caught: {}, seen: {}, roles: {}, cooldowns: {}, active: null,
  lastBattleCapture: null,
  balls: { ...STARTER_BALLS }, points: 0, items: { evolutionStone: 0 }, claimedLoot: {}, rewardLedger: null,
  rewardedSpecies: {}, recentQuestionIds: [], recentSubjects: [] });
export const ballCatchChance = (active, type) => {
  const base = ballChance(active);
  const ball = POKEMON_BALLS[type];
  const species = speciesById.get(String(active.target.speciesId));
  const bonus = ballMatches(ball, species, active.target) ? ball.quizBonus || 0 : 0;
  const catchRate = Number(species?.captureRate);
  const rarityFactor = Number.isFinite(catchRate) ? .8 + .4 * Math.max(0, Math.min(255, catchRate)) / 255 : 1;
  const specialFactor = species?.rarity === 'mythical' ? .85 : species?.rarity === 'legendary' ? .9 : species?.rarity === 'very-rare' ? .95 : 1;
  return Math.max(.05, Math.min(.98, (base + (ball.tier - POKEMON_BALLS[ballName(base)].tier) * .1 + bonus) * rarityFactor * specialFactor));
};
export function resetPokemonDex(save) {
  return { ...save, caught: {}, seen: {}, careBySpecies: {}, active: null, lastBattleCapture: null, partner: null, evolutionExam: null, mega: null };
}
export const encounterDay = now => Math.floor(now / 86400000);
export const encounterSlot = target => `${target.mapId}:${target.role}`;
export const caughtRole = (save, mapId, role) => !!save.roles?.[mapId]?.includes(role);
const isFirstCampCompanion = (save, target) => target.mapId === 'camp' && target.role === 'animal' && !caughtRole(save, 'camp', 'animal');
export const availableTarget = (save, target, now, allowFirstCompanionRetry = false) =>
  !(target.special && save.caught[target.speciesId]?.count > 0) &&
  (allowFirstCompanionRetry && isFirstCampCompanion(save, target) || !(save.cooldowns[encounterSlot(target)] > now));

export function encounterTargets(map, birds, now = Date.now()) {
  const pool = WILD_ENCOUNTER_POOLS[map.id] || [];
  if (pool.length < 3) return [];
  const day = encounterDay(now);
  const lineup = dailyLineup(pool, day);
  const placements = [map.region.bird, ...(map.region.wildSpots ?? birds)];
  const targets = placements.map((place, index) => {
    const speciesId = lineup[index];
    const species = speciesById.get(speciesId);
    const role = index === 0 ? 'animal' : `bird${index}`;
    const locomotion = species.types.includes('비행') || hoveringSpecies.has(String(species.id)) ? 'fly' : 'walk';
    return { id: `${map.id}:${role}:${species.id}:${day}`, mapId: map.id, role,
      speciesId: species.id, name: species.name, sourceId: place.id, locomotion,
      x: place.x, z: place.z, radius: place.radius, day };
  });
  if (day % 3 !== 0 || !map.region.bonusEncounterAt) return targets;
  const occupied = new Set(targets.map(target => target.speciesId));
  const occupiedFamilies = new Set(targets.map(target => familyKey(speciesById.get(String(target.speciesId)))));
  const remaining = pool.map(id => speciesById.get(id)).filter(species => !occupied.has(species.id) &&
    !occupiedFamilies.has(familyKey(species)));
  const common = remaining.filter(species => species.rarity === 'common');
  const candidates = common.length ? common : remaining;
  const young = candidates.filter(species => stageById.get(species.id) === 'base');
  const bonusPool = young.length ? young : candidates;
  if (!bonusPool.length) return targets;
  const place = map.region.bonusEncounterAt;
  const species = bonusPool[Math.floor(day / 3) % bonusPool.length];
  const locomotion = species.types.includes('비행') || hoveringSpecies.has(String(species.id)) ? 'fly' : 'walk';
  return [...targets, { id: `${map.id}:bonus:${species.id}:${day}`, mapId: map.id, role: 'bonus',
    speciesId: species.id, name: species.name, sourceId: place.id, locomotion, x: place.x, z: place.z, radius: place.radius, day }];
}

export function loadPokemonEncounters(storage) {
  try {
    const saved = JSON.parse(storage?.getItem(POKEMON_ENCOUNTER_KEY) || 'null');
    if (saved?.version === 1 && saved.caught && saved.seen && saved.roles && saved.cooldowns) {
      const balls = saved.balls ? ballStock(saved) : { ...STARTER_BALLS };
      const exam = saved.evolutionExam;
      const evolutionExam = exam?.status === 'active' && exam.fromId === '194' && exam.targetId === '980' ? null : exam;
      return { ...empty(), ...saved, balls, items: { evolutionStone: 0, ...(saved.items || {}) },
        evolutionExam,
        rewardedSpecies: saved.rewardedSpecies || Object.fromEntries(Object.keys(saved.caught).map(id => [id, true])),
        recentQuestionIds: Array.isArray(saved.recentQuestionIds) ? saved.recentQuestionIds : [],
        recentSubjects: Array.isArray(saved.recentSubjects) ? saved.recentSubjects : [] };
    }
  } catch { /* Keep the current visit playable when storage is unavailable. */ }
  return empty();
}

export function savePokemonEncounters(storage, save, expectedActive, expectedSave) {
  try {
    if (!storage) return false;
    if (expectedActive !== undefined || expectedSave !== undefined) {
      const current = loadPokemonEncounters(storage);
      if (expectedActive !== undefined && JSON.stringify(current.active) !== expectedActive) return false;
      if (expectedSave !== undefined && JSON.stringify(current) !== JSON.stringify(expectedSave)) return false;
    }
    storage.setItem(POKEMON_ENCOUNTER_KEY, JSON.stringify(save));
    return true;
  }
  catch { return false; }
}

export function startPokemonAttempt(save, target, questionSet, now = Date.now(), battleFirst = false, allowFirstCompanionRetry = false) {
  const needsQuiz = !target.special && !battleFirst;
  if (!availableTarget(save, target, now, allowFirstCompanionRetry) || (needsQuiz && questionSet?.questionIds?.length !== 3)) return null;
  if (save.active?.target.id === target.id) return save;
  const cooldowns = save.active ? { ...save.cooldowns,
    [encounterSlot(save.active.target)]: now + ENCOUNTER_COOLDOWN_MS } : save.cooldowns;
  if (!availableTarget({...save, cooldowns}, target, now, allowFirstCompanionRetry)) return null;
  return { ...save, cooldowns, seen: { ...save.seen, [target.speciesId]: now },
    active: { target, questionIds: needsQuiz ? questionSet.questionIds : [],
      choiceOrder: needsQuiz ? questionSet.choiceOrder : [], subjects: needsQuiz ? questionSet.subjects || [] : [],
      index: 0, firstTry: [null, null, null], status: 'question', lastCorrect: null } };
}

export function abandonPokemonAttempt(save, now = Date.now()) {
  if (!save.active) return save;
  return { ...save, active: null, cooldowns: { ...save.cooldowns,
    [encounterSlot(save.active.target)]: now + ENCOUNTER_COOLDOWN_MS } };
}

export function answerPokemonAttempt(save, choiceId, question) {
  const active = save.active;
  if (!active || active.status !== 'question' || question?.id !== active.questionIds[active.index] ||
      !question.choices.some(choice => choice.id === choiceId)) return save;
  const correct = question.answerId === choiceId;
  const firstTry = [...active.firstTry];
  if (firstTry[active.index] === null) firstTry[active.index] = correct;
  return { ...save, active: { ...active, firstTry, status: 'feedback', lastCorrect: correct } };
}

export function continuePokemonAttempt(save) {
  const active = save.active;
  if (!active || active.status !== 'feedback') return save;
  if (!active.lastCorrect) return { ...save, active: { ...active, status: 'question' } };
  const index = active.index + 1;
  if (index !== 3) return { ...save, active: { ...active, index, status: 'question' } };
  return { ...save, active: { ...active, index, status: 'ball' } };
}

export const ballChance = active => BALL_ODDS[active.firstTry.filter(Boolean).length];
export const ballName = chance => chance >= .9 ? '하이퍼볼' : chance >= .65 ? '슈퍼볼' : '몬스터볼';

export function ballEligibility(active, type) {
  const species = speciesById.get(String(active?.target?.speciesId));
  if (!active?.target || !species || !BALL_TYPES.includes(type))
    return { eligible: false, requiredBall: '몬스터볼', reason: '포켓몬이나 볼 정보를 확인할 수 없어요.', chance: 0 };
  const stage = stageById.get(String(species.id)) || 'single';
  const total = Number(species.baseStatTotal) || 0;
  const requiredTier = ['legendary', 'mythical', 'very-rare'].includes(species.rarity) || total >= 520
    ? 2 : stage === 'final' || stage === 'middle' || (species.rarity === 'rare' && total >= 400) ? 1 : 0;
  const requiredBall = requiredTier === 2 ? '하이퍼볼' : requiredTier === 1 ? '슈퍼볼' : '몬스터볼';
  const ball = POKEMON_BALLS[type];
  const matches = ballMatches(ball, species, active.target);
  const outsideUse = ball.restricted && !matches;
  const eligible = !outsideUse && ball.tier + (matches ? ball.boost || 0 : 0) >= requiredTier;
  const reason = outsideUse ? ball.description + '이에요.' : eligible ? '' : `${species.name} 포획에는 ${requiredBall} 등급이 필요해요.`;
  return { eligible, requiredBall, reason,
    chance: eligible ? (active.status === 'ball' ? ballCatchChance(active, type) : 1) : 0 };
}

export function throwPokemonBall(save, random = Math.random, now = Date.now(), selectedBall) {
  const active = save.active;
  if (!active || active.status !== 'ball' || !availableTarget(save, active.target, now)) return null;
  selectedBall ||= ballName(ballChance(active));
  const stock = ballStock(save);
  if (!BALL_TYPES.includes(selectedBall) || stock[selectedBall] < 1) return null;
  if (!ballEligibility(active, selectedBall).eligible) return null;
  const { target } = active;
  const chance = ballCatchChance(active, selectedBall);
  const caught = random() < chance;
  return recordCatch(save, active, selectedBall, caught, chance, now, { ...stock, [selectedBall]: stock[selectedBall] - 1 });
}

function recordCatch(save, active, selectedBall, caught, chance, now, balls) {
  const { target } = active;
  const firstCatch = caught && !save.rewardedSpecies?.[target.speciesId];
  const roles = { ...save.roles };
  if (caught) roles[target.mapId] = [...new Set([...(roles[target.mapId] || []), target.role])];
  const previous = save.caught[target.speciesId];
  const collection = caught ? { ...save.caught, [target.speciesId]: {
    ...previous, count: (previous?.count || 0) + 1, firstAt: previous?.firstAt || now,
    firstMapId: previous?.firstMapId || target.mapId, firstBall: previous?.firstBall || selectedBall,
  } } : save.caught;
  const growth = caught ? growPartner(save, collection) : { partner: save.partner, evolved: '' };
  const rewards = caught ? awardEncounter({ ...save, balls }, target, now) : { save: { ...save, balls }, points: 0, treasure: false };
  return { caught, chance, evolved: growth.evolved, ball: selectedBall, rewards: { points: rewards.points, treasure: rewards.treasure }, target, save: { ...rewards.save, active: null, roles,
    rewardedSpecies: firstCatch ? { ...save.rewardedSpecies, [target.speciesId]: true } : save.rewardedSpecies,
    recentQuestionIds: [...(save.recentQuestionIds || []), ...active.questionIds].slice(-18),
    recentSubjects: [...(save.recentSubjects || []), ...(active.subjects || [])].slice(-18),
    caught: collection, partner: growth.partner,
    cooldowns: !caught && active.fieldBallFlow && !active.battle && isFirstCampCompanion(save, target)
      ? save.cooldowns : { ...save.cooldowns, [encounterSlot(target)]: now + ENCOUNTER_COOLDOWN_MS } } };
}

// A thrown field ball is charged before the quiz so reopening the page never costs another.
export function startFieldEncounter(save, target, set, now, battleFirst = false) {
  const specialBattleFirst = target.special && ['151', '1024'].includes(target.speciesId);
  const chooseBallAfterBattle = battleFirst || specialBattleFirst;
  // A first Camp companion must stay playable after a lost battle as well as a quiz.
  const next = startPokemonAttempt(save, target, set, now, chooseBallAfterBattle, true);
  if (!next) return null;
  const previous = next.active;
  // An old ball picker can switch to battle while the player still owns the ball.
  if (previous.fieldBallFlow && !(chooseBallAfterBattle && previous.status === 'choose' && !previous.ball)) return next;
  if (chooseBallAfterBattle) return { ...next, active: { ...previous, fieldBallFlow: true, battleFirst: true, status: 'battle-ready',
    questionIds: [], choiceOrder: [], subjects: [] } };
  const index = Math.min(previous.index || 0, previous.questionIds.length - 1);
  return { ...next, active: { target, fieldBallFlow: true, status: 'choose', index: 0,
    questionIds: target.special ? [] : [previous.questionIds[index]], choiceOrder: target.special ? [] : [previous.choiceOrder[index]],
    subjects: (previous.subjects || []).slice(index, index + 1) } };
}

export function castFieldBall(save, ball) {
  const active = save.active;
  const stock = ballStock(save);
  if (!active?.fieldBallFlow || active.status !== 'choose' || !BALL_TYPES.includes(ball) || stock[ball] < 1) return null;
  if (!ballEligibility(active, ball).eligible) return null;
  return { ...save, balls: { ...stock, [ball]: stock[ball] - 1 },
    active: { ...active, ball, status: active.target.special ? 'battle-ready' : 'question' } };
}

export function battleCatchChance(active, ball = active?.ball) {
  if (!ballEligibility(active, ball).eligible) return 0;
  const species = speciesById.get(String(active?.target?.speciesId));
  const catchRate = Math.max(0, Math.min(255, Number(species.captureRate) || 0));
  const statFactor = Math.max(0, Math.min(1, (650 - species.baseStatTotal) / 470));
  const option = POKEMON_BALLS[ball];
  const ballBonus = ballMatches(option, species, active.target) ? option.battleBonus : option.tier * .095;
  return Math.max(.15, Math.min(.90, .19 + .37 * catchRate / 255 + .14 * statFactor + ballBonus));
}

export function settleBattleCapture(save, now = Date.now(), random = Math.random, selectedBall) {
  const active = save?.active;
  const { target, battle } = active || {};
  if (!active?.fieldBallFlow || active.status !== 'won' || battle?.status !== 'won' ||
      !target?.id || !Array.isArray(active.questionIds) || !availableTarget(save, target, now, true)) return null;
  const battleId = battle.battleId || `legacy:${target.id}`;
  if (save.lastBattleCapture?.battleId === battleId) return null;
  const ball = active.battleFirst ? selectedBall : active.ball;
  const stock = ballStock(save);
  if (active.battleFirst && !(stock[ball] > 0)) return null;
  const chance = battleCatchChance(active, ball);
  if (!chance) return null;
  if (active.battleFirst) stock[ball]--;
  const result = recordCatch(save, active, ball, random() < chance, chance, now, stock);
  const rewards = { ...result.rewards, megaEnergy: 1 };
  const items = { ...result.save.items, [MEGA_ENERGY_ITEM]: megaEnergy(result.save) + 1 };
  const lastBattleCapture = { battleId, caught: result.caught, chance, evolved: result.evolved,
    ball, rewards, target, settledAt: now };
  return { ...result, rewards, save: { ...result.save, items, lastBattleCapture } };
}

export function useEvolutionItem(save, speciesId) {
  const id = String(speciesId);
  if (!save.caught?.[id] || !nextForm.has(id)) return { ok: false, reason: '진화할 포켓몬을 확인할 수 없어요.', save };
  if ((Number(save.items?.evolutionStone) || 0) < 1) return { ok: false, reason: '진화의 돌이 없어요.', save };
  return { ok: true, save: { ...save, items: { ...save.items, evolutionStone: save.items.evolutionStone - 1 } } };
}

export function resolveFieldAnswer(save, choice, question, now) {
  const active = save.active;
  if (!active?.fieldBallFlow || active.status !== 'question' || active.lastCorrect === false || question?.id !== active.questionIds[0] ||
      !question.choices.some(candidate => candidate.id === choice)) return null;
  if (choice !== question.answerId) {
    if (questionRetry(question)) return { correct: false, save: { ...save, active: { ...active, status: 'quiz-feedback', lastCorrect: false } } };
    return { correct: false, explanation: questionExplanation(question),
      ...recordCatch(save, active, active.ball, false, 0, now, ballStock(save)) };
  }
  return { correct: true, ...recordCatch(save, active, active.ball, true, 1, now, ballStock(save)) };
}

export function retryFieldQuestion(save, question, now, random = Math.random) {
  const active = save.active;
  if (!active?.fieldBallFlow || !['quiz-feedback', 'question'].includes(active.status) ||
      active.lastCorrect !== false || question?.id !== active.questionIds[0]) return null;
  const alternate = questionRetry(question);
  if (!alternate) return { correct: false, explanation: questionExplanation(question),
    ...recordCatch(save, active, active.ball, false, 0, now, ballStock(save)) };
  return { correct: false, save: { ...save, active: { ...active, status:'question', lastCorrect:null,
    originalQuestionId:question.id, questionIds:[alternate.id], choiceOrder:[retryChoiceOrder(alternate, random)] } } };
}
