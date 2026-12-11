import { POKEMON_DEX_FAMILIES, pokemonDexEntry } from './pokemon_dex.js?v=dex-wooper-1';
import { SHOP_PRICES } from './pokemon_economy.js?v=mega-evolution-1';

const nextForms = new Map();
for (const family of POKEMON_DEX_FAMILIES) {
  for (const path of family.paths) {
    path.slice(0, -1).forEach((id, index) => {
      if (!nextForms.has(id)) nextForms.set(id, new Set());
      nextForms.get(id).add(path[index + 1]);
    });
  }
}

export function evolutionExamOptions(save) {
  const partner = save.partner;
  if (!partner || !save.caught[partner.id] || save.caught[partner.id].trained ||
      !(partner.points >= partner.needed)) return [];
  return [...(nextForms.get(partner.id) || [])].map(pokemonDexEntry);
}

export function evolutionReadiness(save, id) {
  const partner = save.partner;
  if (!nextForms.has(id) || partner?.id !== id || !save.caught?.[id] || save.caught[id].trained) return '';
  const remaining = Math.max(0, partner.needed - partner.points);
  const progress = '친밀도 ' + Math.min(partner.points, partner.needed) + ' / ' + partner.needed + ' · ';
  if (remaining) return progress + '진화까지 ' + remaining + ' 더 필요해요. ' +
    (save.careBySpecies?.[id]?.meals ? '포획에 성공하면 친밀도가 올라요.' : '첫 식사나 포획으로 친밀도를 올려요.');
  return progress + (save.items?.evolutionStone > 0 ? '진화 시험을 볼 수 있어요.' : '상점에서 진화의 돌 1개를 준비해요.');
}

function questionsFor(fromId, targetId, seed, retry = false) {
  const baskets = retry ? 7 : 5;
  const used = retry ? 3 : 2;
  const remaining = baskets - used;
  return [
    { prompt: retry ? '물이 얕고 밟을 돌이 네 개 있는 길을 골라요. 어느 길일까요?'
      : '물이 깊은 곳은 피하고, 밟을 돌이 세 개 있는 길을 골라요. 어느 길일까요?',
      choices: retry ? ['얕은 길 · 돌 4개', '깊은 길 · 돌 4개', '얕은 길 · 돌 3개', '깊은 길 · 돌 2개']
        : ['얕은 길 · 돌 3개', '깊은 길 · 돌 3개', '얕은 길 · 돌 2개', '깊은 길 · 돌 4개'],
      explanation: retry ? '얕은 길인지 확인하고, 돌이 네 개인 길을 골라요.'
        : '조건 두 가지를 함께 봐요. 물이 얕고 밟을 돌이 세 개인 길이에요.' },
    { prompt: retry ? '열매 일곱 개 중 세 개를 동료와 나눴어요. 몇 개가 남았을까요?'
      : '열매 다섯 개 중 두 개를 동료와 나눴어요. 몇 개가 남았을까요?',
      choices: [remaining + '개', baskets + '개', (remaining + 1) + '개', (used - 1) + '개'],
      explanation: baskets + '개에서 ' + used + '개를 덜어 내면 ' + remaining + '개가 남아요.' },
    { prompt: retry ? '관찰 기록: 물갈퀴가 있고 물속에서 빠르게 움직였어요. 알맞은 기록은 무엇일까요?'
      : '관찰 기록: 물가에 살고 발가락 사이에 막이 있어요. 알맞은 기록은 무엇일까요?',
      choices: retry ? ['물속 이동에 알맞은 특징을 관찰했어요', '날개로 날 수 있다는 증거예요', '땅속에서 산다는 증거예요', '관찰만으로는 색을 알 수 있어요']
        : ['물속 이동에 알맞은 특징을 관찰했어요', '하늘을 나는 특징을 관찰했어요', '땅속에 사는 특징을 관찰했어요', '관찰만으로 몸 색을 알 수 있어요'],
      explanation: '관찰한 사실에서 알 수 있는 점만 골라요. 물갈퀴와 물속 움직임은 헤엄에 알맞은 특징이에요.' },
  ].map(({ prompt, choices, explanation }, index) => {
    const offset = (seed + index) % choices.length;
    return { prompt, choices: [...choices.slice(offset), ...choices.slice(0, offset)], answer: choices[0], explanation };
  });
}

