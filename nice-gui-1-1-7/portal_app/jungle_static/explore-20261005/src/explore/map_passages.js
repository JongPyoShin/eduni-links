import { loadDiscoveries, discoveryConfig } from './discoveries.js?v=prism-clues-1';

// Entering the small gate center is distinct from spawning nearby or walking away.
export function crossedPassage(passages, before, position, target = null) {
  return passages.find(passage => {
    if (target && passage.to !== target) return false;
    const distance = point => Math.hypot(point.x - passage.x, point.z - passage.z);
    return distance(before) > 1.1 && distance(position) <= 1.1;
  });
}

export const PASSAGES = {
  'river-meadow': [{ to: 'camp', x: -22, z: -4, arrival: { x: -20, z: -4 }, requiresDiscovery: 'riverTracks' }],
  camp: [{ to: 'river-meadow', x: -12, z: 8, arrival: { x: -10, z: 7 } }],
  waterfall: [{ to: 'cave', x: 18, z: -14, arrival: { x: 18, z: -7.5 }, requiresDiscovery: 'steppingStones' }],
  cave: [{ to: 'echo-canyon', x: 24, z: -16, arrival: { x: 22, z: -14 } },
    { to: 'waterfall', x: -28, z: 13, arrival: { x: -25, z: 13 } },
    { to: 'giant-tree', x: -23, z: 5, arrival: { x: -23, z: 7 }, requiresDiscovery: 'glowTrail', gate: true }],
  'giant-tree': [{ to: 'cave', x: -28, z: 15, arrival: { x: -25, z: 15 } },
    { to: 'sky-ridge', x: -21, z: 5, arrival: { x: -21, z: 7 }, requiresDiscovery: 'barkPattern', gate: true }],
  'sky-ridge': [{ to: 'giant-tree', x: 20, z: 10, arrival: { x: 17, z: 10 } }],
  'echo-canyon': [
    { to: 'cave', x: -25, z: 16, arrival: { x: -23, z: 14 } },
    { to: 'prism-depths', x: 25, z: 2, arrival: { x: 23, z: 2 }, gate: true, requiresPrism: true },
    { to: 'sun-grassland', x: 1, z: 19, arrival: { x: 1, z: 16 }, bends: [{ x: -7, z: 10 }] },
    { to: 'shell-coast', x: -3, z: -20, arrival: { x: -3, z: -17 }, bends: [{ x: -12, z: 0 }, { x: -8, z: -10 }] },
    { to: 'mist-snowfield', x: 20, z: -18, arrival: { x: 18, z: -16 }, bends: [{ x: -5, z: 0 }, { x: 8, z: -7 }] },
  ],
  'prism-depths': [{ to: 'echo-canyon', x: -25, z: 15, arrival: { x: -23, z: 14 } }],
  'sun-grassland': [{ to: 'echo-canyon', x: -25, z: 16, arrival: { x: -23, z: 15 } }],
  'shell-coast': [{ to: 'echo-canyon', x: -25, z: 16, arrival: { x: -23, z: 15 } }],
  'mist-snowfield': [{ to: 'echo-canyon', x: -25, z: 16, arrival: { x: -23, z: 15 } }],
};

export const PRISM_CANYON_IDS = discoveryConfig('echo-canyon').ids;
export function prismClueStep(canyonIds = [], caveIds = [], visitedPrism = false) {
  const count = PRISM_CANYON_IDS.filter(id => canyonIds.includes(id)).length;
  if (count < PRISM_CANYON_IDS.length) return 'canyon';
  return caveIds.includes('echoCrystal') || visitedPrism ? 'open' : 'cave';
}
export function prismRouteHint(canyonIds = [], caveIds = [], visitedPrism = false) {
  switch (prismClueStep(canyonIds,caveIds,visitedPrism)) {
    case 'canyon': {
      const config = discoveryConfig('echo-canyon');
      const next = config.missions.find(mission => !canyonIds.includes(mission.id));
      const found = PRISM_CANYON_IDS.filter(id => canyonIds.includes(id)).length;
      return `협곡 단서 ${found}/3 · ${next.title}에서 다음 단서를 찾아요.`;
    }
    case 'cave': return '협곡 단서 3/3 · 파랑, 노랑, 파랑. 반딧불 동굴의 수정 표면에서 같은 빛을 찾아요.';
    default: return '프리즘 심층 길이 열렸어요. 협곡의 금빛 기둥 사이로 걸어가요.';
  }
}
export function loadPrismClues(storage) {
  return [loadDiscoveries(storage, 'echo-canyon').save.visitedIds, loadDiscoveries(storage, 'cave').save.visitedIds,
    loadDiscoveries(storage, 'prism-depths').save.visitedIds.length > 0];
}

export function canEnterMap(mapId, storage) {
  if (mapId !== 'prism-depths') return true;
  return prismClueStep(...loadPrismClues(storage)) === 'open';
}
