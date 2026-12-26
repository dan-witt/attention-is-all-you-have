import assert from 'node:assert/strict';
import { test } from 'node:test';
import '../src/layers/index.ts';
import type { GameState } from '../src/core/types.ts';
import { WEB } from '../src/config/web.ts';
import { TICK } from '../src/config/meta.ts';
import { autoStep } from '../src/core/autoplay.ts';
import { getCtx } from '../src/core/ctx.ts';
import { jumpTo } from '../src/core/debug.ts';
import { dispatch, step } from '../src/core/engine.ts';
import { newGame } from '../src/core/reset.ts';
import { stateHash } from '../src/core/state.ts';
import { runHeadless } from '../src/headless/run.ts';
import { runOffline } from '../src/save/offline.ts';
import {
  HOLD, RELEASED, WAITING, agentShare, doneCount, fail, gain, isOpen, keystones, nodeCost, nodeGain, outlook, slotRate, upheavalOf, sponsorPost, type WebSlice,
} from '../src/layers/web/sim.ts';
import { ALPHABETICAL, CAPSTONES, CENTRE, FACES, FACES_OF, NEIGHBOURS, NODES, OUTER, adjacentFields, pairKey } from '../src/layers/web/topology.ts';
import { FIELD_PERK, NODE_TEXT, PROJECTS, farewells } from '../src/layers/web/text.ts';

function start(setup?: (s: GameState) => void) {
  const state = newGame(7);
  setup?.(state);
  jumpTo(state, 'web');
  const s = state.slices.web as WebSlice;
  // Events would add noise to the numbers under test.
  s.events.next = 1e9;
  return { state, s, ctx: getCtx(state) };
}
const act = (state: GameState, action: string, arg?: unknown) => dispatch(state, { layer: 'web', action, arg });
const pip = (state: GameState, post: string, delta = 1) => dispatch(state, { layer: 'engine', action: 'placePip', arg: { post, delta } });
const run = (state: GameState, seconds: number) => { for (let i = 0; i < Math.round(seconds / TICK); i++) step(state, TICK); };
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
function complete(s: WebSlice, ids: readonly number[], state: 1 | 2 = RELEASED) {
  for (const i of ids) Object.assign(s.nodes[i]!, { state, gain: WEB.gain.node[NODES[i]!.ring], effect: state === RELEASED ? 1 : 0, door: state === RELEASED ? 'licensed' : null });
}

test('the board has 37 nodes in four rings and 54 triangles', () => {
  assert.equal(NODES.length, 37);
  assert.deepEqual([0, 1, 2, 3].map((r) => NODES.filter((n) => n.ring === r).length), [1, 6, 12, 18]);
  assert.equal(NODES[CENTRE]!.name, 'Convergence');
  assert.equal(FACES.length, 54);
  assert.equal(new Set(FACES.map((f) => [...f.nodes].sort((a, b) => a - b).join())).size, 54);
  for (const f of FACES) {
    const [a, b, c] = f.nodes;
    assert.ok(NEIGHBOURS[a]!.includes(b) && NEIGHBOURS[b]!.includes(c) && NEIGHBOURS[c]!.includes(a));
  }
  assert.equal(FACES_OF.reduce((t, f) => t + f.length, 0), 54 * 3);
});

test('faces are depth, bridge or keystone, and bridges join neighbouring fields', () => {
  const count = (k: string) => FACES.filter((f) => f.kind === k).length;
  assert.deepEqual([count('depth'), count('bridge'), count('keystone')], [24, 24, 6]);
  const pairs = new Set<string>();
  for (const f of FACES.filter((x) => x.kind === 'bridge')) {
    assert.equal(f.fields.length, 2);
    assert.ok(adjacentFields(f.fields[0]!, f.fields[1]!));
    pairs.add(pairKey(f.fields[0]!, f.fields[1]!));
  }
  assert.equal(pairs.size, 6);
  assert.equal(Object.keys(PROJECTS).length, 15);
  for (const [k, p] of Object.entries(PROJECTS)) assert.equal(k, pairKey(p.a, p.b));
});

test('every node has text and the runaway order is alphabetical', () => {
  for (const n of NODES) assert.ok(NODE_TEXT[n.name], n.name);
  assert.equal(FIELD_PERK.length, 6);
  const names = ALPHABETICAL.map((i) => NODES[i]!.name);
  assert.deepEqual(names, [...names].sort());
});

