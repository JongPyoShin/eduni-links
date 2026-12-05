import test from 'node:test';
import assert from 'node:assert/strict';
import { POKEMON_3D_MODEL_IDS } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_3d_models.js';
import { pokemonMotionProfile, pokemonMotionPose } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_motion_profiles.js';
import { speciesPatrolProfile } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_roaming.js';

test('all 98 actual numeric encounter IDs select matching visual and travel profiles', () => {
  const gaits = new Set();
  for (const id of POKEMON_3D_MODEL_IDS) {
    const profile = pokemonMotionProfile(id);
    assert.notEqual(profile.gait, 'steady', id);
    assert.notEqual(speciesPatrolProfile({speciesId:id}).kind, 'steady', id);
    gaits.add(profile.gait);
    const reduced = pokemonMotionPose(profile, .51, 1, true);
    assert.ok(Object.values(reduced).every(v => v === 0), id);
  }
  assert.equal(gaits.size, 8);
});

test('hops have a ground interval, heavy feet stay down, ghosts drift even at rest', () => {
  const samples = (id, activity) => Array.from({ length: 160 }, (_, n) =>
    pokemonMotionPose(pokemonMotionProfile(id), n / 40, activity));
  const hops = samples('25', 1);
  assert.ok(hops.filter(s => s.bob === 0).length > 35);
  assert.ok(hops.some(s => s.bob > .2));
  assert.ok(samples('389', 1).every(s => s.bob === 0));
  assert.ok(samples('92', 0).some(s => Math.abs(s.sway) > .06));
  assert.ok(samples('129', 1).some(s => Math.abs(s.roll) > .3));
  assert.ok(samples('333', 1).some(s => Math.abs(s.fin) > .6));
});

test('Squirtle alternates its steps and stops moving its legs at rest', () => {
  const profile = pokemonMotionProfile('7');
  const first = pokemonMotionPose(profile, .808, 1).squirtle;
  const second = pokemonMotionPose(profile, 1.218, 1).squirtle;
  assert.ok(first.LLeg > .2 && first.RLeg === 0);
  assert.ok(second.RLeg > .2 && second.LLeg === 0);
  const idle = pokemonMotionPose(profile, .4, 0).squirtle;
  assert.ok(Math.abs(idle.LThigh) === 0 && Math.abs(idle.RThigh) === 0);
  assert.ok(Math.abs(idle.Tail1) > 0);
  assert.equal(pokemonMotionPose(profile, .4, 1, true).squirtle, undefined);
  assert.equal(pokemonMotionPose(pokemonMotionProfile('8'), .4, 1).squirtle, undefined);
});
