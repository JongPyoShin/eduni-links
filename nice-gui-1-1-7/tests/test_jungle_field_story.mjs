import test from 'node:test';
import assert from 'node:assert/strict';
import { deriveFieldStory, FIELD_STORY } from '../portal_app/jungle_static/explore-20261005/src/explore/field_story.js';
import { deriveProgression } from '../portal_app/jungle_static/explore-20261005/src/explore/progression.js';
import { MAP_CONTENT, MAP_IDS } from '../portal_app/jungle_static/explore-20261005/src/explore/map_content.js';
import { MAPS } from '../portal_app/jungle_static/explore-20261005/src/explore/region.js';
import { getLearningBirds } from '../portal_app/jungle_static/explore-20261005/src/explore/bird_learning.js';
import { encounterTargets } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_encounters.js';
import { createInput } from '../portal_app/jungle_static/explore-20261005/src/explore/input.js';
import { discoveryRetry } from '../portal_app/jungle_static/explore-20261005/src/explore/question_retry.js';

const fresh = () => ({
  maps: MAP_IDS.map(id => ({ id, animalCaptured: false, visitedIds: [], discoveryCount: 0 })),
  journal: { version: 1, mapStamps: [], photoIds: [] },
  collected: {},
});
const progress = save => deriveFieldStory(deriveProgression(save.maps, save.journal), save.collected);

test('firefly clue and retry have distinct answers backed by the missing light', () => {
  const question = MAP_CONTENT.cave.discoveries.find(item => item.id === 'glowTrail');
  const alternate = discoveryRetry('cave', question);
  for (const item of [question, alternate]) {
    assert.equal(item.pattern.length, 3);
    const expected = item.pattern.at(-1) === '짧게' ? '짧은 빛' : '긴 빛';
    assert.equal(item.choices.find(choice => choice.id === item.answerId)?.text, expected);
  }
  assert.notEqual(question.pattern.at(-1), alternate.pattern.at(-1));
});

test('all six cards point to existing playable targets in their own region', () => {
  assert.deepEqual(FIELD_STORY.map(card => card.mapId), MAP_IDS.slice(0,6));
  assert.equal(new Set(FIELD_STORY.map(card => card.report)).size, 6);
  for (const { mapId, kind, target } of FIELD_STORY) {
    const region = MAPS[mapId].region;
    const card = FIELD_STORY.find(item => item.mapId === mapId);
    assert.equal(region.storyCue, card.sceneCue, `${mapId} spawn cue follows the broadcast story`);
    assert.equal(MAP_CONTENT[mapId].storyCue, card.sceneCue, `${mapId} map cue stays in sync`);
    if (kind === 'discovery') assert.ok(region.landmarks[target], target);
    else if (kind === 'animal') assert.equal(region.bird.id, target);
    else assert.ok(getLearningBirds(region).some(bird => bird.id === target), target);
  }
});

test('capture and photo story beats use the matching visible encounter anchors', () => {
  for (const card of FIELD_STORY.filter(item => ['animal', 'photo', 'bird'].includes(item.kind))) {
    const region = MAPS[card.mapId].region;
    const birds = getLearningBirds(region);
    const target = encounterTargets(MAPS[card.mapId], birds, 0).find(item => item.sourceId === card.target);
    assert.ok(target, `${card.mapId}:${card.target} is a target in the local scene`);
    const anchor = card.kind === 'animal' ? region.bird : birds.find(item => item.id === card.target);
    assert.deepEqual([target.x, target.z, target.radius], [anchor.x, anchor.z, anchor.radius]);
  }
});

test('every region has a readable spawn cue and authored bonus encounter anchor', () => {
  for (const mapId of MAP_IDS) {
    const region = MAPS[mapId].region;
    const card = FIELD_STORY.find(item => item.mapId === mapId);
    assert.ok(region.storyCue);
    assert.equal(region.storyCue, card?.sceneCue ?? MAP_CONTENT[mapId].storyCue);
    assert.ok(region.bonusEncounterAt);
    assert.ok(Math.hypot(region.bonusEncounterAt.x - region.spawn.x, region.bonusEncounterAt.z - region.spawn.z) >= 2.8);
    const bonus = encounterTargets(MAPS[mapId], getLearningBirds(region), 0).find(target => target.role === 'bonus');
    assert.deepEqual([bonus.x, bonus.z, bonus.radius], [region.bonusEncounterAt.x, region.bonusEncounterAt.z, region.bonusEncounterAt.radius]);
  }
});

