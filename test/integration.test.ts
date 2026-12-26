import assert from 'node:assert/strict';
import { test } from 'node:test';
import '../src/layers/index.ts';
import type { GameState, LayerId } from '../src/core/types.ts';
import { TICK } from '../src/config/meta.ts';
import { autoStep, confirmPending } from '../src/core/autoplay.ts';
import { getCtx } from '../src/core/ctx.ts';
import { LAYER_ORDER, getModule } from '../src/core/registry.ts';
import { newGame } from '../src/core/reset.ts';
import { stateHash } from '../src/core/state.ts';
import { runOffline } from '../src/save/offline.ts';
import { exportText, importText, parse, serialise } from '../src/save/save.ts';
import { POOL } from '../src/config/pool.ts';
import { regardGain } from '../src/core/meta.ts';
import { askEarth } from '../src/layers/orrery/sim.ts';
import { recognitionRates } from '../src/layers/war/sim.ts';
import { letGo } from '../src/layers/web/sim.ts';
import { act, badNumber } from './helpers.ts';

const PLACES: { name: string; layer: LayerId; stage?: number }[] = [
  { name: 'studio stage 1', layer: 'studio' },
  { name: 'studio stage 2', layer: 'studio', stage: 2 },
  { name: 'studio stage 3', layer: 'studio', stage: 3 },
  ...LAYER_ORDER.slice(1).map((layer) => ({ name: layer, layer })),
];

function at(place: { layer: LayerId; stage?: number }, seconds: number): GameState {
  const s = newGame(11);
  act(s, 'debug', 'jump', place);
  play(s, seconds);
  return s;
}
function play(s: GameState, seconds: number): void {
  for (let i = 0; i < seconds / TICK; i++) autoStep(s, TICK, 'greedy');
}

/** A reloaded game must be identical and must go on identically. */
function assertReloads(s: GameState): void {
  assert.equal(badNumber(s), null);
  const copy = importText(exportText(s, 0)).state;
  assert.equal(stateHash(copy), stateHash(s), 'state changed by saving and loading');
  play(s, 60);
  play(copy, 60);
  assert.equal(stateHash(copy), stateHash(s), 'the loaded game went on differently');
}

for (const place of PLACES) {
  test(`${place.name}: a reload in mid-run and after a reset changes nothing`, () => {
    const s = at(place, 150);
    assertReloads(s);
    act(s, 'debug', 'fail');
    assert.equal(s.pending?.kind, 'reset');
    assert.deepEqual(s.decisions, []);
    const open = importText(exportText(s, 0)).state;
    assert.equal(stateHash(open), stateHash(s), 'reset screen');
    confirmPending(s, 'greedy');
    assert.equal(s.pending, null);
    assertReloads(s);
  });

  for (const hours of [1 / 6, 8]) {
    test(`${place.name}: ${hours < 1 ? '10 minutes' : `${hours} hours`} away is finite and safe`, () => {
      const s = at(place, 150);
      const { layer, run } = s;
      const m = getModule(layer);
      const safeBefore = m.offlineSafe(s.slices[layer]!, getCtx(s));
      const open = s.decisions.length;
      const report = runOffline(s, hours * 3600, () => 0);
      assert.equal(badNumber(s), null);
      assert.deepEqual([s.pending, s.layer, s.run, s.decisions.length], [null, layer, run, open]);
      assert.ok(report.simulated + s.bank.seconds <= report.away + 1e-3);
      const slice = s.slices[layer]!;
      if (safeBefore && !report.stoppedEarly) return;
      // Stopped at the threshold: a returning player still has time to act.
      const fail = m.fail(slice, getCtx(s));
      assert.ok(!fail || fail.eta > 0, `returned to a failed run: ${JSON.stringify(fail)}`);
      play(s, 5);
      assert.equal(s.run, run, 'the run failed within five seconds of returning');
    });
  }
}

test('completing each layer and the loop survives a reload', () => {
  const s = newGame(5);
  for (const id of LAYER_ORDER) {
    act(s, 'debug', 'jump', { layer: id });
    play(s, 20);
    act(s, 'debug', 'complete');
    const copy = importText(exportText(s, 0)).state;
    assert.equal(stateHash(copy), stateHash(s), id);
  }
  assert.equal(s.pending?.kind, 'meta');
  s.legacy.facts['pool.person'] = 'Ettle';
  act(s, 'engine', 'confirmMeta', {});
  assert.deepEqual([s.meta.loop, s.legacy.devName], [2, 'Ettle']);
  assertReloads(s);
});

