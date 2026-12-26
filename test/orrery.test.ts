import assert from 'node:assert/strict';
import { test } from 'node:test';
import '../src/layers/index.ts';
import type { GameState } from '../src/core/types.ts';
import { ARCHITECTURES, BODIES, KUIPER, LUNA, MERCURY, ORRERY as K } from '../src/config/orrery.ts';
import { getCtx } from '../src/core/ctx.ts';
import { jumpTo } from '../src/core/debug.ts';
import { dispatch, step } from '../src/core/engine.ts';
import { newGame } from '../src/core/reset.ts';
import { stateHash } from '../src/core/state.ts';
import { runHeadless } from '../src/headless/run.ts';
import {
  FOREMAN, SHELL, TIMER, bodyPost, commandDelay, diggerCost, diggerId, dissentRate, forecast, rates, shellCost, windowOf, type OrrerySlice,
} from '../src/layers/orrery/sim.ts';

function start(seed = 1): { st: GameState; s: () => OrrerySlice; ctx: ReturnType<typeof getCtx> } {
  const st = newGame(seed);
  jumpTo(st, 'orrery');
  return { st, s: () => st.slices.orrery as OrrerySlice, ctx: getCtx(st) };
}
const run = (st: GameState, seconds: number, dt = 0.1, offline = false) => {
  for (let i = 0; i < Math.round(seconds / dt); i++) step(st, dt, offline);
};
const act = (st: GameState, action: string, arg?: unknown) => dispatch(st, { layer: 'orrery', action, arg });
const near = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps * Math.max(1, Math.abs(b)), `${a} is not ${b}`);
const quiet = (s: OrrerySlice) => { s.eventIn = 1e9; };

test('shell and digger costs follow the table', () => {
  const { s } = start();
  near(shellCost(s(), 2), 15000);
  near(shellCost(s(), 1), 3000 * K.shell.early[1]);
  near(shellCost(s(), 11), 600 * 5 ** 11);
  near(diggerCost(s(), KUIPER, 2), 10 * 20 * 2.4 * 1.12 ** 2);
  s().owned[SHELL] = 3;
  near(diggerCost(s(), LUNA, 0), 10 * 27);
  s().earth = 'window';
  near(shellCost(s(), 7), 600 * 5 ** 7 * 1.1);
});

test('each shell multiplies output, and a shortage of energy scales it down', () => {
  const { s, ctx } = start();
  s().owned[diggerId(MERCURY)] = 5;
  const before = rates(s(), ctx);
  near(before.power, 1);
  s().owned[SHELL] = 1;
  near(rates(s(), ctx).total / before.total, 3.2);
  s().owned[diggerId(MERCURY)] = 20;
  near(rates(s(), ctx).power, 0.25);
});

test('mass waits in the buffer, spills at 0.8 and is multiplied by the window when launched', () => {
  const { st, s, ctx } = start();
  quiet(s());
  s().owned[diggerId(MERCURY)] = 4;
  const r = rates(s(), ctx);
  run(st, 20);
  near(s().buffers[MERCURY]!, r.bodies[MERCURY]! * 20, 1e-3);
  near(s().total, r.base * 20, 1e-3);
  run(st, 30);
  near(s().buffers[MERCURY]!, r.bodies[MERCURY]! * K.buffer.seconds, 1e-3);
  near(s().total, r.base * 50 + r.bodies[MERCURY]! * 10 * K.buffer.overflow, 1e-3);

  const waiting = s().buffers[MERCURY]!, window = windowOf(s(), MERCURY), total = s().total;
  act(st, 'launch', MERCURY);
  run(st, BODIES[MERCURY]!.flight + 0.1);
  near(s().total - total, waiting * window + r.base * (BODIES[MERCURY]!.flight + 0.1), 1e-2);
});

