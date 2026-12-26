import assert from 'node:assert/strict';
import { test } from 'node:test';
import '../src/layers/index.ts';
import type { GameState, PolicyName } from '../src/core/types.ts';
import { STUDIO as C } from '../src/config/studio.ts';
import { autoStep, child } from '../src/core/autoplay.ts';
import { getCtx } from '../src/core/ctx.ts';
import { jumpTo } from '../src/core/debug.ts';
import { dispatch, step } from '../src/core/engine.ts';
import { getModule } from '../src/core/registry.ts';
import { newGame } from '../src/core/reset.ts';
import { stateHash } from '../src/core/state.ts';
import { runHeadless } from '../src/headless/run.ts';
import { runOffline } from '../src/save/offline.ts';
import {
  CLOUD, FAN, LOCAL, assess, cardLeft, floodFactor, heatMap, overheadOf, rates, releaseValue, repTarget, resplit, sparkFactor,
  slotCount, thermalFactor, trueQuality, type Rig, type StudioSlice,
} from '../src/layers/studio/model.ts';
import { startProject } from '../src/layers/studio/sim.ts';
import { gameTitle, reviewText, tagsOf } from '../src/layers/studio/text.ts';

const near = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps * Math.max(1, Math.abs(b)), `${a} is not ${b}`);
const slice = (g: GameState) => g.slices.studio as StudioSlice;
const act = (g: GameState, action: string, arg?: unknown) => dispatch(g, { layer: 'studio', action, arg });
const engine = (g: GameState, action: string, arg?: unknown) => dispatch(g, { layer: 'engine', action, arg });
const run = (g: GameState, seconds: number) => { for (let i = 0; i < Math.round(seconds * 10); i++) step(g, 0.1); };
const pip = (g: GameState, post: string, delta = 1) => engine(g, 'placePip', { post: `studio.${post}`, delta });
function at(stage: number, seed = 1): GameState {
  const g = newGame(seed);
  if (stage > 1) jumpTo(g, 'studio', stage);
  return g;
}

test('shipping pays the formula and moves reputation', () => {
  near(releaseValue(120, 0.8, 1.5, 0.5, 2), 2 * 120 ** 1.15 * 0.64 * 1.5 * 0.5 * 2);
  near(repTarget(0.75), 1);
  near(repTarget(2), 2);
  near(sparkFactor(0, 480), 0.7);
  near(sparkFactor(24, 480), 0.85);
  near(sparkFactor(99, 480), 1);

  const g = at(1), s = slice(g);
  assert.equal(act(g, 'ship') && s.shipped, 0, 'an unfinished game cannot ship');
  s.project!.done = 30;
  s.project!.rough = 6;
  act(g, 'ship');
  assert.equal(s.shipped, 1);
  near(s.releases[0]!.total, 2 * 30 ** 1.15 * 0.64 * 0.5);
  near(s.rep, 0.5 + 0.35 * ((0.8 / 0.75) ** 2 - 0.5));
  const before = s.releases[0]!.remaining;
  step(g, 10);
  near(s.releases[0]!.remaining, before * Math.exp(-10 / 40));
});

test('typing is limited to five work per second, by click or by holding', () => {
  const g = at(1), s = slice(g);
  act(g, 'creep');
  assert.equal(s.project!.S, 120);
  for (let i = 0; i < 100; i++) { act(g, 'type'); step(g, 0.1); }
  assert.ok(s.project!.done <= 51 && s.project!.done >= 45, String(s.project!.done));
  const done = s.project!.done;
  act(g, 'hold', true);
  run(g, 4);
  near(s.project!.done, done + 20, 1e-3);
});

test('the first game is named once and for all', () => {
  const g = at(1), s = slice(g);
  s.project!.done = 30;
  act(g, 'ship');
  engine(g, 'decide', { id: 'studio.name', index: 0, text: 'Moth Rally' });
  engine(g, 'decide', { id: 'studio.credits', index: 0, text: 'Wren' });
  assert.equal(g.legacy.firstGameName, 'Moth Rally');
  assert.equal(g.legacy.devName, 'Wren');
  assert.equal(s.releases[0]!.name, 'Moth Rally');
});

test('flood and overhead', () => {
  near(floodFactor(0), 1);
  near(floodFactor(1), 0.5);
  const g = at(2), s = slice(g);
  s.peak = 100;
  near(overheadOf(s, 0), 1);
  near(overheadOf(s, 1), 1 + C.flood.overhead * 100);
  s.stage = 3;
  near(overheadOf(s, 2), 5 + C.flood.overhead * 400);
});

