import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { OFFICIAL_FORMS } from '../portal_app/jungle_static/explore-20261005/src/explore/official_form_index.js';

test('all additional Korean Pokédex appearances resolve to local WebP images', () => {
  let appearances = 0;
  for (const [number, forms] of Object.entries(OFFICIAL_FORMS)) {
    assert.ok(Number(number) >= 1 && Number(number) <= 1025);
    for (const [name, index] of forms) {
      assert.ok(name && index >= 2);
      const url = new URL('../portal_app/jungle_static/explore-20261005/assets/pokemon-forms/' + number + '-' + index + '.webp', import.meta.url);
      const header = readFileSync(url).subarray(0, 12);
      assert.equal(header.toString('ascii', 0, 4), 'RIFF');
      assert.equal(header.toString('ascii', 8, 12), 'WEBP');
      appearances++;
    }
  }
  assert.equal(appearances, 296);
  assert.deepEqual(OFFICIAL_FORMS[3].map(([name]) => name), ['메가이상해꽃', '이상해꽃 거다이맥스의 모습']);
});
