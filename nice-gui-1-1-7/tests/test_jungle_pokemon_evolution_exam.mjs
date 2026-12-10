import test from 'node:test';
import assert from 'node:assert/strict';
import { loadPokemonEncounters, useEvolutionItem } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_encounters.js';
import { pokemonDexEntry, pokemonDexEvolutionCards } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_dex.js';
import { MEAL_INTERVAL_MS, mealStatus } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_care.js';
import {
  answerEvolutionExam, claimEvolutionExam, evolutionExamActions, evolutionExamOptions, evolutionExamQuestion,
  evolutionExamView, retryEvolutionQuestion, startEvolutionExam,
} from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_evolution_exam.js';

const initial = () => ({ caught: { 7: { count: 3 } }, partner: { id: '7', points: 3, needed: 3 },
  items: { evolutionStone: 1 }, active: null });

const selection = (save, chooseCorrect = true) => {
  const exam = save.evolutionExam;
  const question = evolutionExamQuestion(exam);
  return { examId: exam.id, index: exam.index, retry:exam.retryStep === 'active',
    choice: chooseCorrect ? question.answer : question.choices.find(choice => choice !== question.answer) };
};

test('evolution requires ready partner, valid next form, and an evolution stone', () => {
  const save = initial();
  assert.deepEqual(evolutionExamOptions(save).map(entry => entry.id), ['8']);
  assert.equal(startEvolutionExam(save, '9'), null);
  assert.equal(startEvolutionExam({ ...save, items: {} }, '8'), null);
  assert.equal(startEvolutionExam({ ...save, partner: { ...save.partner, points: 2 } }, '8'), null);
});

test('Wooper and Paldean Wooper have separate routes and obsolete exams preserve progress', () => {
  assert.deepEqual(pokemonDexEntry(194).evolutionPaths, [['우파', '누오']]);
  assert.deepEqual(pokemonDexEntry(195).evolutionPaths, [['우파', '누오']]);
  assert.deepEqual(pokemonDexEvolutionCards(pokemonDexEntry(980)), [[
    { name: '팔데아 우파', formImage: '194-2.webp' }, { name: '토오', id: '980', image: '980.webp' },
  ]]);

  const saved = { ...initial(), version: 1, seen: {}, roles: {}, cooldowns: {},
    caught: { 194: { count: 1 }, 980: { count: 2 } }, partner: { id: '194', points: 3, needed: 3 },
    evolutionExam: { status: 'active', fromId: '194', targetId: '980' } };
  const restored = loadPokemonEncounters({ getItem: () => JSON.stringify(saved) });
  assert.equal(restored.evolutionExam, null);
  assert.deepEqual(restored.partner, saved.partner);
  assert.deepEqual(restored.caught, saved.caught);
  assert.deepEqual(restored.items, saved.items);
  assert.deepEqual(evolutionExamOptions(restored).map(entry => entry.id), ['195']);
});

test('three correct answers pass without spending; claim evolves once and preserves care and caught data', () => {
  const save = initial();
  save.caught['8'] = { count: 2, firstMapId: 'waterfall' };
  save.careBySpecies = { 7: { meals: 4, playCount: 2 }, 8: { meals: 1 } };
  let next = startEvolutionExam(save, '8', 100);
  assert.match(evolutionExamActions(next)[0].label, /이어하기/);
  for (let index = 0; index < 3; index++) next = answerEvolutionExam(next, selection(next), useEvolutionItem);
  assert.equal(next.evolutionExam.status, 'passed');
  assert.equal(next.evolutionExam.claimReady, true);
  assert.equal(next.items.evolutionStone, 1);
  assert.equal(next.caught['7'].trained, undefined);
  assert.deepEqual(next.partner, save.partner);
  assert.deepEqual(next.careBySpecies, save.careBySpecies);
  next = JSON.parse(JSON.stringify(next));
  assert.equal(evolutionExamActions(next, '7')[0].action.type, 'EVOLUTION_OPEN');
  assert.deepEqual(evolutionExamActions(next, '8'), []);
  assert.equal(startEvolutionExam(next, '8', 190), null);
  const action = evolutionExamView(next).actions.find(item => item.action.type === 'EVOLUTION_CLAIM').action;
  assert.equal(claimEvolutionExam({ ...next, items: {} }, action, useEvolutionItem), null);
  const passed = claimEvolutionExam(next, action, useEvolutionItem, 200);
  assert.equal(passed.evolutionExam.status, 'claimed');
  assert.equal(passed.items.evolutionStone, 0);
  assert.equal(passed.caught['7'].trained, true);
  assert.deepEqual(passed.caught['8'], { count: 2, firstMapId: 'waterfall', evolvedAt: 200 });
  assert.deepEqual(passed.partner, { id: '8', points: 0, needed: 5 });
  assert.deepEqual(passed.careBySpecies, save.careBySpecies);
  assert.equal(claimEvolutionExam(passed, action, useEvolutionItem), null);
});

