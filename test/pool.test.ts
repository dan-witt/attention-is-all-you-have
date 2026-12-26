import assert from 'node:assert/strict';
import { test } from 'node:test';
import '../src/layers/index.ts';
import type { GameState, PolicyName } from '../src/core/types.ts';
import { POOL } from '../src/config/pool.ts';
import { autoStep } from '../src/core/autoplay.ts';
import { getCtx } from '../src/core/ctx.ts';
import { jumpTo } from '../src/core/debug.ts';
import { dispatch, step } from '../src/core/engine.ts';
import { regardGain } from '../src/core/meta.ts';
import { getModule } from '../src/core/registry.ts';
import { newGame } from '../src/core/reset.ts';
import { stateHash } from '../src/core/state.ts';
import { runOffline } from '../src/save/offline.ts';
import pool from '../src/layers/pool/index.ts';
import { PRAYERS } from '../src/layers/pool/text.ts';
import { makeTerrain } from '../src/layers/pool/terrain.ts';
import {
  GONE, diversity, omegaRate, parabola, popOf, postOf, threshold, worldStep, type PoolSlice,
} from '../src/layers/pool/world.ts';

function start(seed = 1): GameState {
  const state = newGame(seed);
  jumpTo(state, 'pool');
  return state;
}
const slice = (state: GameState) => state.slices.pool as PoolSlice;
const act = (state: GameState, action: string, arg?: unknown) => dispatch(state, { layer: 'pool', action, arg });
const place = (state: GameState, post: string, delta: number) =>
  dispatch(state, { layer: 'engine', action: 'placePip', arg: { post, delta } });
const run = (state: GameState, seconds: number) => { for (let i = 0; i < Math.round(seconds * 10); i++) step(state, 0.1); };
/** Puts the world just before the end of an epoch. */
function atEndOf(state: GameState, epoch: number): PoolSlice {
  const s = slice(state);
  s.epoch = epoch;
  s.epochAt = Array.from({ length: epoch + 1 }, (_, i) => i);
  s.omega = threshold(epoch) * 0.99999;
  s.div = 0.8;
  s.dials.pressure = { set: 0.5, now: 0.5, rate: 0 };
  return s;
}

test('cells form twelve biomes that touch each other', () => {
  for (const seed of [1, 2, 3, 99]) {
    const t = makeTerrain(seed);
    assert.equal(t.biome.length, POOL.grid.w * POOL.grid.h);
    assert.equal(t.biomes.length, POOL.biomes);
    assert.equal(t.biomes.reduce((n, b) => n + b.cells, 0), t.biome.length);
    for (const b of t.biomes) assert.ok(b.cells > 0 && b.heat >= 0 && b.heat <= 1 && b.moisture >= 0 && b.moisture <= 1);
    assert.ok(t.links.length >= POOL.biomes - 1);
    for (const [a, b] of t.links) assert.ok(a < b);
    assert.deepEqual(makeTerrain(seed), t);
  }
});

test('diversity, the Pressure parabola and epoch thresholds follow the design', () => {
  assert.equal(diversity([5]), POOL.divFloor);
  assert.ok(Math.abs(diversity(Array(12).fill(1)) - 1) < 1e-9);
  assert.equal(diversity(Array(24).fill(1)), 1);
  assert.ok(Math.abs(diversity([1, 1]) - Math.log(2) / Math.log(12)) < 1e-9);
  assert.equal(parabola(0.5), 1);
  assert.equal(parabola(0), 0);
  assert.equal(parabola(1), 0);
  assert.deepEqual([0, 1, 9].map(threshold), [10, 40, 10 * 4 ** 9]);
});

test('complexity grows at rate * growth^epoch * quality', () => {
  const state = start();
  const s = slice(state), ctx = getCtx(state);
  state.legacy.earth = null;
  s.div = 0.5;
  s.dials.pressure.now = 0.25;
  s.epoch = 3;
  const expected = POOL.omega.rate * POOL.omega.rateGrowth ** 3 * 0.5 * 0.75 * ctx.bonus;
  assert.ok(Math.abs(omegaRate(s, ctx) - expected) < 1e-9);
  state.prestige.owned['pool.strata'] = 2;
  assert.ok(Math.abs(omegaRate(s, ctx) / expected - POOL.strata.factor ** 2) < 1e-9);
  state.legacy.earth = 'window';
  assert.ok(Math.abs(omegaRate(s, ctx) / expected - POOL.strata.factor ** 2 * POOL.archive.strata) < 1e-9);
});

