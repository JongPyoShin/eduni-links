import { BALL_TYPES, POKEMON_BALLS, ballStock } from './pokemon_balls.js';
import { POTION_HEAL, SHOP_PRICES } from './pokemon_economy.js?v=field-balls-1';

export function pokemonShopPanel(save) {
  const stock = ballStock(save);
  const balls = BALL_TYPES.map(title => {
    const { description, style, color } = POKEMON_BALLS[title];
    const itemId = 'ball:' + title;
    return { title, detail: description, status: `${SHOP_PRICES[itemId]}점 · ${stock[title]}개 보유`,
      ballStyle: style, ballColor: color, action: { type: 'BUY_ITEM', itemId } };
  });
  const supplies = [
    ['potion', '체력 회복약', '🧪', `HP +${POTION_HEAL} · 쓰는 동안 상대도 행동해요`],
    ['evolutionStone', '진화의 돌', '💎', '진화 시험을 통과할 때 사용해요'],
  ].map(([itemId, title, icon, detail]) => ({ title, icon, detail,
    status: `${SHOP_PRICES[itemId]}점 · ${Number(save.items?.[itemId]) || 0}개 보유`, action: { type: 'BUY_ITEM', itemId } }));
  return { layout: 'supply-shop', title: '탐험 상점', body: `보유 포인트 ${Number(save.points) || 0}점`,
    cards: [...balls, ...supplies] };
}
