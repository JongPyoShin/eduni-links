import { POKEMON_DEX_ENTRIES } from './pokemon_dex.js?v=national-dex-1025';

export const HABITAT_MAP_IDS = Object.freeze([
  'river-meadow', 'camp', 'waterfall', 'cave', 'giant-tree', 'sky-ridge',
]);

const primaryTypeHabitat = Object.freeze({
  '노말': 'camp', '불꽃': 'camp', '물': null, '전기': 'camp',
  '풀': 'giant-tree', '얼음': 'sky-ridge', '격투': 'sky-ridge',
  '독': 'cave', '땅': 'cave', '비행': 'sky-ridge', '에스퍼': 'cave',
  '벌레': 'giant-tree', '바위': 'cave', '고스트': 'cave',
  '드래곤': 'sky-ridge', '악': 'cave', '강철': 'cave', '페어리': 'camp',
});
// First deterministic seeds found to keep the three daily roles on separate
// evolution families for the current 1,025-entry roster.
const SHUFFLE_SEEDS = Object.freeze({
  'river-meadow': 0x76eb619e,
  camp: 0x22cd1d38,
  waterfall: 0xca4d99dd,
  cave: 0x7aa999e8,
  'giant-tree': 0x2abc8103,
  'sky-ridge': 0x732999e0,
});

function habitatFor(species) {
  const type = species.types?.[0];
  if (type === '물') return Number(species.id) % 2 ? 'river-meadow' : 'waterfall';
  return primaryTypeHabitat[type] || 'camp';
}

function familyKey(species) {
  const relatives = species.evolutionIds?.map(Number).filter(Number.isFinite) || [];
  return relatives.length ? Math.min(...relatives) : Number(species.id);
}

function hash(value) {
  let seed = 2166136261;
  for (const char of value) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619) >>> 0;
  return seed;
}

function shuffle(items, mapId) {
  let state = SHUFFLE_SEEDS[mapId] ?? hash(mapId);
  const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 0x100000000);
  const candidate = items.slice();
  for (let index = candidate.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [candidate[index], candidate[other]] = [candidate[other], candidate[index]];
  }
  for (let day = 0; day < candidate.length; day += 1) {
    const start = (day * 3) % candidate.length;
    const line = [candidate[start], candidate[(start + 1) % candidate.length], candidate[(start + 2) % candidate.length]];
    if (new Set(line.map(familyKey)).size !== 3)
      throw new Error(`Habitat order ${mapId} needs a new roster shuffle seed`);
  }
  return candidate;
}

const speciesPools = Object.fromEntries(HABITAT_MAP_IDS.map(id => [id, []]));
for (const species of POKEMON_DEX_ENTRIES) speciesPools[habitatFor(species)].push(species);
const pools = Object.fromEntries(HABITAT_MAP_IDS.map(id => [id,
  shuffle(speciesPools[id], id).map(species => String(species.id)),
]));

// Every canonical species is assigned once using its primary type, while the
// two water regions share freshwater Pokémon for distinct river habitats.
export const HABITAT_POOLS = Object.freeze(Object.fromEntries(
  HABITAT_MAP_IDS.map(id => [id, Object.freeze(pools[id])]),
));