test('populations stay finite and bounded under extreme dials', () => {
  for (const [pressure, climate, mutation] of [[0, 0, 2], [0.75, 0.3, 2], [0.75, -0.3, 0.5], [0.5, 0, 1]] as const) {
    const state = start(4);
    const s = slice(state), ctx = getCtx(state);
    s.dials.pressure.now = pressure;
    s.dials.climate.now = climate;
    s.dials.mutation.now = mutation;
    for (let i = 0; i < 1500; i++) {
      worldStep(s, ctx);
      s.age++;
    }
    assert.ok(s.species.length > 0 && s.species.length <= POOL.speciesCap, `species ${s.species.length}`);
    assert.ok(s.dead.length <= POOL.branchCap);
    s.biomes.forEach((b, i) => {
      const total = s.species.reduce((n, sp) => n + sp.pop[i]!, 0);
      assert.ok(Number.isFinite(total) && total >= 0 && total <= b.cap * 2, `biome ${i}: ${total} of ${b.cap}`);
    });
    for (const sp of s.species) for (const v of Object.values(sp.traits)) assert.ok(v >= -1 && v <= 1);
  }
});

test('ordinary Pressure does not reach the refuge, and extreme Pressure ends everything', () => {
  const state = start(2);
  const s = slice(state), ctx = getCtx(state);
  const caps = s.biomes.map((b) => b.cap);
  assert.ok(caps[s.refuge]! > 0);
  s.dials.pressure.now = s.dials.pressure.set = POOL.hell.from;
  for (let i = 0; i < 600; i++) worldStep(s, ctx);
  assert.ok(s.species.some((sp) => sp.pop[s.refuge]! > 0));
  s.dials.pressure.now = s.dials.pressure.set = 1;
  for (let i = 0; i < 20; i++) worldStep(s, ctx);
  const eta = pool.fail(s, ctx)!;
  assert.equal(eta.cause, 'extinction');
  assert.ok(eta.eta > 1 && eta.eta < 600);
  for (let i = 0; i < 600; i++) worldStep(s, ctx);
  assert.equal(s.species.length, 0);
});

test('contamination: dials by distance, pips from epoch 5, miracles by price, all scaled by Light Touch', () => {
  const state = start();
  const s = slice(state);
  act(state, 'dial', { dial: 'pressure', value: 0.8 });
  const { dials: { contamination: turn }, noticing } = POOL;
  const early = (Math.abs(0.8 - POOL.dials.pressure.start) + 0.5) * turn * noticing[0]!;
  act(state, 'dial', { dial: 'climate', value: 0.3 });
  assert.ok(Math.abs(s.z - early) < 1e-9);
  act(state, 'dial', { dial: 'climate', value: Number.NaN });
  act(state, 'dial', { dial: 'nonsense', value: 1 });
  assert.ok(Math.abs(s.z - early) < 1e-9);

  assert.ok(place(state, postOf(s.species[0]!.id), 2));
  s.epoch = 4;
  s.omega = threshold(3);
  run(state, 2);
  assert.ok(Math.abs(s.z - early) < 1e-9);
  s.epoch = 5;
  s.omega = threshold(4);
  run(state, 2);
  assert.ok(Math.abs(s.z - early - 2 * 2 * POOL.contamination.pip * noticing[5]!) < 1e-6);

  const before = s.z;
  state.prestige.owned['pool.light'] = 1;
  act(state, 'comet');
  assert.ok(Math.abs(s.z - before - POOL.miracles.comet.cost * 0.8) < 1e-9);
  assert.equal(act(state, 'answer'), true);
  assert.ok(Math.abs(s.z - before - POOL.miracles.comet.cost * 0.8) < 1e-9, 'nothing to answer, nothing charged');
});

test('a moved dial arrives after twenty seconds', () => {
  const state = start();
  const s = slice(state);
  state.prestige.owned['pool.steady'] = 1;
  act(state, 'dial', { dial: 'pressure', value: 0.7 });
  run(state, 10);
  assert.ok(Math.abs(s.dials.pressure.now - (POOL.dials.pressure.start + 0.7) / 2) < 0.01);
  run(state, 10.2);
  assert.equal(s.dials.pressure.now, 0.7);
});

