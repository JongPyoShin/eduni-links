export const POKEMON_FAMILIES = [
  { ids: ['1', '2', '3'], names: ['이상해씨', '이상해풀', '이상해꽃'] },
  { ids: ['4', '5', '6'], names: ['파이리', '리자드', '리자몽'] },
  { ids: ['7', '8', '9'], names: ['꼬부기', '어니부기', '거북왕'] },
];

export const EVOLUTION_THRESHOLDS = [3, 8];
const storageKey = family => 'eduni.explore.evolution.v1.' + family.ids[0];

export function readEvolutionStage(storage, family) {
  try {
    const saved = storage?.getItem(storageKey(family));
    if (saved === '1' || saved === '2') return Number(saved);
  } catch { /* The starter remains available when storage is blocked. */ }
  return 0;
}

export function evolutionPoints(progression) {
  return progression.maps.reduce((total, map) =>
    total + map.discoveryCount + Number(map.animalCaptured) + Number(map.stamped), 0);
}

export function resolvePokemon(id, storage, earnedLink = false) {
  // The two original preview links always play the named form.
  if (!earnedLink && (id === '2' || id === '3')) return { id, family: null, stage: 0 };
  const family = POKEMON_FAMILIES.find(item => item.ids.includes(id));
  if (!family) return { id: null, family: null, stage: 0 };
  const earned = readEvolutionStage(storage, family);
  const requested = family.ids.indexOf(id);
  const stage = requested === 0 || requested > earned ? earned : requested;
  return { id: family.ids[stage], family, stage };
}

export function saveEvolution(storage, selection, points) {
  const { family, stage } = selection;
  const nextStage = stage + 1;
  if (!family || nextStage >= family.ids.length || !(points >= EVOLUTION_THRESHOLDS[stage])) return false;
  try {
    if (!storage) return false;
    if (readEvolutionStage(storage, family) < nextStage) storage.setItem(storageKey(family), String(nextStage));
    return readEvolutionStage(storage, family) >= nextStage;
  } catch {
    return false;
  }
}
