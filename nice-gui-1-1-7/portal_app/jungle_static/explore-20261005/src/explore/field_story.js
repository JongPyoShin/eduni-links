// The broadcast is an album of existing field records, so earlier expeditions count too.
export const FIELD_STORY_TITLE = '숲의 아침 방송';
export const FIELD_STORY = [
  { mapId: 'river-meadow', icon: '🐾', card: '찰박 발자국', kind: 'discovery', target: 'riverTracks',
    sceneCue: '젖은 발자국부터 찾아요',
    goal: '강가 발자국을 기록해요', lead: '밤새 비가 와서 숲속 방송이 끊겼어. 진흙에 찍힌 발자국부터 따라가자.',
    how: '강가 발자국을 기록해요. 길에서 반짝이는 보물을 찾으면 캠프에서 쓸 볼과 포인트도 얻어요.', report: '발자국 끝에 천 조각이 걸려 있어. 캠프 텐트와 같은 색이야!' },
  { mapId: 'camp', icon: '⛺', card: '캠프의 첫 손님', kind: 'animal', target: 'bluebird',
    sceneCue: '캠프의 첫 손님을 찾아요',
    goal: '캠프의 첫 포켓몬을 잡아요', lead: '발자국이 캠프에서 끊겼어. 텐트 곁에 남은 포켓몬이 어디서 왔는지 알아볼까?',
    how: '캠프 손님 이름을 확인하고 맞는 볼을 골라요. 처음엔 문제로, 동료가 생기면 배틀로도 잡을 수 있어요.', report: '캠프 손님의 발에 물방울이 반짝여. 폭포 쪽에서 막 온 모양이야.' },
  { mapId: 'waterfall', icon: '📸', card: '물안개 속 한 컷', kind: 'photo', target: 'egret',
    sceneCue: '물안개 속 친구를 찾아요',
    goal: '폭포 물가의 포켓몬을 찍어요', lead: '캠프 손님이 온 길이 폭포로 이어져. 물안개 속 친구를 사진에 담아 다음 단서를 찾자.',
    how: '수첩이 가리키는 포켓몬 곁에서 게임 카메라를 열어요. 포획하기 전에 먼저 사진을 남겨요.', report: '찰칵! 물안개 뒤 동굴 입구에 작은 초록빛도 함께 찍혔어.' },
  { mapId: 'cave', icon: '✨', card: '초록 불빛', kind: 'discovery', target: 'glowTrail',
    sceneCue: '초록 불빛을 따라가요',
    goal: '반딧불 길을 기록해요', lead: '사진 한쪽에 초록빛이 찍혔어. 동굴 안에서도 같은 빛을 찾을 수 있을까?',
    how: '반딧불 길에서 빛을 살펴보고 발견을 기록해요.', report: '불빛의 주인공은 반딧불이야. 고목 뿌리 쪽으로 하나둘 날아가네.' },
  { mapId: 'giant-tree', icon: '🪵', card: '고목의 숨은 손님', kind: 'bird', target: 'woodpecker',
    sceneCue: '고목 곁 손님을 찾아요',
    goal: '고목 곁 포켓몬을 도감에 담아요', lead: '반딧불이 고목까지 길을 밝혀 줬어. 뿌리 사이에서 바스락! 방송을 기다리는 손님일까?',
    how: '고목에 숨은 친구에게 맞는 볼을 준비해요. 도감 속 동료와 팀을 이뤄 배틀에 도전해 봐요.', report: '고목 손님까지 도감에 담았어. 조용히 들어 봐. 능선에서 딸랑 소리가 나!' },
  { mapId: 'sky-ridge', icon: '🔔', card: '능선의 끝인사', kind: 'discovery', target: 'windChime',
    sceneCue: '바람 종의 인사를 찾아요',
    goal: '바람 종을 기록해요', lead: '이제 다섯 소식이 모였어. 능선에서 바람 종의 끝인사를 들으면 아침 방송을 마칠 수 있어.',
    how: '하늘 능선의 바람 종 가까이에서 종을 살펴보고 기록해요.', report: '딸랑! 발자국, 캠프 손님, 폭포 사진, 반딧불, 고목 손님과 바람 종까지. 여섯 소식을 담은 숲의 아침 방송이 다시 시작됐어.' },
];

export function deriveFieldStory(progression, collectedBirds, pokemonRoles = {}) {
  const cards = FIELD_STORY.map(stage => {
    const map = progression.maps.find(item => item.id === stage.mapId);
    let earned;
    switch (stage.kind) {
      case 'discovery': earned = map?.visitedIds?.includes(stage.target); break;
      case 'animal': earned = map?.animalCaptured; break;
      case 'bird': earned = pokemonRoles[stage.mapId]?.includes('bird1') || collectedBirds[stage.target]?.observedCount > 0; break;
      case 'photo': earned = progression.photoIds.includes(stage.target); break;
    }
    return { ...stage, earned: Boolean(earned) };
  });
  return { cards, count: cards.filter(card => card.earned).length, next: cards.find(card => !card.earned) || null };
}