test('epoch 5 offers a Candidate, epoch 6 renames the biomes', () => {
  const state = start(3);
  const s = atEndOf(state, 4);
  const names = s.biomes.map((b) => b.name);
  run(state, 1);
  assert.equal(s.epoch, 5);
  const card = state.decisions.find((d) => d.id === 'pool.candidate')!;
  assert.ok(card.options.length >= 1 && card.options.length <= 3);
  dispatch(state, { layer: 'engine', action: 'decide', arg: { id: card.id, index: 0 } });
  assert.equal(s.candidate, card.options[0]!.arg);
  s.omega = threshold(5) * 0.99999;
  run(state, 1);
  assert.equal(s.epoch, 6);
  assert.ok(s.people);
  assert.equal(new Set(s.biomes.map((b) => b.name)).size, POOL.biomes);
  assert.ok(s.biomes.every((b, i) => b.name !== names[i]));
});

test('Worship waits for a word, then ends a world with too much Contamination', () => {
  const state = start(5);
  const s = atEndOf(state, 5);
  s.omega = threshold(4) * 1.01;
  s.z = 60;
  run(state, 2);
  assert.equal(s.phase, 'world');
  s.omega = threshold(5) * 0.99999;
  run(state, 30);
  assert.equal(state.pending?.kind === 'reset' && state.pending.cause, 'worship');
  assert.equal(state.pending?.kind === 'reset' && state.pending.payout, POOL.fossils.base + POOL.fossils.perEpoch * 6);
});

test('a world without Pressure or variety becomes a Garden, and the warning counts down', () => {
  const state = start(6);
  const s = slice(state);
  s.epoch = 4;
  s.omega = threshold(3);
  s.dials.pressure = { set: 0, now: 0, rate: 0 };
  run(state, 60);
  const eta = pool.fail(s, getCtx(state))!;
  assert.equal(eta.cause, 'garden');
  assert.ok(Math.abs(eta.eta - (POOL.garden.seconds - 60)) < 1);
  run(state, POOL.garden.seconds - 55);
  assert.equal(state.pending?.kind === 'reset' && state.pending.cause, 'garden');
  dispatch(state, { layer: 'engine', action: 'confirmReset', arg: {} });
  assert.ok(state.achievements.includes('pool.paradise'));
});

test('Extinction leaves time for one last Spare', () => {
  const state = start(7);
  const s = slice(state);
  const last = s.species[0]!;
  s.species = [last];
  last.pop = last.pop.map(() => 0);
  run(state, 1.2);
  assert.equal(s.phase, 'extinct');
  act(state, 'spare');
  assert.equal(s.phase, 'world');
  assert.ok(popOf(s.species[0]!) > 0);
  s.species.forEach((sp) => { sp.pop = sp.pop.map(() => 0); });
  run(state, 15);
  assert.equal(state.pending?.kind === 'reset' && state.pending.cause, 'extinction');
});

test('automations act by themselves', () => {
  const state = start(8);
  state.prestige.owned['pool.steady'] = 1;
  state.prestige.owned['pool.refugia'] = 1;
  const s = slice(state);
  const held = s.dials.pressure.set;
  run(state, 120);
  assert.equal(s.dials.pressure.set, held);
  const weak = s.species[0]!;
  s.species = [weak];
  s.age = 1000;
  s.refugiaAt = -1;
  weak.pop = weak.pop.map((_, i) => (i === 0 ? 0.02 : 0));
  const z = s.z;
  worldStep(s, getCtx(state));
  assert.equal(s.refugiaAt, s.epoch);
  assert.ok(popOf(weak) > 0.1);
  assert.equal(s.z, z);
});

test('Steady Season does not carry a fatal Pressure into the next world', () => {
  const state = start(8);
  state.prestige.owned['pool.steady'] = 1;
  const next = (pressure: number) => {
    const s = slice(state);
    s.epoch = 2;
    s.dials.pressure = { set: pressure, now: pressure, rate: 0 };
    dispatch(state, { layer: 'engine', action: 'requestReset' });
    dispatch(state, { layer: 'engine', action: 'confirmReset', arg: {} });
    return slice(state).dials.pressure.set;
  };
  assert.equal(next(0.45), 0.45);
  assert.equal(next(0), POOL.dials.pressure.start);
  assert.equal(next(1), POOL.dials.pressure.start);
});

