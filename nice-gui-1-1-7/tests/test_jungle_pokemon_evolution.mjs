import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  EVOLUTION_THRESHOLDS, POKEMON_FAMILIES, alternateEvolutionOptions, earnedEvolutionForms, evolutionOptions, evolutionPoints, resolvePokemon, saveAlternateEvolution, saveEvolution,
} from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_evolution.js';
import { deriveProgression } from '../portal_app/jungle_static/explore-20261005/src/explore/progression.js';

test('unique discoveries, animal records and map stamps all count without replay', () => {
  const maps = [
    { id: 'river-meadow', discoveryCount: 3, animalCaptured: true, complete: true },
    { id: 'camp', discoveryCount: 2, animalCaptured: true },
  ];
  const journal = { version: 1, mapStamps: ['river-meadow'], photoIds: [] };
  const score = () => evolutionPoints(deriveProgression(maps, journal));
  assert.equal(score(), 8);
  assert.equal(score(), 8);
  maps[1].discoveryCount--;
  assert.equal(score(), 7);
});

test('legacy evolution saves remain readable', () => {
  const records = new Map();
  const storage = { getItem: key => records.get(key), setItem: (key, value) => records.set(key, value) };
  for (const { ids } of POKEMON_FAMILIES.slice(0, 3)) {
    const [starter, middle, final] = ids;
    const first = resolvePokemon(starter, storage);
    assert.equal(first.stage, 0);
    assert.equal(resolvePokemon(final, storage, true).id, starter);
    assert.equal(saveEvolution(storage, first, EVOLUTION_THRESHOLDS[0] - 1), false);
    assert.equal(saveEvolution(null, first, EVOLUTION_THRESHOLDS[0]), false);
    assert.equal(saveEvolution(storage, first, EVOLUTION_THRESHOLDS[0]), true);
    const second = resolvePokemon(starter, storage);
    assert.equal(second.id, middle);
    assert.equal(saveEvolution(storage, second, EVOLUTION_THRESHOLDS[1] - 1), false);
    assert.equal(saveEvolution(storage, second, EVOLUTION_THRESHOLDS[1]), true);
    assert.equal(saveEvolution(storage, first, 8), true);
    assert.equal(resolvePokemon(starter, storage).id, final);
    assert.deepEqual(earnedEvolutionForms(storage, first.family).map(form => form.id), [middle, final]);
    assert.equal(resolvePokemon(middle, storage, true).id, middle);
    assert.equal(saveEvolution(storage, resolvePokemon(starter, storage), 99), false);
  }
  for (const id of ['2', '3']) assert.deepEqual(resolvePokemon(id, storage), { id, family: null, stage: 0 });
  assert.equal(resolvePokemon('unknown', storage).id, null);
  assert.equal(records.size, 3);
});

test('the scout is the only playable entry while encounter and dex data stay available', () => {
  const chooser = readFileSync(new URL('../portal_app/jungle_static/explore-20261005/explore-app/choose.html', import.meta.url), 'utf8');
  const game = readFileSync(new URL('../portal_app/jungle_static/explore-20261005/explore-app/index.html', import.meta.url), 'utf8');
  assert.match(chooser, /id="explorer-choice"[^>]+href="\.\/index\.html\?v=jungle-scout-20261202"/);
  assert.match(chooser, /\.\.\/assets\/explorer\/scout-animated-portrait\.png/);
  assert.doesNotMatch(chooser, /pokemonPreview=|earned-characters|character-search/);
  assert.doesNotMatch(game, /id="avatar-select"|id="evolution-button"/);
});

test('30 new families start from their first form and progress along their paths', () => {
  const families = POKEMON_FAMILIES.slice(3);
  assert.equal(families.length, 30);
  for (const family of families) {
    const records = new Map();
    const storage = { getItem: key => records.get(key), setItem: (key, value) => records.set(key, value) };
    assert.equal(resolvePokemon(family.rootId, storage).id, family.paths[0][0]);
    assert.equal(family.paths[0][0], family.rootId);
    let selection = resolvePokemon(family.rootId, storage);
    for (let stage = 0; stage < family.paths[0].length - 1; stage++) {
      const next = family.paths[0][stage + 1];
      assert.equal(saveEvolution(storage, selection, EVOLUTION_THRESHOLDS[stage], next), true);
      selection = resolvePokemon(family.rootId, storage);
      assert.equal(selection.id, next);
    }
    assert.equal(evolutionOptions(selection.family, selection.stage, storage).length, 0);
  }
});

test('branch choice persists for Eevee and Ralts without changing legacy stage keys', () => {
  for (const [root, middle, branch] of [['133', null, '700'], ['280', '281', '475']]) {
    const records = new Map();
    const storage = { getItem: key => records.get(key), setItem: (key, value) => records.set(key, value) };
    let selection = resolvePokemon(root, storage);
    if (middle) {
      assert.equal(saveEvolution(storage, selection, 3, middle), true);
      selection = resolvePokemon(root, storage);
    }
    const options = evolutionOptions(selection.family, selection.stage, storage);
    assert.ok(options.length > 1);
    assert.ok(options.some(option => option.id === branch));
    assert.equal(saveEvolution(storage, selection, 8, '999'), false);
    assert.equal(saveEvolution(storage, selection, EVOLUTION_THRESHOLDS[selection.stage], branch), true);
    assert.equal(records.get(`eduni.explore.evolution.branch.v1.${root}`), branch);
    assert.equal(records.get(`eduni.explore.evolution.v1.${root}`), String(selection.stage + 1));
    assert.equal(resolvePokemon(root, storage).id, branch);
    assert.equal(earnedEvolutionForms(storage, selection.family).at(-1).id, branch);
    assert.equal(saveEvolution(storage, selection, 8, options.find(option => option.id !== branch).id), false);
    const alternative = options.find(option => option.id !== branch).id;
    const evolved = resolvePokemon(root, storage);
    assert.ok(alternateEvolutionOptions(evolved.family, evolved.stage, storage).some(option => option.id === alternative));
    assert.equal(saveAlternateEvolution(storage, evolved, 0, alternative), false);
    const blocked = { getItem: storage.getItem, setItem: key => {
      if (key === `eduni.explore.evolution.forms.v1.${root}`) throw new Error('storage blocked');
    } };
    assert.equal(saveAlternateEvolution(blocked, evolved, 8, alternative), false);
    assert.equal(resolvePokemon(root, storage).id, branch);
    assert.equal(saveAlternateEvolution(storage, evolved, EVOLUTION_THRESHOLDS[evolved.stage - 1], alternative), true);
    assert.equal(resolvePokemon(root, storage).id, alternative);
    assert.deepEqual(JSON.parse(records.get(`eduni.explore.evolution.forms.v1.${root}`)).current, alternative);
    assert.deepEqual(earnedEvolutionForms(storage, evolved.family).map(form => form.id).sort(),
      [...new Set([...(middle ? [middle] : []), branch, alternative])].sort());
    assert.equal(resolvePokemon(branch, storage, true).id, branch);
    assert.equal(records.get(`eduni.explore.evolution.v1.${root}`), String(evolved.stage));
  }
});
