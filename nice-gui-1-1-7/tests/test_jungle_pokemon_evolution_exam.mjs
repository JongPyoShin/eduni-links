import test from 'node:test';
import assert from 'node:assert/strict';
import { loadPokemonEncounters, useEvolutionItem } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_encounters.js';
import { pokemonDexEntry, pokemonDexEvolutionCards } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_dex.js';
import {
  answerEvolutionExam, evolutionExamActions, evolutionExamOptions, evolutionExamQuestion, retryEvolutionQuestion, startEvolutionExam,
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

test('three correct answers survive reload, preserve caught data and spend one item exactly once', () => {
  const save = initial();
  save.caught['8'] = { count: 2, firstMapId: 'waterfall' };
  let next = startEvolutionExam(save, '8', 100);
  assert.match(evolutionExamActions(next)[0].label, /이어하기/);
  const first = selection(next);
  next = answerEvolutionExam(next, first, useEvolutionItem);
  assert.equal(answerEvolutionExam(next, first, useEvolutionItem), null);
  assert.equal(next.items.evolutionStone, 1);
  next = JSON.parse(JSON.stringify(next));
  next = answerEvolutionExam(next, selection(next), useEvolutionItem);
  const final = selection(next);
  const passed = answerEvolutionExam(next, final, useEvolutionItem, 200);
  assert.equal(passed.evolutionExam.status, 'passed');
  assert.equal(passed.items.evolutionStone, 0);
  assert.equal(passed.caught['7'].trained, true);
  assert.deepEqual(passed.caught['8'], { count: 2, firstMapId: 'waterfall', evolvedAt: 200 });
  assert.deepEqual(passed.partner, { id: '8', points: 0, needed: 5 });
  assert.equal(answerEvolutionExam(passed, final, useEvolutionItem), null);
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

test('arithmetic questions contain the quantities and four distinct choices', () => {
  for (const startedAt of [100, 101, 102]) {
    const save = startEvolutionExam(initial(), '8', startedAt);
    const question = evolutionExamQuestion({ ...save.evolutionExam, index: 2 });
    const stones = 2 + startedAt % 3;
    assert.match(question.prompt, new RegExp(stones + '개.*1개'));
    assert.equal(question.answer, stones - 1 + '개');
    assert.equal(new Set(question.choices).size, 4);
    assert.ok(question.choices.includes(question.answer));
  }
});
