import { CONNECTED_MAP_CONTENT } from './connected_map_content.js?v=field-observations-1';

export const MAP_IDS = Object.freeze(['river-meadow', 'camp', 'waterfall', 'cave', 'giant-tree', 'sky-ridge', ...Object.keys(CONNECTED_MAP_CONTENT)]);

let choiceSequence = 0;
const choices = (answer, right, wrong) => {
  const correct={id:answer,text:right}, incorrect={id:`not-${answer}`,text:wrong};
  const parity=choiceSequence++%2;
  return parity ? [incorrect,correct] : [correct,incorrect];
};
const labels = { hut:'학습 오두막', feather:'빛나는 깃털', firePit:'모닥불 관찰', steppingStones:'징검다리', echo:'폭포 물길', lookout:'폭포 전망대', glowTrail:'반딧불 길', echoCrystal:'수정 표면', crystalBridge:'수정 다리', barkPattern:'굵은 고목 줄기', seedTrail:'도토리 흔적', hollowEcho:'고목의 빈 구멍', windRibbon:'바람 리본', cloudShadow:'구름 그림자', windChime:'바람 종' };
const mission = (id, prompt, hint, explanation, choices) => ({
  id, title: labels[id] || id, prompt, answerId: 'solve', hint, explanation, choices,
});

