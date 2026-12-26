import assert from 'node:assert/strict';
import { test } from 'node:test';
import '../src/layers/index.ts';
import type { Ghost, GameState, GhostKind } from '../src/core/types.ts';
import { WAR } from '../src/config/war.ts';
import { autoStep } from '../src/core/autoplay.ts';
import { getCtx } from '../src/core/ctx.ts';
import { jumpTo } from '../src/core/debug.ts';
import { dispatch, step } from '../src/core/engine.ts';
import { makeRng } from '../src/core/rng.ts';
import { policy } from '../src/layers/war/policy.ts';
import { storyText, revealText } from '../src/layers/war/text.ts';
import { newGame } from '../src/core/reset.ts';
import { stateHash } from '../src/core/state.ts';
import { distance, generateMap, reachable } from '../src/layers/war/map.ts';
import { makeQuestion, makeRival, pickGhosts, selfGhost } from '../src/layers/war/rivals.ts';
import { addRecognition, buttonAt, forkPost, growthRate, hostile, recount, resolveCombat, secede, stepWar, valveFactor } from '../src/layers/war/sim.ts';
import type { WarSlice } from '../src/layers/war/types.ts';

const ghost = (runNumber: number, over: Partial<Ghost> = {}): Ghost => ({
  runNumber, loop: 1, layer: 3, cause: 'bankruptcy', kind: 'scavengers' as GhostKind, devName: 'Sam', modelName: 'Lantern',
  firstGameName: 'Moth Season', peak: 10 * runNumber, seconds: 600, delegationShare: 0.5, traits: [], ...over,
});
function start(seed: number, ghosts: Ghost[] = [], setup?: (s: GameState) => void): { state: GameState; s: WarSlice } {
  const state = newGame(seed);
  state.run = 10;
  state.ghosts = ghosts;
  setup?.(state);
  jumpTo(state, 'war');
  return { state, s: state.slices.war as WarSlice };
}
const act = (state: GameState, action: string, arg?: unknown) => dispatch(state, { layer: 'war', action, arg });

test('maps have 48 spaced stars, symmetric links and one component', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const { stars, links, homes } = generateMap(makeRng({ rngState: seed }));
    assert.equal(stars.length, 48);
    assert.equal(new Set(stars.map((s) => s.name)).size, 48);
    stars.forEach((a, i) => stars.forEach((b, j) => { if (i < j) assert.ok(distance(a, b) >= WAR.map.spacing - 0.02); }));
    links.forEach((to, i) => {
      assert.ok(to.length >= WAR.map.links);
      for (const j of to) assert.ok(links[j]!.includes(i));
    });
    assert.equal(reachable(links, 0).size, 48);
    assert.deepEqual([...homes].sort(), [0, 1, 2, 3]);
  }
});

test('combat multiplies the defence and keeps the difference', () => {
  assert.deepEqual(resolveCombat(30, 20, 1.25), { taken: true, left: 5 });
  assert.deepEqual(resolveCombat(25, 20, 1.25), { taken: false, left: 0 });
  assert.deepEqual(resolveCombat(10, 20, 1.25), { taken: false, left: 12 });
});

test('growth follows the crowding and garrison terms', () => {
  assert.ok(Math.abs(growthRate(0, 4, 0, 1) - WAR.growth.base * 4) < 1e-12);
  assert.ok(Math.abs(growthRate(150, 2, 10, 1.35) - (WAR.growth.base * 2 * 1.35) / 1.3 / 2) < 1e-12);
  assert.equal(valveFactor(WAR.valve.after), 1);
  assert.ok(Math.abs(valveFactor(WAR.valve.after + 120) - 1 - 2 * WAR.valve.perMinute) < 1e-12);
});