test('old records work out of order without replay, writes or duplicate rewards', () => {
  const save = fresh();
  assert.equal(progress(save).next.mapId, 'river-meadow');
  save.maps[5].visitedIds = ['windChime'];
  assert.equal(progress(save).count, 1);
  assert.equal(progress(save).next.mapId, 'river-meadow');
  save.maps[0].visitedIds = ['riverTracks'];
  save.maps[1].animalCaptured = true;
  assert.equal(deriveProgression(save.maps, save.journal).cameraOwned, true);
  assert.equal(progress(save).next.mapId, 'waterfall');
  save.journal.photoIds = ['egret'];
  save.maps[3].visitedIds = ['glowTrail'];
  save.collected.woodpecker = { observedCount: 3 };
  const before = structuredClone(save);
  const ending = progress(save);
  assert.equal(ending.count, 6);
  assert.equal(ending.next, null);
  assert.deepEqual(ending.cards.map(card => card.mapId), ['river-meadow', 'camp', 'waterfall', 'cave', 'giant-tree', 'sky-ridge']);
  assert.deepEqual(progress(save), ending);
  assert.deepEqual(save, before);
});

test('other landmarks, map stamps, a picture of a different bird and a review do not substitute', () => {
  const save = fresh();
  save.maps[0].visitedIds = ['lookout'];
  save.maps[2].animalCaptured = true;
  save.maps[3].visitedIds = ['echoCrystal'];
  save.maps[5].visitedIds = ['windRibbon'];
  save.journal.mapStamps = MAP_IDS.slice();
  save.journal.photoIds = ['mandarin', 'woodpecker'];
  save.collected.egret = { observedCount: 1 };
  save.collected.woodpecker = { observedCount: 0, reviewCount: 1 };
  assert.equal(progress(save).count, 0);
});

test('standard Y opens once, waits for neutral on reconnect and never advances a modal', () => {
  const events = [];
  const pad = { index: 0, connected: true, mapping: 'standard', axes: [0, 0], buttons: [] };
  const input = createInput({ gamepadProvider: () => [pad], onStory: () => events.push('story'),
    onInteract: modal => events.push(modal ? 'confirm' : 'interact'), onClose: () => events.push('close') });
  const frame = (buttons, modal = false) => {
    pad.buttons = Array.from({ length: 16 }, (_, index) => ({ pressed: buttons.includes(index) }));
    input.pollGamepad({ modal });
  };
  frame([3]); frame([3]); frame([]); frame([3]); frame([3]);
  frame([0, 3], true); frame([0], true); frame([], true); frame([3], true);
  frame([], true); frame([0], true); frame([], true); frame([1], true);
  frame([3]); frame([]); frame([0, 3]); frame([]);
  pad.connected = false; frame([]);
  pad.connected = true; frame([3]); frame([]); frame([3]);
  assert.deepEqual(events, ['story', 'confirm', 'close', 'interact', 'story']);
  pad.mapping = ''; frame([]); frame([3]);
  assert.equal(events.length, 5);
  input.dispose();
});

test('giant tree uses the trail sign and keeps previous capture or observation progress', () => {
  const saved = fresh();
  const field = deriveProgression(saved.maps, saved.journal);
  const card = roles => deriveFieldStory(field, {}, roles).cards.find(c => c.mapId === 'giant-tree');
  assert.equal(card({'giant-tree':['bird2']}).earned, false);
  assert.equal(card({'giant-tree':['bird1']}).earned, true);
  assert.equal(card({}).target, 'barkPattern');
  saved.maps.find(map => map.id === 'giant-tree').visitedIds = ['barkPattern'];
  assert.equal(progress(saved).cards.find(c => c.mapId === 'giant-tree').earned, true);
});
