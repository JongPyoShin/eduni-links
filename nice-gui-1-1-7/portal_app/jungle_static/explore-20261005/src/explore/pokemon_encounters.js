import { POKEMON_DEX_ENTRIES } from './pokemon_dex.js?v=national-dex-1025';
import { HABITAT_POOLS } from './pokemon_habitats.js?v=jungle-habitat-roster-20261202';
import { POKEMON_3D_MODEL_IDS } from './pokemon_3d_models.js?v=jungle-roaming-patrol-20261203';

export const POKEMON_ENCOUNTER_KEY = 'eduni.explore.pokemonEncounters.v1';
export const ENCOUNTER_COOLDOWN_MS = 24 * 60 * 60 * 1000;
export const BALL_ODDS = [0.35, 0.35, 0.65, 0.9];
export const BALL_TYPES = Object.freeze(['몬스터볼', '슈퍼볼', '하이퍼볼', '넷볼']);
export const STARTER_BALLS = Object.freeze({ 몬스터볼: 3, 슈퍼볼: 2, 하이퍼볼: 1, 넷볼: 1 });
export const CAPTURE_PACK = Object.freeze({ 몬스터볼: 2, 슈퍼볼: 1, 하이퍼볼: 1, 넷볼: 1 });

export { HABITAT_POOLS };