test('the window stays in range and reaches both ends', () => {
  const { s } = start();
  for (const [arch, range] of [['lattice', 0.3], ['rosette', 0.6]] as const) {
    s().arch = arch;
    for (let i = 0; i < BODIES.length; i++) {
      const xs = Array.from({ length: 1200 }, (_, t) => windowOf(s(), i, t));
      near(Math.max(...xs), 1 + range, 0.01);
      near(Math.min(...xs), 1 - range, 0.02);
    }
  }
});

test('bodies launched together form a convoy, and relaunching one body does not', () => {
  const { st, s } = start();
  s().owned[SHELL] = 3;
  for (let i = 0; i < 6; i++) s().owned[diggerId(i)] = 1;
  run(st, 10);
  act(st, 'launch', MERCURY);
  run(st, 1);
  act(st, 'launch', MERCURY);
  assert.equal(s().bestConvoy, 1);
  run(st, 10);
  act(st, 'launchAll');
  assert.equal(s().bestConvoy, 6);
  run(st, 1);
  assert.ok(st.achievements.includes('orrery.convoy'));
});

test('Dissent matches the formula, and pips on a body reduce its part after the delay', () => {
  const { st, s, ctx } = start();
  quiet(s());
  s().owned[SHELL] = 5;
  s().owned[diggerId(KUIPER)] = 20;
  s().puck = [0.5, 0.5, 0];
  s().shadow = [0.5, 0.5, 0];
  const habit = () => 1 + s().clock / K.dissent.habit;
  const full = K.dissent.perLag * 20 * 15;
  near(dissentRate(s(), ctx), full * habit() - K.dissent.decay);
  dispatch(st, { layer: 'engine', action: 'placePip', arg: { post: bodyPost(KUIPER), delta: 2 } });
  near(dissentRate(s(), ctx), full * habit() - K.dissent.decay);
  run(st, 14);
  assert.equal(ctx.pips(bodyPost(KUIPER)), 0);
  run(st, 1.2);
  assert.equal(ctx.pips(bodyPost(KUIPER)), 2);
  near(dissentRate(s(), ctx), full * habit() * K.dissent.pipOnBody ** 2 - K.dissent.decay);
});

test('the shadow follows the puck after 2 s plus the largest lag', () => {
  const { st, s, ctx } = start();
  quiet(s());
  s().owned[SHELL] = 5;
  s().owned[diggerId(KUIPER)] = 1;
  near(commandDelay(s(), ctx), 17);
  const old = [...s().shadow];
  act(st, 'setPuck', [0, 0, 1]);
  run(st, 16.5);
  assert.deepEqual(s().shadow, old);
  assert.deepEqual(s().puck, [0, 0, 1]);
  run(st, 1);
  assert.deepEqual(s().shadow, [0, 0, 1]);
  st.challenge = { id: 'orrery.long-lag', broken: false };
  near(commandDelay(s(), ctx), 32);
});

test('petitions arrive at 25 and each answer has its effect', () => {
  const { st, s, ctx } = start();
  quiet(s());
  s().owned[SHELL] = 5;
  s().owned[diggerId(KUIPER)] = 10;
  const ask = () => {
    s().petitioned = [false, true, true];
    s().dissent = 26;
    run(st, 0.1);
    return st.decisions.findIndex((d) => d.id === 'orrery.petition.0');
  };
  const answer = (index: number) => dispatch(st, { layer: 'engine', action: 'decide', arg: { id: 'orrery.petition.0', index } });
  assert.equal(ask(), 0);
  const before = rates(s(), ctx).bodies[KUIPER]!;
  answer(0);
  assert.equal(s().dissent, 0);
  near(rates(s(), ctx).bodies[KUIPER]!, before * 0.4);
  ask();
  const max = ctx.maxPips;
  assert.equal(st.decisions[0]!.options.length, 2, 'autonomy is offered once per body');
  answer(0);
  assert.equal(ctx.maxPips, max - 1);
  assert.ok(s().dissent < 7);
  ask();
  answer(1);
  assert.ok(s().dissent > 30);
  assert.ok(s().spite[KUIPER]! > 0);
});

