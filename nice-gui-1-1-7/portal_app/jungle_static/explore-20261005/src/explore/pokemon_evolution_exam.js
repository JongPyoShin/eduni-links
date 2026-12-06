import { POKEMON_DEX_FAMILIES, pokemonDexEntry } from './pokemon_dex.js?v=dex-wooper-1';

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

const types = ['노말', '불꽃', '물', '전기', '풀', '얼음', '격투', '독', '땅', '비행', '에스퍼',
  '벌레', '바위', '고스트', '드래곤', '악', '강철', '페어리'];
function typeQuestion(entry, exclude) {
  const answer = entry.types[0];
  const index = types.indexOf(answer);
  const decoys = [...types.slice(index + 1), ...types.slice(0, index)]
    .filter(type => !entry.types.includes(type) && !exclude.includes(type)).slice(0, 3);
  return { prompt: entry.name + '의 타입에 해당하는 것은 무엇일까요?', choices: [answer, ...decoys],
    explanation: '도감에서 ' + entry.name + '의 타입을 보면 ' + entry.types.join(' · ') + '이라고 나와요.' };
}

function questionsFor(fromId, targetId, seed, retry = false) {
  const from = pokemonDexEntry(fromId), target = pokemonDexEntry(targetId);
  const family = new Set(from.evolutionIds);
  const decoys = ['1', '4', '7', '25', '133', '147'].filter(id => !family.has(id) && id !== fromId && id !== targetId)
    .slice(0, 3).map(id => pokemonDexEntry(id).name);
  const carried = (retry ? 5 : 2) + seed % 3;
  const used = retry ? 2 : 1;
  const remaining = carried - used;
  return [
    retry ? typeQuestion(target, from.types) : typeQuestion(from, target.types),
    { prompt: retry ? target.name + '의 진화 전 모습은 무엇일까요?' : from.name + '와 같은 진화 계열의 포켓몬은 누구일까요?',
      choices: [retry ? from.name : target.name, ...decoys],
      explanation: '도감의 진화 경로를 보면 ' + from.name + ' 다음에 ' + target.name + '이 나와요.' },
    { prompt: '진화의 돌이 ' + carried + '개 있어요. ' + used + '개를 쓰면 몇 개가 남을까요?',
      choices: [remaining, carried, carried + 1, remaining - 1].map(number => number + '개'),
      explanation: carried + '개에서 ' + used + '개를 빼면 ' + remaining + '개가 남아요.' },
  ].map(({ prompt, choices, explanation }, index) => {
    const offset = (seed + index) % choices.length;
    return { prompt, choices: [...choices.slice(offset), ...choices.slice(0, offset)], answer: choices[0], explanation };
  });
}

export function startEvolutionExam(save, targetId, now = Date.now()) {
  if (save.evolutionExam?.status === 'active' ||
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

  const used = useEvolutionItem(save, exam.fromId);
  if (!used.ok) return { ...save, evolutionExam: { ...next, status: 'missing-item' } };
  const caught = { ...save.caught,
    [exam.targetId]: { count: 0, ...save.caught[exam.targetId], evolvedAt: save.caught[exam.targetId]?.evolvedAt || now },
    [exam.fromId]: { ...save.caught[exam.fromId], trained: true } };
  const trainable = id => nextForms.has(id) && !caught[id].trained;
  const id = trainable(exam.targetId) ? exam.targetId : Object.keys(caught).find(trainable);
  const needed = id && POKEMON_DEX_FAMILIES.some(family => family.rootId === id) ? 3 : 5;
  return { ...used.save, caught, partner: id ? { id, points: 0, needed } : null,
    evolutionExam: { ...next, status: 'passed' } };
}

export function evolutionExamActions(save, fromId) {
  const exam = save.evolutionExam;
  if (exam?.status === 'active') {
    return !fromId || exam.fromId === fromId
      ? [{ label: '진화 시험 이어하기', primary: true, action: { type: 'EVOLUTION_OPEN' } }] : [];
  }
  if (fromId && save.partner?.id !== fromId) return [];
  return evolutionExamOptions(save).map(entry => ({ label: entry.name + ' 진화 시험',
    primary: true, action: { type: 'EVOLUTION_PREPARE', id: entry.id } }));
}

export function evolutionExamView(save, targetId) {
  const exit = { label: '도감으로', action: { type: 'EVOLUTION_BACK' } };
  if (targetId) {
    const entry = evolutionExamOptions(save).find(item => item.id === targetId);
    if (!entry) return { title: '진화 시험', body: '지금은 진화 시험을 시작할 수 없어요.', actions: [exit] };
    const stock = save.items?.evolutionStone || 0;
    return { title: entry.name + ' 진화 시험', icon: '✨', kicker: '정답 3개로 합격',
      body: stock ? '세 문제를 모두 맞히면 진화의 돌 1개를 사용해 진화해요. 도감에서 시험을 이어갈 수 있어요.'
        : '캠프 상점에서 진화의 돌을 준비해 주세요.',
      actions: [...(stock ? [{ label: '시험 시작', primary: true, action: { type: 'EVOLUTION_START', id: targetId } }] : []), exit] };
  }
  const exam = save.evolutionExam;
  if (exam?.status === 'active' && exam.retryStep === 'offered') return { title:'함께 생각해요',
    layout:'pokemon-question', body:exam.explanation,
    actions:[{label:'새 문제', primary:true, action:{type:'EVOLUTION_RETRY',examId:exam.id,index:exam.index}},exit] };
  const question = evolutionExamQuestion(exam);
  if (question) return { title: pokemonDexEntry(exam.targetId).name + ' 진화 시험',
    question: true, layout: 'pokemon-question', kicker: exam.retryStep === 'active' ? '새 문제 · 마지막 기회'
      : (exam.index + 1) + ' / 3 문제', body: question.prompt,
    actions: question.choices.map(choice => ({ label: choice, action: { type: 'EVOLUTION_ANSWER',
      examId: exam.id, index: exam.index, choice, retry:exam.retryStep === 'active' } })) };
  if (!exam || !pokemonDexEntry(exam.targetId)) return { title: '진화 시험', actions: [exit] };
  const passed = exam.status === 'passed';
  const entry = pokemonDexEntry(exam.targetId);
  return { title: passed ? entry.name + ' 진화 성공!' : '진화 시험 결과', image: entry.portrait,
    kicker: '정답 ' + exam.correct + ' / 3',
    body: passed ? '진화한 포켓몬을 도감에 기록했어요.' : exam.status === 'missing-item'
      ? '진화의 돌을 준비한 뒤 다시 시험을 봐 주세요.' : exam.explanation || '도감에서 타입과 진화 경로를 살펴보고 다시 도전해 보세요.',
    actions: [...(passed ? [{ label: entry.name + ' 도감 보기', primary: true,
      action: { type: 'EVOLUTION_DETAIL', id: entry.id } }] : evolutionExamActions(save)), exit] };
}
