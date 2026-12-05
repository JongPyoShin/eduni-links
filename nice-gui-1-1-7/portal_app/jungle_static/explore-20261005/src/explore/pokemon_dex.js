import { POKEMON_DEX_ROWS, POKEMON_DEX_PATHS } from '../../data/pokemon-dex/catalog.js';

const STAT_KEYS = ['hp', 'attack', 'defense', 'specialAttack', 'specialDefense', 'speed'];
const paldeanWooper = { id: '194-paldea', name: '팔데아 우파', formImage: '194-2.webp' };
// The species CSV shares No. 194 between forms, but only the Paldean form evolves into Clodsire.
const resolveRegionalPath = path => path[0] === 194 && path[1] === 980
  ? [paldeanWooper.id, 980] : path;
const nameById = new Map(POKEMON_DEX_ROWS.map(([id, name]) => [id, name]));
nameById.set(paldeanWooper.id, paldeanWooper.name);
function makeEntry(row) {
  const [number, name, types, values, captureRate, rarity, isLegendary, isMythical, evolutionIds, idPaths] = row;
  const baseStats = Object.fromEntries(STAT_KEYS.map((key, index) => [key, values[index]]));
  const paths = idPaths.map(resolveRegionalPath).filter(path => path.includes(number));
  const evolutionPaths = paths.map(path => path.map(id => nameById.get(id)));
  const relatives = number === 194 || number === 195 ? evolutionIds.filter(id => id !== 980)
    : number === 980 ? [980] : evolutionIds;
  return Object.freeze({
    id: String(number), number, name,
    types: Object.freeze([...types]),
    portrait: `${number}.webp`,
    baseStats: Object.freeze(baseStats),
    baseStatTotal: values.reduce((total, value) => total + value, 0),
    captureRate, rarity, isLegendary, isMythical,
    evolutionIds: Object.freeze(relatives.map(String)),
    evolutionNames: Object.freeze([...new Set(evolutionPaths.flat())]),
    evolutionPaths: Object.freeze(evolutionPaths.map(path => Object.freeze(path))),
  });
}

export const POKEMON_DEX_ENTRIES = Object.freeze(POKEMON_DEX_ROWS.map(makeEntry));

const entryById = new Map(POKEMON_DEX_ENTRIES.map(entry => [entry.id, entry]));
const entryByName = new Map(POKEMON_DEX_ENTRIES.map(entry => [entry.name, entry]));
export function pokemonDexEvolutionCards(entry) {
  return entry.evolutionPaths.map(path => path.map(name => {
    if (name === paldeanWooper.name) return { name, formImage: paldeanWooper.formImage };
    const form = entryByName.get(name);
    return { name, id: form.id, image: form.portrait };
  }));
}

const familyByRoot = new Map();
for (const path of POKEMON_DEX_PATHS.map(resolveRegionalPath)) {
  const rootId = String(path[0]);
  let family = familyByRoot.get(rootId);
  if (!family) {
    family = { rootId, species: [], paths: [] };
    familyByRoot.set(rootId, family);
  }
  family.paths.push(path.map(String));
}
for (const family of familyByRoot.values()) {
  const ids = [...new Set(family.paths.flat())].filter(id => entryById.has(id))
    .sort((left, right) => Number(left) - Number(right));
  family.species = ids.map(id => ({ id, name: nameById.get(Number(id)) }));
}
export const POKEMON_DEX_FAMILIES = Object.freeze([...familyByRoot.values()].map(family => Object.freeze({
  ...family,
  species: Object.freeze(family.species.map(Object.freeze)),
  paths: Object.freeze(family.paths.map(path => Object.freeze(path))),
})));

/** Return a detached metadata record for a National Dex ID, or null if unknown. */
export function pokemonDexEntry(id) {
  const entry = entryById.get(String(id));
  if (!entry) return null;
  return {
    ...entry,
    types: [...entry.types],
    baseStats: { ...entry.baseStats },
    evolutionIds: [...entry.evolutionIds],
    evolutionNames: [...entry.evolutionNames],
    evolutionPaths: entry.evolutionPaths.map(path => [...path]),
  };
}
