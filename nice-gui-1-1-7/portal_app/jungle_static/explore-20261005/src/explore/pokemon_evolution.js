import { NEW_POKEMON_FAMILIES } from './pokemon_roster.js';

const legacyFamilies = [
  { ids: ['1', '2', '3'], names: ['이상해씨', '이상해풀', '이상해꽃'] },
  { ids: ['4', '5', '6'], names: ['파이리', '리자드', '리자몽'] },
  { ids: ['7', '8', '9'], names: ['꼬부기', '어니부기', '거북왕'] },
];

export const POKEMON_FAMILIES = [
  ...legacyFamilies.map(family => ({
    ...family, rootId: family.ids[0], paths: [family.ids],
    species: family.ids.map((id, index) => ({ id, name: family.names[index] })),
  })),
  ...NEW_POKEMON_FAMILIES.map(family => ({
    ...family, ids: family.paths[0],
    names: family.paths[0].map(id => family.species.find(species => species.id === id).name),
  })),
];

export const EVOLUTION_THRESHOLDS = [3, 8];
const storageKey = family => 'eduni.explore.evolution.v1.' + family.rootId;
const branchKey = family => 'eduni.explore.evolution.branch.v1.' + family.rootId;
const formsKey = family => 'eduni.explore.evolution.forms.v1.' + family.rootId;
const nameOf = (family, id) => family.species.find(species => species.id === id)?.name || id;

export function readEvolutionStage(storage, family) {
  try {
    const saved = storage?.getItem(storageKey(family));
    if (saved === '1' || saved === '2') return Number(saved);
  } catch { /* The starter remains available when storage is blocked. */ }
  return 0;
}

function earnedPath(storage, family) {
  let branch;
  try { branch = JSON.parse(storage?.getItem(formsKey(family)) || 'null')?.current; }
  catch { /* Ignore an invalid collection record. */ }
  try {
    branch ||= storage?.getItem(branchKey(family));
    const path = family.paths.find(candidate => candidate.includes(branch));
    if (path) return path;
  } catch { /* A missing branch falls back to the original path. */ }
  return family.paths[0];
}

export function evolutionOptions(family, stage, storage) {
  const current = earnedPath(storage, family)[stage];
  return [...new Set(family.paths.filter(path => path[stage] === current).map(path => path[stage + 1]).filter(Boolean))]
    .map(id => ({ id, name: nameOf(family, id) }));
}

export function alternateEvolutionOptions(family, stage, storage) {
  const path = family.ids;
  if (stage < 1 || stage !== path.length - 1) return [];
  return [...new Set(family.paths.filter(candidate =>
    candidate.length === path.length && candidate.slice(0, stage).every((id, index) => id === path[index]))
    .map(candidate => candidate[stage]).filter(id => id !== path[stage]))]
    .map(id => ({ id, name: nameOf(family, id) }));
}

export function earnedEvolutionForms(storage, family) {
  const ids = new Set(earnedPath(storage, family).slice(1, readEvolutionStage(storage, family) + 1));
  try {
    const saved = JSON.parse(storage?.getItem(formsKey(family)) || '[]');
    const collected = Array.isArray(saved) ? saved : saved?.earned;
    if (Array.isArray(collected)) for (const id of collected) {
      if (family.paths.some(path => path.at(-1) === id)) ids.add(id);
    }
  } catch { /* Older saves have no collection list. */ }
  return [...ids].map(id => ({ id, name: nameOf(family, id) }));
}

export function evolutionPoints(progression) {
  return progression.maps.reduce((total, map) =>
    total + map.discoveryCount + Number(map.animalCaptured) + Number(map.stamped), 0);
}

export function resolvePokemon(id, storage, earnedLink = false) {
  // The two original preview links always play the named form.
  if (!earnedLink && (id === '2' || id === '3')) return { id, family: null, stage: 0 };
  const base = POKEMON_FAMILIES.find(item => item.species.some(species => species.id === id));
  if (!base) return { id: null, family: null, stage: 0 };
  const collected = earnedLink && earnedEvolutionForms(storage, base).some(form => form.id === id);
  const path = collected ? base.paths.find(candidate => candidate.includes(id)) : earnedPath(storage, base);
  const earned = Math.min(readEvolutionStage(storage, base), path.length - 1);
  const requested = path.indexOf(id);
  const stage = requested === 0 || requested > earned || requested < 0 ? earned : requested;
  const family = { ...base, ids: path, names: path.map(form => nameOf(base, form)) };
  return { id: path[stage], family, stage };
}

export function saveAlternateEvolution(storage, selection, points, targetId) {
  const { family, stage } = selection;
  if (!family || !(points >= EVOLUTION_THRESHOLDS[stage - 1]) ||
      !alternateEvolutionOptions(family, stage, storage).some(option => option.id === targetId)) return false;
  try {
    if (!storage) return false;
    const collected = earnedEvolutionForms(storage, family).map(form => form.id);
    storage.setItem(formsKey(family), JSON.stringify({
      current: targetId, earned: [...new Set([...collected, targetId])],
    }));
    return earnedPath(storage, family)[stage] === targetId;
  } catch {
    return false;
  }
}

export function saveEvolution(storage, selection, points, targetId) {
  const { family, stage } = selection;
  const nextStage = stage + 1;
  if (!family || !(points >= EVOLUTION_THRESHOLDS[stage])) return false;
  const options = evolutionOptions(family, stage, storage);
  const target = targetId || options[0]?.id;
  if (!options.some(option => option.id === target)) return false;
  try {
    if (!storage) return false;
    if (readEvolutionStage(storage, family) >= nextStage) return earnedPath(storage, family)[nextStage] === target;
    if (options.length > 1) storage.setItem(branchKey(family), target);
    storage.setItem(storageKey(family), String(nextStage));
    return readEvolutionStage(storage, family) >= nextStage && earnedPath(storage, family)[nextStage] === target;
  } catch {
    return false;
  }
}