test('undirected seats make more slop, and the segment splits cards', () => {
  const g = at(2), s = slice(g), ctx = getCtx(g);
  s.owned['studio.seat'] = 3;
  assert.equal(rates(s, ctx).directed, false);
  const wild = rates(s, ctx).cloudSlop;
  pip(g, 'direct');
  near(wild, rates(s, ctx).cloudSlop * 1.5);
  near(rates(s, ctx).cloud, 12);

  startProject(s, 2, ctx);
  const share = () => s.project!.cards.reduce((a, c) => a + c.todo[CLOUD], 0) / 480;
  near(share(), 0.9);
  act(g, 'segment', 0.45);
  near(share(), 0.45);
  act(g, 'segment', 1);
  near(share(), 1);
  act(g, 'segment', Number.NaN);
  near(s.seg, 1);
});

test('unread cards hide their slop but bound the quality', () => {
  const g = at(2), s = slice(g), ctx = getCtx(g);
  s.owned['studio.seat'] = 3;
  s.cash = 1000;
  pip(g, 'direct');
  startProject(s, 1, ctx);
  run(g, 12);
  const p = s.project!, a = assess(p, 2);
  assert.ok(a.ready && a.lo < a.q && a.q < a.hi);
  const q = trueQuality(p, 2);
  assert.ok(q >= a.lo - 1e-9 && q <= a.hi + 1e-9);
  pip(g, 'review');
  run(g, 20);
  const b = assess(p, 2);
  near(b.lo, b.hi);
  near(b.q, sparkFactor(p.cards[9]!.by[0], p.S));
});

test('heat: neighbours warm, edges, doors and fans cool', () => {
  const rack: (Pick<Rig, 'kind' | 'mode'> | null)[] = Array(slotCount).fill(null);
  rack[8] = { kind: 2, mode: 'work' };
  near(heatMap(rack)[8]!, 46);
  near(heatMap(rack)[9]!, 26.5);
  rack[9] = { kind: 2, mode: 'work' };
  near(heatMap(rack)[8]!, 52.5);
  rack[9] = { kind: 2, mode: 'idle' };
  near(heatMap(rack)[8]!, 46);
  rack[15] = { kind: FAN, mode: 'work' };
  near(heatMap(rack)[8]!, 28);
  const door: typeof rack = Array(slotCount).fill(null);
  door[11] = door[6] = { kind: 3, mode: 'work' };
  near(heatMap(door)[11]!, 49);
  near(heatMap(door)[6]!, 57);
  near(thermalFactor(44), 1.5);
  near(thermalFactor(60), 1);
  near(thermalFactor(85), 0.7);
  near(thermalFactor(140), 0.4);
});

test('rack purchases, modes and refunds', () => {
  const g = at(3), s = slice(g);
  s.cash = 10_000;
  act(g, 'place', { slot: 0, kind: 0 });
  near(s.cash, 9400);
  act(g, 'place', { slot: 1, kind: 0 });
  near(s.cash, 9400 - 690);
  act(g, 'place', { slot: 1, kind: 1 });
  near(s.cash, 9400 - 690 - 5600 + 345);
  assert.ok(s.rack[1]?.kind === 1);
  act(g, 'mode', { slot: 1 });
  assert.equal(s.rack[1]!.mode, 'lint');
  s.cash = 6000;
  act(g, 'place', { slot: 1, kind: 0 });
  assert.equal(s.rack[1]!.mode, 'lint', 'a replacement keeps the mode');
  act(g, 'place', { slot: 2, kind: 3 });
  assert.equal(s.rack[2], null, 'cannot afford a cabinet');
  act(g, 'place', { slot: 99, kind: 0 });
  act(g, 'sell', 0);
  assert.ok(!s.rack[0]);
});

test('re-splitting conserves work', () => {
  const g = at(3), s = slice(g), ctx = getCtx(g);
  startProject(s, 3, ctx);
  act(g, 'puck', { type: 1, w: [0.2, 0.3, 0.5] });
  resplit(s);
  near(s.project!.cards.reduce((a, c) => a + cardLeft(c), 0), 1920);
  near(s.project!.cards.filter((c) => c.type === 1).reduce((a, c) => a + c.todo[LOCAL], 0), 1920 * 0.4 * 0.5);
});