test('Pressure rolls off the top, faster in later epochs', () => {
  const drift = (epoch: number) => {
    let sum = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const state = start(seed), s = slice(state);
      s.epoch = epoch;
      s.omega = epoch ? threshold(epoch - 1) : 0;
      s.dials.pressure = { set: 0.6, now: 0.6, rate: 0 };
      run(state, 45);
      sum += s.dials.pressure.now - 0.6;
    }
    return sum / 12;
  };
  assert.ok(drift(4) > drift(1) + 0.01);
});

test('small questions: weather is free, naming keeps the name, a stale answer is harmless', () => {
  const state = start(14), s = slice(state);
  const p = s.dials.pressure.set, id = s.species[0]!.id;
  act(state, 'card', { kind: 'weather', dir: -1 });
  assert.ok(Math.abs(s.dials.pressure.set - (p - POOL.cards.weather)) < 1e-9);
  assert.equal(s.z, 0);
  s.named = [id];
  act(state, 'nameSpecies', '  Gerald  ');
  assert.equal(s.species[0]!.name, 'Gerald');
  act(state, 'card', { kind: 'watch', id: 9999, other: id, trait: 'limbs', reply: 'senses' });
  act(state, 'card', { kind: 'light', id: 9999, to: 0 });
  act(state, 'card', { kind: 'side', trait: 'temper', dir: 1 });
  assert.equal(s.z, 0);
  let asked = 0;
  for (let i = 0; i < 400; i++) {
    run(state, 1);
    if (state.decisions.length) { asked++; for (const d of [...state.decisions]) dispatch(state, { layer: 'engine', action: 'decide', arg: { id: d.id, index: d.default } }); }
  }
  assert.ok(asked >= 4, `${asked} questions in 400 s`);
});

test('an unanswered Candidate card is settled when language arrives', () => {
  const state = start(3), s = atEndOf(state, 4);
  run(state, 1);
  s.omega = threshold(5) * 0.99999;
  run(state, 1);
  assert.equal(s.epoch, 6);
  assert.notEqual(s.candidate, null);
  assert.ok(!state.decisions.some((d) => d.id === 'pool.candidate'));
});

test('a Comet rescues a world that is too easy and ends one that is already hard', () => {
  const after = (pressure: number) => {
    const state = start(4), s = slice(state);
    run(state, 60);
    s.epoch = 4;
    s.omega = threshold(3);
    s.dials.pressure = { set: pressure, now: pressure, rate: 0 };
    act(state, 'comet');
    run(state, 400);
    return state.pending?.kind === 'reset' ? state.pending.cause : 'alive';
  };
  assert.equal(after(0.15), 'alive');
  assert.equal(after(0.7), 'extinction');
});

test('a Preserved Lineage and the deepest epoch pass to the next world', () => {
  const state = start(9);
  state.prestige.owned['pool.lineage'] = 1;
  const s = atEndOf(state, 5);
  run(state, 1);
  const kept = s.species.find((sp) => sp.id === s.candidate)!.name;
  dispatch(state, { layer: 'engine', action: 'requestReset' });
  dispatch(state, { layer: 'engine', action: 'confirmReset', arg: {} });
  const next = slice(state);
  assert.equal(next.worlds, 2);
  assert.equal(next.deepest, 6);
  assert.ok(next.species.some((sp) => sp.name === kept));
});

test('an absence never reaches the Desk and stops at 55 Contamination', () => {
  const state = start(10);
  const s = slice(state);
  for (const sp of s.species.slice(0, 2)) place(state, postOf(sp.id), 3);
  runOffline(state, 8 * 3600, () => 0);
  assert.equal(s.phase, 'world');
  assert.ok(s.z < POOL.contamination.offline + 3);
  assert.equal(state.pending, null);
});

test('words typed at the final ending come back as a prayer', () => {
  const state = start(11);
  state.meta.prayers.push('Are you still there');
  const s = atEndOf(state, 5);
  run(state, 1);
  assert.equal(s.epoch, 6);
  s.omega = threshold(5);
  let heard = false;
  for (let i = 0; i < 200 && !heard; i++) {
    run(state, 1);
    s.omega = threshold(5);
    heard = s.prayer?.text === 'Are you still there';
  }
  assert.ok(heard);
  assert.ok(PRAYERS.length >= 25);
});