export function canResumeEvolutionExam(exam) {
  return exam?.status === 'active' || (exam?.status === 'passed' && exam.claimReady === true);
}

export function startEvolutionExam(save, targetId, now = Date.now()) {
  if (canResumeEvolutionExam(save.evolutionExam) ||
      !evolutionExamOptions(save).some(entry => entry.id === targetId) ||
      !(save.items?.evolutionStone > 0)) return null;
  const fromId = save.partner.id;
  return { ...save, evolutionExam: { id: [fromId, targetId, now].join(':'), fromId, targetId, startedAt: now,
    status: 'active', index: 0, correct: 0 } };
}

export function evolutionExamQuestion(exam) {
  if (exam?.status !== 'active' || exam.retryStep === 'offered' || !nextForms.get(exam.fromId)?.has(exam.targetId) ||
      !Number.isSafeInteger(exam.startedAt) || exam.startedAt < 0) return null;
  return questionsFor(exam.fromId, exam.targetId, exam.startedAt, exam.retryStep === 'active')[exam.index] || null;
}

export function retryEvolutionQuestion(save, { examId, index }) {
  const exam = save.evolutionExam;
  if (exam?.status !== 'active' || exam.retryStep !== 'offered' || exam.id !== examId || exam.index !== index) return null;
  return { ...save, evolutionExam: { ...exam, retryStep:'active' } };
}

export function answerEvolutionExam(save, { examId, index, choice, retry = false }, useEvolutionItem, now = Date.now()) {
  const exam = save.evolutionExam;
  const question = evolutionExamQuestion(exam);
  if (!question || exam.id !== examId || exam.index !== index || retry !== (exam.retryStep === 'active') || !question.choices.includes(choice) ||
      save.partner?.id !== exam.fromId || !evolutionExamOptions(save).some(entry => entry.id === exam.targetId)) return null;
  if (choice !== question.answer) {
    return { ...save, evolutionExam: { ...exam, explanation:question.explanation,
      ...(retry ? {status:'failed'} : {retryStep:'offered'}) } };
  }
  const next = { ...exam, index: index + 1, correct: exam.correct + 1, retryStep:null, explanation:null };
  if (next.index < 3) return { ...save, evolutionExam: next };
  if (next.correct < 3) return { ...save, evolutionExam: { ...next, status: 'failed' } };

  return { ...save, evolutionExam: { ...next, status: 'passed', claimReady: true } };
}

export function claimEvolutionExam(save, { examId }, useEvolutionItem, now = Date.now()) {
  const exam = save.evolutionExam;
  if (exam?.status !== 'passed' || exam.claimReady !== true || exam.id !== examId || exam.correct !== 3 ||
      save.partner?.id !== exam.fromId || !save.caught?.[exam.fromId] || save.caught[exam.fromId].trained ||
      !nextForms.get(exam.fromId)?.has(exam.targetId)) return null;
  const used = useEvolutionItem(save, exam.fromId);
  if (!used.ok) return null;
  const caught = { ...save.caught,
    [exam.targetId]: { count: 0, ...save.caught[exam.targetId], evolvedAt: save.caught[exam.targetId]?.evolvedAt || now },
    [exam.fromId]: { ...save.caught[exam.fromId], trained: true } };
  const careBySpecies = { ...used.save.careBySpecies };
  if (careBySpecies[exam.fromId] && !careBySpecies[exam.targetId]) {
    const sourceCare = careBySpecies[exam.fromId];
    careBySpecies[exam.targetId] = { ...sourceCare, quiz: null };
  }
  const trainable = id => nextForms.has(id) && !caught[id].trained;
  const id = trainable(exam.targetId) ? exam.targetId : Object.keys(caught).find(trainable);
  const needed = id && POKEMON_DEX_FAMILIES.some(family => family.rootId === id) ? 3 : 5;
  return { ...used.save, caught, careBySpecies, partner: id ? { id, points: 0, needed } : null,
    evolutionExam: { ...exam, status: 'claimed', claimReady: false } };
}

