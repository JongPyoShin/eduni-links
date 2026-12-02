import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EVOLUTION_THRESHOLDS, POKEMON_FAMILIES, evolutionPoints, resolvePokemon, saveEvolution,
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

test('each starter earns each stage in order and old previews stay playable', () => {
  const records = new Map();
  const storage = { getItem: key => records.get(key), setItem: (key, value) => records.set(key, value) };
  for (const { ids } of POKEMON_FAMILIES) {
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
    assert.equal(resolvePokemon(middle, storage, true).id, middle);
    assert.equal(saveEvolution(storage, resolvePokemon(starter, storage), 99), false);
  }
  for (const id of ['2', '3']) assert.deepEqual(resolvePokemon(id, storage), { id, family: null, stage: 0 });
  assert.equal(resolvePokemon('unknown', storage).id, null);
  assert.equal(records.size, 3);
});