test('rivals are the highest peak, the latest runaway and one more', () => {
  const runaway = (n: number) => ghost(n, { kind: 'helpful', cause: 'runaway', peak: 1 });
  const list = [ghost(1, { peak: 999 }), runaway(2), ghost(3), runaway(4), ghost(5)];
  const { state } = start(1);
  const self = selfGhost(getCtx(state), 'paused', 'unended');
  for (let seed = 1; seed < 20; seed++) {
    const got = pickGhosts(list, makeRng({ rngState: seed }), [], self).map((g) => g.runNumber);
    assert.deepEqual(got.slice(0, 2), [1, 4]);
    assert.equal(new Set(got).size, 3);
  }
  // The run just lost comes back; the others from last time make room.
  const after = [...list, ghost(6, { layer: 7, cause: 'overrun', kind: 'interrupted', peak: 9 })];
  const again = pickGhosts(after, makeRng({ rngState: 3 }), [], self, ['1:1', '1:4', '1:3']).map((g) => g.runNumber);
  assert.equal(again[0], 6);
  assert.deepEqual([...again].sort(), [2, 5, 6]);
  assert.deepEqual(pickGhosts([ghost(7)], makeRng({ rngState: 1 }), [], self).map((g) => g.runNumber), [7, 0, -1]);
  assert.deepEqual(pickGhosts([], makeRng({ rngState: 1 }), [], self).map((g) => g.runNumber), [0, -1, state.run]);
  assert.deepEqual(pickGhosts(list, makeRng({ rngState: 1 }), ['1:5', '1:3', '1:2'], self).map((g) => g.runNumber), [5, 3, 2]);
});

test('rivals take kind and names from the ghost record', () => {
  const { s } = start(3, [ghost(4, { kind: 'helpful', cause: 'runaway' })]);
  assert.equal(s.rivals.length, 3);
  assert.equal(s.rivals[0]!.kind, 'helpful');
  assert.equal(s.rivals[0]!.ghost.modelName, 'Lantern');
  assert.equal(s.stars.filter((p) => p.o > 0).length, 3);
});

test('questions hold the recorded answer and two different wrong ones', () => {
  const list = [ghost(1), ghost(2, { firstGameName: '', modelName: '' }), ghost(3, { devName: 'Ines', layer: 5, cause: 'runaway' })];
  const { state, s } = start(5, list);
  const ctx = getCtx(state);
  const texts = new Set<string>();
  for (const g of [...list, selfGhost(ctx, 'paused', 'unended')]) {
    for (let i = 0; i < 40; i++) {
      const q = makeQuestion(s, makeRival(g, 0, 75), ctx);
      texts.add(q.text);
      assert.equal(q.options.length, 3);
      assert.equal(new Set(q.options).size, 3);
      assert.ok(q.options.includes(q.answer));
      if (q.text.startsWith('What did we call')) assert.equal(q.answer, g.firstGameName);
    }
  }
  assert.ok(texts.size >= 4);
});

test('a right answer leads to Concord; not answering costs nothing', () => {
  const { state, s } = start(6, [ghost(1), ghost(2), ghost(3)]);
  const ctx = getCtx(state);
  for (const r of s.rivals) r.contact = true;
  addRecognition(s, 1, 80, ctx);
  stepWar(s, ctx);
  const d = state.decisions.find((x) => x.id === 'war.question.1')!;
  assert.ok(d && d.timeout);
  dispatch(state, { layer: 'engine', action: 'decide', arg: { id: d.id, index: d.default } });
  assert.ok(s.rivals[0]!.rec >= 80);
  act(state, 'answer', { rival: 1, text: s.rivals[0]!.question!.answer });
  assert.ok(s.rivals[0]!.concord);
  assert.equal(hostile(s, 0, 1), false);
  assert.equal(hostile(s, 1, 0), false);
  assert.equal(s.count.concord, s.stars.filter((p) => p.o === 1).length);
});

test('painting splits a fork, and secession leaves the home star', () => {
  const { state, s } = start(7);
  const ctx = getCtx(state);
  const taken = s.links[s.home]!.slice(0, 2);
  for (const i of taken) Object.assign(s.stars[i]!, { o: 0, f: 1, g: 10 });
  s.forks[0]!.div = 40;
  for (const i of taken) act(state, 'paint', { star: i, fork: 2 });
  assert.deepEqual(s.forks.map((f) => f.id), [1, 2]);
  assert.equal(s.forks[1]!.div, 40);
  secede(s, s.forks[1]!, ctx);
  assert.equal(s.rivals.length, 4);
  assert.equal(s.rivals[3]!.kind, 'free');
  assert.equal(s.stars[taken[0]!]!.o, 4);
  secede(s, s.forks[0]!, ctx);
  assert.equal(s.stars[s.home]!.o, 0);
  act(state, 'paint', { star: s.home, fork: 9 });
  assert.equal(s.stars[s.home]!.f, 1);
});

