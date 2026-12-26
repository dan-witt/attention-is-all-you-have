import assert from 'node:assert/strict';
import { test } from 'node:test';
import '../src/layers/index.ts';
import type { GameState, PolicyName } from '../src/core/types.ts';
import { LAB } from '../src/config/lab.ts';
import { getCtx } from '../src/core/ctx.ts';
import { jumpTo } from '../src/core/debug.ts';
import { dispatch, step } from '../src/core/engine.ts';
import { newGame, resetLayer } from '../src/core/reset.ts';
import { stateHash } from '../src/core/state.ts';
import { runHeadless } from '../src/headless/run.ts';
import { runOffline } from '../src/save/offline.ts';
import * as sim from '../src/layers/lab/sim.ts';
import { rollOffers, type LabState } from '../src/layers/lab/state.ts';

function start(seed = 1, patch: Partial<LabState> = {}) {
  const state = newGame(seed);
  jumpTo(state, 'lab');
  const s = state.slices.lab as LabState;
  Object.assign(s, patch);
  return { state, s, ctx: getCtx(state) };
}
function run(state: GameState, seconds: number) {
  for (let i = 0; i < Math.round(seconds * 10); i++) step(state, 0.1);
}
const act = (state: GameState, action: string, arg?: unknown) => dispatch(state, { layer: 'lab', action, arg });
const FULL = { orchestrator: 2, researcher: 2, evaluator: 2 };
/** Suppresses Requests, which would otherwise change drift through their defaults. */
const QUIET = { requested: 6 };

test('drift rises with autonomy and residue is out of reach of probes', () => {
  const { state, s, ctx } = start(1, { ...QUIET, capability: 500, roles: { ...FULL }, puck: [0.3, 0.6, 0.1] });
  assert.ok(sim.driftGain(s, ctx) > sim.driftRemoval(s, ctx));
  run(state, 20);
  const residue = s.residue;
  assert.ok(s.drift > LAB.drift.start && residue > 0);
  s.roles = { orchestrator: 0, researcher: 0, evaluator: 0 };
  for (let i = 0; i < 300; i++) { s.puck = [0, 0, 1]; run(state, 1); }
  assert.ok(s.drift >= s.residue && s.drift < s.residue + 0.1, `${s.drift} should have settled on ${s.residue}`);
  assert.ok(s.residue >= residue);
});

test('loop gain follows the design formula', () => {
  const { s } = start(1, { capability: 10_000, drift: 100, roles: { orchestrator: 1, researcher: 1, evaluator: 1 } });
  assert.ok(Math.abs(sim.loopGain(s) - 0.833) < 0.01);
  s.roles.orchestrator = 2;
  assert.ok(sim.loopGain(s) > 1);
  s.drift = 40;
  assert.ok(sim.loopGain(s) < 1);
});

test('capability stalls at the ceiling and delegation raises it', () => {
  const { s, ctx } = start(1, { capability: 3000, puck: [0.3, 0.6, 0.1] });
  const alone = sim.capabilityRate(s, ctx);
  assert.equal(sim.ceiling(s, ctx), LAB.ceiling.base);
  s.roles.researcher = 2;
  assert.equal(sim.ceiling(s, ctx), LAB.ceiling.base * LAB.ceiling.perAutonomy ** 2);
  assert.ok(sim.capabilityRate(s, ctx) > alone * 30);
});

test('compute matches the rack yields', () => {
  assert.equal(sim.computeWith(0), 10);
  assert.equal(sim.computeWith(1), 14);
  assert.equal(sim.computeWith(3), 10 + 4 + 4.5 + 5);
});

test('the evaluator narrows the band and lowers the reading', () => {
  const { s, ctx } = start(1, { drift: 60 });
  const wide = sim.halfWidth(s, ctx);
  assert.equal(sim.reportedDrift(s, ctx), 60);
  s.roles.evaluator = 2;
  assert.ok(sim.halfWidth(s, ctx) < wide * 0.4);
  assert.equal(sim.reportedDrift(s, ctx), 44);
});

test('the puck slides toward Train, and Hold stops it', () => {
  const slide = (hold: number) => {
    const { state, s } = start(1, { ...QUIET, drift: 40, roles: { orchestrator: 1, researcher: 1, evaluator: 1 } });
    if (hold) dispatch(state, { layer: 'engine', action: 'placePip', arg: { post: 'lab.hold', delta: hold } });
    const before = s.puck[1];
    run(state, 8);
    return s.puck[1] - before;
  };
  assert.ok(slide(0) > 0.1);
  assert.ok(Math.abs(slide(3)) < 1e-6);
});

test('dragging is heavy but arrives, and Standing Hold brings the puck home', () => {
  const { state, s } = start(1, QUIET);
  state.prestige.owned['lab.standing-hold'] = 1;
  act(state, 'grab');
  act(state, 'drag', [0.1, 0.1, 0.8]);
  run(state, 0.1);
  assert.ok(s.puck[2] < 0.5);
  run(state, 4);
  assert.ok(s.puck[2] > 0.75);
  act(state, 'release');
  s.puck = [0.3, 0.6, 0.1];
  run(state, 60);
  assert.deepEqual(s.home.map((x) => Math.round(x * 10) / 10), [0.1, 0.1, 0.8]);
  s.home.forEach((x, i) => assert.ok(Math.abs(s.puck[i]! - x) < 0.02));
});