test('research moves inward and Convergence needs all six capstones', () => {
  const { s } = start();
  for (const n of NODES) assert.equal(isOpen(s, n.i), n.ring === 3, n.name);
  const inner = NODES.find((n) => n.ring === 2)!;
  complete(s, [OUTER[inner.i]![0]!]);
  assert.ok(isOpen(s, inner.i));
  complete(s, CAPSTONES.slice(0, 5));
  assert.ok(!isOpen(s, CENTRE));
  complete(s, CAPSTONES);
  assert.ok(isOpen(s, CENTRE));
});

test('pips research a node at the documented rate, and return when it is finished', () => {
  const { state, s, ctx } = start();
  assert.ok(pip(state, sponsorPost(1)));
  assert.ok(!pip(state, sponsorPost(CENTRE)), 'a closed node takes no pips');
  close(slotRate(s, ctx), WEB.slotRate);
  run(state, 10);
  assert.ok(Math.abs(s.nodes[1]!.progress - 2.5) < 1e-6);
  s.nodes[1]!.progress = nodeCost(s, 1, ctx);
  act(state, 'mark', 5);
  step(state, TICK);
  assert.equal(s.nodes[1]!.state, WAITING);
  close(slotRate(s, ctx), WEB.slotRate);
  assert.equal(ctx.pips(sponsorPost(5)), 1, 'the pip moves to the marked node');
  act(state, 'release', { node: 1, door: 'open' });
  assert.ok(Math.abs(slotRate(s, ctx) - WEB.slotRate * WEB.growth * (0.6 + 0.8 * s.trust / 100)) < 1e-9);
});

test('the three doors have their own price', () => {
  const { state, s } = start((x) => { x.legacy.modelTraits = []; });
  state.legacy.modelTraits = [];
  // Robotics, so that no field perk touches Trust.
  complete(s, [3, 4, 5], WAITING);
  act(state, 'release', { node: 3, door: 'open' });
  close(s.trust, 54);
  assert.equal(s.nodes[3]!.effect, 1);
  close(s.upheaval, 6);
  act(state, 'release', { node: 4, door: 'licensed' });
  close(s.trust, 51);
  assert.equal(s.nodes[4]!.effect, 0);
  close(s.spare, WEB.doors.licensed.refund * WEB.ringCost[3]! * WEB.size[3]![1]!);
  act(state, 'release', { node: 5, door: 'quiet' });
  close(s.trust, 51);
  assert.equal(s.secrets.length, 1);
  assert.equal(s.quietUsed, 1);
  act(state, 'release', { node: 5, door: 'open' });
  close(s.trust, 51);
  run(state, 61);
  assert.equal(s.nodes[4]!.effect, 1);
  s.secrets[0]!.left = 0;
  step(state, TICK);
  close(s.trust, 41);
  assert.equal(s.secrets.length, 0);
});

test('Loop Gain follows the formula', () => {
  const { state, s, ctx } = start();
  close(gain(s, ctx), 0.25);
  const governance = NODES.filter((n) => n.field === 3 && n.ring === 3).map((n) => n.i);
  complete(s, [0, 1, ...governance]);
  s.nodes[0]!.door = 'quiet';
  s.nodes[1]!.door = 'open';
  s.nodes[1]!.unread = 0.5;
  act(state, 'agents', 3);
  pip(state, HOLD, 2);
  const G = WEB.gain;
  close(gain(s, ctx), G.base + 5 * G.node[3]! + 3 * G.agent + 0.03 + 0.006 + 0.5 * G.unread - 3 * G.governance - 2 * G.hold);
  state.prestige.owned['web.habit'] = 1;
  const with2 = gain(s, ctx);
  act(state, 'agents', 0);
  close(with2 - gain(s, ctx), 3 * G.agent);
});

test('G at 1 closes the loop after the grace period, and recalling agents in time opens it', () => {
  const { state, s, ctx } = start();
  act(state, 'agents', 4);
  s.gainShift = 0.5;
  run(state, 5);
  assert.ok(s.closing > 4);
  assert.ok(fail(s, ctx)!.eta < WEB.grace);
  act(state, 'agents', 0);
  run(state, 6);
  assert.equal(s.closing, 0);
  s.gainShift = 1;
  run(state, WEB.grace + 1);
  assert.equal(s.phase, 'runaway');
  assert.equal(state.pending, null);
  run(state, WEB.runaway.plugFrom + 1);
  act(state, 'catchPlug');
  run(state, WEB.runaway.caughtEnd + 1);
  assert.deepEqual({ ...(state.pending as object | null) }, { kind: 'reset', cause: 'interrupted', label: 'The loop has closed', voluntary: false, payout: 7 });
});