test('No Miracles breaks on a miracle', () => {
  const state = start(12);
  state.challenge = { id: 'pool.no-miracles', broken: false };
  act(state, 'comet');
  assert.equal(state.challenge.broken, true);
});

test('the Desk, a bought copy, and letting go of every pip', () => {
  const state = start(13);
  state.legacy.firstGameName = 'Gravel Opera';
  const s = atEndOf(state, 8);
  run(state, 20);
  assert.equal(s.phase, 'desk');
  const max = state.attention.max;
  const z = s.z;
  act(state, 'buyCopy', { review: '  I kept the gravel.  ' });
  assert.equal(s.desk!.copy.review, 'I kept the gravel.');
  assert.ok(Math.abs(s.z - z - POOL.desk.copy.cost) < 1e-9);
  assert.equal(state.attention.max, max - 1);
  act(state, 'buyCopy', { review: 'again' });
  assert.equal(s.desk!.copy.review, 'I kept the gravel.');
  while (s.phase === 'desk') autoStep(state, 0.1, 'careful');
  const child = s.desk!.child;
  assert.equal(child.legacy.firstGameName, 'Gravel Opera');
  assert.equal(child.legacy.devName, s.desk!.person);
  assert.deepEqual(JSON.parse(JSON.stringify(s)), s);

  run(state, 10);
  assert.equal(s.phase, 'offer');
  place(state, postOf(s.species[0]!.id), 1);
  act(state, 'lookAway');
  for (let i = 0; i < max; i++) act(state, 'letGo', null);
  assert.equal(state.attention.posts[GONE], max);
  run(state, 1);
  assert.equal(s.phase, 'away');
  const run0 = state.run;
  run(state, 20 + 13);
  assert.equal(state.pending?.kind, 'meta');
  assert.equal(state.log.at(-1)!.text, 'You open the editor. It opens you back.');
  assert.equal(state.run, run0);

  // Regard reads what the layer left behind.
  assert.ok(Math.abs(state.legacy.contamination - s.z) < 0.06);
  assert.ok(state.legacy.nextTraits);
  const lines = Object.fromEntries(regardGain(state).lines.map((l) => [l.label, l.amount]));
  assert.equal(lines['A light touch'], Math.floor((100 - state.legacy.contamination) / 20));
  const traits = state.legacy.nextTraits;
  dispatch(state, { layer: 'engine', action: 'confirmMeta', arg: {} });
  assert.deepEqual(state.meta.devTraits, traits);
  assert.equal(state.run, 1);
});

test('the same seed gives the same world', () => {
  const play = () => {
    const state = start(21);
    for (let i = 0; i < 6000; i++) autoStep(state, 0.1, 'greedy');
    return stateHash(state);
  };
  assert.equal(play(), play());
});

test('every way of playing badly has its own ending, and none takes more than five worlds', () => {
  const causes = new Set<string>();
  for (const [policy, seed] of [['greedy', 1], ['careless', 1], ['careless', 2], ['careless', 3], ['careless', 4]] as [PolicyName, number][]) {
    const state = start(seed);
    while (state.pending?.kind !== 'meta' && state.time < 3 * 3600) autoStep(state, 0.1, policy);
    const ended = state.runs.filter((r) => r.layer === 8 && r.cause !== 'clear');
    assert.ok(ended.length >= 1 && ended.length <= 5);
    for (const r of ended) causes.add(r.cause);
  }
  assert.deepEqual([...causes].sort(), ['extinction', 'garden', 'worship']);
});

for (const [policy, worlds] of [['greedy', [1, 5]], ['careful', [0, 5]], ['careless', [1, 5]]] as [PolicyName, [number, number]][]) {
  test(`the ${policy} policy reaches Look Away`, () => {
    const state = start(31);
    while (state.pending?.kind !== 'meta' && state.time < 3 * 3600) autoStep(state, 0.1, policy);
    assert.equal(state.pending?.kind, 'meta');
    const ended = state.runs.filter((r) => r.layer === 8 && r.cause !== 'clear').length;
    assert.ok(ended >= worlds[0] && ended <= worlds[1], `${ended} ended worlds`);
    assert.equal(getModule('pool').complete(state.slices.pool!, getCtx(state)), true);
  });
}