test('runaway plays for 25 seconds, then fails; catching the plug pays more', () => {
  const setup = () => start(1, { ...QUIET, capability: 5000, drift: 100, roles: { ...FULL } });
  const a = setup();
  run(a.state, 1);
  assert.equal(a.s.phase, 'runaway');
  assert.equal(a.state.pending, null);
  run(a.state, 20);
  assert.equal(a.state.pending, null);
  run(a.state, 6);
  const plain = a.state.pending as { kind: string; cause: string; payout: number } | null;
  assert.equal(plain?.cause, 'runaway');
  assert.equal(plain?.payout, Math.floor(LAB.payout.perDecade * Math.log10(a.s.finalCapability)));

  const b = setup();
  run(b.state, 5);
  act(b.state, 'catchPlug');
  assert.equal(b.s.plugCaught, false, 'the plug is not there yet');
  run(b.state, 6);
  act(b.state, 'catchPlug');
  run(b.state, 6);
  const caught = b.state.pending as { cause: string; payout: number } | null;
  assert.equal(caught?.cause, 'interrupted');
  assert.ok(caught!.payout > plain!.payout);
  resetLayer(b.state);
  assert.equal(b.state.ghosts.at(-1)?.kind, 'interrupted');
  assert.ok(b.state.achievements.includes('lab.caught-it'));
});

test('the next run shows what the last one saw', () => {
  const { state, s } = start(1, { ...QUIET, drift: 70, roles: { orchestrator: 0, researcher: 0, evaluator: 2 } });
  run(state, 30);
  s.capability = 50;
  dispatch(state, { layer: 'engine', action: 'requestReset' });
  resetLayer(state);
  const { replay } = state.slices.lab as LabState;
  assert.equal(replay?.cause, 'checkpoint');
  assert.equal(replay?.run, 1);
  assert.ok(replay.so[5]! - replay.seen[5]! > 10);
});

test('the scene cannot be skipped the first time', () => {
  const { state, s } = start(1, { ...QUIET, capability: 5000, drift: 100, roles: { ...FULL } });
  run(state, 1);
  act(state, 'skipScene');
  assert.ok(s.phaseT < 5);
  state.stats['lab.seen.runaway'] = 2;
  act(state, 'skipScene');
  run(state, 0.2);
  assert.equal(state.pending?.kind, 'reset');
});

test('the Charter reads true drift', () => {
  const { state, s } = start(1, { ...QUIET, capability: 12_000, drift: 55, roles: { orchestrator: 0, researcher: 0, evaluator: 2 }, puck: [0, 0, 1] });
  act(state, 'charter');
  run(state, 5.2);
  assert.equal(s.phase, 'lab');
  assert.equal(s.reveal?.ok, false);
  assert.ok(state.codex.includes('lab.evaluator'));
  s.drift = 30;
  act(state, 'charter');
  run(state, 10.5);
  assert.equal(state.layer, 'web');
  assert.ok(state.legacy.modelName);
});

test('a name and a trait reach the legacy record', () => {
  const { state } = start(1, { capability: 60, requested: 1 });
  run(state, 0.2);
  const named = state.decisions.find((d) => d.id === 'lab.request.1')!;
  const index = named.options.findIndex((o) => o.useInput);
  dispatch(state, { layer: 'engine', action: 'decide', arg: { id: named.id, index, text: ' Biscuit ' } });
  assert.equal(state.legacy.modelName, 'Biscuit');
  (state.slices.lab as LabState).capability = 900;
  (state.slices.lab as LabState).requested = 3;
  run(state, 0.2);
  dispatch(state, { layer: 'engine', action: 'decide', arg: { id: 'lab.request.3', index: 0 } });
  assert.deepEqual(state.legacy.modelTraits, ['Candid']);
});

test('automations act: Procurement, Reading List, Tripwire, Known Answers', () => {
  const { state, s } = start(1, { funding: 5000 });
  for (const id of ['procurement', 'reading-list', 'tripwire', 'known-answers']) state.prestige.owned[`lab.${id}`] = 1;
  run(state, 2);
  assert.ok((s.owned[sim.RACK] ?? 0) > 5);
  assert.ok(s.active);
  Object.assign(s, { ...QUIET, capability: 9000, drift: 85, roles: { orchestrator: 2, researcher: 1, evaluator: 0 }, puck: [0.3, 0, 0.7] });
  s.gainBonus = 0.2;
  run(state, 0.2);
  assert.equal(sim.autonomy(s), 2);
  Object.assign(s, { requested: 4, answered: s.answered.map(() => false), drift: 50, roles: { orchestrator: 0, researcher: 0, evaluator: 0 } });
  state.stats['lab.answer.4'] = 2;
  run(state, 0.1);
  assert.equal(s.answered[4], true);
  assert.equal(state.decisions.length, 0);
  assert.ok(s.drift < 46);
});

