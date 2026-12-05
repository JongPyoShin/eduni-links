import { BALL_TYPES, ballStock } from './pokemon_encounters.js';
import { POTION_HEAL, SHOP_PRICES } from './pokemon_economy.js?v=field-potion-20261205';

export function pokemonShopPanel(save) {
  const stock = ballStock(save);
  const goods = [...BALL_TYPES.map(type => [`ball:${type}`, type, `${stock[type]}개 보유`]),
    ['potion', '체력 회복약', `HP +${POTION_HEAL} · 쓰는 동안 상대도 행동해요 · ${save.items?.potion || 0}개 보유`],
    ['evolutionStone', '진화의 돌', `${Number(save.items?.evolutionStone) || 0}개 보유`]];
  return { layout: 'supply-shop', title: '탐험 상점', kicker: '포인트로 준비하기', icon: '🧺',
    body: `보유 포인트 ${Number(save.points) || 0}점\n포획에는 포켓몬에 맞는 등급의 볼이 필요해요.`,
    cards: goods.map(([itemId, title, detail]) => ({ title, detail: `${SHOP_PRICES[itemId]}점 · ${detail}`,
      icon: ({'ball:몬스터볼':'🔴','ball:슈퍼볼':'🔵','ball:하이퍼볼':'🟡','ball:넷볼':'🟢',evolutionStone:'💎',potion:'🧪'})[itemId], action: { type: 'BUY_ITEM', itemId } })),
  };
}
