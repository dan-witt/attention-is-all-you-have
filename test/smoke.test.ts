import assert from 'node:assert/strict';
import { test } from 'node:test';
import '../src/layers/index.ts';
import type { PolicyName } from '../src/core/types.ts';
import { LAYER_ORDER, allModules, findUpgrade, getModule } from '../src/core/registry.ts';
import { runHeadless } from '../src/headless/run.ts';
import { badNumber } from './helpers.ts';

test('registered layers are consistent', () => {
  assert.deepEqual(allModules().map((m) => m.id), [...LAYER_ORDER]);
  for (const m of allModules()) {
    assert.ok(findUpgrade(m.primary), `${m.id}: primary upgrade ${m.primary} is not declared`);
    for (const u of m.upgrades) {
      assert.ok(u.id.startsWith(`${m.id}.`), `${u.id}: id must start with the layer id`);
      if (u.kind !== 'run') assert.ok(u.currency === m.currency, `${u.id}: wrong currency ${u.currency}`);
    }
    for (const id of Object.keys(m.fixture?.owned ?? {})) assert.ok(findUpgrade(id), `${m.id}: fixture upgrade ${id}`);
  }
});

for (const id of LAYER_ORDER) {
  for (const policy of ['careful', 'greedy', 'careless'] as PolicyName[]) {
    test(`${id} runs ten minutes under the ${policy} policy`, () => {
      const { state } = runHeadless({ seed: 1, from: id, until: id, policy, maxHours: 1 / 6 });
      assert.equal(badNumber(state), null);
      assert.ok(getModule(state.layer));
    });
  }
}