test('a marked field is worked through by pips that come free, cheapest node first', () => {
  const { state, s, ctx } = start();
  act(state, 'markField', 0);
  assert.deepEqual([...s.queue].sort((a, b) => a - b), NODES.filter((n) => n.field === 0).map((n) => n.i));
  step(state, TICK);
  assert.equal(ctx.pips(sponsorPost(0)), 1, 'free pips start at once');
  pip(state, sponsorPost(0), -1);
  run(state, 1);
  assert.equal(ctx.freePips, ctx.maxPips - 2, 'a pip taken back by hand stays in the header, and pips with nowhere to go wait');
  act(state, 'markField', 0);
  act(state, 'markField', 0);
  assert.equal(s.queue.filter((i) => ctx.pipsPlaced(sponsorPost(i)) > 0).length, 0);
});

test('nodes finished in an earlier run pull less, and Convergence only pulls through agents', () => {
  const { state, s, ctx } = start();
  s.proven = [0];
  close(nodeGain(s, 0), nodeGain(s, 1) * WEB.gain.proven);
  complete(s, NODES.filter((n) => n.i !== CENTRE).map((n) => n.i));
  const before = gain(s, ctx);
  pip(state, sponsorPost(CENTRE), 3);
  run(state, 30);
  assert.ok(s.nodes[CENTRE]!.progress > 0);
  close(gain(s, ctx), before);
  assert.equal(agentShare(s, CENTRE, ctx), 0);
  assert.ok(outlook(s, ctx).all === before < 1);
});

test('the outlook counts the nodes that still fit below 1', () => {
  const { s, ctx } = start();
  const fits = outlook(s, ctx).room;
  assert.ok(fits > 18 && fits < 36, String(fits));
  s.gainShift = 0.3;
  assert.ok(outlook(s, ctx).room < fits);
  s.gainShift = -0.2;
  s.proven = NODES.map((n) => n.i);
  assert.ok(outlook(s, ctx).all, 'a board that was finished before');
});

test('from the second run on one field is wanted and another is weary', () => {
  const { state, s } = start();
  assert.equal(s.mood, null);
  dispatch(state, { layer: 'debug', action: 'fail' });
  dispatch(state, { layer: 'engine', action: 'confirmReset', arg: {} });
  const next = state.slices.web as WebSlice, ctx = getCtx(state), { wanted, wary } = next.mood!;
  assert.notEqual(wanted, wary);
  const rim = (field: number) => NODES.find((n) => n.field === field && n.ring === 3)!.i;
  const cost = nodeCost(next, rim(wanted), ctx), heat = upheavalOf(next, rim(wary), ctx);
  next.mood = null;
  close(cost, nodeCost(next, rim(wanted), ctx) * WEB.mood.cost);
  close(heat, upheavalOf(next, rim(wary), ctx) * WEB.mood.upheaval);
});

test('open decisions are withdrawn when the runaway begins', () => {
  const { state, s, ctx } = start();
  ctx.pushDecision({ id: 'web.letter', title: 'A letter', body: '', default: 0, options: [{ label: 'Keep it' }] });
  s.gainShift = 2;
  run(state, WEB.grace + 1);
  assert.equal(s.phase, 'runaway');
  assert.equal(state.decisions.length, 0);
});

test('upheaval above the limit drains Trust, and Trust 0 brings a Moratorium', () => {
  const { state, s, ctx } = start();
  s.upheaval = 100;
  run(state, 10);
  assert.ok(s.trust < 46 && s.trust > 44, String(s.trust));
  s.upheaval = 0;
  s.trust = 0;
  step(state, TICK);
  assert.ok(s.timers.moratorium > 0);
  close(slotRate(s, ctx), WEB.slotRate * 0.6 * WEB.moratorium.factor);
  run(state, WEB.moratorium.seconds + 1);
  assert.equal(s.trust, WEB.moratorium.trust);
});

