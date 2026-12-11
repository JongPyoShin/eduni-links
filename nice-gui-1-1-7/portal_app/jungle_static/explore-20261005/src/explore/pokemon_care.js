import { buildMixedQuestionSet, getBirdQuestion } from './bird_learning.js?v=first-expedition-2';
import { questionExplanation, questionHint, questionRetry, retryChoiceOrder } from './question_retry.js?v=first-expedition-2';

import { evolutionReadiness } from './pokemon_evolution_exam.js?v=evolution-stone-1';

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
  const question = getBirdQuestion(record?.quiz?.questionId);
  if (question) {
    if (record.quiz.status === 'failed') return { phase: 'failed', label: '다음에 다시 도전' };
    if (record.quiz.status === 'retry' || record.quiz.status === 'question' && record.quiz.wrong)
      return questionRetry(question) ? { phase: 'retry', label: '새 문제 준비' } : { phase: 'failed', label: '다음에 다시 도전' };
    if (record.quiz.status === 'question') return { phase: 'question', label: '돌봄 시험 중' };
  }
  return { phase: 'start', label: '돌봄 가능' };
}

export function updatePetCare(save, action, difficulty, now = Date.now(), random = Math.random) {
  const id = action.id;
  if (!ownsCarePet(save, id)) return null;
  const previous = save.careBySpecies?.[id] || { meals: 0 };
  const phase = mealStatus(save, id, now).phase;
  let record;
  if (action.type === 'CARE_START' && (phase === 'start' || phase === 'failed')) {
    const set = buildMixedQuestionSet(difficulty, {random,
      previousIds:[previous.lastQuestionId, previous.quiz?.questionId, previous.quiz?.originalQuestionId]});
    if (!set) return null;
    const i = Math.floor(random() * set.questionIds.length);
    record = {...previous, quiz:{id:[id, now, previous.meals].join(':'), status:'question',
      questionId:set.questionIds[i], choices:set.choiceOrder[i], wrong:false}};
  } else if (phase === 'question' && action.type === 'CARE_ANSWER' && action.quizId === previous.quiz.id) {
    if (!previous.quiz.choices.includes(action.choice)) return null;
    const question = getBirdQuestion(previous.quiz.questionId);
    const correct = question.answerId === action.choice;
    const status = correct ? 'ready' : questionRetry(question) ? 'retry' : 'failed';
    record = {...previous, quiz:{...previous.quiz, status, wrong:!correct}};
  } else if (phase === 'retry' && action.type === 'CARE_RETRY' && action.quizId === previous.quiz.id) {
    const alternate = questionRetry(getBirdQuestion(previous.quiz.questionId));
    record = {...previous, quiz:{...previous.quiz, status:'question', wrong:false,
      originalQuestionId:previous.quiz.questionId, questionId:alternate.id, choices:retryChoiceOrder(alternate, random)}};
  } else if (phase === 'ready' && action.type === 'CARE_FEED' && action.quizId === previous.quiz.id) {
    record = {...previous, meals:previous.meals + 1, lastFedAt:now,
      lastQuestionId:previous.quiz.originalQuestionId || previous.quiz.questionId, quiz:null};
  } else return null;
  let partner = save.partner;
  if (action.type === 'CARE_FEED' && !previous.meals && partner?.id === id &&
      !save.caught[id].trained && partner.points < partner.needed) {
    partner = {...partner, points:partner.points + 1};
  }
  return {...save, partner, careBySpecies:{...save.careBySpecies, [id]:record}};
}

export const petPlayControls = id => [
  {label:'공놀이',action:{type:'PET_BALL',id}},
  {label:'쓰다듬기',action:{type:'PET_PET',id}},
];

export function careView(save, entry, now = Date.now()) {
  const id = entry.id;
  const record = save.careBySpecies?.[id];
  const {phase, nextAt} = mealStatus(save, id, now);
  const quiz = record?.quiz;
  const back = {label:'동료 상세로', action:{type:'CARE_BACK'}};
  const base = {title:entry.name + ' 돌봄', layout:'pet-care', kicker:'성장일지 · 함께 먹은 밥 ' + (record?.meals || 0) + '번'};
  if (!ownsCarePet(save,id)) return {...base, body:'함께 돌볼 포켓몬을 도감에서 골라요.', actions:[back]};
  if (!['question','retry'].includes(phase)) {
    base.tabs = petPlayControls(id);
    base.growth = evolutionReadiness(save, id);
  }
  if (phase === 'question') {
    const q = getBirdQuestion(quiz.questionId);
    return {...base, question:true, title:'돌봄 시험', kicker:quiz.originalQuestionId ? '새 문제 · 마지막 기회' : entry.name + '의 한 끼 · 한 문제',
      questionId:q.id, body:q.prompt, actions:quiz.choices.map(choice => ({label:q.choices.find(c=>c.id===choice).text,
        action:{type:'CARE_ANSWER',id,quizId:quiz.id,choice}}))};
  }
  if (phase === 'retry') return {...base, question:true, quizFeedback:true, title:'함께 생각해요',
    questionId:quiz.questionId, body:questionHint(getBirdQuestion(quiz.questionId)),
    actions:[{label:'새 문제', primary:true, action:{type:'CARE_RETRY',id,quizId:quiz.id}},back]};
  if (phase === 'failed') return {...base, quizFeedback:true, title:'이번 돌봄 시험을 마쳤어요',
    body:questionExplanation(getBirdQuestion(quiz.questionId)),
    actions:[back, {label:'새 돌봄 시작', action:{type:'CARE_START',id}}]};
  if (phase === 'ready') return {...base, quizFeedback:true, body:questionExplanation(getBirdQuestion(quiz.questionId)) + '\n먹이가 준비됐어. 이제 밥을 줘 봐.' +
    (!record.meals && save.partner?.id === id && save.partner.points < save.partner.needed
      ? ' 첫 식사로 친밀도가 1 올라요.' : ''),
    actions:[{label:'밥 주기',primary:true,action:{type:'CARE_FEED',id,quizId:quiz.id}},back]};
  if (phase === 'rest') {
    const today = new Date(now).toDateString() === new Date(nextAt).toDateString();
    const time = new Date(nextAt).toLocaleTimeString('ko-KR',{hour:'numeric',minute:'2-digit'});
    return {...base, body:'냠냠! 배불러요. 다음 식사는 ' + (today ? '오늘 ' : '내일 ') + time + '부터예요.', actions:[back]};
  }
  return {...base, body:'돌봄 문제 한 개를 맞히면 밥을 줄 수 있어요. 공놀이와 쓰다듬기는 언제든 할 수 있어요.',
    actions:[{label:'돌봄 시험 시작',primary:true,action:{type:'CARE_START',id}},back]};
}
