import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { TICK } from '../src/config/meta.ts';
import { child } from '../src/core/autoplay.ts';
import { getCtx } from '../src/core/ctx.ts';
import { step } from '../src/core/engine.ts';
import { format, formatTime } from '../src/core/format.ts';
import { getModule, register } from '../src/core/registry.ts';
import { newGame } from '../src/core/reset.ts';
import { stateHash } from '../src/core/state.ts';
import { runHeadless } from '../src/headless/run.ts';
import { act, installStubs, run, slice } from './helpers.ts';

beforeEach(installStubs);

test('same seed and dispatches give the same state hash', () => {
  const play = (seed: number) => {
    const s = newGame(seed);
    act(s, 'engine', 'placePip', { post: 'studio.work', delta: 2 });
    for (let i = 0; i < 300; i++) {
      if (i % 50 === 0) act(s, 'studio', 'work');
      getCtx(s).rng.next();
      step(s, TICK);
    }
    return stateHash(s);
  };
  assert.equal(play(7), play(7));
  assert.notEqual(play(7), play(8));
});

test('every() fires once per period and counts periods in coarse steps', () => {
  const s = newGame(1);
  let n = 0;
  for (let i = 0; i < 100; i++) { step(s, TICK); n += getCtx(s).every(1); }
  assert.equal(n, 10);
  step(s, 5);
  assert.equal(getCtx(s).every(1), 5);
});

test('pips respect the maximum, post limits, delay and holds', () => {
  const s = newGame(1);
  assert.equal(act(s, 'engine', 'placePip', { post: 'studio.nowhere', delta: 1 }), false);
  act(s, 'engine', 'placePip', { post: 'studio.rest', delta: 9 });
  assert.equal(s.attention.posts['studio.rest'], 2);
  act(s, 'engine', 'placePip', { post: 'studio.work', delta: 9 });
  assert.equal(getCtx(s).freePips, 0);

  assert.equal(getCtx(s).holdPips(5, 'Envoy', { from: 'studio.rest' }), true);
  assert.equal(getCtx(s).pips('studio.rest'), 1);
  assert.equal(getCtx(s).maxPips, 2);
  run(s, 5.2);
  assert.equal(getCtx(s).pips('studio.rest'), 2);
  assert.equal(getCtx(s).maxPips, 3);

  const base = getModule('studio');
  register({ ...base, posts: () => [{ id: 'studio.far', label: 'Far', delay: 2 }] });
  const far = newGame(1);
  act(far, 'engine', 'placePip', { post: 'studio.far', delta: 1 });
  assert.deepEqual([getCtx(far).pips('studio.far'), getCtx(far).pipsPlaced('studio.far')], [0, 1]);
  run(far, 2.1);
  assert.equal(getCtx(far).pips('studio.far'), 1);
});

test('upgrades charge the right wallet and stop at cost, max and count', () => {
  const s = newGame(1);
  assert.equal(act(s, 'engine', 'buy', { id: 'studio.tool' }), false);
  slice(s).units = 75;
  act(s, 'engine', 'buy', { id: 'studio.tool', count: 'max' }); // 10 + 20 + 40
  assert.equal(slice(s).owned['studio.tool'], 3);
  assert.equal(slice(s).units, 5);

  s.prestige.lessons = 10;
  act(s, 'engine', 'buy', { id: 'studio.auto', count: 10 });
  assert.deepEqual([s.prestige.owned['studio.auto'], s.prestige.lessons], [1, 9]);
  act(s, 'engine', 'buy', { id: 'pip.4' });
  assert.equal(s.attention.max, 4);
  s.prestige.precepts = 100;
  assert.equal(act(s, 'engine', 'buy', { id: 'lab.auto' }), false);
});

test('a failed run waits for confirmation, then pays, archives and buys before init', () => {
  const s = newGame(1);
  act(s, 'engine', 'placePip', { post: 'studio.rest', delta: 1 });
  run(s, 41);
  assert.equal(s.pending?.kind, 'reset');
  const frozen = s.time;
  run(s, 1);
  assert.equal(s.time, frozen);
  assert.equal(act(s, 'engine', 'cancelReset'), false);
  act(s, 'engine', 'confirmReset', { buy: ['studio.primary', 'studio.primary'] }); // 2 of 4, then 3.2 does not fit
  assert.equal(s.pending, null);
  assert.equal(s.run, 2);
  assert.equal(s.prestige.lessons, 2);
  assert.equal(s.prestige.owned['studio.primary'], 1);
  assert.equal(slice(s).units, 0);
  assert.equal(s.attention.posts['studio.rest'], 1);
  assert.equal(s.ghosts.length, 1);
  assert.deepEqual([s.ghosts[0]!.runNumber, s.ghosts[0]!.kind, s.ghosts[0]!.layer], [1, 'scavengers', 1]);
  assert.ok(s.log.some((l) => l.text === 'run 0001 archived.'));
});

test('voluntary resets can be cancelled and leave hobbyists', () => {
  const s = newGame(1);
  act(s, 'engine', 'requestReset');
  act(s, 'engine', 'cancelReset');
  assert.deepEqual([s.pending, s.run], [null, 1]);
  act(s, 'engine', 'requestReset');
  act(s, 'engine', 'confirmReset');
  assert.equal(s.ghosts[0]!.kind, 'hobbyists');
});

test('the fourth reset of a layer grants a free primary level', () => {
  const s = newGame(1);
  for (let i = 1; i <= 4; i++) {
    assert.equal(getCtx(s).owned('studio.primary'), 0);
    act(s, 'engine', 'requestReset');
    act(s, 'engine', 'confirmReset');
  }
  assert.equal(getCtx(s).owned('studio.primary'), 1);
});

