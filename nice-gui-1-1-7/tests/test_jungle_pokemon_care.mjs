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
  let save = original();
  const entry = {id,name:'피카츄',portrait:'25.webp'};
  assert.equal(mealStatus(save,id,now).phase,'start');
  assert.equal(updatePetCare(save,{type:'CARE_FEED',id},'easy',now),null);
  save = updatePetCare(save,begin,'easy',now,rng);
  const {quiz} = save.careBySpecies[id];
  const q = getBirdQuestion(quiz.questionId);
  assert.equal(updatePetCare(save,begin,'easy',now,rng),null);
  const answer = {type:'CARE_ANSWER',id,quizId:quiz.id};
  save = updatePetCare(save,{...answer,choice:quiz.choices.find(c=>c!==q.answerId)},'easy',now);
  assert.ok(careView(save,entry,now).kicker.includes(q.hint));
  assert.ok(savePokemonEncounters(store,save));
  save = loadPokemonEncounters(store);
  assert.deepEqual(save.careBySpecies[id].quiz.choices,quiz.choices);
  save = updatePetCare(save,{...answer,choice:q.answerId},'easy',now);
  assert.equal(mealStatus(save,id,now).phase,'ready');
  assert.equal(save.careBySpecies[id].meals,0);
  assert.ok(savePokemonEncounters(store,save));
  save = loadPokemonEncounters(store);
  const feed = {type:'CARE_FEED',id,quizId:quiz.id};
  save = updatePetCare(save,feed,'easy',now+60000);
  assert.equal(save.careBySpecies[id].meals,1);
  assert.equal(updatePetCare(save,feed,'easy',now+60001),null);
  assert.equal(mealStatus(save,id,now+60000+MEAL_INTERVAL_MS-1).phase,'rest');
  assert.equal(mealStatus(save,id,now+60000+MEAL_INTERVAL_MS).phase,'start');
  const restarted = updatePetCare(save,begin,'easy',now+60000+MEAL_INTERVAL_MS,rng);
  assert.notEqual(restarted.careBySpecies[id].quiz.id,quiz.id);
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
