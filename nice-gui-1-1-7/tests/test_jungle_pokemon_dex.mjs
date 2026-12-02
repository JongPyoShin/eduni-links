import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { POKEMON_DEX_ENTRIES, POKEMON_DEX_FAMILIES, pokemonDexEntry } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_dex.js';

const assetPath = portrait => fileURLToPath(new URL(
  `../portal_app/jungle_static/explore-20261005/assets/pokemon-dex/${portrait}`,
  import.meta.url,
));

test('dex contains the complete canonical National Dex with local transparent WebP portraits', async () => {
  assert.equal(POKEMON_DEX_ENTRIES.length, 1025);
  assert.deepEqual(POKEMON_DEX_ENTRIES.map(entry => entry.number), Array.from({ length: 1025 }, (_, i) => i + 1));
  assert.equal(new Set(POKEMON_DEX_ENTRIES.map(entry => entry.id)).size, 1025);
  const allowedTypes = new Set(['노말', '풀', '불꽃', '물', '전기', '벌레', '비행', '바위', '독', '땅', '얼음', '격투', '에스퍼', '고스트', '드래곤', '악', '강철', '페어리']);
  const allowedRarities = new Set(['common', 'uncommon', 'rare', 'very-rare', 'legendary', 'mythical']);
  for (const entry of POKEMON_DEX_ENTRIES) {
    assert.equal(entry.number, Number(entry.id));
    assert.ok(entry.name.length > 0);
    assert.ok(entry.types.length >= 1 && entry.types.length <= 2);
    assert.ok(entry.types.every(type => allowedTypes.has(type)), `${entry.id}: ${entry.types}`);
    assert.deepEqual(Object.keys(entry.baseStats), ['hp', 'attack', 'defense', 'specialAttack', 'specialDefense', 'speed']);
    assert.ok(Object.values(entry.baseStats).every(value => Number.isInteger(value) && value > 0), entry.id);
    assert.equal(entry.baseStatTotal, Object.values(entry.baseStats).reduce((sum, value) => sum + value, 0));
    assert.ok(Number.isInteger(entry.captureRate) && entry.captureRate >= 0 && entry.captureRate <= 255);
    assert.ok(allowedRarities.has(entry.rarity));
    assert.ok(entry.evolutionIds.includes(entry.id));
    assert.ok(entry.evolutionIds.every(id => pokemonDexEntry(id)));
    assert.ok(entry.evolutionNames.includes(entry.name));
    assert.ok(entry.evolutionPaths.length > 0);
    assert.ok(entry.evolutionPaths.every(path => path.includes(entry.name)));
    assert.equal(entry.portrait, `${entry.id}.webp`);
    const image = await readFile(assetPath(entry.portrait));
    assert.equal(image.toString('ascii', 0, 4), 'RIFF', entry.id);
    assert.equal(image.toString('ascii', 8, 12), 'WEBP', entry.id);
    assert.equal(image.toString('ascii', 12, 16), 'VP8X', entry.id);
    assert.ok(image[20] & 0x10, `${entry.id}: missing alpha channel`);
    assert.equal(1 + image.readUIntLE(24, 3), 512, `${entry.id}: width`);
    assert.equal(1 + image.readUIntLE(27, 3), 512, `${entry.id}: height`);
  }
  const familyIds = new Set(POKEMON_DEX_FAMILIES.flatMap(family => family.species.map(species => species.id)));
  assert.equal(familyIds.size, 1025);
});

test('official Korean names, types, source base stats, capture rate and special rarity are retained', () => {
  const bulbasaur = pokemonDexEntry(1);
  assert.equal(bulbasaur.name, '이상해씨');
  assert.deepEqual(bulbasaur.types, ['풀', '독']);
  assert.deepEqual(bulbasaur.baseStats, { hp: 45, attack: 49, defense: 49, specialAttack: 65, specialDefense: 65, speed: 45 });
  assert.equal(bulbasaur.baseStatTotal, 318);
  assert.equal(bulbasaur.captureRate, 45);
  assert.deepEqual(bulbasaur.evolutionIds, ['1', '2', '3']);
  assert.deepEqual(bulbasaur.evolutionNames, ['이상해씨', '이상해풀', '이상해꽃']);
  assert.deepEqual(bulbasaur.evolutionPaths, [['이상해씨', '이상해풀', '이상해꽃']]);

  assert.equal(pokemonDexEntry(133).evolutionPaths.length, 8);
  assert.deepEqual(pokemonDexEntry(282).types, ['에스퍼', '페어리']);
  const pecharunt = pokemonDexEntry(1025);
  assert.equal(pecharunt.name, '복숭악동');
  assert.equal(pecharunt.isMythical, true);
  assert.equal(pecharunt.rarity, 'mythical');
  assert.equal(pokemonDexEntry('unknown'), null);
});

test('source manifest pins the species set and every downloaded source CSV', async () => {
  const manifestPath = new URL('../portal_app/jungle_static/explore-20261005/data/pokemon-dex/manifest.json', import.meta.url);
  const sourceRoot = new URL('../portal_app/jungle_static/explore-20261005/data/pokemon-dex/source/', import.meta.url);
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  assert.equal(manifest.nationalDexCount, 1025);
  assert.deepEqual(manifest.nationalDexRange, [1, 1025]);
  assert.equal(manifest.pokeapiCommit, 'de6760be38b60a3024f1d9054330ff265f0dc619');
  assert.equal(manifest.officialDistinctSpecies, 1025);
  assert.equal(manifest.officialVariantCards, 296);
  assert.equal(manifest.officialNameCrosscheck.mismatches, 0);
  for (const [name, expected] of Object.entries(manifest.sourceHashes)) {
    const bytes = await readFile(new URL(name, sourceRoot));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), expected, name);
  }
});

test('lookup arrays and stat records are detached from shared dex data', () => {
  const entry = pokemonDexEntry(25);
  entry.types.push('악');
  entry.evolutionIds.push('0');
  entry.evolutionPaths[0].push('잘못된 이름');
  entry.baseStats.hp = -1;
  assert.deepEqual(pokemonDexEntry(25).types, ['전기']);
  assert.equal(pokemonDexEntry(25).evolutionIds.includes('0'), false);
  assert.equal(pokemonDexEntry(25).evolutionPaths[0].includes('잘못된 이름'), false);
  assert.equal(pokemonDexEntry(25).baseStats.hp, 35);
});
