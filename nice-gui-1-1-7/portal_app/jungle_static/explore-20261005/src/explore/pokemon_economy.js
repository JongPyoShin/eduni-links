const BALL_TYPES = Object.freeze(['몬스터볼', '슈퍼볼', '하이퍼볼', '넷볼']);
const ballStock = save => Object.fromEntries(BALL_TYPES.map(type => {
  const count = Number(save.balls?.[type]);
  return [type, Number.isFinite(count) ? Math.max(0, count) : 0];
}));
const savedPoints = save => {
  const value = Number(save.points);
  return Number.isFinite(value) ? Math.max(0, value) : 0;
};

export const POTION_HEAL = 2;

export const SHOP_PRICES = Object.freeze({
  'ball:몬스터볼': 8, 'ball:슈퍼볼': 15, 'ball:하이퍼볼': 25, 'ball:넷볼': 18,
  evolutionStone: 40, potion: 12,
});

export function buyPokemonItem(save, itemId, quantity = 1) {
  const price = Object.hasOwn(SHOP_PRICES, itemId) ? SHOP_PRICES[itemId] : 0;
  const count = Number(quantity);
  if (!price || !Number.isSafeInteger(count) || count < 1 || count > 99)
    return { ok: false, reason: '구매할 수 없는 상품이에요.', save };
  const total = price * count;
  if (savedPoints(save) < total) return { ok: false, reason: `포인트가 ${total - savedPoints(save)}점 더 필요해요.`, save };
  const balls = ballStock(save);
  const items = { ...(save.items || {}) };
  if (itemId.startsWith('ball:')) {
    const type = itemId.slice(5);
    if (!BALL_TYPES.includes(type)) return { ok: false, reason: '구매할 수 없는 상품이에요.', save };
    balls[type] += count;
  } else items[itemId] = (Number(items[itemId]) || 0) + count;
  return { ok: true, save: { ...save, points: savedPoints(save) - total, balls, items } };
}

// The caller credits this only after the player answers the supply quiz correctly.
export function supplyPoints(save, amount = 4) {
  return { ...save, points: savedPoints(save) + Math.max(0, Math.min(10, Number(amount) || 0)) };
}

export function claimTrailLoot(save, mapId, treasureId) {
  if (mapId === null || mapId === undefined || mapId === '' || treasureId === null || treasureId === undefined || treasureId === '')
    return { ok: false, reason: '보물 위치를 확인할 수 없어요.', save };
  const key = `${mapId}:${treasureId}`;
  if (save.claimedLoot?.[key]) return { ok: false, reason: '이미 발견한 보물이에요.', save };
  const balls = ballStock(save);
  balls['몬스터볼'] += 1;
  return { ok: true, reward: { points: 15, ball: '몬스터볼' }, save: {
    ...save, points: savedPoints(save) + 15, balls,
    claimedLoot: { ...(save.claimedLoot || {}), [key]: true },
  } };
}

export function awardEncounter(save, target, now = Date.now(), random = Math.random) {
  const day = Math.floor(now / 86400000);
  const old = save.rewardLedger?.day === day ? save.rewardLedger : { day, count: 0, targets: [], treasure: false };
  if (old.targets.includes(target.id)) return { save, points: 0, treasure: false };
  const count = old.count < 3 ? old.count + 1 : old.count;
  const points = old.count < 3 ? 5 : 0;
  const treasure = !old.treasure && random() < .07;
  const balls = ballStock(save);
  if (treasure) balls['몬스터볼'] += 1;
  return { points, treasure, save: { ...save, points: savedPoints(save) + points,
    balls, rewardLedger: { day, count, targets: [...old.targets, target.id].slice(-20), treasure: old.treasure || treasure } } };
}