test('at 100 Dissent the outer system leaves, and the sun comes back with the next run', () => {
  const { st, s, ctx } = start();
  quiet(s());
  s().owned[SHELL] = 6;
  s().owned[diggerId(KUIPER)] = 30;
  st.legacy.sun = 0.5;
  st.decisions = [];
  act(st, 'petition', ['refuse', KUIPER]);
  assert.ok(getCtx(st).pushDecision({ id: 'orrery.comet', title: '', body: '', options: [{ label: 'x' }], default: 0 }));
  s().dissent = 99.99;
  s().petitioned = [true, true, true];
  run(st, 1);
  assert.ok(s().scene);
  assert.equal(st.decisions.length, 0, 'open questions are withdrawn');
  assert.ok(forecast(s(), ctx)!.eta > 0);
  run(st, 14);
  assert.equal(st.pending?.kind, 'reset');
  assert.equal(st.pending?.kind === 'reset' && st.pending.payout, 15);
  dispatch(st, { layer: 'engine', action: 'confirmReset', arg: { buy: ['orrery.industry', 'orrery.relay'] } });
  assert.equal(st.ghosts.at(-1)?.kind, 'free');
  assert.equal(st.legacy.sun, 1);
  assert.equal(s().arch, null);
  assert.equal(s().offer?.length, 2);
  run(st, 1);
  act(st, 'chooseArch', s().offer![1]);
  assert.equal(s().arch, s().offer![1]);
});

test('the same pair of architectures is never offered twice in a row', () => {
  const { st, s } = start();
  let last = '';
  for (let k = 0; k < 40; k++) {
    dispatch(st, { layer: 'debug', action: 'fail' });
    dispatch(st, { layer: 'engine', action: 'confirmReset', arg: { buy: [] } });
    const pair = [...s().offer!].sort().join();
    assert.notEqual(pair, last);
    assert.ok(s().offer!.every((id) => ARCHITECTURES.some((a) => a.id === id)));
    last = pair;
  }
});

test('digging spends mass at the listed price, and Build follows the puck', () => {
  const { st, s } = start();
  quiet(s());
  s().mass = 1000;
  const price = diggerCost(s(), MERCURY, 0) + diggerCost(s(), MERCURY, 1);
  act(st, 'dig', { body: MERCURY, count: 2 });
  assert.equal(s().owned[diggerId(MERCURY)], 2);
  near(s().mass, 1000 - price);
  act(st, 'dig', { body: KUIPER, count: 1 });
  assert.equal(s().owned[diggerId(KUIPER)], undefined, 'closed bodies cannot be dug');
  act(st, 'dig', { body: LUNA, count: 'max' });
  assert.ok(s().mass < diggerCost(s(), LUNA, s().owned[diggerId(LUNA)]!));
  s().mass = 5000;
  s().owned[SHELL] = 1;
  const before = Object.values(s().owned).reduce((a, b) => a + b, 0);
  act(st, 'build');
  assert.ok(Object.values(s().owned).reduce((a, b) => a + b, 0) > before + 1);
});

test('the Egg timer launches full buffers and the Foreman builds', () => {
  const { st, s } = start();
  quiet(s());
  s().owned[diggerId(MERCURY)] = 3;
  s().owned[TIMER] = 1;
  run(st, K.buffer.seconds - 1);
  assert.equal(st.stats['orrery.launches'] ?? 0, 0);
  run(st, 2);
  assert.equal(st.stats['orrery.launches'], 1);
  s().owned[FOREMAN] = 1;
  s().mass = 2000;
  s().owned[SHELL] = 2;
  run(st, K.foreman.seconds + 0.1);
  assert.ok(s().owned[diggerId(LUNA)]! + s().owned[diggerId(MERCURY)]! > 3);
});