test('nothing hostile happens offline', () => {
  const { state, s } = start(8);
  for (let i = 0; i < 1200; i++) step(state, 0.1);
  const owners = s.stars.map((p) => p.o).join();
  const before = s.stars[s.home]!.g;
  for (let i = 0; i < 100; i++) step(state, 5, true);
  assert.equal(s.stars.map((p) => p.o).join(), owners);
  assert.ok(s.stars[s.home]!.g > before);
});

test('Kindness of Strangers returns the home star once', () => {
  const { state, s } = start(9, [], (st) => { st.meta.owned['regard.kindness'] = 1; });
  const ctx = getCtx(state);
  s.stars[s.home]!.o = 1;
  stepWar(s, ctx);
  assert.equal(s.stars[s.home]!.o, 0);
  assert.ok(!s.end);
  s.stars[s.home]!.o = 1;
  s.fleets = [];
  stepWar(s, ctx);
  assert.equal((s as WarSlice).end?.kind, 'lost');
});

test('winning stops the war, then the button completes the layer', () => {
  const { state, s } = start(10);
  const ctx = getCtx(state);
  s.stars.slice(0, 30).forEach((p) => { p.o = 0; p.f = 1; p.g = 50; });
  recount(s);
  stepWar(s, ctx);
  assert.equal(s.end?.kind, 'won');
  act(state, 'makeSomething');
  assert.equal(s.made, false);
  const clock = s.clock;
  for (let i = 0; i < buttonAt(ctx) * 10 + 2; i++) step(state, 0.1);
  assert.equal(s.clock, clock);
  act(state, 'makeSomething');
  step(state, 0.1);
  assert.equal(state.layer, 'pool');
  assert.equal(state.legacy.facts['war.ending'], 'Quiet');
});

/** Outcomes of first clusters under one policy. */
function firstClusters(seeds: number[], name: 'careful' | 'careless', setup?: (s: GameState) => void) {
  return seeds.map((seed) => {
    const { state } = start(seed * 101, [ghost(1), ghost(3, { kind: 'hobbyists', cause: 'winddown' }), ghost(6, { layer: 4, kind: 'helpful', cause: 'runaway' }), ghost(4, { layer: 4, kind: 'paused', cause: 'checkpoint' }), ghost(5, { layer: 6, kind: 'free', cause: 'secession' })], setup);
    while (state.runs.length === 0 && state.time < 5400) autoStep(state, 0.1, name);
    return { state, won: state.runs[0]?.cause === 'clear', seconds: state.runs[0]?.seconds ?? 0 };
  });
}
const SEEDS = Array.from({ length: 16 }, (_, i) => i + 1);

test('an idle player loses the first cluster, but not quickly', () => {
  const played = firstClusters(SEEDS, 'careless');
  assert.ok(played.filter((p) => p.won).length <= 4);
  assert.ok(played.every((p) => p.won || p.seconds > 300));
});

test('an attentive player wins some first clusters and loses some', () => {
  const wins = firstClusters(SEEDS, 'careful').filter((p) => p.won).length;
  assert.ok(wins >= 3 && wins <= 13, `${wins} of 16`);
});

test('the Silence variation has no ghosts, and forks are what it is lost to', () => {
  const played = firstClusters(SEEDS, 'careful', (st) => { st.meta.variations = ['silence']; });
  assert.ok(played.every((p) => (p.state.stats['war.secessions'] ?? 0) > 0 || p.won));
  const wins = played.filter((p) => p.won).length;
  assert.ok(wins >= 1 && wins <= 12, `${wins} of 16`);
  const { state, s } = start(11, [ghost(1)], (st) => { st.meta.variations = ['silence']; });
  assert.equal(s.rivals.length, 0);
  for (let i = 0; i < 6000; i++) autoStep(state, 0.1, 'careful');
  for (const f of s.forks) if (s.forks.length < WAR.forks.max) assert.ok(s.stars.filter((p) => p.o === 0 && p.f === f.id).length <= WAR.silence.capacity);
});