test('bankruptcy waits for the grace period, and the chair can be sold once', () => {
  const g = at(2), s = slice(g), pending = () => g.pending;
  s.cash = -1;
  s.peak = 50;
  run(g, 5);
  assert.equal(pending(), null);
  act(g, 'sellChair');
  assert.ok(s.cash > 900);
  s.cash = -500;
  act(g, 'sellChair');
  assert.ok(s.cash < 0);
  run(g, 11);
  assert.equal(pending()?.kind, 'reset');
  engine(g, 'confirmReset', { buy: [] });
  assert.equal(slice(g).stage, 2);
  assert.ok(slice(g).montage > 0, 'the first bankruptcy replays the desk');
  run(g, 6);
  assert.equal(slice(g).montage, 0);
  assert.equal(g.ghosts.length, 1);
});

test('the four automations play a run without a player', () => {
  const g = at(2);
  for (const id of ['scope', 'ship', 'orders', 'purchasing']) g.prestige.owned[`studio.${id}`] = 1;
  pip(g, 'direct');
  assert.equal(g.attention.posts['studio.hands'], 1, 'the desk pips follow the player into the subscription');
  run(g, 200);
  const s = slice(g);
  assert.ok(s.shipped >= 4, `shipped ${s.shipped}`);
  assert.ok((s.owned['studio.seat'] ?? 0) >= 2);
  act(g, 'segment', 0.6);
  engine(g, 'requestReset');
  engine(g, 'confirmReset', { buy: [] });
  near(slice(g).seg, 0.6);
  assert.equal(g.attention.posts['studio.hands'], 1);
});

test('Rack Memory rebuilds the layout after a reset', () => {
  const g = at(3);
  Object.assign(g.prestige.owned, { 'studio.rack': 1, 'studio.taste': 6 });
  slice(g).cash = 20_000;
  act(g, 'place', { slot: 3, kind: 0, mode: 'lint' });
  act(g, 'place', { slot: 4, kind: 1 });
  engine(g, 'requestReset');
  engine(g, 'confirmReset', { buy: [] });
  assert.equal(slice(g).rack[3], null);
  act(g, 'pitch', slice(g).offer![0]);
  run(g, 10);
  assert.equal(slice(g).rack[3]?.mode, 'lint');
  assert.equal(slice(g).rack[4]?.kind, 1);
});

test('later runs ask what kind of studio they are, and wait for the answer', () => {
  const g = at(2);
  assert.equal(slice(g).offer, null, 'not on the first run');
  engine(g, 'requestReset');
  engine(g, 'confirmReset', { buy: [] });
  run(g, 8);
  const s = slice(g), offer = [...s.offer!];
  assert.equal(new Set(offer).size, C.offer.count);
  assert.equal(s.t, 0);
  assert.ok(offer.every((id) => C.pitches[id] && C.pitches[id]!.stage === undefined), 'garage pitches wait for the garage');
  act(g, 'pitch', 'nonsense');
  assert.equal(s.pitch, '');
  act(g, 'pitch', offer[1]);
  run(g, 1);
  assert.ok(s.pitch === offer[1] && s.t > 0);
});

test('games keep selling when the studio moves', () => {
  const g = at(1), s = slice(g);
  s.project!.done = 30;
  act(g, 'ship');
  s.cash = 500;
  run(g, 5);
  const owed = s.releases[0]!.remaining, cash = s.cash;
  act(g, 'subscribe');
  assert.equal(s.stage, 2);
  near(s.releases[0]!.remaining, owed);
  assert.ok(s.releases[0]!.born < 0);
  run(g, 2);
  assert.ok(s.revenue > 0 && s.cash >= cash - 3);
});

test('a festival rewards quality in time, and a bundle ends the tail', () => {
  const g = at(2), s = slice(g), ctx = getCtx(g);
  const make = (slop: number) => {
    startProject(s, 1, ctx);
    for (const c of s.project!.cards) { c.by = [c.work, 0, 0]; c.todo = [0, 0, 0]; }
    s.project!.cards[0]!.slop = slop;
  };
  const plain = releaseValue(120, 1, 1, 1, 1) * ctx.bonus;
  act(g, 'festival');
  make(0);
  act(g, 'ship');
  near(s.releases[0]!.total, plain * C.events.festival.boost);
  assert.equal(s.festival, 0);
  act(g, 'festival');
  make(60);
  act(g, 'ship');
  assert.ok(s.festival > 0, 'a poor game does not count');
  const cash = s.cash;
  act(g, 'bundle');
  assert.ok(s.cash > cash && s.releases.every((x) => x.remaining === 0));
});

