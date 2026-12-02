import test from 'node:test';
import assert from 'node:assert/strict';
import { dexFieldNotes } from '../portal_app/jungle_static/explore-20261005/src/explore/dex_field_notes.js';
import { POKEMON_DEX_ENTRIES, pokemonDexEntry } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_dex.js';

test('every field guide has valid measurements, learnable moves and a playable habitat', () => {
  for (const entry of POKEMON_DEX_ENTRIES) {
    const { sizeLabel, moves, habitat } = dexFieldNotes(entry);
    assert.match(sizeLabel, /^키 [\d.]+ m · 몸무게 [\d.]+ kg$/);
    assert.ok(habitat && moves.length >= 1 && moves.length <= 2);
    assert.ok(moves.every(move => move.name && move.type && move.power >= 0));
  }
  const chikorita = dexFieldNotes(pokemonDexEntry('152'));
  assert.equal(chikorita.sizeLabel, '키 0.9 m · 몸무게 6.4 kg');
  assert.equal(chikorita.moves[0].name, '몸통박치기');
});