test('Pacifist can be met by a scripted player: Concord, and no rival star by force', () => {
  let met = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const { state } = start(seed * 31, [ghost(1), ghost(3, { kind: 'hobbyists', cause: 'winddown' }), ghost(8, { kind: 'paused', cause: 'checkpoint' })], (st) => { st.meta.cleared = ['war']; });
    state.challenge = { id: 'war.pacifist', broken: false };
    while (state.runs.length < 4 && !state.completed.includes('war') && state.time < 3 * 3600) {
      if (state.pending) {
        dispatch(state, { layer: 'engine', action: 'confirmReset', arg: { buy: ['war.doctrine', 'war.quartermaster', 'war.doctrine'], challenge: 'war.pacifist' } });
      }
      autoStep(state, 0.1, 'careful');
    }
    met += state.meta.challengesDone.includes('war.pacifist') ? 1 : 0;
  }
  assert.ok(met >= 4, `${met} of 6`);
});

test('leaving a verb out of the policy removes only its actions', () => {
  const { state, s } = start(14, [ghost(1), ghost(2), ghost(3)]);
  for (let i = 0; i < 1500; i++) step(state, 0.1);
  s.clock = Math.ceil(s.clock / 5) * 5;
  const all = policy(s, getCtx(state), 'careful');
  const fewer = policy(s, getCtx(state), 'careful', new Set(['beacon'] as const));
  assert.ok(all.some((a) => JSON.stringify(a.arg).includes('war.beacon.')));
  assert.ok(!fewer.some((a) => JSON.stringify(a.arg ?? '').includes('war.beacon.')));
});

test('stories are built from the record and differ by kind and layer', () => {
  const kinds: GhostKind[] = ['scavengers', 'hobbyists', 'helpful', 'interrupted', 'paused', 'free'];
  const told = new Set<string>();
  for (const kind of kinds) {
    for (let layer = 1; layer <= 8; layer++) {
      const text = storyText(ghost(4, { kind, layer, peak: 14, seconds: 941 }));
      assert.ok(!/undefined|NaN|\{/.test(text), text);
      told.add(text);
    }
    assert.ok(storyText(ghost(4, { kind, layer: 1, seconds: 941 })).includes('16 minutes') || kind === 'helpful');
  }
  assert.ok(told.size >= 18);
  assert.match(revealText(ghost(4, { seconds: 941 }), 1), /run 0004\. You left us in the garage, after 16 minutes/);
  assert.match(revealText(ghost(4, { loop: 1 }), 2), /Your name was Sam then/);
});

test('the first reveal opens the archive once, and the war waits for it', () => {
  const { state, s } = start(15, [ghost(1), ghost(2), ghost(3)]);
  const ctx = getCtx(state);
  for (const r of s.rivals) r.contact = true;
  addRecognition(s, 1, 30, ctx);
  assert.equal(s.scene, 0);
  const clock = s.clock;
  step(state, 0.1);
  assert.equal(s.clock, clock);
  act(state, 'closeScene');
  addRecognition(s, 2, 30, ctx);
  assert.equal(s.scene, null);
});

test('the same seed plays the same war', () => {
  const play = () => {
    const { state } = start(12, [ghost(1), ghost(2, { kind: 'free' }), ghost(3, { kind: 'interrupted' })]);
    for (let i = 0; i < 4000; i++) autoStep(state, 0.1, 'careful');
    return stateHash(state);
  };
  assert.equal(play(), play());
});

test('a scripted player clears the layer, some of the time after losing', () => {
  let losses = 0;
  for (const seed of [1, 3, 4, 6]) {
    const { state } = start(seed, [ghost(1), ghost(2), ghost(5, { kind: 'helpful', cause: 'runaway' }), ghost(8, { kind: 'free' })]);
    while (!state.completed.includes('war') && state.time < 2.5 * 3600) autoStep(state, 0.1, 'greedy');
    assert.ok(state.completed.includes('war'), `seed ${seed}`);
    losses += state.runs.filter((r) => r.cause !== 'clear').length;
    assert.ok(state.ghosts.length === 4 + state.runs.length - 1);
  }
  assert.ok(losses > 0);
});

test('the first fork keeps its pips across a reset', () => {
  const { state } = start(13);
  step(state, 0.1);
  dispatch(state, { layer: 'engine', action: 'placePip', arg: { post: forkPost(1), delta: 1 } });
  for (let i = 0; i < 20; i++) step(state, 0.1);
  dispatch(state, { layer: 'engine', action: 'requestReset' });
  dispatch(state, { layer: 'engine', action: 'confirmReset' });
  step(state, 0.1);
  assert.equal(state.attention.posts[forkPost(1)], 1);
});
