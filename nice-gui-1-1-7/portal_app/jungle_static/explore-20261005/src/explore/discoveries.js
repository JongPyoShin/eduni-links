import { MAP_CONTENT } from './map_content.js?v=field-observations-2';

export const DISCOVERY_SAVE_KEY = 'eduni.explore.discoveries.v1';
export const DISCOVERY_IDS = Object.freeze(['fernGrove', 'riverTracks', 'lookout']);
export const DISCOVERY_MISSIONS = Object.freeze([
  { id: 'fernGrove', prompt: '두 화분에 물을 줬어. 바닥에 구멍이 있는 화분 밑에서만 물이 똑똑 떨어졌어. 물은 어디로 빠졌을까?', answerId: 'solve', hint: '두 화분에서 달랐던 곳을 찾아봐.', explanation: '밑구멍이 있는 화분에서만 아래로 물이 빠졌어.', choices: [{"id":"solve","text":"화분 밑구멍"},{"id":"other","text":"잎 끝"},{"id":"another","text":"화분 위 테두리"}] },
  { id: 'riverTracks', prompt: '두 발자국이 겹친 곳을 봐. 누가 나중에 지나갔을까?', trackClue:'riverTracks', answerId: 'solve', hint: '겹친 곳에서 어느 자국의 가장자리가 눌렸지?', explanation: '큰 발자국이 먼저 있어야 작은 발이 그 위를 누를 수 있어.', choices: [{"id":"other","text":"큰 발의 동물"},{"id":"another","text":"둘이 꼭 동시에"},{"id":"solve","text":"작은 발의 동물"}] },
  { id: 'lookout', prompt: '빨간 지붕 집이 세 채 있어. 친구가 “우리 집은 다리 옆이야. 나무 뒤에 있어”라고 했어. 어느 집을 찾아갈까?', answerId: 'solve', hint: '다리와 나무 단서를 따로 맞춰 봐.', explanation: '친구가 준 두 단서를 모두 만족하는 곳은 다리 옆 나무 뒤야.', choices: [{"id":"another","text":"다리에서 먼 나무 뒤"},{"id":"solve","text":"다리 옆 나무 뒤"},{"id":"other","text":"다리 옆 나무 앞"}] },
]);

export function discoveryConfig(mapId = 'river-meadow') {
  const river = mapId === 'river-meadow';
  const content = river ? null : MAP_CONTENT[mapId];
  const missions = river ? DISCOVERY_MISSIONS : content?.discoveries || DISCOVERY_MISSIONS;
  return { mapId: river || !content ? 'river-meadow' : mapId, key: river || !content ? DISCOVERY_SAVE_KEY : `eduni.explore.discoveries.${mapId}.v1`, missions, ids: missions.map(item => item.id) };
}

export function canRecordDiscovery(mapId, mission, choiceId, save) {
  return save?.visitedIds?.includes(mission?.id) || choiceId === mission?.answerId;
}

const isRecord = value => Boolean(value && typeof value === 'object' && !Array.isArray(value));
const empty = config => ({ version: 1, regionId: config.mapId, visitedIds: [] });

export function normalizeDiscoveries(value, mapId = 'river-meadow') {
  const config = discoveryConfig(mapId);
  const keys = isRecord(value) ? Object.keys(value) : [];
  if (!isRecord(value) || value.version !== 1 || value.regionId !== config.mapId || keys.length !== 3 ||
      keys.some(key => !['version','regionId','visitedIds'].includes(key)) || !Array.isArray(value.visitedIds) ||
      value.visitedIds.some(id => typeof id !== 'string' || !config.ids.includes(id)) || new Set(value.visitedIds).size !== value.visitedIds.length) {
    return { save: empty(config), valid: false, warning: '탐험 기록을 읽지 못했어요. 원본 기록은 보존했어요.' };
  }
  return { save: { version: 1, regionId: config.mapId, visitedIds: config.ids.filter(id => value.visitedIds.includes(id)) }, valid: true, warning: null };
}

export function loadDiscoveries(storage, mapId = 'river-meadow') {
  const config = discoveryConfig(mapId);
  if (!storage || typeof storage.getItem !== 'function') return { save: empty(config), valid: true, warning: null };
  let raw;
  try { raw = storage.getItem(config.key); } catch { return { save: empty(config), valid: false, warning: '탐험 기록을 읽지 못했어요. 이번 탐험에서만 기록해요.' }; }
  if (raw === null || raw === undefined) return { save: empty(config), valid: true, warning: null };
  try { return normalizeDiscoveries(JSON.parse(raw), mapId); }
  catch { return { save: empty(config), valid: false, warning: '탐험 기록을 확인하지 못했어요. 원본 기록은 보존했어요.' }; }
}

export function recordDiscovery(save, id, mapId = 'river-meadow') {
  const config = discoveryConfig(mapId), normalized = normalizeDiscoveries(save, mapId);
  if (!normalized.valid || !config.ids.includes(id) || normalized.save.visitedIds.includes(id)) return normalized.save;
  return { ...normalized.save, visitedIds: config.ids.filter(item => normalized.save.visitedIds.includes(item) || item === id) };
}

export function mergeDiscoveries(left, right, mapId = 'river-meadow') {
  const config = discoveryConfig(mapId), a = normalizeDiscoveries(left, mapId), b = normalizeDiscoveries(right, mapId);
  if (!a.valid || !b.valid) return a.valid ? a.save : empty(config);
  const visited = new Set([...a.save.visitedIds, ...b.save.visitedIds]);
  return { version: 1, regionId: config.mapId, visitedIds: config.ids.filter(id => visited.has(id)) };
}

export function saveDiscoveries(save, storage, mapId = 'river-meadow') {
  const config = discoveryConfig(mapId), incoming = normalizeDiscoveries(save, mapId);
  if (!incoming.valid || !storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') return false;
  try {
    const raw = storage.getItem(config.key);
    let existing = empty(config);
    if (raw !== null && raw !== undefined) {
      let parsed;
      try { parsed = JSON.parse(raw); } catch { return false; }
      const normalized = normalizeDiscoveries(parsed, mapId);
      if (!normalized.valid) return false;
      existing = normalized.save;
    }
    storage.setItem(config.key, JSON.stringify(mergeDiscoveries(existing, incoming.save, mapId)));
    return true;
  } catch { return false; }
}