export const MAP_CONTENT = Object.freeze({
  ...CONNECTED_MAP_CONTENT,
  'river-meadow': { id: 'river-meadow', title: '숲과 물가', objective: '물소리를 따라 숲을 걸어 보자', storyCue: '젖은 발자국부터 찾아요', animal: { id: 'riverBird', name: '물가새', icon: '🐦', description: '푸른 깃털과 뾰족한 부리로 얕은 물가의 먹이를 살펴봐요.', questions: [
    { id: 'river-beak', prompt: '물가새의 뾰족한 부리는 무엇을 할 때 도움이 될까요?', answerId: 'catch-small-fish', explanation: '뾰족한 부리로 물속의 작은 먹이를 잡아요.', choices: [{id:'catch-small-fish',text:'물속의 작은 먹이를 잡아요'},{id:'sing-louder',text:'더 큰 소리를 내요'},{id:'dig-rock',text:'바위를 파요'},{id:'store-water',text:'물을 저장해요'}] },
    { id: 'river-perch', prompt: '작은 물고기를 찾는 새가 물가 위 나뭇가지에 앉았어요. 먹이를 찾는 데 어떤 도움이 될까요?', answerId: 'spot-small-prey', explanation: '가지 위에서 물가를 살펴보면 물속의 작은 먹이를 발견할 수 있어요.', choices: [{id:'spot-small-prey',text:'물속의 작은 먹이를 발견할 수 있어요'},{id:'hide-from-rain',text:'나무 아래에서 비를 피할 수 있어요'},{id:'dig-tree',text:'나무줄기에 굴을 팔 수 있어요'},{id:'store-water',text:'물을 가지에 저장할 수 있어요'}] },
    { id: 'river-home', prompt: '물가새가 먹이를 찾으며 살기 좋은 곳은 어디일까요?', answerId: 'shallow-bank', explanation: '얕은 물가에는 작은 물고기와 곤충 같은 먹이가 있어요.', choices: [{id:'deep-cave',text:'어둡고 깊은 동굴'},{id:'dry-desert',text:'물이 없는 모래밭'},{id:'shallow-bank',text:'작은 먹이가 사는 얕은 물가'},{id:'busy-road',text:'차가 많이 다니는 곳'}] },
  ] } },
  camp: { id: 'camp', title: '숲속 탐험 캠프', objective: '학습 오두막을 찾아가 보자', storyCue: '캠프의 첫 손님을 찾아요', animal: { id: 'bluebird', name: '파랑새', icon: '🐦', description: '숲 가장자리 나뭇가지에서 주변을 살펴보는 작은 새예요.', questions: [
    {id:'camp-beak',prompt:'파랑새의 부리로 무엇을 할 수 있을까요?',answerId:'pick-seeds',explanation:'작은 부리로 씨앗과 곤충을 집어요.',choices:choices('pick-seeds','씨앗과 곤충을 집어요','큰 바위를 옮겨요')},
    {id:'camp-nest',prompt:'새가 나뭇가지에 둥지를 만드는 까닭은 무엇일까요?',answerId:'safe-nest',explanation:'나뭇가지 사이 둥지는 알과 새끼를 안전하게 지켜줘요.',choices:choices('safe-nest','알과 새끼를 지켜줘요','물속에서 숨 쉬어요')},
    {id:'camp-food',prompt:'숲의 새가 먹이를 찾기 좋은 곳은 어디일까요?',answerId:'leafy-branches',explanation:'잎과 가지 주변에는 작은 곤충과 씨앗이 있어요.',choices:choices('leafy-branches','잎과 가지가 많은 곳','깊은 물속')},
  ] }, discoveries:[
    mission('hut', '비가 와. 한 오두막은 지붕에 틈이 있어서 바닥이 젖었어. 다른 오두막은 지붕이 멀쩡해. 수첩을 어디에 두면 젖지 않을까?', '빗방울이 들어온 자국을 찾아봐.', '틈 아래 바닥이 젖었다면 그곳은 피하고 온전한 지붕 밑에 둬.', [{"id":"solve","text":"틈 없는 지붕 아래"},{"id":"other","text":"틈 바로 아래"},{"id":"another","text":"처마 밖"}]),
    mission('feather', '바람에 날린 깃털이 세 번 모두 오른쪽 풀밭에 떨어졌어. 같은 바람에 깃털을 하나 더 놓으면 어디에 떨어질 것 같아?', '앞에서 여러 번 일어난 일을 떠올려.', '같은 바람이 계속되면 앞의 깃털처럼 오른쪽으로 밀릴 가능성이 커.', [{"id":"other","text":"왼쪽 풀밭"},{"id":"another","text":"놓은 손 바로 아래"},{"id":"solve","text":"오른쪽 풀밭"}]),
    mission('firePit', '돌을 놓을 자리가 8개야. 5자리에 돌을 하나씩 놓았어. 빈자리까지 채우려면 돌이 몇 개 더 필요할까?', '여덟 자리에서 채워진 자리를 빼 봐.', '8에서 이미 채운 5를 빼면 3칸이 남아.', [{"id":"another","text":"돌 4개"},{"id":"solve","text":"돌 3개"},{"id":"other","text":"돌 5개"}]),
  ], animalAt:{x:22,z:13}, waterEdge:-15, hills:[{x:18,z:12,height:1.5}], props:'camp' },
  waterfall: { id:'waterfall', title:'안개 폭포 탐험', objective:'물소리를 따라 계곡으로 가 보자', storyCue:'물안개 속 친구를 찾아요', animal:{id:'kingfisher',name:'물총새',icon:'🐦',description:'물가 나뭇가지에서 작은 물고기를 살펴봐요.',questions:[
    {id:'fall-beak',prompt:'물총새의 긴 부리는 무엇에 알맞을까요?',answerId:'catch-fish',explanation:'긴 부리로 물속의 작은 물고기를 재빨리 잡아요.',choices:choices('catch-fish','물고기를 잡아요','나무를 갉아요')},
    {id:'fall-feather',prompt:'물총새가 물에 뛰어들기 전에 하는 행동은 무엇일까요?',answerId:'watch-water',explanation:'물 위를 살피며 먹이가 있는 곳을 찾아요.',choices:choices('watch-water','물 위를 살펴봐요','모래 속에 씨앗을 묻어요')},
    {id:'fall-home',prompt:'물총새가 먹이를 찾기 좋은 곳은 어디일까요?',answerId:'clear-stream',explanation:'작은 물고기를 볼 수 있는 맑은 물가예요.',choices:choices('clear-stream','맑은 개울가','마른 바위 언덕')},
  ]}, discoveries:[
    { ...mission('steppingStones', '다리의 빈 10칸을 딱 채울 판자를 골라요. 어떤 조합이 10칸일까요?', '세 판자의 길이를 모두 더해 봐요.', '4 + 3 + 3 = 10. 빈칸을 딱 채울 수 있어요!', [
      {id:'other',text:'4칸 + 4칸 + 3칸'},{id:'solve',text:'4칸 + 3칸 + 3칸'},{id:'another',text:'3칸 + 3칸 + 2칸'}]),
      title:'폭포 다리', retry: { prompt:'작은 다리에는 빈 8칸이 있어요. 어떤 판자 조합이 8칸일까요?',
        hint:'세 판자의 길이를 모두 더해 봐요.', explanation:'3 + 3 + 2 = 8. 빈칸을 딱 채울 수 있어요!', answerId:'solve',
        choices:[{id:'solve',text:'3칸 + 3칸 + 2칸'},{id:'other',text:'4칸 + 3칸 + 2칸'},{id:'another',text:'2칸 + 2칸 + 3칸'}] } },
    mission('echo', '폭포 옆 바위에서 “야!” 하자 잠시 뒤 같은 소리가 한 번 더 들려. 무엇을 해 보면 메아리인지 알기 쉬울까?', '내가 바꾼 소리도 따라오는지 들어봐.', '새 박자가 잠시 뒤 그대로 돌아오면 소리가 바위에 부딪혀 되돌아온 단서야.', [{"id":"other","text":"계속 같은 소리로 외치기"},{"id":"another","text":"가만히 물소리만 듣기"},{"id":"solve","text":"다른 박자로 손뼉 치기"}]),
    mission('lookout', '지도에는 왼쪽에 개울, 오른쪽에 오솔길이 그려져 있어. 비가 와서 오솔길이 물에 잠겼어. 지도의 어느 쪽에 새 표시를 할까?', '달라진 길이 원래 어디였는지 봐.', '물에 잠긴 오솔길이 지도의 오른쪽에 있어.', [{"id":"another","text":"두 길 모두"},{"id":"solve","text":"오른쪽"},{"id":"other","text":"왼쪽"}]),
  ], animalAt:{x:22,z:13}, waterEdge:-9, hills:[{x:14,z:2,height:1.7},{x:21,z:12,height:1.3}], props:'waterfall' },
  cave: { id:'cave', title:'반딧불 동굴 탐험', objective:'반딧불 길을 따라 동굴 안으로 가 보자', storyCue:'초록 불빛을 따라가요', animal:{id:'littleBat',name:'작은 박쥐',icon:'🦇',description:'작은 박쥐는 어두운 동굴에서 날개를 펴고 작은 곤충을 찾아요.',questions:[
    {id:'cave-ear',prompt:'박쥐의 날개에서 잘 보이는 부분은 무엇일까요?',answerId:'wing-membrane',explanation:'박쥐의 날개는 길게 뻗은 손가락 사이의 얇은 막으로 이루어져 있어요.',choices:choices('wing-membrane','손가락 사이의 얇은 막','깃털로 덮인 판')},
    {id:'cave-wings',prompt:'박쥐가 날개를 활짝 펴고 날기 좋은 곳은 어디일까요?',answerId:'open-cave',explanation:'날개를 펼칠 수 있는 동굴 공간을 날아다녀요.',choices:choices('open-cave','넓은 동굴 안','나무껍질 속')},
    {id:'cave-rest',prompt:'박쥐가 쉬는 곳은 어디일까요?',answerId:'cave-ceiling',explanation:'박쥐는 동굴 천장에 매달려 쉬어요.',choices:choices('cave-ceiling','동굴 천장','강바닥')},
  ]}, discoveries:[
    { ...mission('glowTrail', '반딧불이 같은 순서로 또 빛나요. 물음표 자리는 짧은 빛일까요, 긴 빛일까요?',
      '위 줄과 아래 줄의 같은 자리를 비교해 봐요.', '짧게, 길게, 길게! 세 번째는 긴 빛이에요.',
      [{id:'solve',text:'긴 빛'},{id:'other',text:'짧은 빛'}]),
      pattern: ['짧게','길게','길게'],
      retry: { prompt:'이번에는 빛의 순서가 바뀌었어요. 물음표 자리는 짧은 빛일까요, 긴 빛일까요?',
        pattern:['길게','짧게','짧게'], hint:'위 줄의 세 번째 빛을 다시 살펴봐요.',
        explanation:'길게, 짧게, 짧게! 세 번째는 짧은 빛이에요.', answerId:'solve',
        choices:[{id:'solve',text:'짧은 빛'},{id:'other',text:'긴 빛'}] } },
    { ...mission('echoCrystal','협곡에서 본 빛은 파랑, 노랑, 파랑 순서였어요. 동굴 벽에서 같은 빛을 골라요.',
      '맨 왼쪽부터 색을 하나씩 비교해요.','가운데가 노란색이고, 양옆이 파란색인 빛이에요.',
      [{id:'other',text:'노랑 · 파랑 · 파랑'},{id:'solve',text:'파랑 · 노랑 · 파랑'},{id:'another',text:'파랑 · 파랑 · 노랑'}]),
      retry:{prompt:'이번 빛은 노랑, 파랑, 노랑으로 바뀌었어요. 같은 순서를 골라요.',hint:'먼저 왼쪽과 오른쪽 색을 봐요.',
        explanation:'양옆은 노랑, 가운데는 파랑이에요.',answerId:'solve',
        choices:[{id:'solve',text:'노랑 · 파랑 · 노랑'},{id:'other',text:'파랑 · 노랑 · 노랑'},{id:'another',text:'노랑 · 노랑 · 파랑'}]} },
    mission('crystalBridge', '돌다리는 3칸이야. 한 칸에 발자국을 2개씩 그리려고 해. 벌써 4개를 그렸어. 몇 개를 더 그려야 할까?', '모두 몇 개 필요한지 먼저 세어 봐.', '3칸에 두 개씩이면 6개야. 4개를 새겼으니 2개가 더 필요해.', [{"id":"another","text":"4개"},{"id":"solve","text":"2개"},{"id":"other","text":"3개"}]),
  ], animalAt:{x:22,z:13}, waterEdge:null, hills:[{x:-3,z:0,height:.4}], props:'cave' },
  'giant-tree': { id:'giant-tree', title:'거대한 고목 탐험', objective:'커다란 뿌리 사이 입구를 찾아보자', storyCue:'고목 곁 손님을 찾아요', animal:{id:'squirrel',name:'다람쥐',icon:'🐿️',description:'다람쥐는 나무껍질 사이와 가지 위를 오가며 도토리를 찾아요.',questions:[
    {id:'tree-tail',prompt:'다람쥐의 꼬리는 어떻게 도움이 될까요?',answerId:'balance-branch',explanation:'풍성한 꼬리가 가지를 오를 때 균형을 잡아줘요.',choices:choices('balance-branch','가지에서 균형을 잡아요','물속에서 헤엄쳐요')},
    {id:'tree-food',prompt:'다람쥐가 나무 아래에서 찾는 먹이는 무엇일까요?',answerId:'acorn',explanation:'도토리와 씨앗을 모아 먹거나 숨겨요.',choices:choices('acorn','도토리와 씨앗','작은 물고기')},
    {id:'tree-home',prompt:'다람쥐가 안전하게 쉬기 좋은 곳은 어디일까요?',answerId:'tree-hollow',explanation:'나무 구멍은 비와 포식자를 피하기 좋아요.',choices:choices('tree-hollow','나무의 빈 구멍','개울 한가운데')},
  ]}, discoveries:[
    { ...mission('barkPattern','고목 표지판에 “물가를 피하고, 바람 리본이 있는 길로 가요”라고 적혀 있어요. 어느 길이 능선으로 갈까요?',
      '물가인지, 리본이 있는지 하나씩 확인해요.','마른 길이고 리본도 있어요. 두 단서가 모두 맞아요.',
      [{id:'other',text:'리본이 있는 물가 길'},{id:'solve',text:'리본이 있는 마른 길'},{id:'another',text:'리본이 없는 마른 길'}]),
      title:'고목 길 표지판', retry:{ prompt:'이번 표지판에는 “나무 그늘을 지나고, 새 발자국이 있는 길로 가요”라고 적혀 있어요. 어느 길일까요?',
        hint:'그늘과 발자국이 둘 다 있는 길을 찾아요.', explanation:'그늘도 있고 새 발자국도 있는 길이에요.', answerId:'solve',
        choices:[{id:'solve',text:'새 발자국이 있는 그늘 길'},{id:'other',text:'새 발자국이 있는 햇볕 길'},{id:'another',text:'새 발자국이 없는 그늘 길'}] } },
    mission('seedTrail', '접시 세 개에 도토리가 왼쪽부터 3개, 2개, 1개 있어. 어느 접시에서 어디로 1개를 옮기면 모두 같아질까?', '가장 많은 곳과 적은 곳을 찾아봐.', '3에서 하나를 덜어 1에 더하면 모두 2개야.', [{"id":"other","text":"오른쪽에서 왼쪽으로"},{"id":"another","text":"가운데에서 오른쪽으로"},{"id":"solve","text":"왼쪽에서 오른쪽으로"}]),
    mission('hollowEcho', '나무 구멍에 떨어진 깃털을 꺼내려고 해. 입구는 좁고 깃털은 깊이 있어. 어떤 집게가 맞을까?', '입구를 통과하고 깃털에도 닿아야 해.', '가늘어야 들어가고 길어야 닿아.', [{"id":"another","text":"가늘지만 짧은 집게"},{"id":"solve","text":"길고 가는 집게"},{"id":"other","text":"길고 굵어 안 들어가는 집게"}]),
  ], animalAt:{x:22,z:13}, waterEdge:null, hills:[{x:0,z:0,height:1.0}], props:'giant-tree' },
  'sky-ridge': { id:'sky-ridge', title:'하늘 능선 탐험', objective:'구름 가까운 능선 입구를 찾아보자', storyCue:'바람 종의 인사를 찾아요', animal:{id:'hawk',name:'하늘매',icon:'🦅',description:'하늘매는 넓은 날개를 펴고 산등성이 위를 날아요.',questions:[
    {id:'sky-wing',prompt:'하늘매가 높은 곳에서 잘 날 수 있는 까닭은 무엇일까요?',answerId:'wide-wings',explanation:'넓은 날개로 바람을 타고 오래 날아요.',choices:choices('wide-wings','넓은 날개로 바람을 타요','작은 지느러미가 있어요')},
    {id:'sky-view',prompt:'하늘매가 높은 바위에서 살피는 것은 무엇일까요?',answerId:'ground-prey',explanation:'높은 곳에서 땅과 주변의 먹이를 살펴봐요.',choices:choices('ground-prey','아래쪽 주변과 먹이','동굴 속 수정')},
    {id:'sky-wind',prompt:'능선에서 바람이 강할 때 매는 무엇을 할까요?',answerId:'glide',explanation:'날개를 펴고 바람을 이용해 미끄러지듯 날아요.',choices:choices('glide','날개를 펴고 활공해요','땅속으로 숨어요')},
  ]}, discoveries:[
    mission('windRibbon', '능선에서 리본 끝이 동쪽으로 펄럭여. 비눗방울을 놓으면 바람 따라 처음 어느 쪽으로 갈까?', '리본 끝이 밀리는 쪽을 봐.', '같은 바람에 밀리는 비눗방울도 처음에는 리본 끝 쪽으로 움직여.', [{"id":"solve","text":"동쪽"},{"id":"other","text":"서쪽"},{"id":"another","text":"항상 북쪽"}]),
    mission('cloudShadow', '구름이 해를 가려서 풀밭에 그늘이 생겼어. 구름이 지나가 햇빛이 다시 비치면 풀밭은 어떻게 될까?', '해와 바닥 사이를 무엇이 막았지?', '구름이 지나가면 햇빛이 다시 그 자리에 닿아.', [{"id":"other","text":"계속 같은 그늘이야"},{"id":"another","text":"더 어두워져"},{"id":"solve","text":"다시 밝아져"}]),
    mission('windChime', '종 두 개 중 하나에만 리본이 묶여 있어. 리본을 당길 때마다 A는 조용하고 B만 울려. 어느 종에 리본이 묶여 있을까?', '리본이 움직일 때 함께 움직인 종을 봐.', '리본과 함께 B가 울렸으니 B의 끈이 연결됐다는 단서야.', [{"id":"another","text":"두 종 모두"},{"id":"solve","text":"B 종"},{"id":"other","text":"A 종"}]),
  ], animalAt:{x:22,z:13}, waterEdge:null, hills:[{x:2,z:2,height:1.5},{x:20,z:10,height:1.8}], props:'sky-ridge' },
});