test('a wrong answer preserves the stone and the unchanged partner for retry', () => {
  const save = initial();
  let next = startEvolutionExam(save, '8', 100);
  next = answerEvolutionExam(next, selection(next), () => assert.fail('spent a stone'));
  const original = evolutionExamQuestion(next.evolutionExam);
  const wrong = selection(next,false);
  next = answerEvolutionExam(next,wrong,() => assert.fail('spent a stone'));
  assert.equal(answerEvolutionExam(next,wrong,() => assert.fail('spent a stone')),null);
  next = retryEvolutionQuestion(next,wrong);
  assert.notEqual(evolutionExamQuestion(next.evolutionExam).prompt,original.prompt);
  assert.equal(retryEvolutionQuestion(next,wrong),null);
  next = answerEvolutionExam(next,selection(next,false),() => assert.fail('spent a stone'));
  assert.equal(next.evolutionExam.status, 'failed');
  assert.equal(next.evolutionExam.correct, 1);
  assert.deepEqual(next.items, save.items);
  assert.deepEqual(next.caught, save.caught);
  assert.deepEqual(next.partner, save.partner);
  assert.ok(startEvolutionExam(next, '8', 200));
});

test('questions use map reading, quantity comparison, and observation with deterministic answers', () => {
  for (const startedAt of [100, 101, 102]) {
    const save = startEvolutionExam(initial(), '8', startedAt);
    const questions = [0, 1, 2].map(index => evolutionExamQuestion({ ...save.evolutionExam, index }));
    assert.match(questions[0].prompt, /물이 깊은 곳|얕은 물길/);
    assert.match(questions[1].prompt, /열매/);
    assert.match(questions[2].prompt, /관찰 기록/);
    for (const question of questions) {
      assert.equal(new Set(question.choices).size, 4);
      assert.ok(question.choices.includes(question.answer));
    }
    const retry = evolutionExamQuestion({ ...save.evolutionExam, retryStep: 'active', index: 0 });
    assert.notEqual(retry.prompt, questions[0].prompt);
    assert.match(retry.prompt, /네 개/);
  }
});

test('legacy already-passed exam is not offered a second evolution claim', () => {
  const save = { ...initial(), caught: { 7: { count: 1, trained: true }, 8: { count: 0, evolvedAt: 150 } },
    partner: { id: '8', points: 0, needed: 5 },
    evolutionExam: { id: '7:8:100', fromId: '7', targetId: '8', status: 'passed', index: 3, correct: 3 } };
  const view = evolutionExamView(save);
  assert.equal(view.actions.some(item => item.action.type === 'EVOLUTION_CLAIM'), false);
  assert.equal(claimEvolutionExam(save, { examId: '7:8:100' }, useEvolutionItem), null);
});

test('claim clears a copied ready quiz without inventing a cooldown for a pet that never ate', () => {
  const save = initial();
  save.careBySpecies = { 7: { meals: 2, lastQuestionId: 'old-question', quiz: { id: 'ready-meal', status: 'ready' } } };
  let next = startEvolutionExam(save, '8', 100);
  for (let index = 0; index < 3; index++) next = answerEvolutionExam(next, selection(next), useEvolutionItem);
  const claimed = claimEvolutionExam(next, { examId: next.evolutionExam.id }, useEvolutionItem, 200);
  assert.deepEqual(claimed.careBySpecies['7'], save.careBySpecies['7']);
  assert.deepEqual(claimed.careBySpecies['8'], {
    meals: 2, lastQuestionId: 'old-question', quiz: null,
  });
  assert.equal(Object.hasOwn(claimed.careBySpecies['8'], 'lastFedAt'), false);
  assert.equal(mealStatus(claimed, '8', 200).phase, 'start');
});

test('claim preserves a real source meal cooldown when copying care to a fresh form', () => {
  const save = initial();
  save.careBySpecies = { 7: { meals: 1, lastFedAt: 150, quiz: null } };
  let next = startEvolutionExam(save, '8', 100);
  for (let index = 0; index < 3; index++) next = answerEvolutionExam(next, selection(next), useEvolutionItem);
  const claimed = claimEvolutionExam(next, { examId: next.evolutionExam.id }, useEvolutionItem, 200);
  assert.equal(claimed.careBySpecies['8'].lastFedAt, 150);
  assert.equal(claimed.careBySpecies['8'].quiz, null);
  assert.equal(mealStatus(claimed, '8', 150 + MEAL_INTERVAL_MS - 1).phase, 'rest');
  assert.equal(mealStatus(claimed, '8', 150 + MEAL_INTERVAL_MS).phase, 'start');
});
