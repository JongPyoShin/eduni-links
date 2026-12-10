import test from 'node:test';
import assert from 'node:assert/strict';
import { careView, mealStatus, ownsCarePet, updatePetCare, MEAL_INTERVAL_MS } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_care.js';
import { getBirdQuestion } from '../portal_app/jungle_static/explore-20261005/src/explore/bird_learning.js';
import { loadPokemonEncounters, savePokemonEncounters, resetPokemonDex } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_encounters.js';

const id = '25';
const begin = { type: 'CARE_START', id };
const now = Date.UTC(2026, 11, 5, 3);
const rng = () => .33;
const original = () => ({...loadPokemonEncounters(null), caught: {25:{count:1}, 8:{count:0,evolvedAt:100}}});

test('one care quiz unlocks one explicit meal; wrong answers and reload preserve the quiz', () => {
  const storage = new Map();
  const store = {getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)};
  let save = {...original(), partner:{id,points:1,needed:3}};
  const entry = {id,name:'피카츄',portrait:'25.webp'};
  assert.equal(mealStatus(save,id,now).phase,'start');
  assert.equal(updatePetCare(save,{type:'CARE_FEED',id},'easy',now),null);
  save = updatePetCare(save,begin,'easy',now,rng);
  const {quiz} = save.careBySpecies[id];
  const q = getBirdQuestion(quiz.questionId);
  assert.equal(updatePetCare(save,begin,'easy',now,rng),null);
  const answer = {type:'CARE_ANSWER',id,quizId:quiz.id};
  save = updatePetCare(save,{...answer,choice:quiz.choices.find(c=>c!==q.answerId)},'easy',now);
  assert.equal(careView(save,entry,now).body,q.hint);
  assert.notEqual(careView(save,entry,now).body,q.explanation);
  assert.equal(careView(save,entry,now).actions[0].label,'새 문제');
  assert.ok(savePokemonEncounters(store,save));
  save = loadPokemonEncounters(store);
  assert.deepEqual(save.careBySpecies[id].quiz.choices,quiz.choices);
  assert.equal(updatePetCare(save,{...answer,choice:q.answerId},'easy',now),null);
  const retryAction = {type:'CARE_RETRY',id,quizId:quiz.id};
  save = updatePetCare(save,retryAction,'easy',now,rng);
  const alternate = getBirdQuestion(save.careBySpecies[id].quiz.questionId);
  assert.notEqual(alternate.prompt,q.prompt);
  assert.equal(alternate.subject,q.subject);
  assert.equal(updatePetCare(save,retryAction,'easy',now),null);
  const missed = updatePetCare(save,{...answer,choice:alternate.choices.find(c=>c.id!==alternate.answerId).id},'easy',now);
  assert.equal(mealStatus(missed,id,now).phase,'failed');
  assert.equal(updatePetCare(missed,retryAction,'easy',now),null);
  assert.equal(updatePetCare(missed,{type:'CARE_FEED',id,quizId:quiz.id},'easy',now),null);
  save = updatePetCare(save,{...answer,choice:alternate.answerId},'easy',now);
  assert.equal(mealStatus(save,id,now).phase,'ready');
  assert.equal(save.careBySpecies[id].meals,0);
  assert.ok(savePokemonEncounters(store,save));
  save = loadPokemonEncounters(store);
  const feed = {type:'CARE_FEED',id,quizId:quiz.id};
  save = updatePetCare(save,feed,'easy',now+60000);
  assert.equal(save.careBySpecies[id].meals,1);
  assert.equal(save.partner.points,2);
  assert.equal(updatePetCare(save,feed,'easy',now+60001),null);
  assert.equal(mealStatus(save,id,now+60000+MEAL_INTERVAL_MS-1).phase,'rest');
  assert.equal(mealStatus(save,id,now+60000+MEAL_INTERVAL_MS).phase,'start');
  const restarted = updatePetCare(save,begin,'easy',now+60000+MEAL_INTERVAL_MS,rng);
  assert.notEqual(restarted.careBySpecies[id].quiz.id,quiz.id);
  const nextQuiz = restarted.careBySpecies[id].quiz;
  const nextTime = now + 60000 + MEAL_INTERVAL_MS;
  const ready = updatePetCare(restarted,{...answer,quizId:nextQuiz.id,
    choice:getBirdQuestion(nextQuiz.questionId).answerId},'easy',nextTime);
  const fed = updatePetCare(ready,{...feed,quizId:nextQuiz.id},'easy',nextTime);
  assert.equal(fed.careBySpecies[id].meals,2);
  assert.equal(fed.partner.points,2);
  assert.equal(updatePetCare(restarted,{...answer,choice:q.answerId},'easy',now+60000+MEAL_INTERVAL_MS),null);
});

test('care is per owned species; reset clears care and neglect does not modify the original records', () => {
  const save=original();
  assert.ok(ownsCarePet(save,'8'));
  assert.equal(updatePetCare(save,{...begin,id:'7'},'easy',now,rng),null);
  const next=updatePetCare(save,{...begin,id:'8'},'easy',now,rng);
  assert.equal(mealStatus(next,id,now).phase,'start');
  assert.deepEqual(next.caught,save.caught);
  assert.equal(mealStatus(next,id,now+365*24*60*60*1000).phase,'start');
  assert.deepEqual(resetPokemonDex(next).careBySpecies,{});
});

test('Eevee can play independently of a meal, with no play controls over the quiz', () => {
  const eevee = {id:'133',name:'이브이'};
  const save = {...original(),caught:{133:{count:1}}};
  const play = view => view.tabs?.map(tab=>tab.action);
  const expected = [{type:'PET_BALL',id:'133'},{type:'PET_PET',id:'133'}];
  assert.deepEqual(play(careView(save,eevee,now)),expected);
  const quiz = updatePetCare(save,{...begin,id:'133'},'easy',now,rng);
  assert.equal(play(careView(quiz,eevee,now)),undefined);
  const fed = {...save,careBySpecies:{133:{lastFedAt:now,meals:1}}};
  assert.deepEqual(play(careView(fed,eevee,now)),expected);
});
