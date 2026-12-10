// Earlier discoveries still count toward the expedition.
export const FIELD_STORY_TITLE = '폭포 너머로';
export const FIELD_STORY_PURPOSE = '포켓몬 동료와 폭포를 지나 하늘 능선까지 가요.';
export const FIELD_STORY = [
  { mapId: 'river-meadow', icon: '🐾', card: '찰박 발자국', kind: 'discovery', target: 'riverTracks',
    sceneCue: '젖은 발자국부터 찾아요',
    goal: '강가에서 발자국 찾기', lead: '밤새 비가 와서 숲길이 흐려졌어. 진흙에 남은 발자국부터 따라가 보자.',
    how: '미니맵의 금색 고리로 가서 발자국을 살펴봐요.', report: '발자국 끝에 천 조각이 걸려 있어. 캠프 텐트와 같은 색이야!' },
  { mapId: 'camp', icon: '⛺', card: '캠프의 첫 손님', kind: 'animal', target: 'bluebird',
    sceneCue: '캠프의 첫 손님을 찾아요',
    goal: '캠프에서 포켓몬 동료 만나기', lead: '발자국이 캠프까지 이어져. 텐트 곁의 포켓몬과 함께 다음 길을 찾아보자.',
    how: '금색 고리로 표시된 포켓몬에게 다가가 포획에 도전해요.', report: '동료의 발에 물방울이 반짝여. 폭포 쪽에서 막 온 모양이야.' },
  { mapId: 'waterfall', icon: '🪵', card: '폭포 다리 잇기', kind: 'discovery', target: 'steppingStones',
    sceneCue: '물안개 속 친구를 찾아요',
    goal: '판자를 골라 폭포 다리 고치기', lead: '동료가 지나온 길은 폭포로 이어져. 끊어진 다리 너머에서 초록빛이 보여.',
    how: '물가에서 판자 문제를 풀고 다리를 직접 건너요.', report: '다리 너머 초록빛이 동굴 입구까지 이어져요.' },
  { mapId: 'cave', icon: '✨', card: '초록 불빛', kind: 'discovery', target: 'glowTrail',
    sceneCue: '초록 불빛을 따라가요',
    goal: '반짝이는 반딧불 길 찾기', lead: '다리 너머에서 본 초록빛이 여기서도 반짝여요.',
    how: '미니맵의 금색 고리를 따라가서 반딧불을 살펴봐요.', report: '불빛의 주인공은 반딧불이야. 고목 뿌리 쪽으로 하나둘 날아가네.' },
  { mapId: 'giant-tree', icon: '🪵', card: '고목 길 표지판', kind: 'discovery', target: 'barkPattern',
    sceneCue: '고목 곁 손님을 찾아요',
    goal: '고목 표지판에서 능선 길 찾기', lead: '반딧불을 따라 고목에 왔어. 뿌리 옆 표지판이 능선 길을 알려 줘.',
    how: '미니맵의 금색 고리에서 표지판을 읽고 열린 길로 걸어가요.', report: '고목을 지나니 능선에서 딸랑 소리가 나!' },
  { mapId: 'sky-ridge', icon: '🔔', card: '능선의 끝인사', kind: 'discovery', target: 'windChime',
    sceneCue: '바람 종의 인사를 찾아요',
    goal: '하늘 능선에서 바람 종 울리기', lead: '능선에서 딸랑 소리가 나. 동료와 함께 바람 종까지 가 보자.',
    how: '하늘 능선의 바람 종 가까이에서 종을 살펴보고 기록해요.', report: '딸랑! 발자국을 찾던 강가부터 폭포와 고목까지 한눈에 보여. 동료와 하늘 능선에 도착했어!' },
];

export function deriveFieldStory(progression, collectedBirds, pokemonRoles = {}) {
  const cards = FIELD_STORY.map(stage => {
    const map = progression.maps.find(item => item.id === stage.mapId);
    let earned;
    switch (stage.kind) {
      case 'discovery': earned = map?.visitedIds?.includes(stage.target) ||
        (stage.mapId === 'waterfall' && progression.photoIds.includes('egret')) ||
        (stage.mapId === 'giant-tree' && (pokemonRoles[stage.mapId]?.includes('bird1') || collectedBirds.woodpecker?.observedCount > 0)); break;
      case 'animal': earned = map?.animalCaptured; break;
      case 'bird': earned = pokemonRoles[stage.mapId]?.includes('bird1') || collectedBirds[stage.target]?.observedCount > 0; break;
      case 'photo': earned = progression.photoIds.includes(stage.target); break;
    }
    return { ...stage, earned: Boolean(earned) };
  });
  return { cards, count: cards.filter(card => card.earned).length, next: cards.find(card => !card.earned) || null };
}
