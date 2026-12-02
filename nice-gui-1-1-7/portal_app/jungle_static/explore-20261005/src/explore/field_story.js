// The broadcast is an album of existing field records, so earlier expeditions count too.
export const FIELD_STORY_TITLE = '숲의 아침 방송';
export const FIELD_STORY = [
  { mapId: 'river-meadow', icon: '🐾', card: '찰박 발자국', kind: 'discovery', target: 'riverTracks',
    goal: '강가 발자국을 기록해요', lead: '밤새 비가 내렸어. 강가에 누가 먼저 왔을까?',
    how: '강가 발자국 가까이에서 관찰하고 발견을 기록해요.', report: '찰박찰박! 젖은 흙 위에 물가로 이어지는 발자국이 남았어요.' },
  { mapId: 'camp', icon: '🪶', card: '캠프의 첫 손님', kind: 'animal', target: 'bluebird',
    goal: '파랑새를 관찰해요', lead: '캠프에서 첫 손님이 기다려. 방송에 소개해 줄래?',
    how: '파랑새 가까이에서 관찰을 누르고 문제를 풀어 도감에 남겨요.', report: '캠프에서 파랑새를 만났어요. 첫 손님의 소식을 전합니다!' },
  { mapId: 'waterfall', icon: '📸', card: '폭포의 흰 깃', kind: 'photo', target: 'egret',
    goal: '쇠백로를 사진에 담아요', lead: '폭포 옆에 하얀 깃이 보여. 방송에 실을 사진 한 장 부탁해!',
    how: '쇠백로 가까이에서 장비의 게임 카메라를 열어요. 새를 누르고 중앙에 맞으면 사진을 기록해요.', report: '찰칵! 폭포 물가의 쇠백로가 오늘의 사진 주인공이에요.' },
  { mapId: 'cave', icon: '✨', card: '초록 불빛', kind: 'discovery', target: 'glowTrail',
    goal: '반딧불 길을 기록해요', lead: '어두운 길에 작은 불이 켜졌대. 무슨 색인지 알아봐!',
    how: '반딧불 길에서 빛을 살펴보고 발견을 기록해요.', report: '반딧불 길에 초록빛이 반짝여요. 동굴에서 보내는 소식이에요.' },
  { mapId: 'giant-tree', icon: '🪵', card: '똑똑 숲의 박자', kind: 'bird', target: 'woodpecker',
    goal: '오색딱다구리를 도감에 담아요', lead: '똑똑똑! 고목에서 누가 박자를 맞추고 있을까?',
    how: '오색딱다구리 가까이에서 새 관찰을 누르고 문제를 끝까지 풀어요.', report: '똑똑! 오색딱다구리가 나무를 두드려 숲에 박자를 더해요.' },
  { mapId: 'sky-ridge', icon: '🔔', card: '능선의 끝인사', kind: 'discovery', target: 'windChime',
    goal: '바람 종을 기록해요', lead: '방송을 마칠 시간이야. 바람이 들려줄 끝인사를 찾아봐!',
    how: '하늘 능선의 바람 종 가까이에서 종을 살펴보고 기록해요.', report: '딸랑! 하늘 능선에서 바람 종이 마지막 인사를 보내요.' },
];

export function deriveFieldStory(progression, collectedBirds) {
  const cards = FIELD_STORY.map(stage => {
    const map = progression.maps.find(item => item.id === stage.mapId);
    let earned;
    switch (stage.kind) {
      case 'discovery': earned = map?.visitedIds?.includes(stage.target); break;
      case 'animal': earned = map?.animalCaptured; break;
      case 'bird': earned = collectedBirds[stage.target]?.observedCount > 0; break;
      case 'photo': earned = progression.photoIds.includes(stage.target); break;
    }
    return { ...stage, earned: Boolean(earned) };
  });
  return { cards, count: cards.filter(card => card.earned).length, next: cards.find(card => !card.earned) || null };
}