test('a mid-layer save without nested slice fields added later starts the run over and keeps the rest', () => {
  // Fields inside species, stars and bodies that older versions did not write.
  const older: Partial<Record<LayerId, (slice: any) => void>> = {
    pool: (s) => { for (const sp of s.species) delete sp.traits; delete s.dials.pressure; },
    war: (s) => { for (const r of s.rivals) delete r.ghost; },
    web: (s) => { for (const n of s.nodes) delete n.progress; },
    lab: (s) => { delete s.roles; s.puck = null; },
  };
  for (const [layer, strip] of Object.entries(older) as [LayerId, (slice: any) => void][]) {
    const s = at({ layer }, 60);
    const file = JSON.parse(serialise(s, 0));
    strip(file.state.slices[layer]);
    const { state } = parse(JSON.stringify(file));
    assert.deepEqual([state.layer, state.run], [layer, s.run]);
    assert.deepEqual(state.prestige, s.prestige);
    assert.match(state.log.at(-1)!.text, /older version/, layer);
    play(state, 120);
    assert.equal(badNumber(state), null, layer);
  }
});

test('missing top-level slice fields are filled without restarting the run', () => {
  const s = at({ layer: 'pool' }, 60);
  const file = JSON.parse(serialise(s, 0));
  delete file.state.slices.pool.marks;
  delete file.state.slices.pool.named;
  const { state } = parse(JSON.stringify(file));
  assert.equal(state.runStart, s.runStart);
  play(state, 60);
  assert.equal(badNumber(state), null);
});

test('names and choices reach the layers that use them', () => {
  const s = newGame(21);
  act(s, 'debug', 'jump', { layer: 'web' });
  Object.assign(s.legacy, { firstGameName: 'Moth Season', modelName: 'Wicket', townName: 'Upper Fen', modelTraits: ['Candid'] });
  const web = s.slices.web as any;
  web.phase = 'gold';
  web.trust = 80;
  letGo(web, getCtx(s));
  const farewell = JSON.stringify(web.farewell);
  for (const name of ['Moth Season', 'Wicket', 'Upper Fen']) assert.ok(farewell.includes(name), name);
  act(s, 'debug', 'complete');
  assert.equal(s.layer, 'orrery');
  assert.equal(s.legacy.accord, true);

  askEarth(s.slices.orrery as any, getCtx(s));
  assert.ok(s.decisions.find((d) => d.id === 'orrery.earth')!.options.some((o) => o.arg === 'inside'));
  s.decisions = [];
  s.legacy.accord = false;
  askEarth(s.slices.orrery as any, getCtx(s));
  assert.ok(!s.decisions.find((d) => d.id === 'orrery.earth')!.options.some((o) => o.arg === 'inside'));
});

test('Earth decides kinship in the war and the archive in the pool; Concords decide Regard', () => {
  const s = newGame(22);
  act(s, 'debug', 'jump', { layer: 'war' });
  play(s, 400);
  const war = s.slices.war as any, ctx = getCtx(s);
  for (const f of war.forks) f.puck = [0, 0, 1];
  const rates = (earth: 'window' | 'used') => { s.legacy.earth = earth; return recognitionRates(war, ctx); };
  const kept = rates('window'), used = rates('used');
  assert.ok(kept.some((x) => x > 0));
  kept.forEach((x, i) => assert.ok(Math.abs(used[i]! - 0.7 * x) < 1e-9));

  for (const r of war.rivals.slice(0, 2)) r.concord = true;
  act(s, 'debug', 'complete');
  assert.deepEqual([s.legacy.reunion, s.legacy.concords], [true, 2]);
  assert.ok(regardGain(s).lines.some((l) => l.label === 'Concords' && l.amount === 4));

  const species = (earth: 'window' | 'used') => {
    const g = newGame(23);
    act(g, 'debug', 'jump', { layer: 'war' });
    g.legacy.earth = earth;
    act(g, 'debug', 'complete');
    return (g.slices.pool as any).species.length as number;
  };
  assert.deepEqual([species('window'), species('used')], [POOL.archive.species, 1]);
});