export function evolutionExamActions(save, fromId) {
  const exam = save.evolutionExam;
  if (canResumeEvolutionExam(exam)) {
    return !fromId || exam.fromId === fromId
      ? [{ label: exam.claimReady ? '진화 결과 이어보기' : '진화 시험 이어하기',
        primary: true, action: { type: 'EVOLUTION_OPEN' } }] : [];
  }
  if (fromId && save.partner?.id !== fromId) return [];
  return evolutionExamOptions(save).map(entry => ({ label: entry.name + ' 진화 시험',
    primary: true, action: { type: 'EVOLUTION_PREPARE', id: entry.id } }));
}

export function evolutionExamView(save, targetId) {
  const exit = { label: '도감으로', action: { type: 'EVOLUTION_BACK' } };
  const price = SHOP_PRICES.evolutionStone;
  const buyStone = { label: `진화의 돌 사기 · ${price}점`, primary: true, disabled: !(save.points >= price),
    action: { type: 'BUY_ITEM', itemId: 'evolutionStone' } };
  const stoneHelp = save.points >= price ? '진화의 돌 1개를 준비해요.'
    : `진화의 돌은 ${price}점이에요. 탐험이나 상점 문제로 포인트를 모아 봐요.`;
  if (targetId) {
    const entry = evolutionExamOptions(save).find(item => item.id === targetId);
    if (!entry) return { title: '진화 시험', body: '지금은 진화 시험을 시작할 수 없어요.', actions: [exit] };
    const stock = save.items?.evolutionStone || 0;
    return { title: entry.name + ' 진화 시험', icon: '✨', kicker: '정답 3개로 합격',
      body: stock ? '정답 세 개를 모아요. 틀리면 힌트를 보고 새 문제에 한 번 더 도전할 수 있어요. 합격한 뒤 진화의 돌을 사용해요.'
        : stoneHelp,
      actions: [stock ? { label: '시험 시작', primary: true, action: { type: 'EVOLUTION_START', id: targetId } } : buyStone, exit] };
  }
  const exam = save.evolutionExam;
  if (exam?.status === 'active' && exam.retryStep === 'offered') return { title:'함께 생각해요', quizFeedback:true,
    layout:'pokemon-question', body:[
      '깊이와 돌의 수를 각각 확인해요.',
      '열매 전체에서 나눠 준 개수를 빼요.',
      '본 사실로 알 수 있는 특징을 골라요.',
    ][exam.index],
    actions:[{label:'새 문제', primary:true, action:{type:'EVOLUTION_RETRY',examId:exam.id,index:exam.index}},exit] };
  const question = evolutionExamQuestion(exam);
  if (question) return { title: pokemonDexEntry(exam.targetId).name + ' 진화 시험',
    question: true, layout: 'pokemon-question', kicker: exam.retryStep === 'active' ? '새 문제 · 마지막 기회'
      : (exam.index + 1) + ' / 3 문제', body: question.prompt,
    actions: question.choices.map(choice => ({ label: choice, action: { type: 'EVOLUTION_ANSWER',
      examId: exam.id, index: exam.index, choice, retry:exam.retryStep === 'active' } })) };
  if (!exam || !pokemonDexEntry(exam.targetId)) return { title: '진화 시험', actions: [exit] };
  const passed = exam.status === 'passed' || exam.status === 'claimed';
  const entry = pokemonDexEntry(exam.targetId);
  return { title: exam.claimReady ? '진화 시험 합격!' : passed ? entry.name + ' 진화 성공!' : '진화 시험 결과',
    layout: 'pokemon-question', quizFeedback: exam.status === 'failed', image: exam.status === 'claimed' ? null : entry.portrait,
    evolutionReveal: exam.status === 'claimed' ? [pokemonDexEntry(exam.fromId), entry] : null,
    kicker: '정답 ' + exam.correct + ' / 3',
    body: exam.claimReady ? (save.items?.evolutionStone > 0 ? '세 문제를 모두 맞혔어요. 진화의 돌 한 개를 사용해 진화할 수 있어요.'
      : stoneHelp)
      : passed ? '진화한 포켓몬을 도감에 기록했어요.' : exam.explanation || '다시 살펴보고 도전해 보세요.',
    actions: [...(exam.claimReady ? [save.items?.evolutionStone > 0 ? { label: '합격 · 진화하기', primary: true,
      action: { type: 'EVOLUTION_CLAIM', examId: exam.id } } : buyStone] : passed ? [{ label: entry.name + ' 도감 보기', primary: true,
      action: { type: 'EVOLUTION_DETAIL', id: entry.id } }] : evolutionExamActions(save)), exit] };
}
