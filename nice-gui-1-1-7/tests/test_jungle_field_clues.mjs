import { discoveryRetry } from '../portal_app/jungle_static/explore-20261005/src/explore/question_retry.js';
import { DIRECTION_CLUES, TRACK_CLUES } from '../portal_app/jungle_static/explore-20261005/src/explore/ui.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { reduceBirdLearning, birdRound, birdSessionVersion, saveBirdLearning, buildBirdSession, getBirdQuestion, loadBirdLearning, normalizeBirdLearningSave } from '../portal_app/jungle_static/explore-20261005/src/explore/bird_learning.js';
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

test('each reviewed skill has two playable levels and a different same-concept retry', () => {
  const rows = LEARNING_QUESTIONS.filter(q => q.id.startsWith('clue-exp-coach-'));
  assert.equal(rows.length,18);
  for (const skill of ['reason','read','english','arithmetic','math','space','shape','vocab','hanja']) {
    for (const level of ['easy','challenge']) {
      const id = 'clue-exp-coach-' + skill + '-' + level;
      const q = rows.find(q => q.id === id);
      const retry = getBirdQuestion(id + '-retry');
      assert.equal(q.difficulty,level,id);
      assert.equal(retry.subject,q.subject,id);
      assert.notEqual(retry.prompt,q.prompt,id);
      assert.notEqual(q.hint,q.explanation,id);
      assert.equal(new Set(retry.choices.map(choice => choice.text)).size,3,id);
      assert.equal(retry.choices.filter(choice => choice.id === retry.answerId).length,1,id);
      assert.ok(retry.explanation.trim(),id);
    }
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
  const quest = createBridgeQuest(storage, { openRiverBridge: () => opened++ }, { finish() {} }, () => {}, () => true);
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

test('bird quiz offers one distinct retry, rejects stale answers, and never awards an exhausted concept', () => {
  const initial = buildBirdSession(loadBirdLearning(null).save,'mallard','river-meadow',{random:() => 0});
  const original = [...initial.activeSession.questionIds];
  const values = new Map();
  const storage = {getItem:key => values.get(key), setItem:(key,value) => values.set(key,value)};
  assert.equal(saveBirdLearning(initial, storage, null), true);
  let save = initial;
  function action(type, choiceId) {
    const session = save.activeSession, {questionId} = birdRound(session);
    return {type, choiceId, questionId, index:session.index, sessionId:session.id};
  }
  function persist(a) {
    const next = reduceBirdLearning(save,a,100);
    assert.notEqual(next, save);
    assert.equal(saveBirdLearning(next, storage, birdSessionVersion(save.activeSession)), true);
    save = loadBirdLearning(storage).save;
  }
  function answer(correct) {
    const q = getBirdQuestion(birdRound(save.activeSession).questionId);
    return action('ANSWER',correct ? q.answerId : q.choices.find(c => c.id !== q.answerId).id);
  }
  const first = answer(false);
  persist(first);
  const retryAction = action('RETRY');
  const staleFeedback = birdSessionVersion(save.activeSession);
  assert.equal(reduceBirdLearning(save,action('CONTINUE')),save);
  persist(retryAction);
  assert.deepEqual(save.activeSession.questionIds, original);
  assert.notEqual(birdRound(save.activeSession).questionId, original[0]);
  assert.equal(reduceBirdLearning(save, first),save);
  assert.equal(reduceBirdLearning(save, retryAction),save);
  assert.equal(saveBirdLearning(initial, storage, staleFeedback),false);
  persist(answer(false));
  assert.equal(reduceBirdLearning(save, action('RETRY')),save);
  persist(action('CONTINUE'));
  assert.equal(save.activeSession.missedCount,1);
  for (let i=1;i<3;i++) { persist(answer(true)); persist(action('CONTINUE')); }
  assert.equal(save.activeSession.status,'complete');
  assert.deepEqual(save.collected,{});
  assert.deepEqual(save.recentQuestionIds.mallard,original);
  persist(action('DONE'));
  assert.equal(save.activeSession,null);
});

test('legacy repeated-question resume switches to a stable retry; mastering all concepts still earns observation', () => {
  const before = buildBirdSession(loadBirdLearning(null).save,'mallard','river-meadow',{random:() => 0});
  before.activeSession.firstTry[0] = false;
  before.activeSession.hintShown = true;
  let save = normalizeBirdLearningSave(before).save;
  assert.equal(save.activeSession.hintShown,false);
  assert.notEqual(birdRound(save.activeSession).questionId,before.activeSession.questionIds[0]);
  assert.deepEqual(normalizeBirdLearningSave(before).save, save);
  for (let index=0;index<3;index++) {
    const session = save.activeSession;
    const {questionId} = birdRound(session);
    const common = {sessionId:session.id,index,questionId};
    save = reduceBirdLearning(save,{...common,type:'ANSWER',choiceId:getBirdQuestion(questionId).answerId});
    save = reduceBirdLearning(save,{...common,type:'CONTINUE'});
  }
  assert.equal(save.activeSession.status,'complete');
  assert.equal(save.collected.mallard.observedCount,1);
  assert.deepEqual(save.collected.mallard.lastFirstTryCorrect,[false,true,true]);
});

test('every coast and snow discovery has observations for the first question and retry', () => {
  for (const id of ['shell-coast', 'mist-snowfield']) {
    const { missions } = discoveryConfig(id);
    assert.equal(missions.length, 3, id);
    for (const mission of missions) {
      for (const question of [mission, mission.retry]) {
        const rows = question.observation;
        assert.ok(rows.length >= 2, mission.id);
        assert.equal(new Set(rows.map(([label]) => label)).size, rows.length, mission.id);
        assert.ok(rows.every(([label, note]) => label.trim() && note.trim()), mission.id);
      }
      assert.notDeepEqual(mission.observation, mission.retry.observation, mission.id);
    }
  }
});

test('direction question diagrams match each original and its distinct retry', () => {
  const east = '오른쪽', west = '왼쪽', north = '위쪽', south = '아래쪽';
  const answer = id => {
    const question = getBirdQuestion(id);
    return question.choices.find(choice => choice.id === question.answerId).text;
  };
  const directions = (id, items) => {
    const { cells, description } = DIRECTION_CLUES[id];
    assert.equal(cells.length, 9);
    assert.match(description, /지도 위가 북쪽/);
    const places = items.map(place => cells.findIndex(cell => cell.endsWith(place)));
    assert.ok(places.every(index => index >= 0), id);
    return places.slice(1).map((position, i) =>
      ({1:east,'-1':west,'-3':north,3:south})[position - places[i]]).join(', ');
  };
  const prefix = 'clue-exp-coach-space-';
  assert.equal(directions(prefix+'easy',['캠프','우물','텐트']), answer(prefix+'easy'));
  assert.equal(directions(prefix+'easy-retry',['나무','표지판','바위']), answer(prefix+'easy-retry'));
  assert.equal(directions(prefix+'challenge',['지금','출발']), west);
  assert.equal(answer(prefix+'challenge'), '서쪽');
  assert.equal(directions(prefix+'challenge-retry',['지금','지나옴','출발']), '위쪽, 위쪽');
  assert.equal(answer(prefix+'challenge-retry'), '북쪽으로 두 칸');
});

test('river footprints use a distinct overlapping clue on retry and preserve the save id', () => {
  const mapId = 'river-meadow';
  const mission = discoveryConfig(mapId).missions.find(item => item.id === 'riverTracks');
  const retry = discoveryRetry(mapId, mission);
  assert.deepEqual([mission.trackClue, retry.trackClue], ['riverTracks','riverTracks-retry']);
  assert.notEqual(TRACK_CLUES[mission.trackClue].art, TRACK_CLUES[retry.trackClue].art);
  assert.match(TRACK_CLUES[mission.trackClue].label, /작은 발자국 아래/);
  assert.match(TRACK_CLUES[retry.trackClue].label, /장화 자국 안/);
  assert.equal(mission.choices.find(choice => choice.id === mission.answerId).text, '작은 발의 동물');
  assert.equal(retry.choices.find(choice => choice.id === retry.answerId).text, '장화를 신은 사람');
  assert.ok(discoveryConfig(mapId).ids.includes('riverTracks'));
  assert.ok(!discoveryConfig(mapId).ids.includes(retry.id));
});
