import { loadDiscoveries, discoveryConfig } from './discoveries.js?v=biomes-1';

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
    { to: 'prism-depths', x: 25, z: 2, arrival: { x: 23, z: 2 } },
    { to: 'sun-grassland', x: 1, z: 19, arrival: { x: 1, z: 16 }, bends: [{ x: -7, z: 10 }] },
    { to: 'shell-coast', x: -3, z: -20, arrival: { x: -3, z: -17 }, bends: [{ x: -12, z: 0 }, { x: -8, z: -10 }] },
    { to: 'mist-snowfield', x: 20, z: -18, arrival: { x: 18, z: -16 }, bends: [{ x: -5, z: 0 }, { x: 8, z: -7 }] },
  ],
  'prism-depths': [{ to: 'echo-canyon', x: -25, z: 15, arrival: { x: -23, z: 14 } }],
  'sun-grassland': [{ to: 'echo-canyon', x: -25, z: 16, arrival: { x: -23, z: 15 } }],
  'shell-coast': [{ to: 'echo-canyon', x: -25, z: 16, arrival: { x: -23, z: 15 } }],
  'mist-snowfield': [{ to: 'echo-canyon', x: -25, z: 16, arrival: { x: -23, z: 15 } }],
};

export const PRISM_UNLOCK_TEXT = '메아리 협곡에서 발견 3곳을 기록하면 열려요.';

export function canEnterMap(mapId, storage) {
  if (mapId !== 'prism-depths') return true;
  const canyon = loadDiscoveries(storage, 'echo-canyon');
  return canyon.valid && canyon.save.visitedIds.length === discoveryConfig('echo-canyon').ids.length;
}