test('decisions dispatch the chosen option and time out to the default', () => {
  const s = newGame(1);
  const spec = {
    id: 'x', title: '', body: '', timeout: 2, default: 0,
    options: [{ label: 'no' }, { label: 'yes', action: 'gift', arg: 50 }],
  };
  assert.equal(getCtx(s).pushDecision(spec), true);
  assert.equal(getCtx(s).pushDecision(spec), false);
  act(s, 'engine', 'decide', { id: 'x', index: 1 });
  assert.equal(slice(s).units, 50);
  getCtx(s).pushDecision({ ...spec, default: 1 });
  run(s, 2.1);
  assert.equal(s.decisions.length, 0);
  assert.ok(slice(s).units > 100);
});

test('decisions can be withdrawn, and none stay open behind a reset or a clear', () => {
  const s = newGame(1);
  const push = (id: string) => getCtx(s).pushDecision({ id, title: '', body: '', default: 0, options: [{ label: 'yes', action: 'gift', arg: 50 }] });
  for (const id of ['a', 'b', 'c', 'd']) push(id);
  assert.equal(getCtx(s).clearDecisions('b'), 1);
  assert.equal(getCtx(s).clearDecisions((d) => d.id > 'c'), 1);
  assert.deepEqual(s.decisions.map((d) => d.id), ['a', 'c']);
  assert.equal(slice(s).units, 0);
  act(s, 'engine', 'requestReset');
  assert.deepEqual(s.decisions, []);
  act(s, 'engine', 'cancelReset');
  push('a');
  assert.equal(getCtx(s).clearDecisions(), 1);
  push('a');
  getCtx(s).advanceStage(0);
  assert.deepEqual(s.decisions, []);
});

test('a layer can keep the pips of some posts through a reset', () => {
  register({ ...getModule('studio'), keepPosts: (_ctx, post) => post === 'studio.rest' });
  const s = newGame(1);
  act(s, 'engine', 'placePip', { post: 'studio.rest', delta: 1 });
  act(s, 'engine', 'placePip', { post: 'studio.work', delta: 2 });
  act(s, 'engine', 'requestReset');
  act(s, 'engine', 'confirmReset');
  assert.deepEqual(s.attention.posts, { 'studio.rest': 1 });
});

test('preferences and the names of the last loop reach the next one', () => {
  const s = newGame(1);
  const ctx = getCtx(s);
  ctx.setPref('studio.minQ', 0.8);
  assert.deepEqual([ctx.pref('studio.minQ', 0.5), ctx.pref('studio.minQ', 'text'), ctx.pref('studio.other', true)], [0.8, 'text', true]);
  assert.equal(s.meta.inherited, null);
  Object.assign(s.legacy, { devName: 'Sam', firstGameName: 'Bees', facts: { 'pool.person': 'Ettle', 'pool.people': 'the Onn' } });
  s.meta.prayers.push('hello');
  s.pending = { kind: 'meta', regard: { total: 0, lines: [] } };
  act(s, 'engine', 'confirmMeta', {});
  assert.equal(ctx.pref('studio.minQ', 0.5), 0.8);
  assert.equal(ctx.message, 'hello');
  assert.deepEqual([ctx.inherited?.person, ctx.inherited?.people, ctx.inherited?.devName, ctx.inherited?.firstGameName, ctx.inherited?.species],
    ['Ettle', 'the Onn', 'Sam', 'Bees', '']);
  assert.deepEqual([s.legacy.devName, s.legacy.firstGameName], ['Ettle', '']);
});

test('a full loop reaches the meta screen; Look Away keeps automations, ghosts and Regard', () => {
  const { state: s, reached } = runHeadless({ seed: 3, policy: 'greedy', until: 'meta', maxHours: 1 });
  assert.ok(reached);
  assert.equal(s.completed.length, 6);
  s.prestige.owned = { 'studio.auto': 1, 'studio.primary': 5, 'pip.4': 1 };
  s.legacy.nextTraits = { limbs: 0.7, lifespan: 0, sociality: 0.6, senses: 0, temper: 0 };
  const regard = s.meta.regard;
  assert.ok(regard >= 10);
  act(s, 'engine', 'unlockVariation', { id: 'winter' });
  act(s, 'engine', 'confirmMeta', { variations: ['winter', 'silence'] });
  assert.deepEqual([s.layer, s.run, s.meta.loop, s.meta.regard], ['studio', 1, 2, regard - 3]);
  assert.deepEqual(s.prestige.owned, { 'studio.auto': 1 });
  assert.deepEqual(s.meta.variations, ['winter']);
  assert.equal(s.attention.max, 4); // 3 plus the sociality pip
  assert.equal(s.meta.devTraits.limbs, 0.7);
  assert.equal(s.meta.past.length, 1);
});

test('a child instance plays itself and stops when its layer completes', () => {
  const kid = child.create('studio', 5);
  for (let i = 0; i < 6000 && !kid.completed.length; i++) child.step(kid, TICK);
  assert.deepEqual([kid.layer, kid.completed], ['studio', ['studio']]);
  const t = kid.time;
  child.step(kid, TICK);
  assert.equal(kid.time, t);
});

test('formatting', () => {
  assert.deepEqual([0, 5, 12.345, 999.6, 1234, 999_999, 2.5e15, 1e18, -1500].map(format),
    ['0', '5', '12.3', '1.00K', '1.23K', '1.00M', '2.50Qa', '1.00e18', '-1.50K']);
  assert.equal(formatTime(100), '1 m 40 s');
});
