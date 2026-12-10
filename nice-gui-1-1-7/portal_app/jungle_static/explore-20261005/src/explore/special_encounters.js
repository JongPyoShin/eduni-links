import { ownedBattlePartners } from './pokemon_battle.js?v=special-missions-1';
import { encounterSlot } from './pokemon_encounters.js?v=linked-maps-1';

export const SPECIAL_ENCOUNTERS = Object.freeze([
  Object.freeze({ speciesId: '1024', mapId: 'prism-depths', name: '테라파고스', title: '프리즘 심층의 비밀',
    hint: '반딧불 동굴에서 메아리 협곡으로 가요. 협곡의 발견 세 곳을 기록하고 프리즘 심층의 도장을 받으면 빛의 성소에서 테라파고스를 만나요.' }),
  Object.freeze({ speciesId: '151', mapId: 'giant-tree', name: '뮤', title: '고목 위의 작은 별',
    hint: '고목 표지판, 도토리 흔적, 빈 구멍을 조사하면 별씨를 하나씩 얻어요. 세 개를 모아 별씨 오솔길을 직접 걸어요.' }),
]);

const specialRole = mission => 'special-' + mission.speciesId;
export const MEW_SEED_IDS = Object.freeze(['barkPattern','seedTrail','hollowEcho']);
export const mewSeeds = progression => progression?.maps?.find(map => map.id === 'giant-tree')?.visitedIds
  ?.filter((id,index,ids) => MEW_SEED_IDS.includes(id) && ids.indexOf(id) === index).length ?? 0;

export function specialTarget(mission, map) {
  const spot = map?.region?.specialRoute?.destination;
  if (!mission || map?.id !== mission.mapId || !Number.isFinite(spot?.x) || !Number.isFinite(spot?.z)) return null;
  const { speciesId, mapId, name } = mission;
  const role = specialRole(mission);
  return { id: 'special:' + speciesId, role, special: true, mapId, speciesId, name, sourceId: role,
    locomotion: speciesId === '151' ? 'fly' : 'walk', x: spot.x, z: spot.z, radius: 1.8 };
}

export function specialStatus(mission, save, progression, now = Date.now()) {
  if (save?.caught?.[mission.speciesId]?.count > 0) return 'caught';
  if (mission.speciesId === '151' ? mewSeeds(progression) < MEW_SEED_IDS.length
    : !progression?.maps?.some(map => map.id === mission.mapId && map.stamped)) return 'locked';
  if (!ownedBattlePartners(save).length) return 'team';
  const slot = encounterSlot({ mapId: mission.mapId, role: specialRole(mission) });
  return save.cooldowns?.[slot] > now ? 'cooldown' : 'ready';
}