test('bridges and Diplomats bring Projects', () => {
  const { state, s } = start();
  const bridge = FACES.find((f) => f.kind === 'bridge')!;
  const last = bridge.nodes.find((i) => NODES[i]!.ring === 3)!;
  complete(s, bridge.nodes.filter((i) => i !== last));
  pip(state, sponsorPost(last));
  s.nodes[last]!.progress = 1e9;
  step(state, TICK);
  const key = pairKey(bridge.fields[0]!, bridge.fields[1]!);
  assert.equal(s.projects[key], 'ready');
  act(state, 'project', key);
  assert.equal(s.projects[key], 'done');

  const medicine = NODES.find((n) => n.field === 2)!.i, culture = NODES.find((n) => n.field === 5)!.i;
  complete(s, [medicine, culture]);
  s.upheaval = 30;
  const max = state.attention.max;
  act(state, 'diplomat', { a: medicine, b: culture });
  assert.equal(state.attention.max, max - 1);
  run(state, WEB.diplomatSeconds + 0.5);
  assert.equal(state.attention.max, max);
  assert.equal(s.projects['2-5'], 'ready');
  const before = s.upheaval;
  act(state, 'project', '2-5');
  close(s.upheaval, before + WEB.project.funerals);
});

test('capstones through one door make Convergence cheaper', () => {
  const { s, ctx } = start();
  complete(s, CAPSTONES);
  assert.equal(keystones(s), 6);
  const cheap = nodeCost(s, CENTRE, ctx);
  CAPSTONES.forEach((i, k) => { s.nodes[i]!.door = k % 2 ? 'open' : 'licensed'; });
  assert.equal(keystones(s), 0);
  assert.ok(Math.abs(cheap / nodeCost(s, CENTRE, ctx) - (1 - 6 * WEB.keystoneDiscount)) < 1e-9);
});

test('the automations act by themselves on a later run', () => {
  const { state, s } = start((x) => { x.legacy.modelTraits = []; });
  Object.assign(state.prestige.owned, { 'web.open-door': 1, 'web.usual-path': 1, 'web.committee': 1 });
  s.proven = [0, 1, 2, 3, 4, 5];
  step(state, TICK);
  assert.equal(getCtx(state).freePips, 0);
  complete(s, [8], WAITING);
  s.projects['0-3'] = 'ready';
  s.upheaval = WEB.upheaval.pace - 1;
  step(state, TICK);
  assert.equal(s.nodes[8]!.state, WAITING, 'waits for Upheaval');
  assert.equal(s.projects['0-3'], 'done');
  s.upheaval = 0;
  step(state, TICK);
  assert.equal(s.nodes[8]!.state, RELEASED);
});

test('offline time stops before the loop can close', () => {
  const { state, s, ctx } = start();
  act(state, 'agents', 4);
  for (let i = 0; i < 6; i++) pip(state, sponsorPost(i));
  let clock = 0;
  const report = runOffline(state, 8 * 3600, () => clock++);
  assert.ok(report.stoppedEarly);
  assert.equal(s.phase, 'web');
  assert.ok(gain(s, ctx) < 1);
  assert.equal(state.pending, null);
});

test('farewells name the model, the town and the first game', () => {
  const facts = { model: 'Lantern', dev: 'Sam', game: 'Gravel Simulator', town: 'Pellam Ferry', respected: true, accord: true, nodes: 37 };
  for (const n of [3, 6, 12]) {
    const lines = farewells(facts, n);
    assert.equal(lines.length, n);
    for (const word of ['Lantern', 'Pellam Ferry', 'Gravel Simulator']) assert.ok(lines.some((l) => l.includes(word)));
  }
});

test('the same seed gives the same game', () => {
  const play = () => {
    const state = newGame(11);
    jumpTo(state, 'web');
    for (let i = 0; i < 9000; i++) autoStep(state, TICK, 'greedy');
    return stateHash(state);
  };
  assert.equal(play(), play());
});

for (const policy of ['greedy', 'careful', 'careless'] as const) {
  test(`the ${policy} policy lets go after one to five resets`, () => {
    const { state, reached, runs, longestGap } = runHeadless({ seed: 3, from: 'web', until: 'web', policy, maxHours: 4 });
    assert.ok(reached);
    const resets = runs.filter((r) => r.cause !== 'clear').length;
    assert.ok(resets >= 1 && resets <= 5, `${resets} resets`);
    assert.ok(longestGap <= 105, `gap ${longestGap}`);
    assert.equal(state.legacy.facts['web.nodes'], 37);
  });
}

test('Prior Art starts half filled and can be cleared', () => {
  const state = newGame(5);
  state.meta.variations = ['prior-art'];
  jumpTo(state, 'web');
  const s = state.slices.web as WebSlice;
  assert.equal(s.nodes.filter((n) => n.prior).length, 18);
  assert.ok(gain(s, getCtx(state)) < 1);
  assert.equal(doneCount(s), 0);
  for (let i = 0; i < 4 * 36000 && state.layer === 'web'; i++) autoStep(state, TICK, 'greedy');
  assert.notEqual(state.layer, 'web');
});
