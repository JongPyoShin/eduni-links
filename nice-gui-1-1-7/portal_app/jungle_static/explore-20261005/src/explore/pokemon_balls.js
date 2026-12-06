export const POKEMON_BALLS = Object.freeze({
  몬스터볼: { tier: 0, price: 8, color: '#df6556', style: 'plain', description: '흔한 야생 포켓몬용' },
  슈퍼볼: { tier: 1, price: 15, color: '#467ec0', style: 'trail', description: '한 번 진화한 포켓몬도 도전' },
  하이퍼볼: { tier: 2, price: 25, color: '#e5b84b', style: 'crest', description: '강하고 희귀한 포켓몬용' },
  넷볼: { tier: 0, price: 18, color: '#38997e', style: 'mesh', description: '물·벌레 타입에 더 강해요',
    types: ['물', '벌레'], boost: 1, quizBonus: .25, battleBonus: .20 },
  깃털볼: { tier: 1, price: 18, color: '#91cfe9', style: 'wing', description: '비행 타입 전용',
    types: ['비행'], restricted: true, battleBonus: .21, quizBonus: .16 },
  동굴볼: { tier: 2, price: 22, color: '#8d78b9', style: 'cave', description: '동굴 전용 · 희귀 포켓몬도 도전',
    mapId: 'cave', restricted: true, battleBonus: .23, quizBonus: .21 },
});

export const BALL_TYPES = Object.freeze(Object.keys(POKEMON_BALLS));
export const ballStock = save => Object.fromEntries(BALL_TYPES.map(type => {
  const count = Number(save.balls?.[type]);
  return [type, Number.isFinite(count) ? Math.max(0, count) : 0];
}));

export function ballMatches(ball, species, target) {
  return ball.mapId ? target.mapId === ball.mapId || (ball.mapId === 'cave' && target.mapId === 'prism-depths')
    : !!ball.types?.some(type => species?.types.includes(type));
}
