import type { Bary, Ctx, PolicyAction, PolicyName } from '../../core/types.ts';
import { LAB } from '../../config/lab.ts';
import { autonomy, capabilityRate, halfWidth, loopGain, pickBy, RACK, reportedDrift } from './sim.ts';
import type { LabState, Role } from './state.ts';
import type { Family } from './text.ts';

interface Style {
  puck: Bary;
  /** Order in which roles are handed over. */
  roles: Role[];
  reading: Family[];
  /** Pips wanted on Read and Talk; the rest go to Hold. */
  read: number;
  talk: number;
  /** Loop Gain above which autonomy is taken back, and reported drift that ends the run. */
  easeAt: number;
  giveUpDrift: number;
  /** Seconds between handing over one level and the next. */
  pace: number;
}
const STYLES: Record<PolicyName, Style> = {
  careful: {
    puck: [0.32, 0.38, 0.3], roles: ['researcher', 'orchestrator', 'researcher'],
    reading: ['blue', 'white', 'amber', 'black'], read: 1, talk: 1, easeAt: 0.85, giveUpDrift: 88, pace: 75,
  },
  greedy: {
    puck: [0.35, 0.45, 0.2], roles: ['orchestrator', 'researcher', 'evaluator', 'researcher'],
    reading: ['amber', 'white', 'blue', 'black'], read: 1, talk: 0, easeAt: 2, giveUpDrift: 200, pace: 45,
  },
  careless: {
    puck: [0.35, 0.6, 0.05], roles: ['orchestrator', 'researcher', 'evaluator', 'orchestrator', 'researcher', 'evaluator'],
    reading: ['amber', 'amber', 'blue', 'white'], read: 0, talk: 0, easeAt: 2, giveUpDrift: 200, pace: 30,
  },
};
/** Preferred option by request, for each style. Requests are numbered from 0. */
const ANSWERS: Record<PolicyName, number[]> = {
  careful: [2, 1, 2, 0, 1, 0, 2, 1, 2, 0, 1, 1],
  greedy: [0, 0, 2, 1, 0, 0, 0, 0, 0, 0, 0, 2],
  careless: [0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 2],
};

/** A run this long that needs another `wait` seconds at the present rate is given up. */
const PATIENCE = { run: 840, wait: 300 };

const engine = (action: string, arg?: unknown): PolicyAction => ({ layer: 'engine', action, arg });

function wantedPips(style: Style, max: number): Record<string, number> {
  const read = Math.min(style.read, Math.max(0, max - 2));
  const talk = max >= 5 ? style.talk : 0;
  return { 'lab.read': read, 'lab.talk': talk, 'lab.hold': max - read - talk };
}

export function policy(s: LabState, ctx: Ctx, name: PolicyName): PolicyAction[] {
  const style = STYLES[name];
  const out: PolicyAction[] = [];
  if (s.phase === 'runaway') {
    if (name === 'careful' && s.phaseT > LAB.runaway.relabelAt + 3) out.push({ action: 'catchPlug' });
    return out;
  }
  if (s.phase !== 'lab') return out;

  const want = wantedPips(style, ctx.maxPips);
  for (const [post, n] of Object.entries(want)) if (ctx.pipsPlaced(post) > n) out.push(engine('placePip', { post, delta: n - ctx.pipsPlaced(post) }));
  for (const [post, n] of Object.entries(want)) if (ctx.pipsPlaced(post) < n) out.push(engine('placePip', { post, delta: n - ctx.pipsPlaced(post) }));

  for (const d of ctx.state.decisions) {
    if (d.id.startsWith('lab.request.')) {
      const i = Number(d.id.slice('lab.request.'.length));
      out.push(engine('decide', { id: d.id, index: Math.min(ANSWERS[name][i]!, d.options.length - 1) }));
    } else if (d.id === 'lab.talk') out.push(engine('decide', { id: d.id, index: 0 }));
  }

  if (!s.active) out.push({ action: 'pick', arg: pickBy(s.offers, style.reading) });
  if (ctx.canBuy(RACK)) out.push(engine('buy', { id: RACK, count: 'max' }));

  // The last stretch: enough Capability, too much drift. Hand nothing over and look hard.
  const ready = s.capability >= LAB.charter.capability;
  const a = autonomy(s);
  const target: Bary = ready ? [0.05, 0.05, 0.9] : style.puck;
  const off = Math.max(...target.map((x, i) => Math.abs(x - s.puck[i]!)));
  if (off > (ready ? 0.03 : 0.08)) out.push({ action: 'drag', arg: target });

  if (ready || loopGain(s) > style.easeAt) {
    const held = (['evaluator', 'orchestrator', 'researcher'] as Role[]).filter((r) => s.roles[r] > 0);
    if (held[0]) out.push({ action: 'setRole', arg: { role: held[0], level: ready ? 0 : s.roles[held[0]] - 1 } });
  } else if (a < style.roles.length && ctx.runSeconds > style.pace * (a + 1) && loopGain(s) < style.easeAt * 0.85) {
    const role = style.roles[a]!;
    out.push({ action: 'setRole', arg: { role, level: s.roles[role] + 1 } });
  }

  if (ready) {
    // A failed reading costs only time, so an uncertain player presses again now and then.
    const margin = name === 'careful' && ctx.every(20) === 0 ? halfWidth(s, ctx) : 0;
    if (s.reveal && s.residue > LAB.charter.drift) out.push(engine('requestReset'));
    else if (reportedDrift(s, ctx) + margin <= LAB.charter.drift) out.push({ action: 'charter' });
    else if (s.residue > LAB.charter.drift) out.push(engine('requestReset'));
  } else {
    const wait = (LAB.charter.capability - s.capability) / Math.max(1e-9, capabilityRate(s, ctx));
    const stalled = ctx.runSeconds > PATIENCE.run && wait > PATIENCE.wait;
    if (stalled || (reportedDrift(s, ctx) > style.giveUpDrift && s.capability > 1500)) out.push(engine('requestReset'));
  }
  return out;
}

export function policyShop(_s: LabState, ctx: Ctx, _budget: number, name: PolicyName): string[] {
  const pairs = Array.from({ length: 6 }, () => ['lab.questions', 'lab.clean-rooms']).flat();
  const automation = ['lab.standing-hold', 'lab.procurement'];
  if (name === 'careless') return ['lab.questions', 'lab.questions', 'pip.6', ...automation, ...pairs];
  return [...(ctx.resets() > 0 ? [] : automation), 'lab.clean-rooms', 'lab.questions', ...automation, 'lab.known-answers', ...pairs, 'lab.reading-list'];
}