test('winter: a lone small rig is slow, a huddle is not', () => {
  const rack: (Pick<Rig, 'kind' | 'mode'> | null)[] = Array(slotCount).fill(null);
  rack[8] = { kind: 1, mode: 'work' };
  const lone = thermalFactor(heatMap(rack, { winter: true })[8]!, true);
  for (const i of [2, 7, 9, 14]) rack[i] = { kind: 1, mode: 'work' };
  const huddled = thermalFactor(heatMap(rack, { winter: true })[8]!, true);
  assert.ok(lone > 0 && huddled > 1.5 * lone, `${lone}, ${huddled}`);
});

test('names and reviews follow the traits of the developer', () => {
  const r = { pick: <T>(l: readonly T[]) => l[0]!, int: () => 0, chance: () => true };
  assert.notEqual(gameTitle(r, ['lifespan-']), gameTitle(r));
  assert.notEqual(reviewText(r, 1, 1, ['sociality+']), reviewText(r, 1, 1));
  assert.notEqual(reviewText(r, 1, 1, [], [reviewText(r, 1, 1)]), reviewText(r, 1, 1));
  const g = at(1);
  assert.deepEqual(tagsOf(getCtx(g)), []);
  g.meta.devTraits.limbs = 0.8;
  assert.deepEqual(tagsOf(getCtx(g)), ['limbs+']);
});

test('offline time stops while there is still a runway', () => {
  const g = at(2), s = slice(g);
  s.cash = 5000;
  s.peak = 100;
  const report = runOffline(g, 3600, () => 0);
  assert.ok(report.stoppedEarly);
  assert.ok(s.cash > 0 && g.pending === null);
});

test('a scripted run is deterministic and survives a save', () => {
  const play = (g: GameState, seconds: number) => { for (let i = 0; i < seconds * 10; i++) autoStep(g, 0.1, 'greedy'); };
  const a = newGame(7), b = newGame(7);
  play(a, 1500);
  play(b, 700);
  const c = JSON.parse(JSON.stringify(b)) as GameState;
  play(c, 800);
  assert.equal(stateHash(a), stateHash(c));
});

test('two studios do not share state', () => {
  const g = newGame(1), alone = child.create('studio', 5), other = child.create('studio', 5);
  for (let i = 0; i < 6000; i++) {
    child.step(alone, 0.1);
    autoStep(g, 0.1, 'careful');
  }
  for (let i = 0; i < 6000; i++) child.step(other, 0.1);
  assert.equal(stateHash(alone), stateHash(other));
});

for (const policy of ['careful', 'greedy', 'careless'] as PolicyName[]) {
  test(`the ${policy} policy clears all three stages within the reset budget`, () => {
    const { reached, runs, state } = runHeadless({ seed: 3, policy, until: 'studio', maxHours: 4 });
    assert.ok(reached);
    for (const layer of [2, 3]) {
      const resets = runs.filter((r) => r.layer === layer && r.cause !== 'clear').length;
      assert.ok(resets >= 1 && resets <= 5, `layer ${layer}: ${resets} resets`);
    }
    assert.equal(runs.filter((r) => r.layer === 1).length, 1);
    assert.ok(getModule('studio').legacyLine(null, getCtx(state)).includes(state.legacy.firstGameName));
  });
}

test('Rack Memory rebuilds a mixed blueprint in one type under One Rig, and can be switched off', () => {
  const g = at(3);
  const s = slice(g);
  g.prestige.owned['studio.rack'] = 1;
  g.challenge = { id: 'studio.onerig', broken: false };
  s.rack = s.rack.map(() => null);
  s.plan = s.plan.map((_, i) => (i < 4 ? { kind: i % 2, mode: 'work' as const } : null));
  s.cash = 1e6;
  act(g, 'pref', { key: 'rack', value: false });
  run(g, 5);
  assert.equal(s.rack.filter(Boolean).length, 0);
  act(g, 'pref', { key: 'rack', value: true });
  run(g, 10);
  const kinds = new Set(s.rack.filter((r): r is Rig => !!r && r.kind !== FAN).map((r) => r.kind));
  assert.equal(s.rack.filter(Boolean).length, 4);
  assert.equal(kinds.size, 1);
  assert.equal(g.challenge?.broken, false);
});
