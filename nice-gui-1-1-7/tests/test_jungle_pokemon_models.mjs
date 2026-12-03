import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { POKEMON_3D_MODEL_IDS } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_3d_models.js';
import { WILD_ENCOUNTER_POOLS } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_encounters.js';

const modelDirectory = fileURLToPath(new URL('../portal_app/jungle_static/explore-20261005/assets/pokemon/', import.meta.url));

test('3D model manifest matches local GLBs and leaves other species to local portraits', async () => {
  const assets = await readdir(modelDirectory);
  const modelIds = new Set(assets.filter(name => name.endsWith('.glb')).map(name => name.slice(0, -4)));
  assert.deepEqual(modelIds, POKEMON_3D_MODEL_IDS);
  assert.equal(POKEMON_3D_MODEL_IDS.size, 98);
});

test('wild encounters are restricted to species with matching local GLB models', () => {
  for (const pool of Object.values(WILD_ENCOUNTER_POOLS)) {
    assert.ok(pool.length >= 3);
    assert.ok(pool.every(id => POKEMON_3D_MODEL_IDS.has(id)));
  }
});