const speciesById = new Map(POKEMON_DEX_ENTRIES.map(species => [String(species.id), species]));
const hoveringSpecies = new Set(['92', '93', '129', '130', '149', '333', '334', '349', '350', '468']);
const encounterShuffleSeeds = Object.freeze({
  'river-meadow': 1, camp: 4, waterfall: 5, cave: 121, 'giant-tree': 345, 'sky-ridge': 144,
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
  for (let day = 0; day < pool.length; day += 1) {
    const familyIds = [0, 1, 2].map(offset => familyKey(speciesById.get(pool[(day * 3 + offset) % pool.length])));
    if (new Set(familyIds).size !== familyIds.length)
      throw new Error(`3D encounter order ${mapId} needs a new shuffle seed`);
  }
  return Object.freeze(pool);
}
export const WILD_ENCOUNTER_POOLS = Object.freeze(Object.fromEntries(
  Object.entries(HABITAT_POOLS).map(([mapId, pool]) => [mapId, eligibleHabitatPool(mapId, pool)]),
));
const empty = () => ({ version: 1, caught: {}, seen: {}, roles: {}, cooldowns: {}, active: null,
  balls: { ...STARTER_BALLS }, rewardedSpecies: {}, recentQuestionIds: [], recentSubjects: [] });
export const ballStock = save => Object.fromEntries(BALL_TYPES.map(type => [type, Math.max(0, Number(save.balls?.[type]) || 0)]));
export const ballCatchChance = (active, type) => {
  const base = ballChance(active);
  const tier = { 몬스터볼: 0, 슈퍼볼: 1, 하이퍼볼: 2, 넷볼: 0 };
  const species = speciesById.get(String(active.target.speciesId));
  const bonus = type === '넷볼' && species?.types.some(item => item === '물' || item === '벌레') ? .25 : 0;
  const catchRate = Number(species?.captureRate);
  const rarityFactor = Number.isFinite(catchRate) ? .8 + .4 * Math.max(0, Math.min(255, catchRate)) / 255 : 1;
  const specialFactor = species?.rarity === 'mythical' ? .85 : species?.rarity === 'legendary' ? .9 : species?.rarity === 'very-rare' ? .95 : 1;
  return Math.max(.05, Math.min(.98, (base + (tier[type] - tier[ballName(base)]) * .1 + bonus) * rarityFactor * specialFactor));
};
export function resetPokemonDex(save) {
  return { ...save, caught: {}, seen: {}, active: null };
}
export const encounterDay = now => Math.floor(now / 86400000);
export const encounterSlot = target => `${target.mapId}:${target.role}`;
export const caughtRole = (save, mapId, role) => !!save.roles[mapId]?.includes(role);
export const availableTarget = (save, target, now) => !(save.cooldowns[encounterSlot(target)] > now);

export function encounterTargets(map, birds, now = Date.now()) {
  const pool = WILD_ENCOUNTER_POOLS[map.id] || [];
  if (pool.length < 3) return [];
  const day = encounterDay(now);
  const placements = [map.region.bird, ...birds];
  const targets = placements.map((place, index) => {
    const speciesId = pool[(day * 3 + index) % pool.length];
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
  const bonusPool = common.length ? common : remaining;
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
      if (saved.active?.status === 'ball' && BALL_TYPES.every(type => balls[type] === 0))
        balls[ballName(ballChance(saved.active))] = 1;
      return { ...empty(), ...saved, balls,
        rewardedSpecies: saved.rewardedSpecies || Object.fromEntries(Object.keys(saved.caught).map(id => [id, true])),
        recentQuestionIds: Array.isArray(saved.recentQuestionIds) ? saved.recentQuestionIds : [],
        recentSubjects: Array.isArray(saved.recentSubjects) ? saved.recentSubjects : [] };
    }
  } catch { /* Keep the current visit playable when storage is unavailable. */ }
  return empty();
}

export function savePokemonEncounters(storage, save, expectedActive) {
  try {
    if (!storage) return false;
    if (expectedActive !== undefined && JSON.stringify(loadPokemonEncounters(storage).active) !== expectedActive) return false;
    storage.setItem(POKEMON_ENCOUNTER_KEY, JSON.stringify(save));
    return true;
  }
  catch { return false; }
}

export function startPokemonAttempt(save, target, questionSet, now = Date.now()) {
  if (!availableTarget(save, target, now) || !questionSet?.questionIds || questionSet.questionIds.length !== 3) return null;
  if (save.active?.target.id === target.id) return save;
  const cooldowns = save.active ? { ...save.cooldowns,
    [encounterSlot(save.active.target)]: now + ENCOUNTER_COOLDOWN_MS } : save.cooldowns;
  if (cooldowns[encounterSlot(target)] > now) return null;
  return { ...save, cooldowns, seen: { ...save.seen, [target.speciesId]: now },
    active: { target, questionIds: questionSet.questionIds, choiceOrder: questionSet.choiceOrder, subjects: questionSet.subjects || [],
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
  const earnedBall = ballName(ballChance(active));
  const balls = ballStock(save);
  balls[earnedBall] += 1;
  return { ...save, balls, active: { ...active, index, status: 'ball', earnedBall } };
}

export const ballChance = active => BALL_ODDS[active.firstTry.filter(Boolean).length];
export const ballName = chance => chance >= .9 ? '하이퍼볼' : chance >= .65 ? '슈퍼볼' : '몬스터볼';

export function throwPokemonBall(save, random = Math.random, now = Date.now(), selectedBall) {
  const active = save.active;
  if (!active || active.status !== 'ball' || !availableTarget(save, active.target, now)) return null;
  selectedBall ||= ballName(ballChance(active));
  const stock = ballStock(save);
  if (!BALL_TYPES.includes(selectedBall) || stock[selectedBall] < 1) return null;
  const { target } = active;
  const chance = ballCatchChance(active, selectedBall);
  const caught = random() < chance;
  return recordCatch(save, active, selectedBall, caught, chance, now, { ...stock, [selectedBall]: stock[selectedBall] - 1 });
}

function recordCatch(save, active, selectedBall, caught, chance, now, balls) {
  const { target } = active;
  const firstCatch = caught && !save.rewardedSpecies?.[target.speciesId];
  if (firstCatch) for (const type of BALL_TYPES) balls[type] += CAPTURE_PACK[type];
  const roles = { ...save.roles };
  if (caught) roles[target.mapId] = [...new Set([...(roles[target.mapId] || []), target.role])];
  return { caught, chance, ball: selectedBall, rewardPack: firstCatch ? CAPTURE_PACK : null, target, save: { ...save, active: null, roles, balls,
    rewardedSpecies: firstCatch ? { ...save.rewardedSpecies, [target.speciesId]: true } : save.rewardedSpecies,
    recentQuestionIds: [...(save.recentQuestionIds || []), ...active.questionIds].slice(-18),
    recentSubjects: [...(save.recentSubjects || []), ...(active.subjects || [])].slice(-18),
    caught: caught ? { ...save.caught, [target.speciesId]: {
      count: (save.caught[target.speciesId]?.count || 0) + 1,
      firstAt: save.caught[target.speciesId]?.firstAt || now,
      firstMapId: save.caught[target.speciesId]?.firstMapId || target.mapId,
      firstBall: save.caught[target.speciesId]?.firstBall || selectedBall,
    } } : save.caught,
    cooldowns: { ...save.cooldowns, [encounterSlot(target)]: now + ENCOUNTER_COOLDOWN_MS } } };
}

// A thrown field ball is charged before the quiz so reopening the page never costs another.
export function startFieldEncounter(save, target, set, now) {
  const next = startPokemonAttempt(save, target, set, now);
  if (!next || next.active.fieldBallFlow) return next;
  const previous = next.active;
  const index = Math.min(previous.index || 0, previous.questionIds.length - 1);
  const stock = ballStock(next);
  if (!BALL_TYPES.some(type => stock[type] > 0)) stock['몬스터볼'] = 1;
  return { ...next, balls: stock, active: { target, fieldBallFlow: true, status: 'choose', index: 0,
    questionIds: [previous.questionIds[index]], choiceOrder: [previous.choiceOrder[index]],
    subjects: (previous.subjects || []).slice(index, index + 1) } };
}

export function castFieldBall(save, ball) {
  const active = save.active;
  const stock = ballStock(save);
  if (!active?.fieldBallFlow || active.status !== 'choose' || !BALL_TYPES.includes(ball) || stock[ball] < 1) return null;
  return { ...save, balls: { ...stock, [ball]: stock[ball] - 1 }, active: { ...active, ball, status: 'question' } };
}

export function resolveFieldAnswer(save, choice, question, now) {
  const active = save.active;
  if (!active?.fieldBallFlow || active.status !== 'question' || question?.id !== active.questionIds[0] ||
      !question.choices.some(candidate => candidate.id === choice)) return null;
  if (choice !== question.answerId) return { correct: false, save: { ...save, active: { ...active, lastCorrect: false } } };
  return { correct: true, ...recordCatch(save, active, active.ball, true, 1, now, ballStock(save)) };
}
