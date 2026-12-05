import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBirdSession, getBirdQuestion, loadBirdLearning, normalizeBirdLearningSave } from '../portal_app/jungle_static/explore-20261005/src/explore/bird_learning.js';
import { LEARNING_QUESTIONS, MIXED_QUESTIONS, MIXED_QUESTIONS_WITH_LEGACY } from '../portal_app/jungle_static/explore-20261005/src/explore/bird_learning_content.js';
import { discoveryConfig, canRecordDiscovery } from '../portal_app/jungle_static/explore-20261005/src/explore/discoveries.js';
import { MAP_CONTENT, MAP_IDS } from '../portal_app/jungle_static/explore-20261005/src/explore/map_content.js';
import { createBridgeQuest } from '../portal_app/jungle_static/explore-20261005/src/explore/river_bridge.js';

test('every playable or resumable question has distinct choices and one keyed answer', () => {
  const questions = [...MIXED_QUESTIONS_WITH_LEGACY, ...MAP_IDS.flatMap(id => [
    ...MAP_CONTENT[id].animal.questions, ...discoveryConfig(id).missions,
  ])];
  for (const q of questions) {
    assert.ok(q.prompt.trim() && q.explanation.trim(), q.id);
    assert.ok(q.choices.length >= 2, q.id);
    assert.equal(new Set(q.choices.map(c => c.id)).size, q.choices.length, q.id);
    assert.equal(new Set(q.choices.map(c => c.text.trim())).size, q.choices.length, q.id);
    assert.equal(q.choices.filter(c => c.id === q.answerId).length, 1, q.id);
  }
});

test('new rounds draw clue questions across seven subjects at both levels; old rounds still resume', () => {
  for (const difficulty of ['easy', 'challenge']) {
    const questions = LEARNING_QUESTIONS.filter(q => q.difficulty === difficulty);
    assert.equal(new Set(questions.map(q => q.subject)).size, 7);
    for (const q of questions) {
      assert.ok(q.id.startsWith('clue-') && q.hint && q.explanation);
      assert.equal(q.choices.filter(c => c.id === q.answerId).length, 1);
      assert.equal(new Set(q.choices.map(c => c.text)).size, 3);
    }
    const save = { ...loadBirdLearning(null).save, difficulty };
    const next = buildBirdSession(save, 'mallard', 'river-meadow');
    assert.ok(next.activeSession.questionIds.every(id => id.startsWith('clue-')));
    const old = next.activeSession.questionIds.map(id => MIXED_QUESTIONS.find(q => q.difficulty === difficulty && q.subject === getBirdQuestion(id).subject));
    const legacy = { ...next, activeSession: { ...next.activeSession, questionIds: old.map(q => q.id), choiceOrder: old.map(q => q.choices.map(c => c.id)) } };
    assert.deepEqual(normalizeBirdLearningSave(legacy).save.activeSession, legacy.activeSession);
  }
});

test('new discoveries require the correct inference, while previously recorded places remain available', () => {
  for (const map of MAP_IDS) for (const mission of discoveryConfig(map).missions) {
    assert.ok(mission.hint && mission.hint !== mission.explanation);
    for (const choice of mission.choices) {
      assert.equal(canRecordDiscovery(map, mission, choice.id, { visitedIds: [] }), choice.id === mission.answerId);
      assert.ok(canRecordDiscovery(map, mission, choice.id, { visitedIds: [mission.id] }));
    }
  }
});

test('bridge plans reject a fitting but misplaced joint and preserve an existing real crossing', () => {
  const original = JSON.stringify({version:1, pieces:[{start:0,length:2},{start:2,length:2}]});
  const storage = { getItem: () => original, setItem: () => assert.fail('draft wrote to storage') };
  let opened = 0;
  const quest = createBridgeQuest(storage, { openRiverBridge: () => opened++ }, { finish() {} }, () => {});
  const place = (start, length) => { quest.handle('BRIDGE_PICK',length); quest.handle('BRIDGE_PLACE',start); };
  quest.handle('BRIDGE_RADIO'); quest.handle('BRIDGE_PLAN',0);
  place(0,2); place(2,2);
  assert.equal(quest.q.mode,'build');
  assert.equal(quest.q.draft.length,1);
  quest.handle('BRIDGE_UNDO'); place(0,1); place(1,3);
  assert.equal(quest.q.mode,'approved');
  quest.handle('BRIDGE_PLAN',1); place(0,2); place(2,2);
  assert.equal(quest.q.mode,'approved');
  assert.equal(opened,1);
  assert.deepEqual(quest.q.pieces,JSON.parse(original).pieces);
});

test('capture quizzes at both levels draw from reasoning prompts across all seven subjects', () => {
  const ids = new Set(LEARNING_QUESTIONS.map(q => q.id));
  assert.equal(ids.size, LEARNING_QUESTIONS.length);
  for (const level of ['easy','challenge']) {
    const pool = LEARNING_QUESTIONS.filter(q => q.difficulty === level);
    const subjects = new Set(pool.map(q => q.subject));
    assert.equal(subjects.size, 7);
    assert.ok([...subjects].every(subject => pool.filter(q => q.subject === subject).length >= 3));
    for (const q of pool) {
      assert.match(q.id,/^clue-exp-/);
      assert.doesNotMatch(q.prompt,/첫\s*글자|첫소리/);
      assert.equal(getBirdQuestion(q.id).prompt,q.prompt);
    }
  }
});

test('every capture round includes a science, everyday reasoning or deduction task', async () => {
  const { buildMixedQuestionSet } = await import('../portal_app/jungle_static/explore-20261005/src/explore/bird_learning.js');
  for (const level of ['easy', 'challenge']) {
    let previousSubjects = [];
    let previousIds = [];
    for (let index = 0; index < 80; index++) {
      const round = buildMixedQuestionSet(level, { random: () => index / 80, previousSubjects, previousIds });
      assert.equal(new Set(round.subjects).size, 3);
      assert.ok(round.subjects.some(subject => ['과학','상식','생각'].includes(subject)));
      assert.ok(round.questionIds.every(id => !previousIds.includes(id)));
      previousSubjects = round.subjects;
      previousIds = round.questionIds;
    }
  }
});
