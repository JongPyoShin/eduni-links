import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { approach, selectPokemonClips, turnToward } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_motion.js';

test('wild Pokémon turn by the short arc at a bounded speed', () => {
  const start = Math.PI - .05;
  const target = -Math.PI + .05;
  const next = turnToward(start, target, .01);
  assert.ok(next > start);
  assert.ok(next - start <= .0421);
  assert.ok(Math.abs(Math.atan2(Math.sin(target - turnToward(next, target, 1)), Math.cos(target - turnToward(next, target, 1)))) < 1e-8);
});

test('walking weight eases in and out without overshoot', () => {
  const entering = approach(0, 1, .016);
  const stopping = approach(entering, 0, .016);
  assert.ok(entering > 0 && entering < 1);
  assert.ok(stopping > 0 && stopping < entering);
  assert.equal(approach(stopping, 0, 0), stopping);
});

test('locomotion clips are selected from actual local model names', () => {
  for (const [id, walk] of [['1', '001walk'], ['149', 'walk01_loop'], ['160', 'walk01_loop'], ['253', 'bd_walk']]) {
    const path = new URL(`../portal_app/jungle_static/explore-20261005/assets/pokemon/${id}.glb`, import.meta.url);
    const bytes = fs.readFileSync(path);
    const jsonLength = bytes.readUInt32LE(12);
    const model = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString());
    const selected = selectPokemonClips(model.animations);
    assert.ok(selected.walk?.name.endsWith(walk), `${id}: walk clip`);
    assert.ok(selected.idle, `${id}: idle clip`);
  }
});