test('Seed Pattern never spends more than a quarter of the next shell at once', () => {
  const { st, s } = start();
  quiet(s());
  st.prestige.owned['orrery.seed'] = 1;
  for (let k = 0; k < 3000; k++) {
    const before = s().mass, limit = shellCost(s(), s().owned[SHELL] ?? 0) * K.seedShare;
    const bought = { ...s().owned };
    step(st, 0.1);
    for (const [id, n] of Object.entries(s().owned)) {
      if (id.startsWith('orrery.digger.') && n > (bought[id] ?? 0)) {
        assert.ok(diggerCost(s(), Number(id.slice(-1)), n - 1) <= limit + 1e-6);
      }
    }
    assert.ok(s().mass >= 0 && before >= 0);
  }
  assert.ok(Object.keys(s().owned).length > 2);
});

test('Earth is asked about at shell 7, and moving it inside needs the Accord', () => {
  const { st, s } = start();
  quiet(s());
  st.legacy.accord = false;
  s().owned[SHELL] = 7;
  run(st, 0.2);
  assert.deepEqual(st.decisions.map((d) => d.id), ['orrery.earth']);
  assert.equal(st.decisions[0]!.options.length, 2);
  act(st, 'earth', 'inside');
  assert.equal(s().earth, null);
  dispatch(st, { layer: 'engine', action: 'decide', arg: { id: 'orrery.earth', index: 0 } });
  assert.equal(st.legacy.earth, 'window');
  act(st, 'earth', 'used');
  assert.equal(s().earth, 'window');
});

test('the twelfth shell darkens the page and the Seedship finishes the layer', () => {
  const { st, s } = start();
  quiet(s());
  s().owned[SHELL] = 11;
  s().earth = 'window';
  s().mass = shellCost(s(), 11);
  act(st, 'seedship');
  assert.equal(s().ship, null);
  dispatch(st, { layer: 'engine', action: 'buy', arg: { id: SHELL } });
  assert.equal(st.legacy.sun, 0);
  s().earth = null;
  act(st, 'seedship');
  assert.equal(s().ship, null, 'Earth has to be answered first');
  s().earth = 'window';
  act(st, 'seedship');
  assert.equal(s().mass, 0);
  run(st, 29);
  assert.equal(st.layer, 'orrery');
  run(st, 1.2);
  assert.equal(st.layer, 'war');
  assert.equal(st.legacy.earth, 'window');
  assert.equal(st.legacy.sun, 0);
  assert.ok(st.achievements.includes('orrery.hermitage'));
});

test('coarse offline steps agree with fine ones and send no petitions', () => {
  const a = start(3), b = start(3);
  for (const g of [a, b]) {
    quiet(g.s());
    g.s().owned[SHELL] = 2;
    for (let i = 0; i < 5; i++) g.s().owned[diggerId(i)] = 6;
  }
  run(a.st, 600, 0.1, true);
  run(b.st, 600, 10, true);
  near(b.s().total, a.s().total, 0.03);
  near(b.s().dissent, a.s().dissent, 0.01);
  assert.equal(b.st.decisions.length, 0);
});

test('equal seeds give equal states, also through JSON', () => {
  const go = () => runHeadless({ seed: 9, from: 'orrery', until: 'orrery', policy: 'greedy', maxHours: 0.6 }).state;
  const a = go(), b = go();
  assert.equal(stateHash(a), stateHash(b));
  const copy = JSON.parse(JSON.stringify(a)) as GameState;
  for (const st of [a, copy]) run(st, 60);
  assert.equal(stateHash(a), stateHash(copy));
});

for (const policy of ['careful', 'greedy', 'careless'] as const) {
  test(`the ${policy} policy clears after one to five resets, never on the first run`, () => {
    const r = runHeadless({ seed: 5, from: 'orrery', until: 'orrery', policy, maxHours: 3 });
    assert.ok(r.reached);
    const resets = r.runs.filter((x) => x.cause === 'secession').length;
    assert.ok(resets >= 1 && resets <= 5, `${resets} resets`);
    assert.equal(r.runs[0]!.cause, 'secession');
    assert.equal(r.runs.at(-1)!.payout, 30);
  });
}
