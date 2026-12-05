import { buildMixedQuestionSet, getBirdQuestion } from './bird_learning.js?v=jungle-discovery-20261205';

export const MEAL_INTERVAL_MS = 6 * 60 * 60 * 1000;

export function ownsCarePet(save, id) {
  const caught = save.caught?.[id];
  return !!caught && (caught.count > 0 || Number.isFinite(caught.evolvedAt));
}

export function mealStatus(save, id, now = Date.now()) {
  const record = save.careBySpecies?.[id];
  const nextAt = Number.isFinite(record?.lastFedAt) ? record.lastFedAt + MEAL_INTERVAL_MS : 0;
  if (nextAt > now) return { phase: 'rest', label: '배불러요', nextAt };
  if (record?.quiz?.status === 'ready') return { phase: 'ready', label: '밥 줄 차례' };
  if (record?.quiz?.status === 'question' && getBirdQuestion(record.quiz.questionId))
    return { phase: 'question', label: '돌봄 시험 중' };
  return { phase: 'start', label: '돌봄 가능' };
}

export function updatePetCare(save, action, difficulty, now = Date.now(), random = Math.random) {
  const id = action.id;
  if (!ownsCarePet(save, id)) return null;
  const previous = save.careBySpecies?.[id] || { meals: 0 };
  const phase = mealStatus(save, id, now).phase;
  let record;
  if (action.type === 'CARE_START' && phase === 'start') {
    const set = buildMixedQuestionSet(difficulty, {random, previousIds:[previous.lastQuestionId]});
    if (!set) return null;
    const i = Math.floor(random() * set.questionIds.length);
    record = {...previous, quiz:{id:[id, now, previous.meals].join(':'), status:'question',
      questionId:set.questionIds[i], choices:set.choiceOrder[i], wrong:false}};
  } else if (phase === 'question' && action.type === 'CARE_ANSWER' && action.quizId === previous.quiz.id) {
    if (!previous.quiz.choices.includes(action.choice)) return null;
    const correct = getBirdQuestion(previous.quiz.questionId).answerId === action.choice;
    record = {...previous, quiz:{...previous.quiz, status:correct ? 'ready' : 'question', wrong:!correct}};
  } else if (phase === 'ready' && action.type === 'CARE_FEED' && action.quizId === previous.quiz.id) {
    record = {...previous, meals:previous.meals + 1, lastFedAt:now, lastQuestionId:previous.quiz.questionId, quiz:null};
  } else return null;
  return {...save, careBySpecies:{...save.careBySpecies, [id]:record}};
}

export function careView(save, entry, now = Date.now()) {
  const id = entry.id;
  const record = save.careBySpecies?.[id];
  const {phase, nextAt} = mealStatus(save, id, now);
  const quiz = record?.quiz;
  const back = {label:'도감으로', action:{type:'CARE_BACK'}};
  const base = {title:entry.name + ' 돌봄', layout:'pet-care', kicker:'함께 먹은 밥 ' + (record?.meals || 0) + '번'};
  if (!ownsCarePet(save,id)) return {...base, body:'함께 돌볼 포켓몬을 도감에서 골라요.', actions:[back]};
  if (phase === 'question') {
    const q = getBirdQuestion(quiz.questionId);
    return {...base, question:true, title:'돌봄 시험', kicker:quiz.wrong ? '힌트 · ' + q.hint : entry.name + '의 한 끼 · 한 문제',
      body:q.prompt, actions:quiz.choices.map(choice => ({label:q.choices.find(c=>c.id===choice).text,
        action:{type:'CARE_ANSWER',id,quizId:quiz.id,choice}}))};
  }
  if (phase === 'ready') return {...base, body:'잘했어! 먹이가 준비됐어. 이제 밥을 줘 봐.',
    actions:[{label:'밥 주기',primary:true,action:{type:'CARE_FEED',id,quizId:quiz.id}},back]};
  if (phase === 'rest') {
    const today = new Date(now).toDateString() === new Date(nextAt).toDateString();
    const time = new Date(nextAt).toLocaleTimeString('ko-KR',{hour:'numeric',minute:'2-digit'});
    return {...base, body:'냠냠! 배불러요. 다음 식사는 ' + (today ? '오늘 ' : '내일 ') + time + '부터예요.', actions:[back]};
  }
  return {...base, body:'돌봄 문제 한 개를 맞히면 밥을 줄 수 있어요. 밥을 먹고 6시간 뒤에 다시 만나요.',
    actions:[{label:'돌봄 시험 시작',primary:true,action:{type:'CARE_START',id}},back]};
}