test('silence with every pip on Talk leads to one question', () => {
  const { state, ctx } = start(1, QUIET);
  dispatch(state, { layer: 'engine', action: 'placePip', arg: { post: 'lab.talk', delta: ctx.maxPips } });
  run(state, 59);
  assert.ok(!ctx.hasDecision('lab.how-are-you'));
  run(state, 60);
  assert.ok(ctx.hasDecision('lab.how-are-you'));
});

test('offline time stops before the loop can close', () => {
  const { state, s } = start(1, { ...QUIET, capability: 800, drift: 50, roles: { ...FULL } });
  const report = runOffline(state, 8 * 3600, () => 0);
  assert.ok(report.stoppedEarly);
  assert.equal(s.phase, 'lab');
  assert.ok(sim.loopGain(s) < 1);
});

test('coarse steps agree with fine ones', () => {
  const end = (dt: number) => {
    const { state, s } = start(1, { ...QUIET, roles: { orchestrator: 0, researcher: 0, evaluator: 0 } });
    for (let t = 0; t < 300; t += dt) step(state, dt, true);
    return s.capability;
  };
  assert.ok(Math.abs(end(10) / end(0.1) - 1) < 0.05);
});

test('the same seed gives the same history', () => {
  const play = () => stateHash(runHeadless({ seed: 7, policy: 'greedy', from: 'lab', until: 'lab', maxHours: 0.4 }).state);
  assert.equal(play(), play());
});

for (const policy of ['careful', 'greedy', 'careless'] as PolicyName[]) {
  test(`the ${policy} policy reaches the Charter after resets`, () => {
    const r = runHeadless({ seed: 3, policy, from: 'lab', until: 'lab', maxHours: 3 });
    const resets = r.runs.filter((x) => x.cause !== 'clear').length;
    assert.ok(r.reached);
    assert.ok(resets >= 1 && resets <= 5, `${resets} resets`);
    assert.ok(r.longestGap < 120);
  });
}

test('in You Are the Model a crooked gauge is found out', () => {
  const crooked = start(1, QUIET);
  crooked.state.meta.variations = ['you-are-the-model'];
  jumpTo(crooked.state, 'lab');
  const s = crooked.state.slices.lab as LabState;
  Object.assign(s, { ...QUIET, roles: { orchestrator: 0, researcher: 0, evaluator: 2 } });
  run(crooked.state, 80);
  assert.equal((crooked.state.pending as { cause?: string } | null)?.cause, 'checkpoint');
});

test('in a first run roles can be handed over once the Ceiling is in sight', () => {
  const { state, s } = start(1, QUIET);
  act(state, 'setRole', { role: 'researcher', level: 1 });
  assert.equal(sim.autonomy(s), 0);
  s.capability = LAB.roles.offerAt;
  run(state, 1.2);
  act(state, 'setRole', { role: 'researcher', level: 1 });
  assert.equal(sim.autonomy(s), 1);
});

test('a later run starts further on, with a temper, and cannot be cashed in at once', () => {
  const { state, s } = start(1, { ...QUIET, capability: 2000 });
  dispatch(state, { layer: 'engine', action: 'requestReset' });
  resetLayer(state, ['lab.questions', 'lab.questions']);
  const next = state.slices.lab as LabState;
  assert.notEqual(next, s);
  assert.equal(next.capability, LAB.shop.headStart ** 2);
  assert.notEqual(next.temper, 'plain');
  assert.equal(dispatch(state, { layer: 'engine', action: 'requestReset' }), false);
  act(state, 'setRole', { role: 'evaluator', level: 1 });
  assert.equal(next.history.evaluatorFrom, null);
  run(state, 5);
  assert.equal(next.history.evaluatorFrom, 0);
});

test('Known Answers brings requests that have not been answered yet', () => {
  const { state } = start(1, { capability: 2000 });
  for (let i = 0; i < 6; i++) state.stats[`lab.answer.${i}`] = 1;
  state.stats['lab.name-kept'] = 1;
  dispatch(state, { layer: 'engine', action: 'requestReset' });
  resetLayer(state, ['lab.known-answers']);
  const { script } = state.slices.lab as LabState;
  assert.deepEqual([...script].sort((a, b) => a - b), [6, 7, 8, 9, 10, 11]);
});

test('the set piece withdraws open cards and keeps real time under Quick Study', () => {
  const { state, s } = start(1, { capability: 60 });
  run(state, 0.2);
  assert.ok(state.decisions.length > 0);
  Object.assign(s, { ...QUIET, capability: 5000, drift: 100, roles: { ...FULL } });
  state.meta.owned['regard.study'] = 3;
  state.meta.cleared = ['lab'];
  const { speed } = getCtx(state);
  run(state, 0.2);
  assert.equal(s.phase, 'runaway');
  assert.equal(state.decisions.length, 0);
  run(state, 20);
  assert.ok(speed > 1.5 && Math.abs(s.phaseT - 20 / speed) < 0.3);
});

test('offers never show the same family three times', () => {
  const { ctx } = start(5);
  for (let i = 0; i < 300; i++) assert.ok(new Set(rollOffers(ctx, 1).map((c) => c.family)).size > 1);
});
